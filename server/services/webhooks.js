import crypto from 'node:crypto';
import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { fetchMercadoPagoPaymentStatus, getWebhookSecret, hasMercadoPagoToken } from './mercadoPago.js';
import { releaseReservedStock } from './orders.js';
import { sendTransactionalEmail } from './email.js';

export function verifyMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret = process.env.MERCADOPAGO_WEBHOOK_SECRET || '',
}) {
  if (!secret) {
    if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
      return false;
    }
    // Em desenvolvimento local sem segredo configurado, exige que assinatura exista ou esteja em modo mock explícito
    return process.env.ALLOW_UNSIGNED_WEBHOOK_IN_DEV === 'true';
  }

  if (!xSignature || !xRequestId || !dataId) return false;

  const parts = Object.fromEntries(
    String(xSignature)
      .split(',')
      .map((pair) => pair.trim().split('='))
      .filter(([k, v]) => k && v)
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const expectedBuf = Buffer.from(expected, 'hex');
  const providedBuf = Buffer.from(v1, 'hex');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function processMercadoPagoWebhook({
  headers = {},
  queryParams = {},
  body = {},
}) {
  const xSignature = headers['x-signature'] || headers['X-Signature'] || '';
  const xRequestId = headers['x-request-id'] || headers['X-Request-Id'] || '';
  const dataId = String(body?.data?.id || queryParams['data.id'] || queryParams.id || '');
  const eventType = String(body?.type || body?.action || queryParams.topic || 'payment');
  const eventId = String(body?.id || `${eventType}:${dataId}:${xRequestId || 'no-req'}`);

  const signatureValid = verifyMercadoPagoSignature({
    xSignature,
    xRequestId,
    dataId,
    secret: await getWebhookSecret(),
  });

  if (!signatureValid) {
    await recordWebhookEvent({
      provider: 'mercadopago',
      event_id: `${eventId}:invalid:${Date.now()}`,
      event_type: eventType,
      resource_id: dataId,
      signature_valid: false,
      payload: body,
      processed: false,
      error_message: 'Assinatura HMAC inválida',
    });
    const err = new Error('Assinatura HMAC do webhook inválida.');
    err.status = 401;
    throw err;
  }

  // Idempotência: se já processamos esse (provider, event_id), retorna 200 idempotente
  const alreadyProcessed = await hasWebhookEvent('mercadopago', eventId);
  if (alreadyProcessed) {
    return { ok: true, idempotent: true, event_id: eventId };
  }

  if (!dataId) {
    return { ok: true, ignored: true };
  }

  // Confirma status oficial na API do Mercado Pago (ou payload simulado se sandbox sem token)
  const official = await fetchMercadoPagoPaymentStatus(dataId);
  const mpStatus = String(official?.status || body?.data?.status || '');
  const externalRef = String(official?.external_reference || body?.external_reference || '');

  let order = null;
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    order = (store.orders || []).find(
      (o) => String(o.mp_payment_id) === dataId || (externalRef && o.order_number === externalRef)
    );
  } else {
    const rows = await query(
      `SELECT * FROM orders WHERE mp_payment_id = $1 OR ($2 <> '' AND order_number = $2) LIMIT 1`,
      [dataId, externalRef]
    );
    order = rows[0] || null;
  }

  if (!order) {
    await recordWebhookEvent({
      provider: 'mercadopago',
      event_id: eventId,
      event_type: eventType,
      resource_id: dataId,
      signature_valid: true,
      payload: body,
      processed: true,
      error_message: 'Pedido não encontrado',
    });
    return { ok: true, ignored: true, reason: 'order_not_found' };
  }

  await applyPaymentTransition({ order, mpStatus, official });

  await recordWebhookEvent({
    provider: 'mercadopago',
    event_id: eventId,
    event_type: eventType,
    resource_id: dataId,
    signature_valid: true,
    payload: body,
    processed: true,
    error_message: '',
  });

  return { ok: true, idempotent: false, order_number: order.order_number, mp_status: mpStatus };
}

/**
 * Consulta direta ao Mercado Pago para um pedido ainda pendente.
 * Usado pela leitura de status do checkout, para não depender só do webhook.
 * Ignora pedidos sem pagamento real (sandbox) e não altera nada se o MP não confirmar.
 */
