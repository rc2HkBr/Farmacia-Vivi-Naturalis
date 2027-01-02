import crypto from 'node:crypto';
import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { getPublicSettings, validateCartItems } from '../db/catalogRepo.js';
import { calculateShippingQuote } from './shipping.js';
import { validateAndApplyCoupon } from './coupons.js';
import { createMercadoPagoPayment } from './mercadoPago.js';
import { encryptSensitive, hashSensitive, validateCPF } from '../utils/crypto.js';
import { applyPixDiscount, buildCashPayment, formatCashLine, onlyDigits } from '../utils/formatters.js';
import { sendTransactionalEmail } from './email.js';
import { getPrescriptionRecordForCheckout, linkPrescriptionToOrder } from './prescriptions.js';
import { brand, brandHelpers } from '../config/brand.js';

const ONLINE_PAYMENT_METHODS = new Set(['pix', 'credit_card', 'debit_card', 'boleto']);
const IN_PERSON_PAYMENT_METHODS = new Set([
  'cash',
  'pix_pickup',
  'card_machine_credit',
  'card_machine_debit',
  'whatsapp_arrange',
]);

function generateOrderNumber() {
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `CS-${suffix}`;
}

export function isValidClientOrderNumber(num) {
  return /^CS-[A-F0-9]{8}$/.test(String(num || '').trim());
}

async function reserveVariantsAtomically(items) {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const reserved = [];
    try {
      for (const item of items) {
        let foundVariant = null;
        for (const p of store.products) {
          foundVariant = (p.variants || []).find((v) => Number(v.id) === Number(item.variant_id));
          if (foundVariant) break;
        }
        if (!foundVariant || foundVariant.status !== 'disponivel' || Number(foundVariant.stock_qty) < item.quantity) {
          throw new Error(`Estoque insuficiente para ${item.name} (${item.color_name}/${item.size}).`);
        }
        foundVariant.stock_qty = Number(foundVariant.stock_qty) - item.quantity;
        if (foundVariant.stock_qty === 0) {
          foundVariant.status = 'esgotado';
        }
        reserved.push({ variant_id: item.variant_id, quantity: item.quantity, cost_cents: foundVariant.cost_cents, supplier_sku: foundVariant.supplier_sku });
      }
      return reserved;
    } catch (err) {
      // Rollback em memória
      for (const r of reserved) {
        for (const p of store.products) {
          const v = (p.variants || []).find((x) => Number(x.id) === Number(r.variant_id));
          if (v) {
            v.stock_qty += r.quantity;
            if (v.stock_qty > 0 && v.status === 'esgotado') v.status = 'disponivel';
          }
        }
      }
      throw err;
    }
  }

  // Postgres atômico por item com compensação imediata em caso de falha parcial
  const reserved = [];
  try {
    for (const item of items) {
      const updated = await query(
        `UPDATE product_variants
         SET stock_qty = stock_qty - $1,
             status = CASE WHEN stock_qty - $1 <= 0 THEN 'esgotado' ELSE status END,
             updated_at = NOW()
         WHERE id = $2 AND active = TRUE AND status = 'disponivel' AND stock_qty >= $1
         RETURNING id, cost_cents, supplier_sku`,
        [item.quantity, item.variant_id]
      );
      if (!updated.length) {
        throw new Error(`Estoque insuficiente para ${item.name} (${item.color_name}/${item.size}).`);
      }
      reserved.push({
        variant_id: item.variant_id,
        quantity: item.quantity,
        cost_cents: updated[0].cost_cents,
        supplier_sku: updated[0].supplier_sku,
      });
    }
    return reserved;
  } catch (err) {
    await releaseReservedStock(reserved);
    throw err;
  }
}

export async function releaseReservedStock(items = []) {
  if (!items.length) return;
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    for (const item of items) {
      for (const p of store.products) {
        const v = (p.variants || []).find((x) => Number(x.id) === Number(item.variant_id));
        if (v) {
          v.stock_qty += Number(item.quantity);
          if (v.stock_qty > 0 && v.status === 'esgotado') v.status = 'disponivel';
        }
      }
    }
    return;
  }

  for (const item of items) {
    await query(
      `UPDATE product_variants
       SET stock_qty = stock_qty + $1,
           status = CASE WHEN status = 'esgotado' AND stock_qty + $1 > 0 THEN 'disponivel' ELSE status END,
           updated_at = NOW()
       WHERE id = $2`,
      [item.quantity, item.variant_id]
    );
  }
}

