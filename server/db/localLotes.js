/**
 * Aplica os lotes do cliente ao cadastro em memória da loja local, com as mesmas
 * regras de db/import-lotes.js. Assim `npm run dev` mostra o catálogo do site no ar
 * (produtos de verdade à venda, demonstração oculta). Só desenvolvimento: em
 * produção quem vale é o banco.
 */
import { buildLoteProduct } from '../../db/import-lotes.js';

const asset = (name, size) => `/assets/products/${name}-${size}.webp`;
const nextId = (rows) => rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;

export function applyLotesToStore(store, lotes) {
  const bySku = (sku) => {
    for (const product of store.products) {
      const variant = product.variants.find((v) => v.sku === sku);
      if (variant) return { product, variant };
    }
    return null;
  };

  for (const lote of lotes) {
    for (const c of lote.categories ?? []) {
      if (store.categories.some((x) => x.slug === c.slug)) continue;
      store.categories.push({ id: nextId(store.categories), ...c, active: false });
    }

    for (const { slug, name, sort_order, parent_slug = null } of lote.category_updates ?? []) {
      const category = store.categories.find((item) => item.slug === slug);
      if (category) Object.assign(category, { name: name ?? category.name, sort_order, parent_slug });
    }

    for (const item of lote.products ?? []) {
      if (store.products.some((x) => x.slug === item.slug)) continue;
      const p = buildLoteProduct(item, lote);
      const category = store.categories.find((c) => c.slug === p.category);
      if (!category) throw new Error(`Categoria ${p.category} não encontrada (${p.slug}).`);
      const id = nextId(store.products);
      store.products.push({
        id, category_id: category.id, supplier_id: null, name: p.name, slug: p.slug,
        description: p.description, short_description: p.size, gender: 'unissex', tags: [],
        fabric_composition: p.composition, active_ingredients: p.composition,
        care_instructions: p.usage, posology: p.usage, contraindications: '', dosage: '', pharmaceutical_form: '',
        size_chart: [], weight_grams: 300, height_cm: 12, width_cm: 10, length_cm: 10,
        pricing_mode: 'fixed', margin_bps: 0, compare_at_price_cents: 0, default_stock_mode: 'pronta_entrega_unai',
        product_kind: p.kind, prescription_required: p.prescription_required, manipulation_days: 0,
        ean: '', regulatory_note: p.regulatory_note, benefits: [],
        active: false, featured: false, is_new: false, sales_count: 0,
        variants: [{
          id: nextId(store.products.flatMap((x) => x.variants)), sku: p.sku, supplier_sku: '',
          color_name: 'Unidade', color_hex: '#2F5D46', size: p.size, stock_mode: 'pronta_entrega_unai',
          stock_qty: 0, status: 'esgotado', cost_cents: 0, price_cents: p.price_cents,
          lead_time_min_days: 0, lead_time_max_days: 1, ean: '', active: true,
        }],
      });
      store.product_images.push({
        id: nextId(store.product_images), product_id: id, color_name: 'Unidade', view_type: 'frente',
        url_thumb: p.image_url, url_card: p.image_url, url_full: p.image_url, alt_text: p.name, sort_order: 1,
      });
    }

    for (const { slug, previous_description, description } of lote.descriptions ?? []) {
      const product = store.products.find((p) => p.slug === slug);
      if (product && (!product.description?.trim() || product.description === previous_description)) {
        product.description = description;
      }
    }

    for (const [column, { from, to }] of Object.entries(lote.settings ?? {})) {
      if (store.store_settings[column] === from) store.store_settings[column] = to;
    }

    if (lote.photos) {
      const swap = (url) => url.replace(`${lote.photos.from}/`, `${lote.photos.to}/`);
      for (const img of store.product_images) {
        Object.assign(img, { url_thumb: swap(img.url_thumb), url_card: swap(img.url_card), url_full: swap(img.url_full) });
      }
    }

    for (const { from, to, view_type: view } of lote.images ?? []) {
      if (!to) {
        store.product_images = store.product_images.filter((img) => img.url_full !== asset(from, 'full'));
        continue;
      }
      for (const img of store.product_images.filter((x) => x.url_full === asset(from, 'full'))) {
        Object.assign(img, {
          url_thumb: asset(to, 'thumb'), url_card: asset(to, 'card'), url_full: asset(to, 'full'),
          view_type: view ?? img.view_type,
        });
      }
    }

    for (const { sku, from, to } of lote.release?.products ?? []) {
      const found = bySku(sku);
      if (!found || found.product.active || found.variant.price_cents !== from) continue;
      found.variant.price_cents = to;
      found.product.active = true;
    }
    for (const category of store.categories) {
      if (lote.release?.categories?.includes(category.slug)) category.active = true;
      if (lote.hide?.categories?.includes(category.slug)) category.active = false;
    }
    for (const product of store.products) {
      if (lote.hide?.products?.includes(product.slug)) product.active = false;
    }
    for (const sku of lote.stock?.skus ?? []) {
      const variant = bySku(sku)?.variant;
      if (variant?.stock_qty === 0) Object.assign(variant, { stock_qty: Number(lote.stock.min), status: 'disponivel' });
    }
  }
  return store;
}
