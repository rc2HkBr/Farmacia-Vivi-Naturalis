import { getLocalStore, hasDatabaseUrl, query } from '../db/client.js';

/**
 * Pagamentos online aprovados que o app RC2 ainda não confirmou.
 * Só número e valor do pedido: nome, contato e itens ficam na loja.
 * Pagamento no balcão não entra, porque quem confirma é a própria equipe.
 */
export async function listPendingRc2Payments() {
  const rows = hasDatabaseUrl()
    ? await query(
        `SELECT id, order_number, total_cents, COALESCE(paid_at, created_at) AS paid_at
           FROM orders
          WHERE payment_status = 'approved' AND payment_mode = 'online' AND rc2_payment_ack_at IS NULL
          ORDER BY id LIMIT 50`
      )
    : (getLocalStore().orders || [])
        .filter((o) => o.payment_status === 'approved' && o.payment_mode === 'online' && !o.rc2_payment_ack_at)
        .sort((a, b) => a.id - b.id).slice(0, 50);
  return rows.map((o) => ({
    id: Number(o.id), order: o.order_number, cents: Number(o.total_cents), paidAt: o.paid_at || o.created_at,
  }));
}

export async function acknowledgeRc2Payments(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 50 ||
      ids.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
    throw Object.assign(new Error('Identificadores de pagamento inválidos.'), { status: 400 });
  }
  if (!hasDatabaseUrl()) {
    for (const order of getLocalStore().orders || []) {
      if (ids.includes(order.id) && order.payment_status === 'approved') order.rc2_payment_ack_at ??= new Date().toISOString();
    }
    return;
  }
  await query(
    `UPDATE orders SET rc2_payment_ack_at = NOW()
      WHERE id = ANY($1::int[]) AND payment_status = 'approved' AND rc2_payment_ack_at IS NULL`, [ids]
  );
}
