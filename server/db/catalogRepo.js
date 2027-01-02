import { hasDatabaseUrl, query, getLocalStore } from './client.js';
import { calculateKitDiscountCents, normalizeText, sanitizeProductForPublic, versionAssetUrl } from '../utils/formatters.js';
import { brand, brandHelpers, digits } from '../config/brand.js';

function sortProducts(list, sortKey = 'relevancia') {
  const copy = [...list];
  switch (sortKey) {
    case 'menor_preco':
      return copy.sort((a, b) => a.min_price_cents - b.min_price_cents);
    case 'maior_preco':
      return copy.sort((a, b) => b.min_price_cents - a.min_price_cents);
    case 'lancamentos':
      return copy.sort((a, b) => Number(b.is_new) - Number(a.is_new) || b.id - a.id);
    case 'mais_vendidos':
      return copy.sort((a, b) => b.sales_count - a.sales_count || Number(b.featured) - Number(a.featured));
    case 'relevancia':
    default:
      return copy.sort(
        (a, b) =>
          Number(b.has_unai_ready) - Number(a.has_unai_ready) ||
          Number(b.featured) - Number(a.featured) ||
          b.sales_count - a.sales_count
      );
  }
}

function applyCatalogFilters(publicProducts, filters = {}, categorySlugs = new Set()) {
  const {
    category,
    gender,
    size,
    color,
    stockMode,
    minPriceCents,
    maxPriceCents,
    q,
    featured,
    isNew,
    sort = 'relevancia',
  } = filters;

  const normalizedQuery = q ? normalizeText(q) : '';
  const normalizedColor = color ? normalizeText(color) : '';
  const normalizedSize = size ? String(size).trim().toUpperCase() : '';

  const filtered = publicProducts.filter((product) => {
    if (category && !categorySlugs.has(product.category_slug)) return false;
    if (gender && product.gender !== gender && product.gender !== 'unissex') return false;
    if (featured === true && !product.featured) return false;
    if (isNew === true && !product.is_new) return false;

    if (stockMode === 'pronta_entrega_unai') {
      const hasUnai = product.variants.some(
        (v) => v.stock_mode === 'pronta_entrega_unai' && v.status === 'disponivel' && v.stock_qty > 0
      );
      if (!hasUnai) return false;
    } else if (stockMode === 'dropshipping') {
      const hasDrop = product.variants.some((v) => v.stock_mode === 'dropshipping');
      if (!hasDrop) return false;
    }

    if (normalizedSize) {
      const matchesSize = product.variants.some(
        (v) => v.size.toUpperCase() === normalizedSize && v.status === 'disponivel' && v.stock_qty > 0
      );
      if (!matchesSize) return false;
    }

    if (normalizedColor) {
      const matchesColor = product.variants.some(
        (v) => normalizeText(v.color_name) === normalizedColor && v.status === 'disponivel' && v.stock_qty > 0
      );
      if (!matchesColor) return false;
    }

    if (Number.isFinite(minPriceCents) && minPriceCents > 0) {
      if (product.max_price_cents < minPriceCents) return false;
    }

    if (Number.isFinite(maxPriceCents) && maxPriceCents > 0) {
      if (product.min_price_cents > maxPriceCents) return false;
    }

    if (normalizedQuery) {
      const haystack = normalizeText(
        `${product.name} ${product.description} ${product.category_name} ${product.fabric_composition} ${product.tags.join(' ')} ${product.colors.map((c) => c.name).join(' ')}`
      );
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  return sortProducts(filtered, sort);
}

export async function getPublicSettings() {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    return sanitizeSettings(store.store_settings);
  }
  const rows = await query('SELECT * FROM store_settings WHERE id = 1 LIMIT 1');
  if (!rows.length) return sanitizeSettings({});
  return sanitizeSettings(rows[0]);
}

function sanitizeSettings(s) {
  const presentation = s.storefront_presentation || {};
  return {
    store_name: s.store_name || brand.name,
    legal_name: s.legal_name || brand.legalName,
    cnpj: s.cnpj || brand.cnpj,
    city: s.city || brand.address.city,
    state: s.state || brand.address.uf,
    origin_cep: s.origin_cep || digits(brand.address.cep),
    unai_cep_start: s.unai_cep_start || brand.localDelivery.cepStart,
    unai_cep_end: s.unai_cep_end || brand.localDelivery.cepEnd,
    whatsapp: s.whatsapp || brand.whatsapp,
    phone_primary: s.phone_primary || brand.phones[0],
    phone_secondary: s.phone_secondary || brand.phones[1],
    instagram: s.instagram || brand.instagram,
    email: s.email || brand.email,
    address: s.address || brandHelpers.fullAddress,
    support_hours: s.support_hours || brand.hours.full,
    announcement_text: s.announcement_text || '',
    pix_discount_bps: Number(s.pix_discount_bps ?? 0),
    max_installments: Number(s.max_installments ?? 3),
    no_interest_installments: Number(s.no_interest_installments ?? 3),
    min_installment_cents: Number(s.min_installment_cents ?? 3000),
    boleto_enabled: Boolean(s.boleto_enabled ?? true),
    free_shipping_unai_cents: Number(s.free_shipping_unai_cents ?? 15000),
    free_shipping_mg_df_cents: Number(s.free_shipping_mg_df_cents ?? 25000),
    free_shipping_national_cents: Number(s.free_shipping_national_cents ?? 35000),
    local_pickup_enabled: Boolean(s.local_pickup_enabled ?? true),
    local_pickup_address: s.local_pickup_address || brandHelpers.shortAddress,
    local_pickup_hours: s.local_pickup_hours || brand.hours.short,
    pharmacist_name: s.pharmacist_name || brand.pharmacist.name,
    pharmacist_crf: s.pharmacist_crf || brand.pharmacist.crf,
    storefront_presentation: {
      packaging_enabled: presentation.packaging_enabled === true,
      ...(presentation.packaging_enabled === true ? {
        packaging_image_url: presentation.packaging_image_url,
        packaging_alt: presentation.packaging_alt,
        packaging_description: presentation.packaging_description,
      } : {}),
      anvisa_afe: presentation.anvisa_afe || '',
      anvisa_ae: presentation.anvisa_ae || '',
      sanitary_license: presentation.sanitary_license || '',
    },
    anvisa_notice:
      s.anvisa_notice ||
      'Venda sob prescrição de profissional habilitado, podendo este ser o nosso farmacêutico.',
    prescription_validity_days: Number(s.prescription_validity_days ?? 30),
    quote_validity_days: Number(s.quote_validity_days ?? 7),
  };
}

export async function getAllPublicProducts() {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const catById = new Map(store.categories.map((c) => [c.id, c]));
    return store.products
      .filter((p) => p.active !== false)
      .map((p) => {
        const cat = catById.get(p.category_id);
        const imgs = store.product_images.filter((i) => i.product_id === p.id);
        return sanitizeProductForPublic(
          {
            ...p,
            category_slug: cat?.slug || 'catalogo',
            category_name: cat?.name || 'Catálogo',
          },
          p.variants || [],
          imgs
        );
      });
  }

  const productRows = await query(`
    SELECT p.*, c.slug AS category_slug, c.name AS category_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE p.active = TRUE
    ORDER BY p.id ASC
  `);

  if (!productRows.length) return [];

  const productIds = productRows.map((p) => p.id);
  const [variantRows, imageRows] = await Promise.all([
    query(
      `SELECT id, product_id, sku, color_name, color_hex, size, stock_mode, stock_qty, status, price_cents, lead_time_min_days, lead_time_max_days, active
       FROM product_variants
       WHERE product_id = ANY($1) AND active = TRUE
       ORDER BY id ASC`,
      [productIds]
    ),
    query(
      `SELECT id, product_id, color_name, view_type, url_thumb, url_card, url_full, alt_text, sort_order
       FROM product_images
       WHERE product_id = ANY($1)
       ORDER BY sort_order ASC, id ASC`,
      [productIds]
    ),
  ]);

  const variantsByProduct = new Map();
  for (const v of variantRows) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push(v);
  }

  const imagesByProduct = new Map();
  for (const img of imageRows) {
    if (!imagesByProduct.has(img.product_id)) imagesByProduct.set(img.product_id, []);
    imagesByProduct.get(img.product_id).push(img);
  }

  return productRows.map((p) =>
    sanitizeProductForPublic(p, variantsByProduct.get(p.id) || [], imagesByProduct.get(p.id) || [])
  );
}

