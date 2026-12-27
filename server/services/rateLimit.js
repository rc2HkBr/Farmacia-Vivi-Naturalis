import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { getClientIp } from '../utils/clientIp.js';

export { getClientIp };

/**
 * Rate limiter distribuído (Postgres / Upstash / Memória em dev).
 * Retorna { allowed, remaining, resetAt }.
 */
export async function checkRateLimit({ key, limit = 10, windowSeconds = 60 }) {
  const now = Date.now();
  const nextReset = new Date(now + windowSeconds * 1000);

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', `rl:${key}`],
          ['EXPIRE', `rl:${key}`, String(windowSeconds), 'NX'],
        ]),
      });
      if (res.ok) {
        const out = await res.json();
        const hits = Number(out?.[0]?.result || 1);
        return {
          allowed: hits <= limit,
          remaining: Math.max(0, limit - hits),
          resetAt: nextReset.toISOString(),
        };
      }
    } catch {
      // fallback para Postgres / local
    }
  }

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    if (!store.rate_limits) store.rate_limits = new Map();
    const entry = store.rate_limits.get(key);
    if (!entry || entry.windowResetMs <= now) {
      store.rate_limits.set(key, { hits: 1, windowResetMs: now + windowSeconds * 1000 });
      return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: nextReset.toISOString() };
    }
    entry.hits += 1;
    return {
      allowed: entry.hits <= limit,
      remaining: Math.max(0, limit - entry.hits),
      resetAt: new Date(entry.windowResetMs).toISOString(),
    };
  }

  const rows = await query(
    `INSERT INTO rate_limits (key, hits, window_reset_at)
     VALUES ($1, 1, $2)
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN rate_limits.window_reset_at <= NOW() THEN 1 ELSE rate_limits.hits + 1 END,
       window_reset_at = CASE WHEN rate_limits.window_reset_at <= NOW() THEN $2 ELSE rate_limits.window_reset_at END
     RETURNING hits, window_reset_at`,
    [key, nextReset.toISOString()]
  );

  const hits = Number(rows[0]?.hits || 1);
  return {
    allowed: hits <= limit,
    remaining: Math.max(0, limit - hits),
    resetAt: rows[0]?.window_reset_at || nextReset.toISOString(),
  };
}
