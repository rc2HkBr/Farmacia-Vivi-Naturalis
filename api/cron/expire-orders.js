import { expirePendingOrders } from '../../server/services/expiration.js';
import { sendJson, methodNotAllowed } from '../../server/utils/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return methodNotAllowed(res, ['GET', 'POST']);
  }

  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = req.headers?.authorization || '';
    if (auth !== `Bearer ${secret}`) {
      return sendJson(res, 401, { error: 'Não autorizado.' });
    }
  } else if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    return sendJson(res, 401, { error: 'CRON_SECRET obrigatório em produção.' });
  }

  try {
    const result = await expirePendingOrders(new Date());
    return sendJson(res, 200, { ok: true, ...result });
  } catch (err) {
    console.error('[api/cron/expire-orders]', err);
    return sendJson(res, 500, { error: 'Falha no job de expiração.' });
  }
}
