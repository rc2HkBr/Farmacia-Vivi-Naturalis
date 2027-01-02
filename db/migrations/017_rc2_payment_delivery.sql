-- A confirmação do Mercado Pago grava paid_at, mas a coluna nunca tinha sido criada.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

-- Quando o app RC2 confirmou que recebeu o aviso de pagamento.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS rc2_payment_ack_at TIMESTAMPTZ;

-- Pagamentos de antes desta versão não viram aviso novo.
UPDATE orders SET rc2_payment_ack_at = NOW()
WHERE payment_status = 'approved' AND rc2_payment_ack_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_rc2_pending_payments
  ON orders(id) WHERE payment_status = 'approved' AND payment_mode = 'online' AND rc2_payment_ack_at IS NULL;
