import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vivi from '../clients/vivinaturalis/brand.js';
import { createCatalog } from '../clients/vivinaturalis/seed.js';
import { applyPlaceholders } from '../clients/vitePlugin.js';
import productOg from '../api/seo/product-og.js';
import { createApp } from '../server/index.js';
import { getLocalStore } from '../server/db/client.js';
import { applyLotesToStore } from '../server/db/localLotes.js';
import { saveAdminProduct, updateAdminSettingsAction } from '../server/services/adminService.js';
import { getPublicSettings, listPublicProducts } from '../server/db/catalogRepo.js';
import { sanitizeProductForPublic } from '../server/utils/formatters.js';
import { buildLoteProduct, importLote, readLotes } from '../db/import-lotes.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dominio-'));
let server;
let port;

test.before(async () => {
  fs.writeFileSync(path.join(tmp, 'index.html'), 'LOJA');
  server = await createApp({ distDir: tmp, publicBaseUrl: 'https://www.loja.test' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

test.after(() => {
  server.close();
  server.closeAllConnections();
  fs.rmSync(tmp, { recursive: true, force: true });
});

// fetch não deixa trocar o cabeçalho Host
function get(host, url) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: url, headers: { host } }, (res) => {
        res.resume();
        resolve({ status: res.statusCode, location: res.headers.location });
      })
      .on('error', reject);
  });
}

test('Domínio — sem www redireciona para o endereço oficial, menos a API', async () => {
  const page = await get('loja.test', '/produto/x?utm=1');
  assert.deepEqual(page, { status: 301, location: 'https://www.loja.test/produto/x?utm=1' });
  assert.equal((await get('www.loja.test', '/')).status, 200);
  assert.equal((await get('loja.test', '/api/health')).status, 200);
  assert.equal((await get('127.0.0.1', '/')).status, 200);
  // Caminho com // não pode virar redirecionamento para outro site
  assert.equal((await get('loja.test', '//evil.test/a')).location, 'https://www.loja.test//evil.test/a');
});

test('Domínio — marca usa o endereço real e o robots.txt aponta o sitemap completo', () => {
  assert.equal(vivi.baseUrl, 'https://www.vivinaturalisunai.com');
  const robots = applyPlaceholders(fs.readFileSync('public/robots.txt', 'utf8'), vivi);
  assert.match(robots, /^Sitemap: https:\/\/www\.vivinaturalisunai\.com\/sitemap\.xml$/m);
});

test('Compartilhamento — foto hospedada fora do site mantém a própria URL', async () => {
  const store = getLocalStore();
  const product = store.products.find((p) => p.active);
  const image = store.product_images.find((i) => i.product_id === product.id);
  const before = image.url_full;
  image.url_full = 'https://fotos.r2.dev/a.webp';
  let html = '';
  const res = { setHeader() {}, end: (body) => { html = body; } };
  await productOg({ method: 'GET', headers: { host: 'loja.test' }, query: { slug: product.slug } }, res);
  image.url_full = before;
  assert.match(html, /property="og:image" content="https:\/\/fotos\.r2\.dev\/a\.webp"/);
});

test('Painel — ativar e desativar produto não exige reenviar o nome', async () => {
  const product = getLocalStore().products[0];
  const { name, active } = product;
  await saveAdminProduct({ id: product.id, active: !active }, { email: 'a@b.c' });
  assert.equal(product.active, !active);
  assert.equal(product.name, name);
  await saveAdminProduct({ id: product.id, active }, { email: 'a@b.c' });
  await assert.rejects(saveAdminProduct({ id: product.id, name: ' ' }, {}), /Nome do produto/);
  await assert.rejects(saveAdminProduct({}, {}), /Nome do produto/);
});