export async function createOrderAndPayment(payload) {
  const customer = payload.customer || {};
  const shipping = payload.shipping || {};
  const payment = payload.payment || {};
  const prescriptionProtocol = String(payload.prescription_protocol || '').trim().toUpperCase();
  const prescriptionToken = String(payload.prescription_token || '').trim();
  const rawItems = Array.isArray(payload.items) ? payload.items : [];

  if (!prescriptionProtocol && !rawItems.length) {
    throw new Error('Sua sacola está vazia.');
  }

  const cleanName = String(customer.name || '').trim();
  const cleanEmail = String(customer.email || '').trim().toLowerCase();
  const cleanPhone = onlyDigits(customer.phone);
  const cleanCpf = onlyDigits(customer.cpf);

  if (cleanName.length < 3) throw new Error('Informe seu nome completo.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Informe um e-mail válido.');
  if (cleanPhone.length < 10 || cleanPhone.length > 11) throw new Error('Informe um celular/WhatsApp com DDD.');
  if (!validateCPF(cleanCpf)) throw new Error('CPF inválido. Verifique os dígitos.');

  const pickup = shipping.method === 'unai_retirada';
  const cleanCep = pickup ? onlyDigits(brand.address.cep) : onlyDigits(shipping.cep);
  if (!pickup && cleanCep.length !== 8) throw new Error('CEP de entrega inválido.');
  if (!pickup && (!String(shipping.street || '').trim() || !String(shipping.number || '').trim() || !String(shipping.neighborhood || '').trim())) {
    throw new Error('Preencha rua, número e bairro de entrega.');
  }

  let prescriptionRecord = null;
  let cartValidation;
  if (prescriptionProtocol) {
    prescriptionRecord = await getPrescriptionRecordForCheckout({
      protocol: prescriptionProtocol,
      contact: cleanPhone || cleanCpf || cleanEmail,
      token: prescriptionToken,
    });
    const quoteItems = Array.isArray(prescriptionRecord.quote_items) && prescriptionRecord.quote_items.length
      ? prescriptionRecord.quote_items
      : [{
          description: `Fórmula manipulada — Protocolo ${prescriptionRecord.protocol}`,
          quantity: 1,
          unit_price_cents: Number(prescriptionRecord.quoted_total_cents || 0),
          cost_cents: 0,
          excipient: '',
          capsule_type: '',
        }];
    const manipDays = Math.max(1, Number(prescriptionRecord.manipulation_days || 1));
    const hydratedItems = quoteItems.map((qi, idx) => {
      const qty = Math.max(1, Number(qi.quantity || 1));
      const unitPrice = Math.max(0, Number(qi.unit_price_cents || 0));
      return {
        product_id: null,
        variant_id: null,
        sku: `${prescriptionRecord.protocol}-${idx + 1}`,
        name: qi.description,
        color_name: qi.capsule_type || 'Manipulado',
        size: qi.excipient || 'Sob medida',
        stock_mode: 'pronta_entrega_unai',
        quantity: qty,
        price_cents: unitPrice,
        line_total_cents: qty * unitPrice,
        cost_cents: Number(qi.cost_cents || 0),
        lead_time_min_days: manipDays,
        lead_time_max_days: manipDays + 1,
      };
    });
    cartValidation = {
      valid: true,
      items: hydratedItems,
      subtotal_cents: Number(prescriptionRecord.quoted_total_cents || hydratedItems.reduce((s, i) => s + i.line_total_cents, 0)),
      kit_discount_cents: 0,
      issues: [],
    };
  } else {
    // 1. Validação e reidratação 100% server-side dos itens e preços
    cartValidation = await validateCartItems(rawItems);
    if (!cartValidation.valid || !cartValidation.items.length) {
      const firstIssue = cartValidation.issues?.[0]?.reason || 'Alguns itens da sacola ficaram indisponíveis.';
      throw new Error(firstIssue);
    }
  }

  const settings = await getPublicSettings();
  const subtotalCents = cartValidation.subtotal_cents;

  // 2. Recálculo server-side do frete
  const quote = await calculateShippingQuote({
    cep: cleanCep,
    pickupOnly: pickup,
    neighborhoodName: shipping.neighborhood,
    items: cartValidation.items,
    splitMixedShipping: Boolean(shipping.split_mixed_shipping),
  });

  const selectedOption =
    quote.options.find((opt) => opt.code === shipping.method) ||
    (!shipping.method ? quote.options[0] : undefined);
  if (!selectedOption) {
    throw new Error(pickup ? 'Retirada na loja indisponível para estes itens.' : 'Modalidade de frete indisponível para este CEP.');
  }
  const shippingCents = Number(selectedOption.price_cents);

  // 3. Recálculo server-side do desconto de Kit (3 camisetas por R$219) + cupom
  const kitDiscountCents = Number(cartValidation.kit_discount_cents || 0);
  let couponDiscountCents = 0;
  let appliedCouponCode = '';
  if (payload.coupon_code && String(payload.coupon_code).trim()) {
    const couponResult = await validateAndApplyCoupon({
      code: payload.coupon_code,
      subtotalCents: Math.max(0, subtotalCents - kitDiscountCents),
      isUnai: quote.is_unai,
      cpfDigits: cleanCpf,
    });
    if (!couponResult.valid) {
      throw new Error(couponResult.error);
    }
    couponDiscountCents = couponResult.discountCents;
    appliedCouponCode = couponResult.coupon.code;
  }
  const discountCents = Math.min(subtotalCents, kitDiscountCents + couponDiscountCents);

  // 4. Forma de pagamento, desconto Pix, dinheiro/troco e parcelas
  const rawMethod = String(payment.method || 'pix').trim();
  let paymentMethod = 'pix';
  if (rawMethod === 'credit_card') paymentMethod = 'credit_card';
  else if (rawMethod === 'debit_card') paymentMethod = 'debit_card';
  else if (rawMethod === 'boleto' && settings.boleto_enabled) paymentMethod = 'boleto';
  else if (IN_PERSON_PAYMENT_METHODS.has(rawMethod)) paymentMethod = rawMethod;

  const isInPerson = IN_PERSON_PAYMENT_METHODS.has(paymentMethod);
  const paymentMode = isInPerson ? 'in_person' : 'online';
  const isPickupShipping = selectedOption.code === 'unai_retirada' || selectedOption.code === 'unai_hub_recebimento';

  if (isInPerson && !quote.is_unai) {
    throw new Error(`Pagamento presencial está disponível apenas para entrega ou retirada em ${brandHelpers.cityUfDash}.`);
  }
  if (paymentMethod === 'pix_pickup' && !isPickupShipping) {
    throw new Error('Pix na retirada está disponível apenas quando a forma de recebimento for Retirada na Loja.');
  }

  const itemsAfterCoupon = Math.max(0, subtotalCents - discountCents);
  let pixDiscountCents = 0;
  if (paymentMethod === 'pix') {
    const pixCalc = applyPixDiscount(itemsAfterCoupon, settings.pix_discount_bps);
    pixDiscountCents = pixCalc.discountCents;
  }

  const totalCents = Math.max(100, itemsAfterCoupon - pixDiscountCents + shippingCents);
  const cashInfo =
    paymentMethod === 'cash'
      ? buildCashPayment(
          {
            needChange: Boolean(payment.need_change),
            changeFor: payment.change_for_cents ?? payment.change_for ?? '',
          },
          totalCents
        )
      : { need_change: false, change_for_cents: 0, change_cents: 0 };

  const installments = paymentMethod === 'credit_card'
    ? Math.max(1, Math.min(Number(settings.max_installments || 6), Number(payment.installments || 1)))
    : 1;

  // 5. Número do pedido (aceita CS-XXXXXXXX do navegador ou gera no servidor) e trava de duplicidade
  let orderNumber = generateOrderNumber();
  if (payload.order_number) {
    const candidate = String(payload.order_number).trim().toUpperCase();
    if (!isValidClientOrderNumber(candidate)) {
      throw new Error('Formato de número de pedido inválido.');
    }
    orderNumber = candidate;
  }

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    if ((store.orders || []).some((o) => o.order_number === orderNumber)) {
      const dupErr = new Error('Este número de pedido já foi registrado.');
      dupErr.status = 409;
      throw dupErr;
    }
  } else {
    const existingRows = await query('SELECT id FROM orders WHERE order_number = $1 LIMIT 1', [orderNumber]);
    if (existingRows.length) {
      const dupErr = new Error('Este número de pedido já foi registrado.');
      dupErr.status = 409;
      throw dupErr;
    }
  }

  const initialExpiresAt =
    paymentMethod === 'pix' || paymentMethod === 'credit_card' || paymentMethod === 'debit_card'
      ? new Date(Date.now() + 10 * 60 * 1000).toISOString()
      : paymentMethod === 'boleto'
      ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const orderDraft = {
    order_number: orderNumber,
    prescription_protocol: prescriptionRecord ? prescriptionRecord.protocol : '',
    customer_name: cleanName,
    customer_email: cleanEmail,
    customer_phone: cleanPhone,
    customer_cpf_encrypted: encryptSensitive(cleanCpf),
    customer_cpf_hash: hashSensitive(cleanCpf),
    customer_cpf_last4: cleanCpf.slice(-4),
    marketing_opt_in: Boolean(customer.marketing_opt_in),
    shipping_cep: cleanCep,
    shipping_street: pickup ? brand.address.street : String(shipping.street).trim(),
    shipping_number: pickup ? brand.address.number : String(shipping.number).trim(),
    shipping_complement: String(shipping.complement || '').trim(),
    shipping_neighborhood: pickup ? brand.address.district : String(shipping.neighborhood).trim(),
    shipping_city: pickup ? brand.address.city : String(shipping.city || quote.city || (quote.is_unai ? brand.address.city : '')).trim(),
    shipping_state: pickup ? brand.address.uf : String(shipping.state || quote.uf || 'MG').trim().toUpperCase(),
    shipping_reference: String(shipping.reference || '').trim(),
    is_unai: quote.is_unai,
    shipping_method: selectedOption.code,
    shipping_carrier: selectedOption.carrier,
    shipping_split_mode: shipping.split_mixed_shipping ? 'split' : 'single',
    shipping_deadline_min_days: Number(selectedOption.deadline_min_days || 0),
    shipping_deadline_max_days: Number(selectedOption.deadline_max_days || 1),
    subtotal_cents: subtotalCents,
    discount_cents: discountCents,
    pix_discount_cents: pixDiscountCents,
    shipping_cents: shippingCents,
    total_cents: totalCents,
    coupon_code: appliedCouponCode,
    payment_method: paymentMethod,
    payment_mode: paymentMode,
    in_person_payment_status: isInPerson ? 'pending' : null,
    installments,
    cash_need_change: cashInfo.need_change,
    cash_change_for_cents: cashInfo.change_for_cents,
    cash_change_cents: cashInfo.change_cents,
    expires_at: initialExpiresAt,
  };

  // Reserva atômica de estoque (dispensada quando é orçamento magistral avulso)
  const reservedMeta = prescriptionRecord ? [] : await reserveVariantsAtomically(cartValidation.items);
  const metaByVariant = new Map(reservedMeta.map((r) => [Number(r.variant_id), r]));

  // 6. Cria cobrança no Mercado Pago (exceto pagamento presencial)
  let mpResult;
  if (isInPerson) {
    mpResult = {
      mp_payment_id: null,
      mp_status: paymentMethod === 'cash' ? 'cash_on_delivery' : `in_person_${paymentMethod}`,
      payment_status: 'pending',
      mp_qr_code: '',
      mp_qr_code_base64: '',
      mp_boleto_url: '',
      mp_boleto_barcode: '',
      expires_at: null,
    };
  } else {
    try {
      mpResult = await createMercadoPagoPayment({
        order: orderDraft,
        payer: { name: cleanName, email: cleanEmail, cpf: cleanCpf },
        paymentMethod,
        cardToken: payment.card_token || '',
        installments,
        paymentMethodId: payment.payment_method_id || '',
        issuerId: payment.issuer_id || '',
      });
    } catch (err) {
      await releaseReservedStock(reservedMeta);
      throw err;
    }
  }

  // Se o cartão foi recusado de imediato, libera o estoque imediatamente e informa ao cliente
  if (mpResult.payment_status === 'rejected') {
    await releaseReservedStock(reservedMeta);
    const err = new Error('Pagamento no cartão recusado. Verifique os dados ou tente pagar via Pix com 5% OFF.');
    err.code = 'PAYMENT_REJECTED';
    err.status_detail = mpResult.status_detail || '';
    throw err;
  }

  const isApprovedNow = mpResult.payment_status === 'approved';
  const orderStatus = isApprovedNow ? 'aprovado' : 'recebido';

  const fullOrder = {
    ...orderDraft,
    payment_status: mpResult.payment_status,
    order_status: orderStatus,
    mp_payment_id: mpResult.mp_payment_id,
    mp_status: mpResult.mp_status,
    mp_qr_code: mpResult.mp_qr_code || '',
    mp_qr_code_base64: mpResult.mp_qr_code_base64 || '',
    qr_mime: mpResult.qr_mime || 'image/png',
    mp_boleto_url: mpResult.mp_boleto_url || '',
    mp_boleto_barcode: mpResult.mp_boleto_barcode || '',
    expires_at: mpResult.expires_at || initialExpiresAt,
    paid_at: isApprovedNow ? new Date().toISOString() : null,
    amount_mismatch: false,
    paid_after_cancel: false,
    version: 1,
    tracking_code: '',
    tracking_url: '',
    nfe_number: '',
    nfe_series: '',
    nfe_access_key: '',
    nfe_danfe_url: '',
    stock_reserved: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const orderId = (store.orders?.length || 0) + 1;
    fullOrder.id = orderId;
    store.orders.push(fullOrder);

    const savedItems = cartValidation.items.map((item, idx) => {
      const meta = metaByVariant.get(Number(item.variant_id)) || {};
      const row = {
        id: (store.order_items?.length || 0) + idx + 1,
        order_id: orderId,
        product_id: item.product_id,
        variant_id: item.variant_id,
        sku: item.sku,
        supplier_sku: meta.supplier_sku || '',
        product_name: item.name,
        color_name: item.color_name,
        size: item.size,
        stock_mode: item.stock_mode,
        quantity: item.quantity,
        unit_cost_cents: meta.cost_cents || item.cost_cents || 0,
        unit_price_cents: item.price_cents,
        total_cents: item.line_total_cents,
        lead_time_min_days: item.lead_time_min_days,
        lead_time_max_days: item.lead_time_max_days,
      };
      return row;
    });
    store.order_items.push(...savedItems);
    store.order_status_history.push({
      id: (store.order_status_history?.length || 0) + 1,
      order_id: orderId,
      from_status: '',
      to_status: orderStatus,
      note: isApprovedNow
        ? 'Pagamento aprovado imediatamente.'
        : paymentMethod === 'cash'
        ? `Pedido recebido para pagamento em dinheiro (${formatCashLine(cashInfo)}).`
        : 'Pedido recebido, aguardando pagamento.',
      actor: 'checkout',
      created_at: new Date().toISOString(),
    });

    if (appliedCouponCode) {
      const c = store.coupons.find((x) => x.code === appliedCouponCode);
      if (c) c.uses_count += 1;
    }

    if (prescriptionRecord) {
      await linkPrescriptionToOrder({
        protocol: prescriptionRecord.protocol,
        orderNumber,
        paidNow: isApprovedNow,
      });
    }

    await sendTransactionalEmail({
      order: fullOrder,
      templateKey: isApprovedNow ? 'payment_confirmed' : 'order_received',
    });

    return sanitizeOrderForClient(fullOrder, savedItems);
  }

  // Persistência Postgres Neon
  const [insertedOrder] = await query(
    `INSERT INTO orders (
      order_number, prescription_protocol, customer_name, customer_email, customer_phone,
      customer_cpf_encrypted, customer_cpf_hash, customer_cpf_last4, marketing_opt_in,
      shipping_cep, shipping_street, shipping_number, shipping_complement,
      shipping_neighborhood, shipping_city, shipping_state, shipping_reference, is_unai,
      shipping_method, shipping_carrier, shipping_split_mode,
      shipping_deadline_min_days, shipping_deadline_max_days,
      subtotal_cents, discount_cents, pix_discount_cents, shipping_cents, total_cents,
      coupon_code, payment_method, payment_mode, in_person_payment_status, installments,
      cash_need_change, cash_change_for_cents, cash_change_cents,
      payment_status, order_status,
      mp_payment_id, mp_status, mp_qr_code, mp_qr_code_base64,
      mp_boleto_url, mp_boleto_barcode, expires_at, stock_reserved
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
      $19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,
      $37,$38,$39,$40,$41,$42,$43,$44,$45,$46
    ) RETURNING *`,
    [
      fullOrder.order_number, fullOrder.prescription_protocol, fullOrder.customer_name, fullOrder.customer_email, fullOrder.customer_phone,
      fullOrder.customer_cpf_encrypted, fullOrder.customer_cpf_hash, fullOrder.customer_cpf_last4, fullOrder.marketing_opt_in,
      fullOrder.shipping_cep, fullOrder.shipping_street, fullOrder.shipping_number, fullOrder.shipping_complement,
      fullOrder.shipping_neighborhood, fullOrder.shipping_city, fullOrder.shipping_state, fullOrder.shipping_reference, fullOrder.is_unai,
      fullOrder.shipping_method, fullOrder.shipping_carrier, fullOrder.shipping_split_mode,
      fullOrder.shipping_deadline_min_days, fullOrder.shipping_deadline_max_days,
      fullOrder.subtotal_cents, fullOrder.discount_cents, fullOrder.pix_discount_cents, fullOrder.shipping_cents, fullOrder.total_cents,
      fullOrder.coupon_code, fullOrder.payment_method, fullOrder.payment_mode, fullOrder.in_person_payment_status, fullOrder.installments,
      fullOrder.cash_need_change, fullOrder.cash_change_for_cents, fullOrder.cash_change_cents,
      fullOrder.payment_status, fullOrder.order_status,
      fullOrder.mp_payment_id, fullOrder.mp_status, fullOrder.mp_qr_code, fullOrder.mp_qr_code_base64,
      fullOrder.mp_boleto_url, fullOrder.mp_boleto_barcode, fullOrder.expires_at, !prescriptionRecord,
    ]
  );

  const savedItems = [];
  for (const item of cartValidation.items) {
    const meta = metaByVariant.get(Number(item.variant_id)) || {};
    const [row] = await query(
      `INSERT INTO order_items (
        order_id, product_id, variant_id, sku, supplier_sku, product_name,
        color_name, size, stock_mode, quantity, unit_cost_cents, unit_price_cents,
        total_cents, lead_time_min_days, lead_time_max_days
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING *`,
      [
        insertedOrder.id, item.product_id, item.variant_id, item.sku, meta.supplier_sku || '', item.name,
        item.color_name, item.size, item.stock_mode, item.quantity, meta.cost_cents || item.cost_cents || 0, item.price_cents,
        item.line_total_cents, item.lead_time_min_days, item.lead_time_max_days,
      ]
    );
    savedItems.push(row);
  }

  await query(
    `INSERT INTO order_status_history (order_id, from_status, to_status, note, actor)
     VALUES ($1, '', $2, $3, 'checkout')`,
    [
      insertedOrder.id,
      orderStatus,
      isApprovedNow
        ? 'Pagamento aprovado imediatamente.'
        : paymentMethod === 'cash'
        ? `Pedido recebido para pagamento em dinheiro (${formatCashLine(cashInfo)}).`
        : 'Pedido recebido, aguardando pagamento.',
    ]
  );

  if (appliedCouponCode) {
    await query('UPDATE coupons SET uses_count = uses_count + 1 WHERE code = $1', [appliedCouponCode]);
  }

  if (prescriptionRecord) {
    await linkPrescriptionToOrder({
      protocol: prescriptionRecord.protocol,
      orderNumber,
      paidNow: isApprovedNow,
    });
  }

  await sendTransactionalEmail({
    order: insertedOrder,
    templateKey: isApprovedNow ? 'payment_confirmed' : 'order_received',
  });

  return sanitizeOrderForClient(insertedOrder, savedItems);
}

