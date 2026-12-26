import test from 'node:test';
import assert from 'node:assert/strict';

import { resetLocalStore } from '../server/db/client.js';
import { getProductBySlug, validateCartItems, registerStockNotification, submitProductQuestion } from '../server/db/catalogRepo.js';
import { calculateShippingQuote, isUnaiCep, inferStateFromCep } from '../server/services/shipping.js';
import { brand } from '../server/config/brand.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

test('Etapa 2 — Detecção de CEP de Unaí-MG vs demais cidades do Brasil', () => {
  assert.equal(isUnaiCep('38610-000'), true);
  assert.equal(isUnaiCep('38629999'), true);
  assert.equal(isUnaiCep('38609999'), false);
  assert.equal(isUnaiCep('70040-010'), false);
  assert.equal(inferStateFromCep('70040010'), 'DF');
  assert.equal(inferStateFromCep('01310100'), 'SP');
});

test('Etapa 2 — Frete em Unaí para pronta entrega oferece Motoboy por bairro, Retirada Grátis e Frete Grátis >= R$199', async () => {
  resetLocalStore();

  const quoteLow = await calculateShippingQuote({
    cep: '38610-000',
    neighborhoodName: 'Divinéia',
    items: [
      {
        variant_id: 101,
        quantity: 1,
        price_cents: 11990,
        weight_grams: 310,
        height_cm: 4,
        width_cm: 24,
        length_cm: 30,
        stock_mode: 'pronta_entrega_unai',
      },
    ],
  });

  assert.equal(quoteLow.is_unai, true);
  const motoboy = quoteLow.options.find((o) => o.code === 'unai_motoboy');
  const retirada = quoteLow.options.find((o) => o.code === 'unai_retirada');
  assert.ok(motoboy);
  assert.equal(motoboy.price_cents, 900);
  assert.ok(retirada);
  assert.equal(retirada.price_cents, 0);

  // Loja sem a promoção (Vivi): acima do mínimo a entrega continua cobrada
  const bigOrder = {
    cep: '38610-000',
    neighborhoodName: 'Divinéia',
    items: [
      {
        variant_id: 101,
        quantity: 2,
        price_cents: 11990,
        weight_grams: 310,
        height_cm: 4,
        width_cm: 24,
        length_cm: 30,
        stock_mode: 'pronta_entrega_unai',
      },
    ],
  };
  const quoteOff = await calculateShippingQuote(bigOrder);
  assert.equal(quoteOff.options.find((o) => o.code === 'unai_motoboy').price_cents, 900);
  assert.equal(quoteOff.free_shipping.qualified, false);

  // Com a promoção ligada, o mesmo pedido ganha motoboy grátis em Unaí
  const before = brand.shipping.freeShipping;
  brand.shipping.freeShipping = true;
  const quoteFree = await calculateShippingQuote(bigOrder);
  brand.shipping.freeShipping = before;

  const motoboyFree = quoteFree.options.find((o) => o.code === 'unai_motoboy');
  assert.equal(motoboyFree.price_cents, 0);
  assert.equal(motoboyFree.free_applied, true);
});

test('Etapa 2 — Frete nacional (São Paulo) oferece Mini Envios (quando compacto), PAC e SEDEX', async () => {
  resetLocalStore();

  const quoteCompact = await calculateShippingQuote({
    cep: '01310-100',
    items: [
      {
        variant_id: 201,
        quantity: 1,
        price_cents: 9990,
        weight_grams: 220,
        height_cm: 3,
        width_cm: 22,
        length_cm: 28,
        stock_mode: 'pronta_entrega_unai',
      },
    ],
  });

  assert.equal(quoteCompact.is_unai, false);
  assert.equal(quoteCompact.uf, 'SP');
  const codes = quoteCompact.options.map((o) => o.code);
  assert.ok(codes.includes('correios_mini'));
  assert.ok(codes.includes('correios_pac'));
  assert.ok(codes.includes('correios_sedex'));
  assert.equal(codes.includes('unai_motoboy'), false);
});

test('Etapa 2 — Carrinho misto (pronta entrega + dropshipping) emite aviso transparente', async () => {
  resetLocalStore();
  const quote = await calculateShippingQuote({
    cep: '38610-000',
    items: [
      { variant_id: 101, quantity: 1, price_cents: 11990, weight_grams: 310, height_cm: 4, width_cm: 24, length_cm: 30, stock_mode: 'pronta_entrega_unai', lead_time_min_days: 0, lead_time_max_days: 1 },
      { variant_id: 401, quantity: 1, price_cents: 24990, weight_grams: 540, height_cm: 7, width_cm: 28, length_cm: 35, stock_mode: 'dropshipping', lead_time_min_days: 2, lead_time_max_days: 4 },
    ],
  });
  assert.equal(quote.is_mixed_cart, true);
  assert.ok(quote.mixed_cart_notice);
});

test('Etapa 2 — Validação da sacola bloqueia variação esgotada e limita ao estoque real', async () => {
  const store = resetLocalStore();
  store.products[0].variants[1].stock_qty = 0;
  store.products[0].variants[1].status = 'esgotado';
  const validation = await validateCartItems([
    { variant_id: 102, quantity: 1 }, // 120 cápsulas esgotada (stock_qty = 0)
    { variant_id: 101, quantity: 99 }, // 60 cápsulas tem 18 unidades
  ]);

  assert.equal(validation.valid, false);
  assert.equal(validation.items.length, 1);
  assert.equal(validation.items[0].quantity, 18);
  assert.equal(validation.issues.length, 2);
});

test('Etapa 2 — Produto por slug inclui avaliações, Q&A e cadastro de Avise-me', async () => {
  resetLocalStore();
  const product = await getProductBySlug('metabolismo-ativo');
  assert.ok(product);
  assert.ok(Array.isArray(product.reviews));
  assert.ok(Array.isArray(product.questions));

  const notify = await registerStockNotification({
    variant_id: 102,
    contact_type: 'whatsapp',
    contact_value: '38998269950',
  });
  assert.equal(notify.variant_id, 102);

  const q = await submitProductQuestion({
    product_id: product.id,
    customer_name: 'Ana Clara',
    customer_email: 'ana@example.com',
    question: 'Qual o melhor horário para tomar as cápsulas?',
  });
  assert.equal(q.approved, false);
});
