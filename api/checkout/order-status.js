import { getOrderStatusForPolling, cancelPendingOrderByCustomer } from '../../server/services/orders.js';
import { reconcilePendingMercadoPagoOrder } from '../../server/services/webhooks.js';
import { sendJson, methodNotAllowed, getQuery, readJsonBody } from '../../server/utils/http.js';

export default async function handler(req, res) {
  if (req.method === 'POST') {
    const body = readJsonBody(req);
    if (body.action === 'cancel') {
      try {
        const order = await cancelPendingOrderByCustomer(body.order_number || body.orderId);
        return sendJson(res, 200, { ok: true, order });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }
    return sendJson(res, 400, { error: 'Ação inválida.' });
  }

  if (req.method !== 'GET') return methodNotAllowed(res, ['GET', 'POST']);

  const { pedido = '' } = getQuery(req);
  if (!pedido) return sendJson(res, 400, { error: 'Informe o número do pedido.' });

  try {
    try {
      await reconcilePendingMercadoPagoOrder(pedido);
    } catch (err) {
      console.error('[api/checkout/order-status] conciliação MP falhou', err?.message || err);
    }
    const order = await getOrderStatusForPolling(pedido);
    if (!order) return sendJson(res, 404, { error: 'Pedido não encontrado.' });
    return sendJson(res, 200, { order });
  } catch (err) {
    console.error('[api/checkout/order-status]', err);
    return sendJson(res, 500, { error: 'Erro ao consultar status do pedido.' });
  }
}
