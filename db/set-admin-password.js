/**
 * Define (ou troca) a senha do administrador. Rode no seu terminal, nunca no chat:
 *
 *   NEW_ADMIN_PASSWORD='sua-senha-forte' npx vercel env run --environment production -- node db/set-admin-password.js
 *
 * Opcional: ADMIN_EMAIL (padrão: admin@<domínio do cliente>). Mínimo de 12 caracteres.
 */
import pg from 'pg';
import { resolveDbSsl } from '../server/db/ssl.js';
import { hashPasswordScrypt } from '../server/services/adminAuth.js';
import { brand } from '../server/config/brand.js';

const { Pool } = pg;

export function validateNewPassword(password) {
  const value = String(password || '');
  if (value.length < 12) return 'A senha precisa ter pelo menos 12 caracteres.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Use letras e números na senha.';
  return '';
}

async function run() {
  const databaseUrl = process.env.DATABASE_URL;
  const password = process.env.NEW_ADMIN_PASSWORD || '';
  const email = (process.env.ADMIN_EMAIL || `admin@${brand.domain}`).trim().toLowerCase();

  if (!databaseUrl) {
    console.error('Erro: DATABASE_URL não disponível.');
    process.exit(1);
  }
  const problem = validateNewPassword(password);
  if (problem) {
    console.error(`Erro: ${problem}`);
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl, ssl: resolveDbSsl(databaseUrl) });
  try {
    const result = await pool.query(
      'UPDATE admin_users SET password_hash = $1 WHERE LOWER(email) = $2 AND active = TRUE RETURNING id, email',
      [hashPasswordScrypt(password), email]
    );
    if (!result.rows.length) {
      console.error(`Nenhum admin ativo com o e-mail ${email}. Nada foi alterado.`);
      process.exit(1);
    }
    console.log(`Senha do admin atualizada para ${result.rows[0].email}.`);
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().catch((err) => {
    console.error('Falha ao definir a senha:', err.message);
    process.exit(1);
  });
}