test('Painel — arte em rascunho fica privada até a publicação e pode ser excluída por produto', async () => {
  const store = getLocalStore();
  const previous = store.store_settings.storefront_presentation;
  const product = store.products[0];
  const previousExclusion = product.hide_packaging_art;
  const admin = { email: 'a@b.c' };
  const settings = {
    action: 'update_storefront_presentation',
    packaging_alt: 'Frasco e fechamento.',
    packaging_description: 'Descrição acessível do frasco.',
    anvisa_afe: '  ',
  };
  try {
    store.store_settings.storefront_presentation = {};
    await assert.rejects(updateAdminSettingsAction({ ...settings, packaging_enabled: true }, admin), /Envie a arte/);
    store.store_settings.storefront_presentation = { packaging_image_url: '/uploads/institutional/frasco.webp' };
    await updateAdminSettingsAction(settings, admin);
    assert.equal((await getPublicSettings()).storefront_presentation.packaging_image_url, undefined);

    await updateAdminSettingsAction({ ...settings, packaging_enabled: true }, admin);
    const { storefront_presentation: published } = await getPublicSettings();
    assert.equal(published.packaging_image_url, '/uploads/institutional/frasco.webp');
    assert.equal(published.packaging_alt, settings.packaging_alt);
    assert.equal(published.anvisa_afe, '');

    await saveAdminProduct({ id: product.id, hide_packaging_art: true }, admin);
    await saveAdminProduct({ id: product.id, active: product.active }, admin);
    assert.equal(sanitizeProductForPublic(product).hide_packaging_art, true);
  } finally {
    store.store_settings.storefront_presentation = previous;
    product.hide_packaging_art = previousExclusion;
  }
});

test('Lote — produtos entram ocultos, sem estoque e sem repetir slug', () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-fotos-loja');
  assert.equal(lote.products.length, 96);
  assert.equal(new Set(lote.products.map((p) => p.slug)).size, 96);
  const seed = createCatalog();
  const categories = new Set([...seed.categories, ...lote.categories].map((c) => c.slug));
  const existing = new Set(seed.products.map((p) => p.slug));
  for (const item of lote.products) {
    const p = buildLoteProduct(item, lote);
    assert.equal(p.active, false);
    assert.equal(p.stock_qty, 0);
    assert.ok(p.price_cents > 0, p.slug);
    assert.ok(categories.has(p.category), `${p.slug}: ${p.category}`);
    assert.ok(!existing.has(p.slug), p.slug);
    assert.equal(p.image_url, `/assets/products/${p.slug}.webp`);
  }
});

test('Lote — identidade leva ao banco os mesmos dados da marca', () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-identidade-farmacia');
  assert.equal(lote.settings.cnpj.to, vivi.cnpj);
  assert.equal(lote.settings.pharmacist_name.to, vivi.pharmacist.name);
  assert.equal(lote.settings.pharmacist_crf.to, vivi.pharmacist.crf);
  assert.equal(lote.settings.address.to, vivi.copy.footerAddress);
  assert.equal(lote.settings.local_pickup_address.to, vivi.copy.pickupAddress);
});

test('Lote — só troca o valor provisório, sem passar por cima do painel', async () => {
  const calls = [];
  const tx = async (text, params) => {
    calls.push({ text, params });
    return text.startsWith('UPDATE store_settings') ? [{ id: 1 }] : [];
  };
  const settings = { cnpj: { from: 'provisorio', to: 'real' } };
  assert.deepEqual(await importLote(tx, { id: 't', settings }), { products: 0, descriptions: 0, settings: 1, photos: 0, released: 0, hidden: 0, stocked: 0 });
  const update = calls.find((c) => c.text.startsWith('UPDATE store_settings'));
  assert.match(update.text, /SET cnpj = \$1.* AND cnpj = \$2/s);
  assert.deepEqual(update.params, ['real', 'provisorio']);
  await assert.rejects(importLote(tx, { id: 't', settings: { 'id; DROP': { from: '', to: '' } } }));
});