export async function getHomeData() {
  // Import dinâmico evita ciclo (dutyShifts → adminService → orders → catalogRepo).
  const { getDutyStatus } = await import('../services/dutyShifts.js');
  const [baseSettings, allProducts, duty] = await Promise.all([
    getPublicSettings(),
    getAllPublicProducts(),
    getDutyStatus().catch(() => ({ today: null, active_now: false, next: null })),
  ]);
  const settings = { ...baseSettings, duty };

  let categories;
  let banners;
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    categories = store.categories.filter((c) => c.active).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
    banners = store.banners.filter((b) => b.active).sort((a, b) => a.sort_order - b.sort_order);
  } else {
    [categories, banners] = await Promise.all([
      query('SELECT id, name, slug, description, image_url, sort_order, parent_slug FROM categories WHERE active = TRUE ORDER BY sort_order ASC, id ASC'),
      query('SELECT id, title, subtitle, cta_label, cta_href, image_desktop_url, image_mobile_url FROM banners WHERE active = TRUE ORDER BY sort_order ASC'),
    ]);
  }
  banners = banners.map((b) => ({
    ...b,
    image_desktop_url: versionAssetUrl(b.image_desktop_url),
    image_mobile_url: versionAssetUrl(b.image_mobile_url),
  }));

  const formulas = allProducts.filter((p) => p.product_kind === 'formula');
  const dermocosmetics = allProducts.filter((p) => p.product_kind === 'dermocosmetico');
  const supplements = allProducts.filter((p) => p.product_kind === 'suplemento');
  const unaiReady = formulas.filter((p) => p.has_unai_ready).slice(0, 8);
  const bestsellers = [...formulas]
    .filter((p) => p.sales_count > 0)
    .sort((a, b) => b.sales_count - a.sales_count)
    .slice(0, 4);

  const bestsellerIds = new Set(bestsellers.map((p) => p.id));
  const launches = allProducts
    .filter((p) => p.is_new && !bestsellerIds.has(p.id))
    .slice(0, 4);

  const featured = allProducts.filter((p) => p.featured).slice(0, 4);
  const protocolFormulas = formulas.filter((p) => p.in_stock);
  const orderBumps = dermocosmetics
    .filter((p) => p.in_stock)
    .sort((a, b) => a.min_price_cents - b.min_price_cents)
    .slice(0, 4);
  const careTrio = [
    'serum-vitamina-c',
    'gel-creme-hialuronico',
    'shampoo-antiqueda',
  ]
    .map((slug) => allProducts.find((p) => p.slug === slug))
    .filter(Boolean);

  return {
    settings,
    banners,
    categories,
    totalProducts: allProducts.length,
    sections: {
      unaiReady,
      launches,
      featured,
      bestsellers,
      formulas,
      dermocosmetics,
      supplements,
      protocolFormulas,
      orderBumps,
      careTrio,
      lookItems: careTrio,
    },
  };
}

