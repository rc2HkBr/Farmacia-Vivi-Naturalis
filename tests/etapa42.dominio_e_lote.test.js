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
import { saveAdminProduct } from '../server/services/adminService.js';
import { buildLoteProduct, readLotes } from '../db/import-lotes.js';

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

test('Lote — produtos entram ocultos, sem estoque e sem repetir slug', () => {
  const [lote] = readLotes('vivinaturalis');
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
    assert.match(p.image_url, /^https:\/\/pub-[a-z0-9]+\.r2\.dev\/[a-z0-9-]+\.webp$/);
  }
});