test('Lote — descreve os 96 produtos do cadastro e preserva edições do painel', async () => {
  const lotes = readLotes('vivinaturalis');
  const source = lotes.find((l) => l.id === '2026-12-fotos-loja');
  const updates = lotes.find((l) => l.id === '2026-12-textos-dos-produtos');
  assert.equal(updates.descriptions.length, 96);
  const expected = new Map(source.products.map((p) => [p.slug, buildLoteProduct(p, source).description]));
  for (const { slug, previous_description, description } of updates.descriptions) {
    assert.equal(previous_description, expected.get(slug), slug);
    assert.notEqual(description, previous_description, slug);
    assert.ok(description.trim(), slug);
    expected.delete(slug);
  }
  assert.equal(expected.size, 0);

  const store = applyLotesToStore({ ...createCatalog(), store_settings: {} }, [source]);
  const [edited, blank] = updates.descriptions.map(({ slug }) => store.products.find((p) => p.slug === slug));
  edited.description = 'Descrição revisada pela farmácia.';
  blank.description = ' \n\t ';
  applyLotesToStore(store, [updates]);
  assert.equal(edited.description, 'Descrição revisada pela farmácia.');
  assert.equal(blank.description, updates.descriptions[1].description);
  for (const { slug, description } of updates.descriptions.slice(1)) {
    assert.equal(store.products.find((p) => p.slug === slug).description, description, slug);
  }

  const calls = [];
  const tx = async (sql, params) => {
    calls.push({ sql, params });
    return sql.startsWith('UPDATE products AS p') ? [{ id: 1 }] : [];
  };
  assert.equal((await importLote(tx, updates)).descriptions, 1);
  const update = calls.find(({ sql }) => sql.startsWith('UPDATE products AS p'));
  assert.match(update.sql, /WHERE p.slug = item.slug\s+AND \(p.description = item.previous_description OR p.description ~/);
  assert.deepEqual(JSON.parse(update.params[0]), updates.descriptions);
});

test('Lote — nomes da referência preservam URLs e incluem os produtos das subcategorias', async () => {
  const store = getLocalStore();
  const previous = { products: store.products, categories: store.categories, product_images: store.product_images, store_settings: store.store_settings };
  const catalog = applyLotesToStore({ ...createCatalog(), store_settings: {} }, readLotes('vivinaturalis'));
  try {
    store.products = catalog.products;
    store.categories = catalog.categories;
    store.product_images = catalog.product_images;
    const { categories, items } = await listPublicProducts({ category: 'suplementos' });
    assert.equal(categories.find((c) => c.slug === 'suplementos').name, 'Bem-estar e Suplementação');
    assert.equal(categories.find((c) => c.slug === 'chas-ervas').parent_slug, 'suplementos');
    assert.ok(items.some((p) => p.category_slug === 'chas-ervas'));
    assert.ok(items.some((p) => p.category_slug === 'suplementos'));
    assert.ok((await listPublicProducts({ category: 'chas-ervas' })).items.every((p) => p.category_slug === 'chas-ervas'));
    assert.equal((await listPublicProducts()).total, 97);
    for (const slug of ['glp-1', 'homem', 'kids']) {
      assert.equal(store.categories.find((c) => c.slug === slug).active, false);
      assert.ok(!categories.some((c) => c.slug === slug));
    }
  } finally {
    Object.assign(store, previous);
  }
});

test('Lote — toda foto de produto está dentro do próprio site', () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-fotos-loja');
  const publicDir = fileURLToPath(new URL('../clients/vivinaturalis/public', import.meta.url));
  for (const item of lote.products) {
    const url = buildLoteProduct(item, lote).image_url;
    assert.ok(fs.existsSync(path.join(publicDir, url)), `sem arquivo: ${url}`);
  }
});

test('Lote — troca só o endereço antigo das fotos', async () => {
  const calls = [];
  const tx = async (text, params) => {
    calls.push({ text, params });
    return text.startsWith('UPDATE product_images') ? [{ id: 1 }, { id: 2 }] : [];
  };
  const photos = { from: 'https://antigo.test', to: '/assets/products' };
  assert.deepEqual(await importLote(tx, { id: 'f', photos }), { products: 0, descriptions: 0, settings: 0, photos: 2, released: 0, hidden: 0, stocked: 0 });
  const update = calls.find((c) => c.text.startsWith('UPDATE product_images'));
  assert.match(update.text, /WHERE starts_with\(url_full, \$1\)/);
  assert.deepEqual(update.params, ['https://antigo.test/', '/assets/products/']);
});

