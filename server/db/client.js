import pg from 'pg';
import { resolveDbSsl } from './ssl.js';
import { createInitialLocalState } from './localSeedData.js';

const { Pool } = pg;

let cachedPool = null;
let localState = null;

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function isProductionRuntime() {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
}

export function getSql() {
  if (!hasDatabaseUrl()) {
    if (isProductionRuntime()) {
      throw new Error('DATABASE_URL não configurada em ambiente de produção.');
    }
    return null;
  }

  if (!cachedPool) {
    const connectionString = process.env.DATABASE_URL.trim();
    cachedPool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 3),
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      ssl: resolveDbSsl(connectionString),
    });
  }
  return cachedPool;
}

/**
 * Executa uma query SQL parametrizada no Postgres (Supabase).
 * Requer DATABASE_URL configurada.
 */
export async function query(text, params = []) {
  const pool = getSql();
  if (!pool) {
    throw new Error('Banco Postgres indisponível no modo demonstração local.');
  }
  const result = await pool.query(text, params);
  return result.rows;
}

/**
 * Retorna o estado em memória para desenvolvimento local sem DATABASE_URL configurado
 * ou para suítes de testes isolados. Nunca utilizado em produção.
 */
export function getLocalStore() {
  if (isProductionRuntime() && !process.env.ALLOW_LOCAL_STORE_IN_TEST) {
    throw new Error('Modo demonstração em memória não é permitido em produção.');
  }
  if (!localState) {
    localState = createInitialLocalState();
  }
  return localState;
}

export function resetLocalStore(customState = null) {
  localState = customState || createInitialLocalState();
  return localState;
}

/**
 * Executa várias operações em uma única transação. Se qualquer uma falhar,
 * tudo é desfeito (ex.: baixa de estoque e registro da venda).
 * fn recebe um `tx(text, params)` que roda as queries na mesma conexão.
 */
export async function withTransaction(fn) {
  const pool = getSql();
  if (!pool) {
    throw new Error('Transações exigem o banco Postgres.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tx = async (text, params = []) => (await client.query(text, params)).rows;
    const result = await fn(tx);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
