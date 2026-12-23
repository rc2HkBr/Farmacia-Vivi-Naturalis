import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { resolveDbSsl } from '../server/db/ssl.js';

for (const envFile of ['.env', '.env.local']) {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // arquivo opcional
    }
  }
}

async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('Erro: defina DATABASE_URL no ambiente ou arquivo .env antes de rodar db:migrate.');
    process.exit(1);
  }

  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: resolveDbSsl(databaseUrl),
  });
  await client.connect();
  const sql = async (text, params = []) => (await client.query(text, params)).rows;
  // Dois containers subindo juntos não aplicam a mesma migração em paralelo.
  // A trava é liberada quando a conexão fecha.
  await sql("SELECT pg_advisory_lock(hashtext('schema_migrations'))");

  const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort();

  await sql(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const appliedRows = await sql('SELECT version FROM schema_migrations');
  const applied = new Set(appliedRows.map((r) => r.version));

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`- Migração já aplicada: ${file}`);
      continue;
    }

    const fullPath = path.join(migrationsDir, file);
    const sqlText = await fs.readFile(fullPath, 'utf8');
    console.log(`- Aplicando migração: ${file}...`);

    // Remove comentários de linha antes de separar instruções SQL
    const cleanedSql = sqlText
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    const statements = cleanedSql
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Tudo ou nada: uma falha não deixa a migração aplicada pela metade.
    await sql('BEGIN');
    for (const stmt of statements) {
      await sql(stmt);
    }
    await sql('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    await sql('COMMIT');
    console.log(`  OK: ${file}`);
  }

  await client.end();
  console.log('Migrações concluídas com sucesso.');
}

runMigrations().catch((err) => {
  console.error('Falha ao rodar migrações:', err);
  process.exit(1);
});