export async function listPublicProducts(filters = {}) {
  const [allProducts, categories] = await Promise.all([
    getAllPublicProducts(),
    !hasDatabaseUrl()
      ? Promise.resolve(getLocalStore().categories.filter((c) => c.active).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id))
      : query('SELECT id, name, slug, description, sort_order, parent_slug FROM categories WHERE active = TRUE ORDER BY sort_order ASC, id ASC'),
  ]);

  const categoryAvailable = !filters.category || categories.some((category) => category.slug === filters.category);
  const categorySlugs = new Set(categories
    .filter((category) => category.slug === filters.category || category.parent_slug === filters.category)
    .map((category) => category.slug));
  const items = categoryAvailable ? applyCatalogFilters(allProducts, filters, categorySlugs) : [];

  // Opções disponíveis de filtro para a UI
  const facetColorsMap = new Map();
  const facetSizes = new Set();
  for (const p of allProducts) {
    for (const c of p.colors) {
      if (!facetColorsMap.has(c.name)) facetColorsMap.set(c.name, c);
    }
    for (const s of p.sizes) {
      facetSizes.add(s);
    }
  }

  return {
    items,
    total: items.length,
    categories,
    facets: {
      colors: Array.from(facetColorsMap.values()),
      sizes: Array.from(facetSizes),
    },
  };
}