test('Lote — vitrine não publica produto que depende da farmacêutica nem libera estoque', async () => {
  const lotes = readLotes('vivinaturalis');
  const products = lotes.find((l) => l.id === '2026-12-fotos-loja').products;
  const lote = lotes.find((l) => l.id === '2026-12-vitrine-provisoria');
  const released = new Map(lote.release.products.map((r) => [r.sku, r]));
  const hidden = products.filter((p) => !released.has(p.sku));
  assert.equal(released.size, 92);
  assert.ok(products.filter((p) => p.prescription_required).every((p) => hidden.includes(p)));
  assert.ok(hidden.some((p) => p.slug === 'minoxidil-com-biotina-em-capsulas'));
  for (const p of products) if (released.has(p.sku)) assert.equal(released.get(p.sku).from, p.price_cents);

  const calls = [];
  const tx = async (text, params) => {
    calls.push({ text, params });
    return text.includes('UPDATE product_variants') ? [{ product_id: 7 }] : [];
  };
  assert.equal((await importLote(tx, lote)).released, 92);
  assert.ok(calls.every((c) => !/stock_qty|status =/.test(c.text)));
});

test('Produto — só é apresentado como manipulado o que a farmácia manipula', () => {
  const variant = { id: 1, sku: 'X', size: '1', stock_qty: 5, status: 'disponivel', price_cents: 100, stock_mode: 'pronta_entrega_unai' };
  const flag = (p) => sanitizeProductForPublic({ id: 1, name: 'X', slug: 'x', ...p }, [variant], []).is_manipulated;
  assert.equal(flag({ product_kind: 'formula', manipulation_days: 0 }), true);
  assert.equal(flag({ product_kind: 'suplemento', manipulation_days: 1 }), true);
  assert.equal(flag({ product_kind: 'suplemento', manipulation_days: 0 }), false);
  assert.equal(flag({ product_kind: 'industrializado', manipulation_days: 0 }), false);
  assert.equal(flag({}), true);
});

test('Catálogo Vivi — só usa foto que existe, sem render 3D', () => {
  const { products, product_images: images } = createCatalog();
  const publicDir = fileURLToPath(new URL('../clients/vivinaturalis/public', import.meta.url));
  for (const p of products) assert.ok(images.some((i) => i.product_id === p.id), p.slug);
  for (const img of images) {
    assert.doesNotMatch(`${img.view_type} ${img.url_full}`, /render/);
    for (const url of [img.url_thumb, img.url_card, img.url_full]) assert.ok(fs.existsSync(publicDir + url), url);
  }
  assert.equal(vivi.copy.productViewer3d, false);
  // A capa tem a vitrine 3D do Shake Morosil, com o rótulo real e a foto do pote enquanto carrega.
  assert.deepEqual(vivi.copy.showcase3d.map((i) => i.slug), ['shake-morosil']);
  for (const url of [vivi.copy.showcase3d[0].labelTexture, vivi.copy.showcase3d[0].poster]) assert.ok(fs.existsSync(publicDir + url), url);
});

test('Lote — troca de imagem aponta para arquivos do site e cobre todos os renders', () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-fotos-reais');
  const dir = fileURLToPath(new URL('../clients/vivinaturalis/public/assets/products/', import.meta.url));
  for (const { from, to } of lote.images) {
    assert.ok(!fs.existsSync(`${dir}${from}-full.webp`), `${from} ainda está no site`);
    if (to) for (const size of ['thumb', 'card', 'full']) assert.ok(fs.existsSync(`${dir}${to}-${size}.webp`), to);
  }
  assert.equal(lote.images.filter((i) => i.from.endsWith('-render')).length, 23);
});

