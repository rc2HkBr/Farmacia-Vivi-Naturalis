import crypto from 'node:crypto';
import { importRc2Prescription } from '../../server/services/prescriptions.js';
import { sendJson, methodNotAllowed, readJsonBody } from '../../server/utils/http.js';

/** Só o app RC2 usa esta rota, com o token secreto dele. Sem token configurado, a rota não existe. */
export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const expected = process.env.RC2_IMPORT_TOKEN || '';
  if (!expected) return sendJson(res, 404, { error: 'Não encontrado.' });
  const given = String(req.headers['x-rc2-token'] || '');
  const valid = given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!valid) return sendJson(res, 401, { error: 'Não autorizado.' });
  try {
    const result = await importRc2Prescription(readJsonBody(req));
    return sendJson(res, 201, { ok: true, ...result });
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }
}
