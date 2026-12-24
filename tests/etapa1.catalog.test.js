import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  formatCentsToBRL,
  normalizeText,
  calculatePriceFromMargin,
  applyPixDiscount,
  sanitizeProductForPublic,
} from '../server/utils/formatters.js';
import { resetLocalStore } from '../server/db/client.js';
import { getHomeData, listPublicProducts, searchPublicProducts } from '../server/db/catalogRepo.js';

test('Etapa 1 — Seed local possui 23 produtos completos e 16 bairros de Unaí', () => {
  const store = resetLocalStore();
  assert.equal(store.products.length, 23);
  assert.equal(store.unai_neighborhoods.length, 16);

  for (const product of store.products) {
    const imgs = store.product_images.filter((i) => i.product_id === product.id);
    assert.ok(imgs.length >= 1, `Produto ${product.slug} deve ter ao menos 1 imagem`);
    assert.ok(product.weight_grams > 0, `Produto ${product.slug} precisa de peso`);
    assert.ok(product.height_cm > 0 && product.width_cm > 0 && product.length_cm > 0, `Produto ${product.slug} precisa de dimensões`);
    assert.ok(product.active_ingredients.length > 5, `Produto ${product.slug} precisa de ativos`);
    assert.ok(product.variants.length > 0, `Produto ${product.slug} precisa de variações`);
  }
});

test('Etapa 1 — API pública nunca expõe cost_cents, margin_bps ou supplier_sku', async () => {
  resetLocalStore();
  const { items } = await listPublicProducts({});
  assert.equal(items.length, 23);

  for (const product of items) {
    assert.equal('cost_cents' in product, false);
    assert.equal('margin_bps' in product, false);
    for (const variant of product.variants) {
      assert.equal('cost_cents' in variant, false);
      assert.equal('supplier_sku' in variant, false);
      assert.ok(Number.isInteger(variant.price_cents));
    }
  }
});

test('Etapa 1 — Filtros de categoria, modalidade Unaí, apresentação, embalagem e ordenação funcionam', async () => {
  resetLocalStore();

  const unaiOnly = await listPublicProducts({ stockMode: 'pronta_entrega_unai' });
  assert.ok(unaiOnly.items.length >= 12);
  assert.ok(unaiOnly.items.every((p) => p.has_unai_ready));

  const dermos = await listPublicProducts({ category: 'dermocosmeticos', sort: 'menor_preco' });
  assert.equal(dermos.items.length, 5);
  assert.ok(dermos.items[0].min_price_cents <= dermos.items[1].min_price_cents);

  const pote60 = await listPublicProducts({ color: 'pote', size: '60 CÁPSULAS' });
  assert.ok(pote60.items.length >= 1);
});

test('Etapa 1 — Busca instantânea é tolerante a acentos', async () => {
  resetLocalStore();
  const res1 = await searchPublicProducts('termogenico');
  assert.ok(res1.items.some((i) => i.slug.includes('termogenico')));

  const res2 = await searchPublicProducts('hialuronico');
  assert.ok(res2.items.some((i) => i.slug.includes('hialuronico')));
});

test('Etapa 1 — Cálculos monetários em centavos e formatação BRL', () => {
  assert.equal(formatCentsToBRL(11990).replace(/\s/g, ' '), 'R$ 119,90');
  assert.equal(calculatePriceFromMargin(5000, 6000), 8000);
  const pix = applyPixDiscount(20000, 500);
  assert.equal(pix.discountCents, 1000);
  assert.equal(pix.finalCents, 19000);

  const sanitized = sanitizeProductForPublic(
    { id: 1, name: 'Teste', slug: 'teste', weight_grams: 200, height_cm: 3, width_cm: 20, length_cm: 25, margin_bps: 7000 },
    [{ id: 1, sku: 'S1', supplier_sku: 'SUP1', color_name: 'Pote', color_hex: '#2F5D46', size: '60 cápsulas', stock_mode: 'pronta_entrega_unai', stock_qty: 2, status: 'disponivel', cost_cents: 4000, price_cents: 9990, lead_time_min_days: 1, lead_time_max_days: 2 }],
    []
  );
  assert.equal(sanitized.variants[0].supplier_sku, undefined);
  assert.equal(sanitized.variants[0].cost_cents, undefined);
});

test('Etapa 1 — Home retorna seções de Pronta Entrega Unaí, Lançamentos, Destaques e Mais Vendidos', async () => {
  resetLocalStore();
  const home = await getHomeData();
  assert.equal(home.settings.store_name, 'Vivi Naturalis');
  assert.equal(home.categories.length, 11);
  assert.ok(home.sections.unaiReady.length > 0);
  assert.ok(home.sections.launches.length > 0);
  assert.ok(home.sections.featured.length > 0);
  assert.ok(home.sections.bestsellers.length > 0);
});

test('Etapa 1 — Migração SQL 001 existe e usa INTEGER para valores monetários', () => {
  const sqlPath = path.resolve(process.cwd(), 'db/migrations/001_initial_catalog_and_settings.sql');
  const content = fs.readFileSync(sqlPath, 'utf8');
  assert.match(content, /price_cents INTEGER/i);
  assert.match(content, /cost_cents INTEGER/i);
  assert.doesNotMatch(content, /\bFLOAT\b|\bDOUBLE\b/i);
});

test('Etapa 1 — normalizeText remove acentos corretamente', () => {
  assert.equal(normalizeText('Unaí — Farmácia Colatto & Cápsulas'), 'unai — farmacia colatto & capsulas');
});

test('Etapa 1 — Todos os arquivos WebP referenciados no catálogo existem em public/', () => {
  const store = resetLocalStore();
  for (const img of store.product_images) {
    for (const key of ['url_thumb', 'url_card', 'url_full']) {
      const rel = img[key].replace(/^\//, '');
      const candidates = [
        path.resolve(process.cwd(), 'clients/vivinaturalis/public', rel),
        path.resolve(process.cwd(), 'public', rel),
      ];
      assert.ok(candidates.some((f) => fs.existsSync(f)), `Arquivo WebP ausente: ${rel}`);
    }
  }
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'clients/vivinaturalis/public/assets/banners/hero-desktop.webp')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'clients/vivinaturalis/public/assets/banners/hero-mobile.webp')));
});
