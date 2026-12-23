/**
 * Opção `ssl` do driver pg conforme o host do DATABASE_URL.
 *
 * - DATABASE_SSL=disable | require força o comportamento.
 * - localhost e nomes internos do Docker/Coolify (sem ponto, ex.: "db") → sem SSL.
 * - Bancos gerenciados (Neon, Supabase...) → com SSL.
 *
 * Um `?sslmode=` na própria URL tem prioridade: quem o interpreta é o pg.
 */
export function resolveDbSsl(connectionString, env = process.env) {
  const forced = String(env.DATABASE_SSL || '').trim().toLowerCase();
  if (forced === 'disable') return false;
  if (forced === 'require') return { rejectUnauthorized: false };

  let host = '';
  try {
    host = new URL(String(connectionString).trim()).hostname;
  } catch {
    return { rejectUnauthorized: false };
  }
  const isInternal = host === '127.0.0.1' || host === '[::1]' || (host !== '' && !host.includes('.'));
  return isInternal ? false : { rejectUnauthorized: false };
}
