import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { resetLocalStore } from '../server/db/client.js';
import { generateTotpCode } from '../server/services/adminAuth.js';
import healthHandler from '../api/health.js';
import homeHandler from '../api/storefront/home.js';
import adminDashboardHandler from '../api/admin/dashboard.js';
import adminAuthHandler from '../api/admin/auth.js';

function createMockRes() {
  const headers = {};
  let body = '';
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[k.toLowerCase()];
    },
    end(chunk = '') {
      body += chunk;
    },
    get json() {
      return body ? JSON.parse(body) : null;
    },
    get headers() {
      return headers;
    },
  };
  return res;
}

test('Etapa 7 — Cabeçalhos de segurança CSP, HSTS, X-Frame-Options e Cron Job estão configurados no vercel.json', () => {
  const vercel = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'));
  const globalHeaders = vercel.headers[0].headers;
  const keys = new Set(globalHeaders.map((h) => h.key));

  for (const required of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'X-Frame-Options',
    'Strict-Transport-Security',
  ]) {
    assert.ok(keys.has(required), `Cabeçalho ausente no vercel.json: ${required}`);
  }

  assert.ok(Array.isArray(vercel.crons) && vercel.crons.length >= 1);
  assert.equal(vercel.crons[0].path, '/api/cron/expire-orders');
});

test('Etapa 7 — Todas as 6 migrações SQL existem e não usam FLOAT para moeda', () => {
  const migDir = path.resolve(process.cwd(), 'db/migrations');
  const files = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.length >= 6);

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migDir, file), 'utf8');
    assert.doesNotMatch(sql, /\bFLOAT\b|\bDOUBLE\b|\bREAL\b/i, `Tipo float encontrado em ${file}`);
  }
});

test('Etapa 7 — Front-end (src/) não contém segredos de servidor nem tokens privados', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]
    );

  const files = walk(srcDir);
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /MERCADOPAGO_ACCESS_TOKEN|MERCADOPAGO_WEBHOOK_SECRET|DATA_ENCRYPTION_KEY|RESEND_API_KEY|CRON_SECRET|DATABASE_URL/);
  }
});

test('Etapa 7 — Handlers HTTP reais: health, home, bloqueio 401 no admin e login admin com cookie HttpOnly', async () => {
  resetLocalStore();

  const resHealth = createMockRes();
  await healthHandler({ method: 'GET', headers: {} }, resHealth);
  assert.equal(resHealth.statusCode, 200);
  assert.equal(resHealth.json.service, 'Vivi Naturalis');

  const resHome = createMockRes();
  await homeHandler({ method: 'GET', headers: {} }, resHome);
  assert.equal(resHome.statusCode, 200);
  assert.equal(resHome.json.categories.length, 11);

  // Admin sem sessão deve retornar 401
  const resDashUnauth = createMockRes();
  await adminDashboardHandler({ method: 'GET', headers: {} }, resDashUnauth);
  assert.equal(resDashUnauth.statusCode, 401);

  // Login admin válido gera cookie HttpOnly + SameSite=Lax
  const totp = generateTotpCode('JBSWY3DPEHPK3PXP');
  const resLogin = createMockRes();
  await adminAuthHandler(
    {
      method: 'POST',
      headers: {},
      body: {
        email: 'admin@vivinaturalisunai.com',
        password: 'Vivi#2026!',
        totp_code: totp,
      },
    },
    resLogin
  );
  assert.equal(resLogin.statusCode, 200);
  const setCookie = resLogin.headers['set-cookie'];
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);

  // Acessando dashboard usando o cookie retornado
  const cookiePair = setCookie.split(';')[0];
  const resDashAuth = createMockRes();
  await adminDashboardHandler({ method: 'GET', headers: { cookie: cookiePair } }, resDashAuth);
  assert.equal(resDashAuth.statusCode, 200);
  assert.ok(resDashAuth.json.metrics);
});

test('Etapa 7 — .env.example e README.md existem com documentação completa', () => {
  const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
  for (const key of [
    'DATABASE_URL',
    'DATA_ENCRYPTION_KEY',
    'MERCADOPAGO_ACCESS_TOKEN',
    'MERCADOPAGO_WEBHOOK_SECRET',
    'CRON_SECRET',
    'RESEND_API_KEY',
    'BLOB_READ_WRITE_TOKEN',
    'ADMIN_INITIAL_EMAIL',
  ]) {
    assert.ok(envExample.includes(key), `Variável ausente no .env.example: ${key}`);
  }
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'README.md')));
});
