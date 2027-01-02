import { query, withTransaction } from '../db/client.js';

const PAYMENTS = ['dinheiro', 'credito', 'debito', 'pix', 'fiado'];

/** Totais de uma venda a partir de preços já lidos do banco (função pura, testável). */
export function buildSaleTotals(lines, { discountCents = 0, payment, receivedCents = 0 }) {
  if (!PAYMENTS.includes(payment)) throw new Error('Forma de pagamento inválida.');
  if (!lines.length) throw new Error('A venda está vazia.');
  const subtotal = lines.reduce((s, l) => s + l.unit_price_cents * l.qty, 0);
  const discount = Math.min(Math.max(0, Math.round(discountCents)), subtotal);
  const total = subtotal - discount;
  let change = 0;
  if (payment === 'dinheiro') {
    if (receivedCents < total) throw new Error('Valor recebido menor que o total da venda.');
    change = receivedCents - total;
  }
  return { subtotal, discount, total, change, received: payment === 'dinheiro' ? receivedCents : total };
}

/** Caixa esperado = fundo + vendas em dinheiro + suprimentos - sangrias. */
export function expectedCash({ openingCents, cashSalesCents, supplyCents, withdrawalCents }) {
  return openingCents + cashSalesCents + supplyCents - withdrawalCents;
}

export async function getOpenSession() {
  const rows = await query("SELECT * FROM pdv_cash_sessions WHERE status = 'open' LIMIT 1");
  return rows[0] || null;
}

export async function openSession({ fundCents, operator }) {
  if (!(fundCents >= 0)) throw new Error('Fundo de troco inválido.');
  if (await getOpenSession()) throw new Error('Já existe um caixa aberto.');
  const rows = await query(
    `INSERT INTO pdv_cash_sessions (operator_email, opening_cents) VALUES ($1, $2) RETURNING *`,
    [operator, Math.round(fundCents)]
  );
  return rows[0];
}

export async function closeSession({ countedCents, operator }) {
  return withTransaction(async (tx) => {
    const [session] = await tx("SELECT * FROM pdv_cash_sessions WHERE status = 'open' FOR UPDATE");
    if (!session) throw new Error('Não há caixa aberto.');
    const [sums] = await tx(
      `SELECT
         COALESCE((SELECT SUM(total_cents) FROM pdv_sales WHERE session_id = $1 AND payment_method = 'dinheiro'), 0) AS cash_sales,
         COALESCE((SELECT SUM(amount_cents) FROM pdv_cash_movements WHERE session_id = $1 AND kind = 'suprimento'), 0) AS supply,
         COALESCE((SELECT SUM(amount_cents) FROM pdv_cash_movements WHERE session_id = $1 AND kind = 'sangria'), 0) AS withdrawal`,
      [session.id]
    );
    const expected = expectedCash({
      openingCents: session.opening_cents,
      cashSalesCents: Number(sums.cash_sales),
      supplyCents: Number(sums.supply),
      withdrawalCents: Number(sums.withdrawal),
    });
    const counted = Math.round(countedCents);
    const [closed] = await tx(
      `UPDATE pdv_cash_sessions SET status = 'closed', closed_at = NOW(), expected_cents = $2,
         counted_cents = $3, difference_cents = $4 WHERE id = $1 RETURNING *`,
      [session.id, expected, counted, counted - expected]
    );
    return { ...closed, operator };
  });
}

