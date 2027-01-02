import { authenticateAdminRequest } from '../../server/services/adminAuth.js';
import { getIntegrationStatus, saveIntegrationValues } from '../../server/services/integrationSecrets.js';
import { testMercadoPagoConnection } from '../../server/services/mercadoPago.js';
import { sendJson, methodNotAllowed, getQuery, readJsonBody } from '../../server/utils/http.js';

// Painel de integrações. Nunca devolve chaves em texto: só se estão configuradas e os últimos 4 caracteres.
export default async function handler(req, res) {
  const admin = await authenticateAdminRequest(req);
  if (!admin) return sendJson(res, 401, { error: 'Não autorizado.' });

  try {
    if (req.method === 'GET') {
      const q = getQuery(req);
      return sendJson(res, 200, { provider: q.provider || 'mercadolivre', keys: await getIntegrationStatus(q.provider || 'mercadolivre') });
    }
    if (req.method === 'POST') {
      const body = readJsonBody(req);
      if (body.action === 'test_mercadopago') {
        const result = await testMercadoPagoConnection();
        return sendJson(res, result.ok ? 200 : 400, result);
      }
      const provider = body.provider || 'mercadolivre';
      const changed = await saveIntegrationValues(provider, body.values || {}, admin);
      return sendJson(res, 200, { ok: true, changed, keys: await getIntegrationStatus(provider) });
    }
    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return sendJson(res, err.status || 400, { ok: false, error: err.message });
  }
}
