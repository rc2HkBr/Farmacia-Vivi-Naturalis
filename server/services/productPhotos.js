import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';

import { parsePhotoFilename } from '../utils/productPhotoNames.js';
export { PHOTO_VIEWS, parsePhotoFilename } from '../utils/productPhotoNames.js';

async function findVariantBySku(sku) {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    for (const product of store.products || []) {
      const variant = (product.variants || []).find((v) => String(v.sku).toUpperCase() === sku);
      if (variant) return { product_id: product.id, color_name: variant.color_name, name: product.name, slug: product.slug };
    }
    return null;
  }
  const rows = await query(
    `SELECT pv.product_id, pv.color_name, p.name, p.slug
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     WHERE UPPER(pv.sku) = $1
     LIMIT 1`,
    [sku]
  );
  return rows[0] || null;
}

async function upsertImage({ productId, colorName, view, url, altText }) {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    if (!store.product_images) store.product_images = [];
    const existing = store.product_images.find(
      (img) => img.product_id === productId && img.color_name === colorName && img.view_type === view
    );
    if (existing) {
      Object.assign(existing, { url_thumb: url, url_card: url, url_full: url, alt_text: altText });
      return 'updated';
    }
    const nextOrder = store.product_images.filter((i) => i.product_id === productId).length + 1;
    store.product_images.push({
      id: store.product_images.length + 1,
      product_id: productId,
      color_name: colorName,
      view_type: view,
      url_thumb: url,
      url_card: url,
      url_full: url,
      alt_text: altText,
      sort_order: nextOrder,
    });
    return 'created';
  }

  const updated = await query(
    `UPDATE product_images SET url_thumb = $1, url_card = $1, url_full = $1, alt_text = $2
     WHERE product_id = $3 AND color_name = $4 AND view_type = $5
     RETURNING id`,
    [url, altText, productId, colorName, view]
  );
  if (updated.length) return 'updated';

  await query(
    `INSERT INTO product_images (product_id, color_name, view_type, url_thumb, url_card, url_full, alt_text, sort_order)
     VALUES ($1, $2, $3, $4, $4, $4, $5,
       (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM product_images WHERE product_id = $1))`,
    [productId, colorName, view, url, altText]
  );
  return 'created';
}

/**
 * Vincula fotos já enviadas (URLs) aos produtos pelo SKU do arquivo.
 * items: [{ filename, url }]
 * Retorna um relatório por arquivo, sem interromper o lote por causa de um erro.
 */
export async function attachPhotosBySku(items = []) {
  const report = [];
  for (const item of items) {
    const parsed = parsePhotoFilename(item?.filename);
    if (!parsed) {
      report.push({ filename: item?.filename || '', status: 'erro', message: 'Nome de arquivo sem SKU.' });
      continue;
    }
    if (!item?.url) {
      report.push({ filename: item.filename, status: 'erro', message: 'Foto sem URL de upload.' });
      continue;
    }
    try {
      const variant = await findVariantBySku(parsed.sku);
      if (!variant) {
        report.push({ filename: item.filename, sku: parsed.sku, status: 'sem_sku', message: `SKU ${parsed.sku} não cadastrado.` });
        continue;
      }
      const altText = `${variant.name} — ${parsed.view === 'frente' ? 'vista frontal' : parsed.view === 'costas' ? 'vista traseira' : 'detalhe do produto'}`;
      const result = await upsertImage({
        productId: variant.product_id,
        colorName: variant.color_name,
        view: parsed.view,
        url: item.url,
        altText,
      });
      report.push({
        filename: item.filename,
        sku: parsed.sku,
        product: variant.name,
        view: parsed.view,
        status: result === 'created' ? 'vinculada' : 'substituida',
      });
    } catch (err) {
      report.push({ filename: item.filename, sku: parsed.sku, status: 'erro', message: err.message });
    }
  }
  return report;
}
