import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { checkEnvironment } from '../server/preflight.js';
import { resolveDbSsl } from '../server/db/ssl.js';
import { uploadMediaBuffer } from '../server/services/storage.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'self-host-'));
const distDir = path.join(tmp, 'dist');
process.env.UPLOADS_DIR = path.join(tmp, 'uploads');
delete process.env.BLOB_READ_WRITE_TOKEN;

let server;
let base;

test.before(async () => {
  fs.mkdirSync(path.join(distDir, 'assets/video'), { recursive: true });
  fs.writeFileSync(path.join(distDir, 'index.html'), 'LOJA');
  fs.writeFileSync(path.join(distDir, 'admin.html'), 'PAINEL');
  fs.writeFileSync(path.join(distDir, 'assets/main-DUnqFDLL.js'), '1');
  fs.writeFileSync(path.join(distDir, 'assets/video/a.mp4'), '0123456789');
  fs.writeFileSync(path.join(tmp, 'segredo.txt'), 'SEGREDO');
  server = await createApp({ distDir, maxBodyBytes: 1024 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  server.closeAllConnections();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('Self-host — loja, painel e API respondem nas mesmas rotas da Vercel', async () => {
  assert.equal(await (await fetch(`${base}/catalogo`)).text(), 'LOJA');
  assert.equal(await (await fetch(`${base}/admin/pedidos`)).text(), 'PAINEL');
  assert.equal((await fetch(`${base}/assets/nao-existe.js`)).status, 404);
  assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
  assert.equal((await fetch(`${base}/api/nao-existe`)).status, 404);
  assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /<urlset/);
});

test('Self-host — cache longo só em arquivo com hash e vídeo aceita Range', async () => {
  const js = await fetch(`${base}/assets/main-DUnqFDLL.js`);
  assert.match(js.headers.get('cache-control'), /immutable/);

  const video = await fetch(`${base}/assets/video/a.mp4`, { headers: { range: 'bytes=2-4' } });
  assert.equal(video.status, 206);
  assert.equal(video.headers.get('content-range'), 'bytes 2-4/10');
  assert.equal(await video.text(), '234');
  assert.doesNotMatch(video.headers.get('cache-control'), /immutable/);
});

test('Self-host — HSTS só atrás de HTTPS e nada vaza de fora de dist/', async () => {
  const plain = await fetch(base);
  assert.equal(plain.headers.get('strict-transport-security'), null);
  assert.match(plain.headers.get('content-security-policy'), /default-src 'self'/);
  const secure = await fetch(base, { headers: { 'x-forwarded-proto': 'https' } });
  assert.ok(secure.headers.get('strict-transport-security'));

  for (const p of ['/..%2fsegredo.txt', '/uploads/..%2fsegredo.txt']) {
    assert.doesNotMatch(await (await fetch(`${base}${p}`)).text(), /SEGREDO/);
  }
});

test('Self-host — corpo acima do limite recebe 413', async () => {
  const res = await fetch(`${base}/api/storefront/search`, { method: 'POST', body: 'a'.repeat(2048) });
  assert.equal(res.status, 413);
});

test('Self-host — upload grava no volume com pasta e extensão seguras', async () => {
  const { url } = await uploadMediaBuffer({
    buffer: Buffer.from('img'),
    mimeType: 'image/png',
    filename: 'foto.html',
    folder: '../../fora',
  });
  assert.match(url, /^\/uploads\/[a-z0-9_-]+\/[\w.-]+\.png$/);
  const res = await fetch(`${base}${url}`);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(await res.text(), 'img');
});

test('Self-host — SSL do banco segue o host e pode ser forçado', () => {
  const remote = 'postgres://u:p@ep-x.neon.tech/db';
  assert.equal(resolveDbSsl('postgres://u:p@localhost:5432/db', {}), false);
  assert.equal(resolveDbSsl('postgres://u:p@db:5432/db', {}), false);
  assert.deepEqual(resolveDbSsl(remote, {}), { rejectUnauthorized: false });
  assert.equal(resolveDbSsl(remote, { DATABASE_SSL: 'disable' }), false);
});

test('Self-host — preflight barra configuração incompleta e painel aberto', () => {
  const ok = {
    DATABASE_URL: 'postgres://db/loja',
    DATA_ENCRYPTION_KEY: 'k',
    PUBLIC_BASE_URL: 'https://loja.test',
    CLIENT: 'vivinaturalis',
  };
  assert.deepEqual(checkEnvironment(ok).errors, []);
  assert.equal(checkEnvironment({ CLIENT: 'vivinaturalis' }).errors.length, 3);
  assert.match(checkEnvironment({ ...ok, ADMIN_OPEN_ACCESS: 'true' }).errors[0], /ADMIN_OPEN_ACCESS/);
});
