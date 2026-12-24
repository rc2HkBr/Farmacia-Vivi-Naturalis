import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { resetLocalStore } from '../server/db/client.js';
import { createOrderAndPayment } from '../server/services/orders.js';
import {
  trackPublicOrder,
  createReturnRequest,
  submitVerifiedBuyerReview,
  createLgpdRequest,
} from '../server/services/postSale.js';
import { generateSitemapXml } from '../api/seo/sitemap.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

test('Etapa 6 — Rastreio exige verificação de CPF/e-mail e retorna timeline completa', async () => {
  const store = resetLocalStore();
  const order = await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Fernanda Unaí', cpf: '52998224725', email: 'fernanda@example.com', phone: '38999994444' },
    shipping: { cep: '38610-000', street: 'Rua X', number: '12', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 1 },
  });

  await assert.rejects(
    () => trackPublicOrder({ orderNumber: order.order_number, verification: 'errado@example.com' }),
    /não encontrado/i
  );

  const tracked = await trackPublicOrder({ orderNumber: order.order_number, verification: '52998224725' });
  assert.equal(tracked.order_number, order.order_number);
  assert.equal(tracked.timeline.length, 7);
  assert.equal(tracked.can_review, false);

  // Marca pedido como entregue e testa avaliação verificada
  store.orders[0].order_status = 'entregue';
  const trackedDelivered = await trackPublicOrder({ orderNumber: order.order_number, verification: 'fernanda@example.com' });
  assert.equal(trackedDelivered.can_review, true);

  const rev = await submitVerifiedBuyerReview({
    orderNumber: order.order_number,
    verification: '52998224725',
    productId: 1,
    rating: 5,
    title: 'Perfeita',
    comment: 'Tecido ótimo e entrega rápida em Unaí.',
  });
  assert.equal(rev.verified_purchase, true);
});

test('Etapa 6 — Troca/Devolução valida pedido pago, upload de foto e gera protocolo', async () => {
  resetLocalStore();
  const order = await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Marcos Silva', cpf: '52998224725', email: 'marcos@example.com', phone: '38999995555' },
    shipping: { cep: '38610-000', street: 'Rua Y', number: '88', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 1 },
  });

  const samplePngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const ret = await createReturnRequest({
    orderNumber: order.order_number,
    cpf: '52998224725',
    requestType: 'troca_tamanho_cor',
    reason: 'Gostaria de trocar o tamanho P pelo M.',
    photos: [{ filename: 'etiqueta.png', mime_type: 'image/png', data_base64: samplePngBase64 }],
  });

  assert.match(ret.protocol_number, /^TRK-/);
  assert.equal(ret.photo_urls.length, 1);
});

test('Etapa 6 — Solicitação LGPD de revogação desativa marketing_opt_in imediatamente', async () => {
  const store = resetLocalStore();
  await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Julia', cpf: '52998224725', email: 'julia@example.com', phone: '38999996666', marketing_opt_in: true },
    shipping: { cep: '38610-000', street: 'Rua Z', number: '5', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'pix' },
  });

  assert.equal(store.orders[0].marketing_opt_in, true);
  const req = await createLgpdRequest({ email: 'julia@example.com', requestType: 'revogacao_marketing' });
  assert.match(req.protocol_number, /^LGPD-/);
  assert.equal(req.status, 'concluida');
  assert.equal(store.orders[0].marketing_opt_in, false);
});

test('Etapa 6 — Sitemap XML, PWA manifest, sw.js e offline.html existem e são válidos', async () => {
  resetLocalStore();
  const xml = await generateSitemapXml('https://vivinaturalisunai.com');
  assert.match(xml, /https:\/\/vivinaturalisunai\.com\/produto\/shake-morosil/);
  assert.match(xml, /https:\/\/vivinaturalisunai\.com\/enviar-receita/);

  // O manifest é um modelo: o plugin white-label troca %BRAND_*% pela marca ativa.
  const { applyPlaceholders } = await import('../clients/vitePlugin.js');
  const { brand } = await import('../server/config/brand.js');
  const manifestTemplate = fs.readFileSync(path.resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(applyPlaceholders(manifestTemplate, brand));
  assert.equal(manifest.name, 'Vivi Naturalis');
  assert.equal(manifest.short_name, 'Vivi Naturalis');
  assert.equal(manifest.theme_color, brand.colors.brand);
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/sw.js')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/offline.html')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/robots.txt')));
});
