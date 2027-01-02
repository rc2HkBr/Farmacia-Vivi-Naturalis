import { listPublicProducts } from '../../server/db/catalogRepo.js';
import { sendJson, methodNotAllowed, getQuery } from '../../server/utils/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  try {
    const q = getQuery(req);
    const minPrice = q.min_price ? Number(q.min_price) : undefined;
    const maxPrice = q.max_price ? Number(q.max_price) : undefined;

    const result = await listPublicProducts({
      category: q.categoria || q.category || undefined,
      gender: q.genero || q.gender || undefined,
      size: q.tamanho || q.size || undefined,
      color: q.cor || q.color || undefined,
      stockMode: q.modalidade || q.stock_mode || undefined,
      minPriceCents: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPriceCents: Number.isFinite(maxPrice) ? maxPrice : undefined,
      q: q.q || undefined,
      featured: q.destaque === 'true' ? true : undefined,
      isNew: q.lancamento === 'true' ? true : undefined,
      sort: q.ordenar || q.sort || 'relevancia',
    });

    return sendJson(res, 200, result, {
      'Cache-Control': 'no-cache',
    });
  } catch (err) {
    console.error('[api/storefront/products]', err);
    return sendJson(res, 500, { error: 'Erro ao consultar produtos.' });
  }
}
