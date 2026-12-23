/**
 * Cria (ou atualiza) um acesso administrativo extra.
 *
 * Uso seguro, com as variáveis vindas da Vercel:
 *
 *   CLIENT=vivinaturalis \
 *   ADMIN_NAME="Farmacêutica Responsável" \
 *   ADMIN_EMAIL="farmaceutica@vivinaturalis.com.br" \
 *   ADMIN_PASSWORD='senha-forte' \
 *   npx vercel env run -e production -- node db/create-admin.js
 */
import pg from 'pg';
import { resolveDbSsl } from '../server/db/ssl.js';
import { hashPasswordScrypt } from '../server/services/adminAuth.js';
import { brand } from '../server/config/brand.js';

const { Pool } = pg;

for (const envFile of ['.env', '.env.local']) {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // arquivo opcional
    }
  }
}

function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 12) return 'A senha precisa ter pelo menos 12 caracteres.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Use letras e números na senha.';
  }
  return '';
}

async function run() {
  const databaseUrl = process.env.DATABASE_URL;
  const name = String(process.env.ADMIN_NAME || 'Farmacêutica Responsável').trim();
  const email = String(process.env.ADMIN_EMAIL || `farmaceutica@${brand.domain}`)
    .trim()
    .toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');

  if (!databaseUrl) {
    console.error('Erro: DATABASE_URL não disponível.');
    process.exit(1);
  }
  if (!name) {
    console.error('Erro: informe ADMIN_NAME.');
    process.exit(1);
  }
  if (!email.includes('@')) {
    console.error('Erro: informe um ADMIN_EMAIL válido.');
    process.exit(1);
  }
  const passwordProblem = validatePassword(password);
  if (passwordProblem) {
    console.error(`Erro: ${passwordProblem}`);
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl, ssl: resolveDbSsl(databaseUrl) });
  try {
    const result = await pool.query(
      `INSERT INTO admin_users (name, email, password_hash, totp_secret_encrypted, totp_enabled, role, active)
       VALUES ($1, $2, $3, '', FALSE, 'staff', TRUE)
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         active = TRUE
       RETURNING id, name, email, role, active`,
      [name, email, hashPasswordScrypt(password)]
    );
    const saved = result.rows[0];
    if (!saved) throw new Error('Nenhum registro retornado pelo banco.');
    console.log(`Acesso administrativo salvo: ${saved.email} (${saved.role}).`);
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Falha ao criar o acesso administrativo:', err.message);
  process.exit(1);
});
