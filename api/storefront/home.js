import { getHomeData } from '../../server/db/catalogRepo.js';
import { sendJson, methodNotAllowed } from '../../server/utils/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  try {
    const data = await getHomeData();
    return sendJson(res, 200, data, {
      'Cache-Control': 'no-cache',
    });
  } catch (err) {
    console.error('[api/storefront/home]', err);
    return sendJson(res, 500, { error: 'Não foi possível carregar os dados da vitrine.' });
  }
}
