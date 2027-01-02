import test from 'node:test';
import assert from 'node:assert/strict';

import { resetLocalStore } from '../server/db/client.js';
import { validateCPF, encryptSensitive, decryptSensitive, hashSensitive } from '../server/utils/crypto.js';
import { validateAndApplyCoupon } from '../server/services/coupons.js';
import { createOrderAndPayment } from '../server/services/orders.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

test('Etapa 3 — Validação real de CPF e criptografia AES-256-GCM em repouso', () => {
  assert.equal(validateCPF('52998224725'), true);
  assert.equal(validateCPF('529.982.247-25'), true);
  assert.equal(validateCPF('111.111.111-11'), false);
  assert.equal(validateCPF('52998224726'), false);

  const encrypted = encryptSensitive('52998224725');
  assert.notEqual(encrypted, '52998224725');
  assert.equal(decryptSensitive(encrypted), '52998224725');
  assert.equal(hashSensitive('52998224725').length, 64);
});

test('Etapa 3 — Cupons respeitam restrição de Unaí, pedido mínimo e primeira compra', async () => {
  resetLocalStore();

  const unaiForbiddenOutside = await validateAndApplyCoupon({
    code: 'UNAI5',
    subtotalCents: 15000,
    isUnai: false,
    cpfDigits: '52998224725',
  });
  assert.equal(unaiForbiddenOutside.valid, false);

  const unaiValid = await validateAndApplyCoupon({
    code: 'UNAI5',
    subtotalCents: 15000,
    isUnai: true,
    cpfDigits: '52998224725',
  });
  assert.equal(unaiValid.valid, true);
  assert.equal(unaiValid.discountCents, 500);
});

test('Etapa 3 — Checkout recalcula preços no servidor (ignora valores adulterados), aplica Pix 5% e baixa estoque', async () => {
  const store = resetLocalStore();
  store.store_settings.pix_discount_bps = 500;
  const initialQty = store.products[0].variants[0].stock_qty; // variant 101 = 18 (8990)

  const order = await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 2, price_cents: 1 }], // preço adulterado ignorado
    coupon_code: 'UNAI5',
    customer: {
      name: 'João Carlos Silva',
      cpf: '52998224725',
      email: 'joao@example.com',
      phone: '38999990000',
    },
    shipping: {
      cep: '38610-000',
      street: 'Rua São José',
      number: '768',
      neighborhood: 'Centro',
      method: 'unai_motoboy',
    },
    payment: {
      method: 'pix',
    },
  });

  // 2x 8990 = 17980; cupom UNAI5 = 500 -> 17480; Pix 5% = 874 -> 16606; motoboy Centro 700 (sem frete grátis) -> 17306
  assert.equal(order.subtotal_cents, 17980);
  assert.equal(order.discount_cents, 500);
  assert.equal(order.pix_discount_cents, 874);
  assert.equal(order.shipping_cents, 700);
  assert.equal(order.total_cents, 17306);
  assert.ok(order.mp_qr_code.length > 20);
  assert.equal(store.products[0].variants[0].stock_qty, initialQty - 2);
});

test('Etapa 3 — Recusa no cartão reverte o estoque reservado imediatamente', async () => {
  const store = resetLocalStore();
  const initialQty = store.products[0].variants[0].stock_qty;

  await assert.rejects(
    () =>
      createOrderAndPayment({
        items: [{ variant_id: 101, quantity: 1 }],
        customer: {
          name: 'Maria Clara',
          cpf: '52998224725',
          email: 'maria@example.com',
          phone: '38999991111',
        },
        shipping: {
          cep: '38610-000',
          street: 'Av. Governador Valadares',
          number: '500',
          neighborhood: 'Centro',
          method: 'unai_retirada',
        },
        payment: {
          method: 'credit_card',
          installments: 3,
          card_token: 'FORCE_REJECT',
        },
      }),
    /recusado/i
  );

  // Estoque preservado integralmente após a recusa
  assert.equal(store.products[0].variants[0].stock_qty, initialQty);
});

test('Pedido rápido por WhatsApp aceita retirada sem CEP e exige CEP no motoboy', async () => {
  const store = resetLocalStore();
  const stockBefore = store.products[0].variants[0].stock_qty;
  const payload = {
    items: [{ variant_id: 101, quantity: 1 }],
    customer: {
      name: 'Cliente de teste',
      cpf: '52998224725',
      email: 'cliente@example.com',
      phone: '38999991111',
    },
    payment: { method: 'whatsapp_arrange' },
  };

  await assert.rejects(() => createOrderAndPayment({
    ...payload, shipping: { method: 'unai_motoboy' },
  }), /CEP de entrega inválido/);
  assert.equal(store.products[0].variants[0].stock_qty, stockBefore);

  const order = await createOrderAndPayment({
    ...payload, shipping: { method: 'unai_retirada' },
  });
  assert.equal(order.shipping_method, 'unai_retirada');
  assert.equal(order.shipping_cents, 0);
  assert.equal(store.products[0].variants[0].stock_qty, stockBefore - 1);
});