export async function reconcilePendingMercadoPagoOrder(orderNumber, { onlyApproved = false } = {}) {
  const clean = String(orderNumber || '').trim().toUpperCase();
  if (!clean) return null;

  let order = null;
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    order = (store.orders || []).find((o) => o.order_number === clean) || null;
  } else {
    const rows = await query('SELECT * FROM orders WHERE order_number = $1 LIMIT 1', [clean]);
    order = rows[0] || null;
  }

  const mpPaymentId = String(order?.mp_payment_id || '');
  if (!order || order.payment_status !== 'pending' || !mpPaymentId || mpPaymentId.startsWith('mp_sandbox_')) {
    return null;
  }

  const official = await fetchMercadoPagoPaymentStatus(mpPaymentId);
  const mpStatus = String(official?.status || '');
  if (!mpStatus) return null;

  let approved = false;
  if (mpStatus === 'approved' || !onlyApproved) approved = (await applyPaymentTransition({ order, mpStatus, official })) === 'approved';
  return { order_number: clean, mp_status: mpStatus, approved };
}

/**
 * Ronda da loja: pergunta ao Mercado Pago pelos pedidos pendentes, sem depender do aviso
 * nem da página do cliente aberta. Só aprova: cancelar por prazo continua com expirePendingOrders,
 * que devolve cupom e estoque.
 */
export async function reconcilePendingOrders() {
  if (!(await hasMercadoPagoToken())) return { approved: [] };
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const pending = hasDatabaseUrl()
    ? await query(
        `SELECT order_number FROM orders
          WHERE payment_status = 'pending' AND payment_mode = 'online' AND order_status <> 'cancelado'
            AND COALESCE(mp_payment_id, '') <> '' AND mp_payment_id NOT LIKE 'mp\\_sandbox\\_%' AND created_at >= $1
          ORDER BY created_at DESC LIMIT 100`,
        [since]
      )
    : (getLocalStore().orders || []).filter(
        (o) => o.payment_status === 'pending' && o.payment_mode === 'online' && o.order_status !== 'cancelado'
          && o.mp_payment_id && !String(o.mp_payment_id).startsWith('mp_sandbox_') && o.created_at >= since
      );

  const approved = [];
  for (const { order_number: number } of pending) {
    try {
      const result = await reconcilePendingMercadoPagoOrder(number, { onlyApproved: true });
      if (result?.approved) approved.push(number);
    } catch (err) {
      console.error(`[pagamentos] consulta do pedido ${number} falhou:`, err?.message || err);
    }
  }
  return { approved };
}