export async function searchPublicProducts(q, limit = 6) {
  const term = normalizeText(q);
  if (!term || term.length < 2) {
    return { items: [] };
  }
  const allProducts = await getAllPublicProducts();
  const matched = applyCatalogFilters(allProducts, { q: term, sort: 'relevancia' }).slice(0, limit);
  return {
    items: matched.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category_name: p.category_name,
      min_price_cents: p.min_price_cents,
      has_unai_ready: p.has_unai_ready,
      is_manipulated: p.is_manipulated,
      thumb_url: p.images[0]?.url_thumb || '',
    })),
  };
}

export async function getProductBySlug(slug) {
  const cleanSlug = String(slug || '').trim();
  if (!cleanSlug) return null;

  const all = await getAllPublicProducts();
  const product = all.find((p) => p.slug === cleanSlug);
  if (!product) return null;

  let reviews = [];
  let questions = [];
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    reviews = (store.product_reviews || [])
      .filter((r) => r.product_id === product.id && r.approved)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    questions = (store.product_questions || [])
      .filter((q) => q.product_id === product.id && q.approved)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  } else {
    [reviews, questions] = await Promise.all([
      query(
        `SELECT id, customer_name, rating, title, comment, verified_purchase, created_at
         FROM product_reviews
         WHERE product_id = $1 AND approved = TRUE
         ORDER BY created_at DESC`,
        [product.id]
      ),
      query(
        `SELECT id, customer_name, question, answer, answered_at, created_at
         FROM product_questions
         WHERE product_id = $1 AND approved = TRUE
         ORDER BY created_at DESC`,
        [product.id]
      ),
    ]);
  }

  const ratingAvg = reviews.length
    ? Number((reviews.reduce((acc, r) => acc + Number(r.rating), 0) / reviews.length).toFixed(1))
    : 0;

  return {
    ...product,
    reviews,
    rating_avg: ratingAvg,
    reviews_count: reviews.length,
    questions,
  };
}

export async function submitProductQuestion({ product_id, customer_name, customer_email, question }) {
  const cleanName = String(customer_name || '').trim();
  const cleanEmail = String(customer_email || '').trim();
  const cleanQuestion = String(question || '').trim();
  if (!product_id || cleanName.length < 2 || cleanQuestion.length < 8) {
    throw new Error('Preencha seu nome e sua dúvida com pelo menos 8 caracteres.');
  }

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = {
      id: (store.product_questions?.length || 0) + 1,
      product_id,
      customer_name: cleanName,
      customer_email: cleanEmail,
      question: cleanQuestion,
      answer: '',
      approved: false,
      answered_at: null,
      created_at: new Date().toISOString(),
    };
    store.product_questions.push(record);
    return record;
  }

  const [row] = await query(
    `INSERT INTO product_questions (product_id, customer_name, customer_email, question, approved)
     VALUES ($1, $2, $3, $4, FALSE)
     RETURNING id, product_id, customer_name, question, created_at`,
    [product_id, cleanName, cleanEmail, cleanQuestion]
  );
  return row;
}

