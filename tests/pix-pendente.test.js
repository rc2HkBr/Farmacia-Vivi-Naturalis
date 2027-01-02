import test from 'node:test';
import assert from 'node:assert/strict';

import { getLocalStore, getSql, hasDatabaseUrl, query, resetLocalStore } from '../server/db/client.js';
import { expirePendingOrders } from '../server/services/expiration.js';
import { reconcilePendingOrders } from '../server/services/webhooks.js';

// Em memória por padrão. Com RC2_TEST_DATABASE_URL (banco descartável já migrado), roda no Postgres.
if (process.env.RC2_TEST_DATABASE_URL) {
  assert.match(new URL(process.env.RC2_TEST_DATABASE_URL).pathname, /test/, 'Use só um banco de teste.');
  process.env.DATABASE_URL = process.env.RC2_TEST_DATABASE_URL;
}
process.env.MERCADOPAGO_ACCESS_TOKEN = 'TEST-ficticio';
delete process.env.RESEND_API_KEY;

/** Mercado Pago fictício: o que responder por pagamento. Sem resposta = fora do ar. */
let answers = {};
let asked = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  const id = String(url).match(/^https:\/\/api\.mercadopago\.com\/v1\/payments\/(.+)$/)?.[1];
  assert.ok(id, `chamada inesperada: ${url}`);
  asked.push(id);
  if (!answers[id]) throw new Error('fora do ar');
  return Response.json({ currency_id: 'BRL', transaction_amount: 129.9, ...answers[id] });
};
test.after(async () => {
  globalThis.fetch = realFetch;
  if (hasDatabaseUrl()) await getSql().end();
});

const MIN = 60_000;
let seq = 0;
async function reset() {
  answers = {};
  asked = [];
  if (hasDatabaseUrl()) await query('TRUNCATE orders, webhook_events, email_logs RESTART IDENTITY CASCADE');
  else resetLocalStore();
}
async function pix({ overdueMs = -5 * MIN, ...extra } = {}) {
  seq += 1;
  const order = {
    order_number: `CS-PIX${seq}`, customer_name: 'Pessoa Inventada', customer_email: 'pessoa@example.test', customer_phone: '00980000000',
    customer_cpf_encrypted: 'x', customer_cpf_hash: 'x', customer_cpf_last4: '0000', shipping_cep: '38610-000', shipping_street: 'Rua A',
    shipping_number: '1', shipping_neighborhood: 'Centro', shipping_city: 'Unaí', shipping_state: 'MG', shipping_method: 'unai_motoboy',
    shipping_carrier: 'loja', subtotal_cents: 12990, total_cents: 12990, payment_method: 'pix', payment_mode: 'online',
    order_status: 'recebido', mp_payment_id: `99${seq}`, expires_at: new Date(Date.now() - overdueMs).toISOString(), ...extra,
  };
  if (hasDatabaseUrl()) {
    const keys = Object.keys(order);
    return (await query(`INSERT INTO orders (${keys}) VALUES (${keys.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(order)))[0];
  }
  const local = { id: seq, payment_status: 'pending', created_at: new Date().toISOString(), ...order };
  getLocalStore().orders.push(local);
  return local;
}
const statusOf = async ({ id }) => (hasDatabaseUrl()
  ? (await query('SELECT payment_status FROM orders WHERE id = $1', [id]))[0]
  : getLocalStore().orders.find((o) => o.id === id)).payment_status;
const count = async (table, { id }) => (hasDatabaseUrl()
  ? (await query(`SELECT 1 FROM ${table} WHERE order_id = $1`, [id])).length
  : getLocalStore()[table].filter((r) => r.order_id === id).length);

test('Pix pago com a página fechada e sem aviso é aprovado pela própria loja', async () => {
  await reset();
  const paid = await pix();
  const waiting = await pix();
  answers = { [paid.mp_payment_id]: { status: 'approved' }, [waiting.mp_payment_id]: { status: 'pending' } };
  assert.deepEqual(await reconcilePendingOrders(), { approved: [paid.order_number] });
  assert.deepEqual([await statusOf(paid), await statusOf(waiting)], ['approved', 'pending']);
});

test('loja consultando duas vezes ao mesmo tempo aprova e envia e-mail uma vez só', async () => {
  await reset();
  const paid = await pix();
  answers = { [paid.mp_payment_id]: { status: 'approved' } };
  await Promise.all([reconcilePendingOrders(), reconcilePendingOrders()]);
  assert.equal(await statusOf(paid), 'approved');
  assert.deepEqual([await count('order_status_history', paid), await count('email_logs', paid)], [1, 1]);
});

test('Pix vencido que já foi pago é aprovado em vez de cancelado', async () => {
  await reset();
  const paid = await pix({ overdueMs: MIN });
  const unpaid = await pix({ overdueMs: MIN });
  answers = { [paid.mp_payment_id]: { status: 'approved' }, [unpaid.mp_payment_id]: { status: 'cancelled' } };
  assert.deepEqual((await expirePendingOrders(new Date())).order_numbers, [unpaid.order_number]);
  assert.deepEqual([await statusOf(paid), await statusOf(unpaid)], ['approved', 'expired']);
});

test('Mercado Pago fora do ar: espera até um dia antes de cancelar', async () => {
  await reset();
  const recent = await pix({ overdueMs: MIN });
  const old = await pix({ overdueMs: 25 * 60 * MIN });
  assert.deepEqual((await expirePendingOrders(new Date())).order_numbers, [old.order_number]);
  assert.equal(await statusOf(recent), 'pending');
});

test('valor diferente do pedido não é aprovado nem cancelado sozinho', async () => {
  await reset();
  const odd = await pix({ overdueMs: MIN });
  answers = { [odd.mp_payment_id]: { status: 'approved', transaction_amount: 1 } };
  assert.deepEqual(await reconcilePendingOrders(), { approved: [] });
  assert.equal((await expirePendingOrders(new Date())).expired_count, 0);
  assert.equal(await statusOf(odd), 'pending');
});

test('só pergunta sobre pedido online, pendente e com pagamento real', async () => {
  await reset();
  await pix({ payment_mode: 'in_person' });
  await pix({ mp_payment_id: 'mp_sandbox_1' });
  await pix({ mp_payment_id: null });
  await pix({ payment_status: 'approved' });
  await reconcilePendingOrders();
  assert.deepEqual(asked, []);
});