export function sanitizeOrderForClient(order, items = []) {
  return {
    order_number: order.order_number,
    prescription_protocol: order.prescription_protocol || '',
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    shipping_city: order.shipping_city,
    shipping_state: order.shipping_state,
    shipping_neighborhood: order.shipping_neighborhood,
    is_unai: Boolean(order.is_unai),
    shipping_method: order.shipping_method,
    shipping_carrier: order.shipping_carrier,
    shipping_deadline_min_days: Number(order.shipping_deadline_min_days),
    shipping_deadline_max_days: Number(order.shipping_deadline_max_days),
    subtotal_cents: Number(order.subtotal_cents),
    discount_cents: Number(order.discount_cents),
    pix_discount_cents: Number(order.pix_discount_cents),
    shipping_cents: Number(order.shipping_cents),
    total_cents: Number(order.total_cents),
    coupon_code: order.coupon_code || '',
    payment_method: order.payment_method,
    installments: Number(order.installments || 1),
    cash:
      order.payment_method === 'cash'
        ? {
            need_change: Boolean(order.cash_need_change),
            change_for_cents: Number(order.cash_change_for_cents || 0),
            change_cents: Number(order.cash_change_cents || 0),
          }
        : null,
    cash_line:
      order.payment_method === 'cash'
        ? formatCashLine({
            need_change: Boolean(order.cash_need_change),
            change_for_cents: Number(order.cash_change_for_cents || 0),
            change_cents: Number(order.cash_change_cents || 0),
          })
        : '',
    payment_mode: order.payment_mode || (IN_PERSON_PAYMENT_METHODS.has(order.payment_method) ? 'in_person' : 'online'),
    in_person_payment_status: order.in_person_payment_status || null,
    payment_status: order.payment_status,
    order_status: order.order_status,
    paid_at: order.paid_at || null,
    amount_mismatch: Boolean(order.amount_mismatch),
    paid_after_cancel: Boolean(order.paid_after_cancel),
    version: Number(order.version || 1),
    mp_qr_code: order.mp_qr_code || '',
    mp_qr_code_base64: order.mp_qr_code_base64 || '',
    qr_mime: order.qr_mime || (String(order.mp_qr_code_base64 || '').startsWith('PHN2') ? 'image/svg+xml' : 'image/png'),
    mp_boleto_url: order.mp_boleto_url || '',
    mp_boleto_barcode: order.mp_boleto_barcode || '',
    expires_at: order.expires_at,
    tracking_code: order.tracking_code || '',
    created_at: order.created_at,
    items: items.map((i) => ({
      sku: i.sku,
      product_name: i.product_name,
      color_name: i.color_name,
      size: i.size,
      stock_mode: i.stock_mode,
      quantity: Number(i.quantity),
      unit_price_cents: Number(i.unit_price_cents),
      total_cents: Number(i.total_cents),
    })),
  };
}