test('Lote — Shake Morosil e os dois séruns usam a foto só do produto, no banco e no cadastro inicial', () => {
  const ids = ['2026-12-fotos-so-produto', '2026-12-fotos-veneno-de-cobra'];
  const trocas = readLotes('vivinaturalis').filter((l) => ids.includes(l.id)).flatMap((l) => l.images);
  const dir = fileURLToPath(new URL('../clients/vivinaturalis/public/assets/products/', import.meta.url));
  const { products, product_images: images } = createCatalog();
  assert.deepEqual(trocas.map((i) => i.from), ['shake-morosil', 'serum-ghk-cu', 'serum-veneno-de-cobra']);
  for (const { from, to } of trocas) {
    for (const size of ['thumb', 'card', 'full']) assert.ok(fs.existsSync(`${dir}${to}-${size}.webp`), to);
    const { id } = products.find((p) => p.slug === from);
    assert.equal(images.find((i) => i.product_id === id).url_full, `/assets/products/${to}-full.webp`);
  }
});

test('Lote — oculta os produtos de demonstração sem apagar nada', () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-ocultar-demonstracao');
  assert.equal(lote.hide.products.length, 18);
  assert.equal(new Set(lote.hide.products).size, 18);
});

test('Lote — estoque inicial só entra onde ainda está zerado', async () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-estoque-inicial');
  assert.equal(lote.stock.skus.length, 92);
  assert.equal(lote.stock.min, 2);
  const calls = [];
  const tx = async (text, params) => {
    calls.push({ text, params });
    return text.startsWith('UPDATE product_variants') ? [{ id: 1 }] : [];
  };
  const small = { id: 'e', stock: { min: 2, skus: ['VN-001', 'VN-002'] } };
  assert.deepEqual(await importLote(tx, small), { products: 0, descriptions: 0, settings: 0, photos: 0, released: 0, hidden: 0, stocked: 2 });
  const update = calls.find((c) => c.text.startsWith('UPDATE product_variants'));
  assert.match(update.text, /AND stock_qty = 0/);
  assert.deepEqual(update.params, [2, 'VN-001']);
});

test('Lote — retira a categoria sem produtos, no banco e na loja local', async () => {
  const lote = readLotes('vivinaturalis').find((l) => l.id === '2026-12-retirar-melhor-idade');
  const hidden = [];
  const tx = async (sql, params) => {
    if (sql.startsWith('UPDATE categories SET active = FALSE')) hidden.push(params[0]);
    return [];
  };
  await importLote(tx, lote);
  assert.deepEqual(hidden, ['viver-de-melhor-idade']);

  const store = applyLotesToStore({ ...createCatalog(), store_settings: {} }, readLotes('vivinaturalis'));
  assert.equal(store.categories.find((c) => c.slug === 'viver-de-melhor-idade').active, false);
});

test('Loja local — aplica os lotes e mostra só produto com foto real', () => {
  const store = applyLotesToStore({ ...createCatalog(), store_settings: {} }, readLotes('vivinaturalis'));
  const live = store.products.filter((p) => p.active);
  assert.equal(live.length, 97);
  // o lote de estoque vem depois do que cadastra os produtos: nada fica esgotado num banco novo
  assert.deepEqual(live.filter((p) => !p.variants.some((v) => v.stock_qty > 0)).map((p) => p.slug), []);
  assert.equal(new Set(store.products.map((p) => p.id)).size, store.products.length);
  for (const p of live) {
    assert.ok(p.description.trim(), p.slug);
    const images = store.product_images.filter((i) => i.product_id === p.id);
    assert.ok(images.length, p.slug);
    for (const img of images) assert.doesNotMatch(img.url_full, /sem-foto/, p.slug);
  }
  for (const slug of ['morosil', 'metabody', 'imunidade-zinco']) assert.ok(!live.some((p) => p.slug === slug), slug);
});