async function applyPaymentTransition({ order, mpStatus, official = null }) {
  if (!mpStatus) return;

  if (mpStatus === 'approved' && order.payment_status !== 'approved') {
    const currencyOk = !official?.currency_id || String(official.currency_id).toUpperCase() === 'BRL';
    const amountOk =
      official?.transaction_amount == null ||
      Math.round(Number(official.transaction_amount) * 100) === Number(order.total_cents);

    if (!currencyOk || !amountOk) {
      if (!hasDatabaseUrl()) {
        const store = getLocalStore();
        order.amount_mismatch = true;
        order.version = Number(order.version || 1) + 1;
        order.updated_at = new Date().toISOString();
        store.order_status_history.push({
          id: store.order_status_history.length + 1,
          order_id: order.id,
          from_status: order.order_status,
          to_status: order.order_status,
          note: `Divergência de valor/moeda no webhook MP (${official?.currency_id || 'BRL'} ${official?.transaction_amount}).`,
          actor: 'webhook:mercadopago',
          created_at: order.updated_at,
        });
      }
      return;
    }

    if (order.order_status === 'cancelado') {
      if (!hasDatabaseUrl()) {
        const store = getLocalStore();
        order.paid_after_cancel = true;
        order.mp_status = 'approved';
        order.version = Number(order.version || 1) + 1;
        order.updated_at = new Date().toISOString();
        store.order_status_history.push({
          id: store.order_status_history.length + 1,
          order_id: order.id,
          from_status: 'cancelado',
          to_status: 'cancelado',
          note: 'Pagamento aprovado após cancelamento/expiração. Requer revisão da loja.',
          actor: 'webhook:mercadopago',
          created_at: order.updated_at,
        });
      }
      return;
    }

    const nowIso = new Date().toISOString();
    if (!hasDatabaseUrl()) {
      const store = getLocalStore();
      const prevStatus = order.order_status;
      order.payment_status = 'approved';
      order.mp_status = 'approved';
      order.order_status = 'aprovado';
      order.paid_at = nowIso;
      order.version = Number(order.version || 1) + 1;
      order.updated_at = nowIso;
      store.order_status_history.push({
        id: store.order_status_history.length + 1,
        order_id: order.id,
        from_status: prevStatus,
        to_status: 'aprovado',
        note: 'Pagamento confirmado via webhook Mercado Pago.',
        actor: 'webhook:mercadopago',
        created_at: nowIso,
      });
    } else {
      // Aviso, página do cliente e ronda podem chegar juntos: só o primeiro aprova e envia o e-mail.
      const [changed] = await query(
        `UPDATE orders SET payment_status = 'approved', mp_status = 'approved', order_status = 'aprovado', paid_at = COALESCE(paid_at, NOW()), updated_at = NOW()
          WHERE id = $1 AND payment_status <> 'approved' AND order_status <> 'cancelado' RETURNING id`,
        [order.id]
      );
      if (!changed) return;
      await query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, note, actor)
         VALUES ($1, $2, 'aprovado', 'Pagamento confirmado via webhook Mercado Pago.', 'webhook:mercadopago')`,
        [order.id, order.order_status]
      );
    }

    await sendTransactionalEmail({ order: { ...order, order_status: 'aprovado' }, templateKey: 'payment_confirmed' });
    return 'approved';
  }

  if (mpStatus === 'refunded' || mpStatus === 'charged_back') {
    if (!hasDatabaseUrl()) {
      const store = getLocalStore();
      const items = store.order_items.filter((i) => i.order_id === order.id);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
        order.stock_reserved = false;
      }
      const prev = order.order_status;
      order.paid_at = null;
      order.payment_status = 'refunded';
      order.mp_status = mpStatus;
      order.order_status = 'cancelado';
      order.version = Number(order.version || 1) + 1;
      order.updated_at = new Date().toISOString();
      store.order_status_history.push({
        id: store.order_status_history.length + 1,
        order_id: order.id,
        from_status: prev,
        to_status: 'cancelado',
        note: `Pagamento ${mpStatus} via Mercado Pago. Estorno registrado.`,
        actor: 'webhook:mercadopago',
        created_at: order.updated_at,
      });
    } else {
      const items = await query('SELECT variant_id, quantity FROM order_items WHERE order_id = $1', [order.id]);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
      }
      await query(
        `UPDATE orders SET payment_status = 'refunded', mp_status = $1, order_status = 'cancelado', stock_reserved = FALSE, updated_at = NOW() WHERE id = $2`,
        [mpStatus, order.id]
      );
    }
    return;
  }

  if ((mpStatus === 'cancelled' || mpStatus === 'rejected') && order.payment_status === 'pending') {
    const newPayStatus = mpStatus === 'rejected' ? 'rejected' : 'cancelled';
    if (!hasDatabaseUrl()) {
      const store = getLocalStore();
      const items = store.order_items.filter((i) => i.order_id === order.id);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
        order.stock_reserved = false;
      }
      const prev = order.order_status;
      order.payment_status = newPayStatus;
      order.mp_status = mpStatus;
      order.order_status = 'cancelado';
      order.updated_at = new Date().toISOString();
      store.order_status_history.push({
        id: store.order_status_history.length + 1,
        order_id: order.id,
        from_status: prev,
        to_status: 'cancelado',
        note: `Pagamento ${mpStatus} via Mercado Pago. Estoque liberado.`,
        actor: 'webhook:mercadopago',
        created_at: new Date().toISOString(),
      });
    } else {
      const items = await query('SELECT variant_id, quantity FROM order_items WHERE order_id = $1', [order.id]);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
      }
      await query(
        `UPDATE orders SET payment_status = $1, mp_status = $2, order_status = 'cancelado', stock_reserved = FALSE, updated_at = NOW() WHERE id = $3`,
        [newPayStatus, mpStatus, order.id]
      );
      await query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, note, actor)
         VALUES ($1, $2, 'cancelado', $3, 'webhook:mercadopago')`,
        [order.id, order.order_status, `Pagamento ${mpStatus} via Mercado Pago. Estoque liberado.`]
      );
    }
  }
}

async function hasWebhookEvent(provider, eventId) {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    return Boolean((store.webhook_events || []).find((e) => e.provider === provider && e.event_id === eventId));
  }
  const rows = await query('SELECT id FROM webhook_events WHERE provider = $1 AND event_id = $2 LIMIT 1', [provider, eventId]);
  return rows.length > 0;
}

async function recordWebhookEvent(evt) {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    if (!store.webhook_events) store.webhook_events = [];
    store.webhook_events.push({
      id: store.webhook_events.length + 1,
      ...evt,
      received_at: new Date().toISOString(),
      processed_at: evt.processed ? new Date().toISOString() : null,
    });
    return;
  }

  await query(
    `INSERT INTO webhook_events (provider, event_id, event_type, resource_id, signature_valid, payload, processed, error_message, processed_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, CASE WHEN $7 THEN NOW() ELSE NULL END)
     ON CONFLICT (provider, event_id) DO NOTHING`,
    [evt.provider, evt.event_id, evt.event_type, evt.resource_id, evt.signature_valid, JSON.stringify(evt.payload || {}), evt.processed, evt.error_message]
  );
}
