import crypto from 'node:crypto';
import { importRc2Prescription, listPrescriptionsForRc2 } from '../../server/services/prescriptions.js';
import { sendJson, methodNotAllowed, readJsonBody } from '../../server/utils/http.js';

/** Só o app RC2 usa esta rota, com o token secreto dele. Sem token configurado, a rota não existe. */
export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return methodNotAllowed(res, ['GET', 'POST']);
  const expected = process.env.RC2_IMPORT_TOKEN || '';
  if (!expected) return sendJson(res, 404, { error: 'Não encontrado.' });
  const given = String(req.headers['x-rc2-token'] || '');
  const supplied = Buffer.from(given);
  const secret = Buffer.from(expected);
  const valid = supplied.length === secret.length && crypto.timingSafeEqual(supplied, secret);
  if (!valid) return sendJson(res, 401, { error: 'Não autorizado.' });
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'private, no-store');
    const after = Number(new URL(req.url, 'http://localhost').searchParams.get('after') || 0);
    if (!Number.isSafeInteger(after) || after < 0) return sendJson(res, 400, { error: 'Cursor inválido.' });
    try {
      return sendJson(res, 200, { prescriptions: await listPrescriptionsForRc2(after) });
    } catch {
      return sendJson(res, 503, { error: 'Receitas indisponíveis no momento.' });
    }
  }
  try {
    const result = await importRc2Prescription(readJsonBody(req));
    return sendJson(res, 201, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }
}