export async function addMovement({ kind, amountCents, reason, operator }) {
  if (!['sangria', 'suprimento'].includes(kind)) throw new Error('Tipo de movimento inválido.');
  if (!(amountCents > 0)) throw new Error('Valor do movimento deve ser maior que zero.');
  if (!String(reason || '').trim()) throw new Error('Informe o motivo do movimento.');
  const session = await getOpenSession();
  if (!session) throw new Error('Abra o caixa antes de movimentar dinheiro.');
  const rows = await query(
    `INSERT INTO pdv_cash_movements (session_id, kind, amount_cents, reason, operator_email)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [session.id, kind, Math.round(amountCents), String(reason).trim().slice(0, 200), operator]
  );
  return rows[0];
}

/** Busca produto por código de barras, SKU ou nome, ou orçamento de receita aprovado (RX-...). */
export async function searchVariants(term) {
  const t = String(term || '').trim();
  if (!t) return [];
  const variantRows = await query(
    `SELECT pv.id AS variant_id, pv.sku, pv.ean, pv.stock_qty, pv.price_cents, pv.cost_cents,
            p.name AS product_name, pv.color_name, pv.size
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     WHERE pv.active = TRUE AND p.active = TRUE
       AND (pv.ean = $1 OR UPPER(pv.sku) = UPPER($1) OR p.name ILIKE '%' || $1 || '%')
     ORDER BY p.name, pv.size
     LIMIT 10`,
    [t]
  );
  const rxRows = await query(
    `SELECT id, protocol, customer_name, patient_name, quoted_total_cents, status
     FROM prescriptions
     WHERE quoted_total_cents > 0
       AND status IN ('orcamento_enviado', 'aprovada', 'em_manipulacao', 'pronta')
       AND (UPPER(protocol) = UPPER($1) OR customer_name ILIKE '%' || $1 || '%' OR patient_name ILIKE '%' || $1 || '%')
     ORDER BY created_at DESC
     LIMIT 5`,
    [t]
  ).catch(() => []);

  const mappedRx = rxRows.map((rx) => ({
    variant_id: null,
    prescription_protocol: rx.protocol,
    sku: rx.protocol,
    ean: rx.protocol,
    stock_qty: 1,
    price_cents: Number(rx.quoted_total_cents),
    cost_cents: 0,
    product_name: `Orçamento ${rx.protocol} — ${rx.patient_name || rx.customer_name}`,
    color_name: 'Fórmula Manipulada',
    size: rx.status,
  }));

  return [...mappedRx, ...variantRows].slice(0, 12);
}

/**
 * Registra a venda de forma atômica: baixa o estoque de cada item e grava a venda.
 * Se qualquer item faltar no estoque, nada é gravado. Preços vêm do banco.
 */
export async function recordSale({ items, discountCents = 0, payment, receivedCents = 0, operator }) {
  if (!Array.isArray(items) || !items.length) throw new Error('A venda está vazia.');
  return withTransaction(async (tx) => {
    const [session] = await tx("SELECT * FROM pdv_cash_sessions WHERE status = 'open' FOR UPDATE");
    if (!session) throw new Error('Abra o caixa antes de vender.');

    const lines = [];
    for (const it of items) {
      const rxProtocol = String(it.prescription_protocol || '').trim().toUpperCase();
      if (rxProtocol) {
        const [rx] = await tx(
          `SELECT protocol, customer_name, patient_name, quoted_total_cents
           FROM prescriptions WHERE UPPER(protocol) = $1 AND quoted_total_cents > 0 LIMIT 1`,
          [rxProtocol]
        );
        if (!rx) throw new Error(`Orçamento ${rxProtocol} não encontrado ou sem valor.`);
        lines.push({
          variant_id: null,
          prescription_protocol: rx.protocol,
          sku: rx.protocol,
          product_name: `Receita ${rx.protocol} (${rx.patient_name || rx.customer_name})`,
          qty: 1,
          unit_price_cents: Number(rx.quoted_total_cents),
          unit_cost_cents: 0,
        });
        continue;
      }

      const variantId = Number(it.variant_id);
      const qty = Math.floor(Number(it.qty));
      if (!variantId || !(qty > 0)) throw new Error('Item inválido na venda.');
      const [row] = await tx(
        `UPDATE product_variants pv SET stock_qty = pv.stock_qty - $2,
           status = CASE WHEN pv.stock_qty - $2 <= 0 THEN 'esgotado' ELSE pv.status END,
           updated_at = NOW()
         FROM products p
         WHERE pv.id = $1 AND p.id = pv.product_id AND p.active = TRUE AND pv.active = TRUE AND pv.stock_qty >= $2
         RETURNING pv.id, pv.sku, pv.price_cents, pv.cost_cents, p.name AS product_name, pv.color_name, pv.size`,
        [variantId, qty]
      );
      if (!row) throw new Error(`Estoque insuficiente ou item inativo (variante ${variantId}).`);
      lines.push({
        variant_id: row.id,
        prescription_protocol: '',
        sku: row.sku,
        product_name: `${row.product_name} ${row.color_name} ${row.size}`.trim(),
        qty,
        unit_price_cents: Number(row.price_cents),
        unit_cost_cents: Number(row.cost_cents),
      });
    }

    const totals = buildSaleTotals(lines, { discountCents, payment, receivedCents });
    const [sale] = await tx(
      `INSERT INTO pdv_sales (session_id, operator_email, subtotal_cents, discount_cents, total_cents,
         payment_method, received_cents, change_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [session.id, operator, totals.subtotal, totals.discount, totals.total, payment, totals.received, totals.change]
    );
    for (const l of lines) {
      await tx(
        `INSERT INTO pdv_sale_items (sale_id, variant_id, prescription_protocol, sku, product_name, qty, unit_price_cents, unit_cost_cents, line_total_cents)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [sale.id, l.variant_id, l.prescription_protocol || '', l.sku, l.product_name, l.qty, l.unit_price_cents, l.unit_cost_cents, l.unit_price_cents * l.qty]
      );
    }
    return { ...sale, items: lines };
  });
}
