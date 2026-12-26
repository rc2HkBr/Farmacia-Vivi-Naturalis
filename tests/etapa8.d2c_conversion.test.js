import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { resetLocalStore } from '../server/db/client.js';
import { calculateKitDiscountCents } from '../server/utils/formatters.js';
import { getHomeData } from '../server/db/catalogRepo.js';
import { createOrderAndPayment } from '../server/services/orders.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

test('Etapa 8 (D2C) — Protocolo 3 Fórmulas calcula desconto de 10% no servidor', async () => {
  const store = resetLocalStore();
  store.store_settings.pix_discount_bps = 500;

  const calc = calculateKitDiscountCents([
    { product_id: 1, product_kind: 'formula', price_cents: 8990, quantity: 1 },
    { product_id: 2, product_kind: 'formula', price_cents: 7990, quantity: 1 },
    { product_id: 7, product_kind: 'formula', price_cents: 5990, quantity: 1 },
  ]);
  // 8990 + 7990 + 5990 = 22970 -> 10% = 2297
  assert.equal(calc.setsCount, 1);
  assert.equal(calc.kitDiscountCents, 2297);

  const order = await createOrderAndPayment({
    items: [
      { variant_id: 101, quantity: 1 }, // 8990
      { variant_id: 201, quantity: 1 }, // 7990
      { variant_id: 701, quantity: 1 }, // 5990
    ],
    customer: { name: 'Lucas D2C', cpf: '52998224725', email: 'lucas.kit@example.com', phone: '38999998888' },
    shipping: { cep: '38610-000', street: 'Rua Centro', number: '50', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'pix' },
  });

  // Subtotal 22970 - protocolo 2297 = 20673; Pix 5% de 20673 = 1034 -> 19639; motoboy Centro 700 (sem frete grátis) -> 20339
  assert.equal(order.subtotal_cents, 22970);
  assert.equal(order.discount_cents, 2297);
  assert.equal(order.pix_discount_cents, 1034);
  assert.equal(order.shipping_cents, 700);
  assert.equal(order.total_cents, 20339);
});

test('Etapa 8 (D2C) — Home entrega Mais Vendidos e Lançamentos sem repetição e inclui protocolFormulas + careTrio + orderBumps', async () => {
  resetLocalStore();
  const home = await getHomeData();
  const bestIds = new Set(home.sections.bestsellers.map((p) => p.id));
  const overlap = home.sections.launches.filter((p) => bestIds.has(p.id));

  assert.equal(overlap.length, 0, 'Lançamentos não deve repetir itens de Mais Vendidos');
  assert.ok(home.sections.protocolFormulas.length >= 3);
  assert.equal(home.sections.careTrio.length, 3);
  assert.ok(home.sections.orderBumps.length >= 1);
});

test('Etapa 8 (D2C) — CSS global força [hidden] { display: none !important } e container 1440px', () => {
  const baseCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/base.css'), 'utf8');
  const varsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/variables.css'), 'utf8');
  assert.match(baseCss, /\[hidden\]\s*\{\s*display:\s*none\s*!important/i);
  assert.match(varsCss, /--container-max:\s*1440px/);
});
