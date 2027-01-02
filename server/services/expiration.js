import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { releaseReservedStock } from './orders.js';
import { sendTransactionalEmail } from './email.js';
import { hasMercadoPagoToken } from './mercadoPago.js';
import { reconcilePendingMercadoPagoOrder } from './webhooks.js';

/** Sem resposta do Mercado Pago, o pedido vencido espera até este prazo antes de ser cancelado. */
const MAX_WAIT_MS = 24 * 60 * 60 * 1000;

/** Última pergunta ao Mercado Pago antes de cancelar: pedido pago não pode vencer. */
async function canExpire(order, nowMs) {
  const paymentId = String(order.mp_payment_id || '');
  if (!paymentId || paymentId.startsWith('mp_sandbox_') || !(await hasMercadoPagoToken())) return true;
  const result = await reconcilePendingMercadoPagoOrder(order.order_number, { onlyApproved: true }).catch(() => null);
  if (result) {
    if (result.mp_status !== 'approved') return true;
    if (!result.approved) console.warn(`[pagamentos] pedido ${order.order_number} pago com divergência. Confira no Mercado Pago.`);
    return false;
  }
  return nowMs - new Date(order.expires_at).getTime() > MAX_WAIT_MS;
}

export async function expirePendingOrders(nowDate = new Date()) {
  const nowIso = nowDate.toISOString();
  const nowMs = nowDate.getTime();
  const expiredOrders = [];

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const candidates = (store.orders || []).filter(
      (o) => o.payment_status === 'pending' && o.expires_at && new Date(o.expires_at).getTime() <= nowMs
    );

    for (const order of candidates) {
      if (!(await canExpire(order, nowMs))) continue;
      const items = (store.order_items || []).filter((i) => i.order_id === order.id);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
        order.stock_reserved = false;
      }
      if (order.coupon_code) {
        const coupon = (store.coupons || []).find((c) => c.code === order.coupon_code);
        if (coupon && coupon.uses_count > 0) coupon.uses_count -= 1;
      }
      const prev = order.order_status;
      order.payment_status = 'expired';
      order.order_status = 'cancelado';
      order.updated_at = nowIso;
      store.order_status_history.push({
        id: store.order_status_history.length + 1,
        order_id: order.id,
        from_status: prev,
        to_status: 'cancelado',
        note: 'Pedido cancelado automaticamente por expiração do prazo de pagamento.',
        actor: 'cron:expire-orders',
        created_at: nowIso,
      });

      await sendTransactionalEmail({ order, templateKey: 'order_expired' });
      expiredOrders.push(order.order_number);
    }

    return { expired_count: expiredOrders.length, order_numbers: expiredOrders };
  }

  const candidates = await query(
    `SELECT * FROM orders
     WHERE payment_status = 'pending' AND expires_at IS NOT NULL AND expires_at <= $1`,
    [nowIso]
  );

  for (const order of candidates) {
    if (!(await canExpire(order, nowMs))) continue;
    // Atualização atômica evita corrida com webhook chegando simultaneamente
    const updated = await query(
      `UPDATE orders
       SET payment_status = 'expired', order_status = 'cancelado', stock_reserved = FALSE, updated_at = NOW()
       WHERE id = $1 AND payment_status = 'pending'
       RETURNING *`,
      [order.id]
    );
    if (!updated.length) continue;

    if (order.stock_reserved) {
      const items = await query('SELECT variant_id, quantity FROM order_items WHERE order_id = $1', [order.id]);
      await releaseReservedStock(items);
    }
    if (order.coupon_code) {
      await query('UPDATE coupons SET uses_count = GREATEST(0, uses_count - 1) WHERE code = $1', [order.coupon_code]);
    }
    await query(
      `INSERT INTO order_status_history (order_id, from_status, to_status, note, actor)
       VALUES ($1, $2, 'cancelado', 'Pedido cancelado automaticamente por expiração do prazo de pagamento.', 'cron:expire-orders')`,
      [order.id, order.order_status]
    );
    await sendTransactionalEmail({ order: updated[0], templateKey: 'order_expired' });
    expiredOrders.push(order.order_number);
  }

  return { expired_count: expiredOrders.length, order_numbers: expiredOrders };
}
