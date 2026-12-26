import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import brand from '../clients/vivinaturalis/brand.js';
import { createCatalog } from '../clients/vivinaturalis/seed.js';
import { clients, resolveClientSlug } from '../clients/registry.js';
import { BLOG_POSTS, PHARMACY_VIDEOS, INSTAGRAM_POSTS } from '../src/data/viviContent.js';

test('Vivi Naturalis — cliente registrado com identidade e catálogo', () => {
  assert.equal(brand.slug, 'vivinaturalis');
  assert.equal(brand.name, 'Vivi Naturalis');
  assert.equal(brand.address.city, 'Unaí');
  assert.equal(brand.whatsapp, '5538999678072');
  assert.equal(brand.instagram, '@vivinaturalis_unai');
  assert.equal(brand.colors.brand.toUpperCase(), '#2F6B52');
  assert.ok(clients.vivinaturalis);
  assert.equal(resolveClientSlug({ CLIENT: 'vivinaturalis' }), 'vivinaturalis');

  const catalog = createCatalog();
  assert.ok(catalog.products.length >= 15);
  assert.ok(catalog.categories.some((category) => category.slug === 'manipulacao'));
  assert.ok(catalog.products.some((product) => product.slug === 'morosil'));
  assert.ok(catalog.products.some((product) => product.slug === 'shake-morosil'));
});

test('Vivi Naturalis — vídeos da farmácia e blog prontos', () => {
  assert.ok(PHARMACY_VIDEOS.length >= 3);
  for (const item of PHARMACY_VIDEOS) {
    assert.ok(item.title && item.text && item.duration);
    for (const file of [item.video, item.webm, item.poster].filter(Boolean)) {
      const url = new URL(`../clients/vivinaturalis/public${file}`, import.meta.url);
      assert.ok(existsSync(url), `arquivo não encontrado: ${file}`);
    }
  }
  assert.ok(!brand.nav.some((item) => item.href === '/tv'), 'Vivi TV saiu do menu');
  assert.ok(BLOG_POSTS.length >= 4);
  assert.ok(BLOG_POSTS.every((post) => post.slug && post.title && post.paragraphs.length));
  for (const post of BLOG_POSTS) {
    const url = new URL(`../clients/vivinaturalis/public${post.image}`, import.meta.url);
    assert.ok(existsSync(url), `foto não encontrada: ${post.image}`);
  }
  assert.ok(INSTAGRAM_POSTS.length >= 8);
  assert.ok(INSTAGRAM_POSTS.every((post) => /^[A-Za-z0-9_-]{8,}$/.test(post.code)));
});
