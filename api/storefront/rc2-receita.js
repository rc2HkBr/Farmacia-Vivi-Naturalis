import crypto from 'node:crypto';
import {
  acknowledgeRc2Deliveries, importRc2Prescription, listPendingRc2Deliveries, listPrescriptionsForRc2,
} from '../../server/services/prescriptions.js';
import { acknowledgeRc2Payments, listPendingRc2Payments } from '../../server/services/rc2Payments.js';
import { sendJson, methodNotAllowed, readJsonBody } from '../../server/utils/http.js';

/** Só o app RC2 usa esta rota, com o token secreto dele. Sem token configurado, a rota não existe. */
export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return methodNotAllowed(res, ['GET', 'POST']);
  res.setHeader('Cache-Control', 'private, no-store');
  const expected = process.env.RC2_IMPORT_TOKEN || '';
  if (!expected) return sendJson(res, 404, { error: 'Não encontrado.' });
  const given = String(req.headers['x-rc2-token'] || '');
  const supplied = Buffer.from(given);
  const secret = Buffer.from(expected);
  const valid = supplied.length === secret.length && crypto.timingSafeEqual(supplied, secret);
  if (!valid) return sendJson(res, 401, { error: 'Não autorizado.' });
  if (req.method === 'GET') {
    const params = new URL(req.url, 'http://localhost').searchParams;
    const after = Number(params.get('after') || 0);
    if (!Number.isSafeInteger(after) || after < 0) return sendJson(res, 400, { error: 'Cursor inválido.' });
    if (params.get('delivery') === 'payments') {
      try {
        return sendJson(res, 200, { delivery: 'payments', payments: await listPendingRc2Payments() });
      } catch {
        return sendJson(res, 503, { error: 'Pagamentos indisponíveis no momento.' });
      }
    }
    try {
      if (params.get('delivery') === 'ack') {
        return sendJson(res, 200, { delivery: 'ack', prescriptions: await listPendingRc2Deliveries() });
      }
      return sendJson(res, 200, { prescriptions: await listPrescriptionsForRc2(after) });
    } catch {
      return sendJson(res, 503, { error: 'Receitas indisponíveis no momento.' });
    }
  }
  try {
    const body = readJsonBody(req);
    if (body.action === 'acknowledge') {
      await acknowledgeRc2Deliveries(body.ids);
      return sendJson(res, 200, { ok: true });
    }
    if (body.action === 'acknowledge_payments') {
      await acknowledgeRc2Payments(body.ids);
      return sendJson(res, 200, { ok: true });
    }
    const result = await importRc2Prescription(body);
    return sendJson(res, 201, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }
}