export async function getOrderStatusForPolling(orderNumber) {
  const clean = String(orderNumber || '').trim().toUpperCase();
  if (!clean) return null;

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const order = (store.orders || []).find((o) => o.order_number === clean);
    if (!order) return null;
    if (
      order.payment_status === 'pending' &&
      order.expires_at &&
      new Date(order.expires_at).getTime() <= Date.now()
    ) {
      const oItems = (store.order_items || []).filter((i) => i.order_id === order.id);
      if (order.stock_reserved) {
        await releaseReservedStock(oItems);
        order.stock_reserved = false;
      }
      order.payment_status = 'expired';
      order.order_status = 'cancelado';
      order.version = Number(order.version || 1) + 1;
      order.updated_at = new Date().toISOString();
    }
    const items = (store.order_items || []).filter((i) => i.order_id === order.id);
    return sanitizeOrderForClient(order, items);
  }

  const rows = await query('SELECT * FROM orders WHERE order_number = $1 LIMIT 1', [clean]);
  if (!rows.length) return null;
  const items = await query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC', [rows[0].id]);
  return sanitizeOrderForClient(rows[0], items);
}

export async function cancelPendingOrderByCustomer(orderNumber) {
  const clean = String(orderNumber || '').trim().toUpperCase();
  if (!clean) throw Object.assign(new Error('Número do pedido inválido.'), { status: 400 });

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const order = (store.orders || []).find((o) => o.order_number === clean);
    if (!order) throw Object.assign(new Error('Pedido não encontrado.'), { status: 404 });
    if (order.payment_status === 'approved') {
      throw Object.assign(new Error('Pedido já pago não pode ser cancelado por aqui.'), { status: 409 });
    }
    if (order.order_status !== 'cancelado') {
      const items = (store.order_items || []).filter((i) => i.order_id === order.id);
      if (order.stock_reserved) {
        await releaseReservedStock(items);
        order.stock_reserved = false;
      }
      const prev = order.order_status;
      order.order_status = 'cancelado';
      order.payment_status = 'cancelled';
      order.version = Number(order.version || 1) + 1;
      order.updated_at = new Date().toISOString();
      store.order_status_history.push({
        id: store.order_status_history.length + 1,
        order_id: order.id,
        from_status: prev,
        to_status: 'cancelado',
        note: 'Cancelado pelo cliente no checkout.',
        actor: 'customer',
        created_at: order.updated_at,
      });
    }
    const items = (store.order_items || []).filter((i) => i.order_id === order.id);
    return sanitizeOrderForClient(order, items);
  }

  const rows = await query('SELECT * FROM orders WHERE order_number = $1 LIMIT 1', [clean]);
  if (!rows.length) throw Object.assign(new Error('Pedido não encontrado.'), { status: 404 });
  const order = rows[0];
  if (order.payment_status === 'approved') {
    throw Object.assign(new Error('Pedido já pago não pode ser cancelado por aqui.'), { status: 409 });
  }
  if (order.order_status !== 'cancelado') {
    await query(`UPDATE orders SET order_status = 'cancelado', payment_status = 'cancelled', stock_reserved = FALSE, updated_at = NOW() WHERE id = $1`, [order.id]);
    if (order.stock_reserved) {
      const items = await query('SELECT variant_id, quantity FROM order_items WHERE order_id = $1', [order.id]);
      await releaseReservedStock(items);
    }
  }
  return getOrderStatusForPolling(clean);
}