export async function registerStockNotification({ variant_id, contact_type, contact_value }) {
  const type = contact_type === 'email' ? 'email' : 'whatsapp';
  const cleanValue = String(contact_value || '').trim();
  if (!variant_id || cleanValue.length < 5) {
    throw new Error('Informe um WhatsApp ou e-mail válido.');
  }

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = {
      id: (store.stock_notifications?.length || 0) + 1,
      variant_id,
      contact_type: type,
      contact_value: cleanValue,
      notified: false,
      created_at: new Date().toISOString(),
    };
    store.stock_notifications.push(record);
    return record;
  }

  const [row] = await query(
    `INSERT INTO stock_notifications (variant_id, contact_type, contact_value)
     VALUES ($1, $2, $3)
     RETURNING id, variant_id, contact_type, created_at`,
    [variant_id, type, cleanValue]
  );
  return row;
}

export async function validateCartItems(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], issues: [], subtotal_cents: 0, valid: true };
  }

  const allProducts = await getAllPublicProducts();
  const variantMap = new Map();
  for (const p of allProducts) {
    for (const v of p.variants) {
      variantMap.set(Number(v.id), { product: p, variant: v });
    }
  }

  const validated = [];
  const issues = [];
  let subtotalCents = 0;

  for (const raw of rawItems) {
    const vid = Number(raw.variant_id || raw.id);
    const desiredQty = Math.max(1, Math.min(20, Math.round(Number(raw.quantity || 1))));
    const entry = variantMap.get(vid);

    if (!entry) {
      issues.push({ variant_id: vid, reason: 'Variação não encontrada no catálogo.' });
      continue;
    }

    const { product, variant } = entry;
    const isAvailable = variant.status === 'disponivel' && variant.stock_qty > 0;

    if (!isAvailable) {
      issues.push({
        variant_id: vid,
        sku: variant.sku,
        name: `${product.name} (${variant.color_name} / ${variant.size})`,
        reason: 'Produto esgotado no momento.',
      });
      continue;
    }

    const cappedQty = Math.min(desiredQty, variant.stock_qty);
    if (cappedQty < desiredQty) {
      issues.push({
        variant_id: vid,
        sku: variant.sku,
        name: `${product.name} (${variant.color_name} / ${variant.size})`,
        reason: `Quantidade ajustada para o limite em estoque (${cappedQty} un.).`,
      });
    }

    const lineTotal = variant.price_cents * cappedQty;
    subtotalCents += lineTotal;

    validated.push({
      variant_id: variant.id,
      product_id: product.id,
      category_id: product.category_id,
      category_slug: product.category_slug,
      slug: product.slug,
      sku: variant.sku,
      name: product.name,
      color_name: variant.color_name,
      color_hex: variant.color_hex,
      size: variant.size,
      product_kind: product.product_kind,
      prescription_required: Boolean(product.prescription_required),
      manipulation_days: Number(product.manipulation_days || 0),
      stock_mode: variant.stock_mode,
      stock_qty: variant.stock_qty,
      quantity: cappedQty,
      price_cents: variant.price_cents,
      line_total_cents: lineTotal,
      lead_time_min_days: variant.lead_time_min_days,
      lead_time_max_days: variant.lead_time_max_days,
      weight_grams: product.weight_grams,
      height_cm: product.dimensions_cm.height,
      width_cm: product.dimensions_cm.width,
      length_cm: product.dimensions_cm.length,
      thumb_url: product.images[0]?.url_thumb || '',
    });
  }

  const { setsCount, kitDiscountCents } = calculateKitDiscountCents(validated);

  return {
    items: validated,
    issues,
    subtotal_cents: subtotalCents,
    kit_sets_count: setsCount,
    kit_discount_cents: kitDiscountCents,
    valid: issues.length === 0 && validated.length > 0,
  };
}
