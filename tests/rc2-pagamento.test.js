import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

import handler from '../api/storefront/rc2-receita.js';
import { getLocalStore, getSql, hasDatabaseUrl, query, resetLocalStore } from '../server/db/client.js';
import { processMercadoPagoWebhook } from '../server/services/webhooks.js';
import { createOrderAndPayment } from '../server/services/orders.js';
import { confirmInPersonPayment } from '../server/services/adminService.js';

// Em memória por padrão. Com RC2_TEST_DATABASE_URL (banco descartável já migrado), roda no Postgres.
if (process.env.RC2_TEST_DATABASE_URL) {
  assert.match(new URL(process.env.RC2_TEST_DATABASE_URL).pathname, /test/, 'Use só um banco de teste.');
  process.env.DATABASE_URL = process.env.RC2_TEST_DATABASE_URL;
}
process.env.DISABLE_EXTERNAL_VIACEP = 'true';
process.env.MERCADOPAGO_WEBHOOK_SECRET = 'segredo-de-teste';
process.env.RC2_IMPORT_TOKEN = 'token-de-teste';
const admin = { email: 'teste@example.test' };
let seq = 0;

test.after(() => (hasDatabaseUrl() ? getSql().end() : undefined));

async function reset() {
  if (hasDatabaseUrl()) await query('TRUNCATE orders, webhook_events RESTART IDENTITY CASCADE');
  else resetLocalStore();
}

async function newOrder({ mode = 'online', method = 'pix', status = 'recebido' } = {}) {
  seq += 1;
  const order = {
    order_number: `VN-TESTE${seq}`, customer_name: 'Pessoa Inventada', customer_email: 'pessoa@example.test', customer_phone: '00980000000',
    customer_cpf_encrypted: 'x', customer_cpf_hash: 'x', customer_cpf_last4: '0000', shipping_cep: '38610-000', shipping_street: 'Rua A',
    shipping_number: '1', shipping_neighborhood: 'Centro', shipping_city: 'Unaí', shipping_state: 'MG', shipping_method: 'unai_motoboy',
    shipping_carrier: 'loja', subtotal_cents: 12990, total_cents: 12990, payment_method: method, payment_mode: mode,
    order_status: status, mp_payment_id: `mp-teste-${seq}`,
  };
  if (hasDatabaseUrl()) {
    const keys = Object.keys(order);
    return (await query(`INSERT INTO orders (${keys}) VALUES (${keys.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(order)))[0];
  }
  const local = { id: seq, payment_status: 'pending', created_at: new Date().toISOString(), paid_at: null, ...order };
  getLocalStore().orders.push(local);
  return local;
}

function pay(order, status = 'approved', event = `evt-${order.order_number}-${status}`) {
  const dataId = order.mp_payment_id;
  const v1 = crypto.createHmac('sha256', 'segredo-de-teste').update(`id:${dataId};request-id:r1;ts:1;`).digest('hex');
  return processMercadoPagoWebhook({
    headers: { 'x-signature': `ts=1,v1=${v1}`, 'x-request-id': 'r1' },
    body: { id: event, type: 'payment', data: { id: dataId, status } },
  });
}

async function call(method, { url = '/api/storefront/rc2-receita?delivery=payments', body, token = 'token-de-teste' } = {}) {
  const req = Object.assign(Readable.from([]), { method, url, body, headers: { 'x-rc2-token': token } });
  const res = { statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this; }, end(text) { this.text = text; }, json(data) { this.text = JSON.stringify(data); return this; }, send(text) { this.text = text; } };
  await handler(req, res);
  return { status: res.statusCode, body: JSON.parse(res.text) };
}
const pending = async () => (await call('GET')).body.payments;

test('pagamento aprovado entra na fila do RC2 com número e valor, sem dados do cliente, até a confirmação', async () => {
  await reset();
  const order = await newOrder();
  assert.deepEqual(await pending(), []);
  await pay(order);
  const [first, ...rest] = await pending();
  assert.equal(rest.length, 0);
  assert.deepEqual(Object.keys(first).sort(), ['cents', 'id', 'order', 'paidAt']);
  assert.deepEqual([first.id, first.order, first.cents], [order.id, order.order_number, 12990]);
  assert.ok(Number.isFinite(Date.parse(first.paidAt)));

  // Sem confirmação, continua na fila. O mesmo aviso do Mercado Pago não duplica.
  await pay(order, 'approved', 'evt-repetido');
  assert.equal((await pending()).length, 1);
  assert.equal((await call('POST', { body: { action: 'acknowledge_payments', ids: [order.id] } })).status, 200);
  assert.deepEqual(await pending(), []);
  await pay(order, 'approved', 'evt-depois');
  assert.deepEqual(await pending(), []);
});

test('pagamento recusado, pedido cancelado e estorno antes da entrega não avisam', async () => {
  await reset();
  await pay(await newOrder(), 'rejected');
  await pay(await newOrder({ status: 'cancelado' }));
  const refunded = await newOrder();
  await pay(refunded);
  assert.equal((await pending()).length, 1);
  await pay(refunded, 'refunded');
  assert.deepEqual(await pending(), []);
});

test('pagamento no balcão, confirmado pela própria equipe, não avisa', async () => {
  await reset();
  const order = await newOrder({ mode: 'in_person', method: 'cash' });
  await confirmInPersonPayment({ orderId: order.id, admin });
  assert.deepEqual(await pending(), []);
});

test('a rota exige o token e recusa identificadores ruins', async () => {
  assert.equal((await call('GET', { token: 'errado' })).status, 401);
  for (const ids of [[], ['1'], [0], null, Array(51).fill(1)]) {
    assert.equal((await call('POST', { body: { action: 'acknowledge_payments', ids } })).status, 400);
  }
});

test('cartão aprovado na hora da compra também avisa', { skip: hasDatabaseUrl() && 'Depende do catálogo de exemplo em memória' }, async () => {
  resetLocalStore();
  const created = await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Ana Teste', cpf: '52998224725', email: 'ana@example.com', phone: '38999992222' },
    shipping: { cep: '38610-000', street: 'Rua A', number: '10', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'credit_card', token: 'cartao-teste', installments: 1 },
  });
  const order = getLocalStore().orders.find((o) => o.order_number === created.order_number);
  assert.equal(order.payment_status, 'approved');
  assert.deepEqual((await pending()).map((p) => [p.order, p.cents]), [[order.order_number, order.total_cents]]);
});