/**
 * Pedidos visíveis para o cliente autenticado, casando e-mail e/ou telefone.
 * Retorna apenas o formato público (sem CPF, custos ou dados internos).
 */
export async function listCustomerOrders({ email, phone } = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = onlyDigits(phone);
  if (!cleanEmail && !cleanPhone) return [];

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const orders = (store.orders || [])
      .filter(
        (order) =>
          (cleanEmail && String(order.customer_email || '').toLowerCase() === cleanEmail) ||
          (cleanPhone && onlyDigits(order.customer_phone) === cleanPhone)
      )
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return orders.map((order) =>
      sanitizeOrderForClient(
        order,
        (store.order_items || []).filter((item) => Number(item.order_id) === Number(order.id))
      )
    );
  }

  const conditions = [];
  const params = [];
  if (cleanEmail) {
    params.push(cleanEmail);
    conditions.push(`LOWER(customer_email) = $${params.length}`);
  }
  if (cleanPhone) {
    params.push(cleanPhone);
    conditions.push(`regexp_replace(customer_phone, '\\D', '', 'g') = $${params.length}`);
  }

  const rows = await query(
    `SELECT * FROM orders WHERE ${conditions.join(' OR ')} ORDER BY created_at DESC LIMIT 50`,
    params
  );
  if (!rows.length) return [];

  const ids = rows.map((row) => row.id);
  const items = await query(
    'SELECT * FROM order_items WHERE order_id = ANY($1::int[])',
    [ids]
  );

  return rows.map((order) =>
    sanitizeOrderForClient(
      order,
      items.filter((item) => Number(item.order_id) === Number(order.id))
    )
  );
}
