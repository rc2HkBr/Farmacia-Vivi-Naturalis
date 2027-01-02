export const PHOTO_VIEWS = ['frente', 'costas', 'detalhe'];

/**
 * Lê o nome do arquivo no padrão `<SKU>_<vista>.<ext>`.
 *   CS-CAM-BOX-TER-P_frente.webp  -> { sku: 'CS-CAM-BOX-TER-P', view: 'frente' }
 *   CS-CAM-BOX-TER-P.webp         -> { sku: 'CS-CAM-BOX-TER-P', view: 'frente' }
 * Retorna null se não houver SKU identificável.
 */
export function parsePhotoFilename(filename) {
  const base = String(filename || '')
    .replace(/^.*[\\/]/, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .trim();
  if (!base) return null;

  const idx = base.lastIndexOf('_');
  const maybeView = idx > 0 ? base.slice(idx + 1).toLowerCase() : '';
  let sku = base;
  let view = 'frente';
  if (PHOTO_VIEWS.includes(maybeView)) {
    sku = base.slice(0, idx);
    view = maybeView;
  }
  sku = sku.trim().toUpperCase();
  if (!sku) return null;
  return { sku, view };
}

// A prévia usa o catálogo já carregado no painel e não envia as imagens.
export function previewProductPhotoBatch(files, products, maxBytes) {
  const bySku = new Map();
  for (const product of products) {
    for (const variant of product.variants || []) {
      bySku.set(String(variant.sku).trim().toUpperCase(), { product, variant });
    }
  }
  const targets = new Set();
  return files.map((file) => {
    const parsed = parsePhotoFilename(file.name);
    const match = parsed && bySku.get(parsed.sku);
    const product = match?.product;
    const target = match && JSON.stringify([product.id, match.variant.color_name, parsed.view]);
    let problem = '';
    if (!/\.(?:jpe?g|png|webp)$/i.test(file.name)) problem = 'Use JPG, PNG ou WebP.';
    else if (file.size <= 0 || file.size > maxBytes) problem = 'Tamanho inválido. Máximo de 4 MB.';
    else if (!product) problem = 'SKU não cadastrado.';
    else if (targets.has(target)) problem = 'Já existe uma foto selecionada para este SKU e vista.';
    if (!problem) targets.add(target);
    return { file, parsed, product, problem };
  });
}
