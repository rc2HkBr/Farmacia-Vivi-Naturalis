/**
 * Formatadores e utilitários de domínio (PT-BR, BRL em centavos, normalização).
 */

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// Versão dos arquivos locais em /assets: muda a cada deploy para furar o cache
// "immutable" de 1 ano quando uma imagem é trocada mantendo o mesmo nome.
const ASSET_VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.SOURCE_COMMIT || '').slice(0, 8);

export function versionAssetUrl(url) {
  if (!ASSET_VERSION || typeof url !== 'string' || !url.startsWith('/assets/') || url.includes('?')) return url;
  return `${url}?v=${ASSET_VERSION}`;
}

export function formatCentsToBRL(cents) {
  const numeric = Number.isFinite(Number(cents)) ? Math.round(Number(cents)) : 0;
  return brlFormatter.format(numeric / 100);
}

export function formatDateBR(isoOrDate) {
  if (!isoOrDate) return '';
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeBR(isoOrDate) {
  if (!isoOrDate) return '';
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function slugify(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function onlyDigits(value) {
  return String(value ?? '').replace(/\D+/g, '');
}

export function formatCep(value) {
  const d = onlyDigits(value).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function calculatePriceFromMargin(costCents, marginBps) {
  const cost = Math.max(0, Math.round(Number(costCents) || 0));
  const bps = Math.max(0, Math.round(Number(marginBps) || 0));
  return Math.round(cost * (1 + bps / 10000));
}

export function applyPixDiscount(totalCents, pixDiscountBps = 500) {
  const base = Math.max(0, Math.round(Number(totalCents) || 0));
  const bps = Math.max(0, Math.min(5000, Math.round(Number(pixDiscountBps) || 0)));
  const discountCents = Math.round((base * bps) / 10000);
  return {
    discountCents,
    finalCents: Math.max(0, base - discountCents),
  };
}

/**
 * Converte valor digitado em Reais (ex: "150", "150,50", "R$ 200,00") para centavos inteiros.
 */
export function parseReaisToCents(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 0 ? Math.round(value) : 0;
  }
  const raw = String(value ?? '').replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!raw) return 0;

  let normalized = raw;
  if (raw.includes(',') && raw.includes('.')) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
  } else if (raw.includes(',')) {
    normalized = raw.replace(',', '.');
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

/**
 * Valida pagamento em dinheiro (sem troco ou com valor para troco >= totalCents).
 */
export function buildCashPayment({ needChange = false, changeFor = '' } = {}, totalCents = 0) {
  if (!needChange) {
    return { need_change: false, change_for_cents: 0, change_cents: 0 };
  }
  const changeForCents =
    typeof changeFor === 'number' && Number.isFinite(changeFor)
      ? Math.round(changeFor)
      : parseReaisToCents(changeFor);
  if (changeForCents <= 0 || changeForCents < Number(totalCents || 0)) {
    throw new Error('O valor para troco deve ser maior ou igual ao total do pedido.');
  }
  return {
    need_change: true,
    change_for_cents: changeForCents,
    change_cents: changeForCents - Number(totalCents || 0),
  };
}

export function formatCashLine(cash) {
  if (!cash) return '';
  if (!cash.need_change) return 'Sem necessidade de troco';
  return `Troco para ${formatCentsToBRL(cash.change_for_cents)} (troco: ${formatCentsToBRL(cash.change_cents)})`;
}

/**
 * Regra comercial "Kit 3 Camisetas Essenciais por R$ 219,00":
 * Cada trio de camisetas elegíveis (categoria camisetas) tem preço fechado de R$ 219,00 (21900 centavos).
 */
/**
 * Protocolo de desconto da loja: a cada 3 fórmulas diferentes na sacola, aplica 10% de
 * desconto sobre a soma das 3 fórmulas de menor valor do grupo.
 * O cálculo é sempre refeito no servidor a partir dos preços do catálogo —
 * nunca confia no total enviado pelo navegador.
 */
export function calculateKitDiscountCents(items = []) {
  const byProduct = new Map();
  for (const item of items) {
    const isFormula =
      item.product_kind === 'formula' ||
      item.category_slug === 'protocolos' ||
      item.product_kind === 'dermocosmetico' ||
      item.product_kind === 'floral' ||
      item.product_kind === 'homeopatia';
    if (!isFormula) continue;
    const pid = Number(item.product_id || item.id || 0);
    if (!pid) continue;
    const price = Number(item.price_cents || 0);
    if (price <= 0) continue;
    if (!byProduct.has(pid) || price < byProduct.get(pid)) byProduct.set(pid, price);
  }

  const prices = [...byProduct.values()].sort((a, b) => a - b);
  const setsCount = Math.floor(prices.length / 3);
  if (setsCount <= 0) return { setsCount: 0, kitDiscountCents: 0 };

  let kitDiscountCents = 0;
  for (let s = 0; s < setsCount; s++) {
    const trioSum = prices[s * 3] + prices[s * 3 + 1] + prices[s * 3 + 2];
    kitDiscountCents += Math.round(trioSum * 0.1);
  }

  return { setsCount, kitDiscountCents };
}

/**
 * Converte um produto + variações para a visão pública, removendo estritamente
 * qualquer dado sensível de custo, margem ou código interno de fornecedor.
 */
export function sanitizeProductForPublic(product, variants = [], images = []) {
  const activeVariants = variants.filter((v) => v.active !== false);
  const availableVariants = activeVariants.filter(
    (v) => v.status === 'disponivel' && Number(v.stock_qty) > 0
  );

  const prices = activeVariants.map((v) => Number(v.price_cents)).filter((p) => p > 0);
  const minPriceCents = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPriceCents = prices.length > 0 ? Math.max(...prices) : 0;
  const compareAtPriceCents = Number(product.compare_at_price_cents || 0) > minPriceCents
    ? Number(product.compare_at_price_cents)
    : 0;

  const hasUnaiStock = availableVariants.some((v) => v.stock_mode === 'pronta_entrega_unai');
  const hasDropshipping = activeVariants.some((v) => v.stock_mode === 'dropshipping');
  const shortDescription = product.short_description?.trim() || '';
  const description = product.description?.trim() || shortDescription ||
    `${product.name} está no catálogo da farmácia. Nossa equipe pode informar os detalhes deste produto.`;

  const colorsMap = new Map();
  const sizesSet = new Set();

  for (const v of activeVariants) {
    if (!colorsMap.has(v.color_name)) {
      colorsMap.set(v.color_name, {
        name: v.color_name,
        hex: v.color_hex,
      });
    }
    sizesSet.add(v.size);
  }

  return {
    id: product.id,
    category_id: product.category_id,
    category_slug: product.category_slug,
    category_name: product.category_name,
    name: product.name,
    slug: product.slug,
    description,
    short_description: shortDescription,
    gender: product.gender,
    tags: Array.isArray(product.tags) ? product.tags : [],
    fabric_composition: product.active_ingredients || product.fabric_composition,
    care_instructions: product.posology || product.care_instructions,
    size_chart: Array.isArray(product.size_chart) ? product.size_chart : [],
    active_ingredients: product.active_ingredients || product.fabric_composition || '',
    pharmaceutical_form: product.pharmaceutical_form || '',
    dosage: product.dosage || '',
    posology: product.posology || product.care_instructions || '',
    contraindications: product.contraindications || '',
    manipulation_days: Number(product.manipulation_days || 0),
    prescription_required: Boolean(product.prescription_required),
    hide_packaging_art: Boolean(product.hide_packaging_art),
    product_kind: product.product_kind || 'formula',
    // Produto de revenda não pode ser anunciado como manipulado pela farmácia.
    is_manipulated:
      (product.product_kind || 'formula') === 'formula' || Number(product.manipulation_days || 0) > 0,
    ean: product.ean || '',
    regulatory_note:
      product.regulatory_note || 'Produto manipulado. Uso sob orientação de profissional habilitado.',
    benefits: Array.isArray(product.benefits) ? product.benefits : [],
    pharmacist_name: product.pharmacist_name || '',
    pharmacist_crf: product.pharmacist_crf || '',
    weight_grams: product.weight_grams,
    dimensions_cm: {
      height: product.height_cm,
      width: product.width_cm,
      length: product.length_cm,
    },
    default_stock_mode: product.default_stock_mode,
    has_unai_ready: hasUnaiStock,
    has_dropshipping: hasDropshipping,
    featured: Boolean(product.featured),
    is_new: Boolean(product.is_new),
    sales_count: Number(product.sales_count || 0),
    min_price_cents: minPriceCents,
    max_price_cents: maxPriceCents,
    compare_at_price_cents: compareAtPriceCents,
    in_stock: availableVariants.length > 0,
    colors: Array.from(colorsMap.values()),
    sizes: Array.from(sizesSet),
    images: [...images]
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
      .map((img) => ({
        id: img.id,
        color_name: img.color_name,
        view_type: img.view_type,
        url_thumb: versionAssetUrl(img.url_thumb),
        url_card: versionAssetUrl(img.url_card),
        url_full: versionAssetUrl(img.url_full),
        alt_text: img.alt_text,
      })),
    variants: activeVariants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color_name: v.color_name,
      color_hex: v.color_hex,
      size: v.size,
      stock_mode: v.stock_mode,
      stock_qty: Number(v.stock_qty),
      status: Number(v.stock_qty) <= 0 && v.status === 'disponivel' ? 'esgotado' : v.status,
      price_cents: Number(v.price_cents),
      ean: v.ean || '',
      lead_time_min_days: Number(v.lead_time_min_days),
      lead_time_max_days: Number(v.lead_time_max_days),
    })),
  };
}
