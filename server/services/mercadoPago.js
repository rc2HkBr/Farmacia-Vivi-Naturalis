import crypto from 'node:crypto';
import { brand, brandHelpers } from '../config/brand.js';
import { readIntegrationSecret } from './integrationSecrets.js';

/** Token do painel (Integrações) tem prioridade; a variável de ambiente do deploy é reserva. */
async function getAccessToken() {
  const fromPanel = (await readIntegrationSecret('mercadopago', 'access_token')).trim();
  if (fromPanel) return fromPanel;
  return process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '';
}

export const hasMercadoPagoToken = async () => Boolean(await getAccessToken());

/** Usado pelo webhook: assinatura do painel ou, na falta, a variável de ambiente. */
export async function getWebhookSecret() {
  const fromPanel = (await readIntegrationSecret('mercadopago', 'webhook_secret')).trim();
  if (fromPanel) return fromPanel;
  return process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() || '';
}

/** Testa o token chamando a API do Mercado Pago. Não grava nada. */
export async function testMercadoPagoConnection() {
  const token = await getAccessToken();
  if (!token) return { ok: false, error: 'Cole o Access Token antes de testar.' };
  const res = await fetch('https://api.mercadopago.com/users/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.message || 'Token recusado pelo Mercado Pago.' };
  }
  // Avisos que o teste simples não mostrava: a chave pode ser válida e mesmo assim
  // não gerar Pix (ex.: credencial de um usuário de teste do Mercado Pago).
  const warnings = [];
  const tags = Array.isArray(data.tags) ? data.tags : [];
  const isTestUser = tags.includes('test_user') || token.startsWith('TEST-');
  if (isTestUser) {
    warnings.push('Estas chaves são de uma conta de TESTE do Mercado Pago. Conta de teste não gera Pix de verdade: use as credenciais de produção da conta da farmácia.');
  }
  if (data.site_id && data.site_id !== 'MLB') {
    warnings.push(`A conta é de outro país (${data.site_id}). O Pix só funciona em conta do Brasil.`);
  }
  const publicKey = (await readIntegrationSecret('mercadopago', 'public_key')).trim()
    || process.env.MERCADOPAGO_PUBLIC_KEY?.trim() || process.env.VITE_MERCADOPAGO_PUBLIC_KEY?.trim() || '';
  if (publicKey && publicKey.startsWith('TEST-') !== token.startsWith('TEST-')) {
    warnings.push('A Public Key e o Access Token são de ambientes diferentes (um de teste e outro de produção). Cole os dois da mesma tela de credenciais.');
  }
  if (!isTestUser) {
    warnings.push('Para receber Pix, a conta precisa ter uma chave Pix cadastrada no app do Mercado Pago (Seu negócio > Pix > Chaves).');
  }
  return {
    ok: true,
    nickname: data.nickname || '',
    environment: isTestUser ? 'teste' : 'produção',
    account_type: isTestUser ? 'usuário de teste' : 'conta real',
    site_id: data.site_id || '',
    warnings,
  };
}

function getWebhookBaseUrl() {
  const base = process.env.PUBLIC_BASE_URL?.trim() || 'http://localhost:5173';
  return base.replace(/\/+$/, '');
}

function buildDemoSvgQrBase64(orderNumber, totalCents) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
    <rect width="220" height="220" fill="#FFFFFF"/>
    <rect x="14" y="14" width="52" height="52" fill="none" stroke="#111111" stroke-width="8"/>
    <rect x="30" y="30" width="20" height="20" fill="#111111"/>
    <rect x="154" y="14" width="52" height="52" fill="none" stroke="#111111" stroke-width="8"/>
    <rect x="170" y="30" width="20" height="20" fill="#111111"/>
    <rect x="14" y="154" width="52" height="52" fill="none" stroke="#111111" stroke-width="8"/>
    <rect x="30" y="170" width="20" height="20" fill="#111111"/>
    <rect x="84" y="84" width="52" height="52" fill="#B84A2C"/>
    <text x="110" y="114" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">PIX DEMO</text>
    <text x="110" y="206" fill="#57534E" font-family="monospace" font-size="10" text-anchor="middle">${orderNumber} • ${(totalCents / 100).toFixed(2)}</text>
  </svg>`;
  return Buffer.from(svg, 'utf8').toString('base64');
}

export async function createMercadoPagoPayment({
  order,
  payer,
  paymentMethod,
  cardToken = '',
  installments = 1,
  paymentMethodId = '',
  issuerId = '',
}) {
  const token = await getAccessToken();
  const amount = Number((order.total_cents / 100).toFixed(2));
  const pixExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  const boletoExpiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

  // Em produção nunca gerar Pix/boleto de mentira: sem credencial, o pagamento fica indisponível.
  if (!token && (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production')) {
    throw Object.assign(
      new Error('Pagamento online temporariamente indisponível. Tente novamente em instantes ou pague na retirada.'),
      { status: 503 }
    );
  }

  // Modo Sandbox Local Determinístico quando MERCADOPAGO_ACCESS_TOKEN não está configurado
  if (!token) {
    const fakeId = `mp_sandbox_${crypto.randomBytes(6).toString('hex')}`;
    if (paymentMethod === 'pix') {
      const stripAccents = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      const pixName = stripAccents(brand.name);
      const pixCity = stripAccents(brand.address.city);
      const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;
      const qrText = `00020126580014BR.GOV.BCB.PIX0136${brand.slug}-${pixCity.toLowerCase()}-sandbox-${order.order_number}5204000053039865406${amount.toFixed(2)}5802BR${tlv('59', pixName)}${tlv('60', pixCity)}62070503***6304ABCD`;
      return {
        mp_payment_id: fakeId,
        mp_status: 'pending',
        payment_status: 'pending',
        mp_qr_code: qrText,
        mp_qr_code_base64: buildDemoSvgQrBase64(order.order_number, order.total_cents),
        qr_mime: 'image/svg+xml',
        expires_at: pixExpiresAt.toISOString(),
        sandbox_mock: true,
      };
    }

    if (paymentMethod === 'boleto') {
      return {
        mp_payment_id: fakeId,
        mp_status: 'pending',
        payment_status: 'pending',
        mp_boleto_url: `${getWebhookBaseUrl()}/rastrear?pedido=${encodeURIComponent(order.order_number)}`,
        mp_boleto_barcode: '23793.38128 60000.000003 00000.000406 1 99990000010000',
        expires_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        sandbox_mock: true,
      };
    }

    // Cartão de crédito em sandbox local: token "FORCE_REJECT" simula recusa para testes
    if (cardToken === 'FORCE_REJECT') {
      return {
        mp_payment_id: fakeId,
        mp_status: 'rejected',
        payment_status: 'rejected',
        status_detail: 'cc_rejected_insufficient_amount',
        sandbox_mock: true,
      };
    }

    return {
      mp_payment_id: fakeId,
      mp_status: 'approved',
      payment_status: 'approved',
      sandbox_mock: true,
    };
  }

  const nameParts = String(payer.name || '').trim().split(/\s+/);
  const firstName = nameParts[0] || 'Cliente';
  const lastName = nameParts.slice(1).join(' ') || 'Cliente';

  const payload = {
    transaction_amount: amount,
    description: `Pedido ${order.order_number} — ${brand.name} ${brandHelpers.cityUfDash}`,
    external_reference: order.order_number,
    notification_url: `${getWebhookBaseUrl()}/api/webhooks/mercadopago`,
    payer: {
      email: payer.email,
      first_name: firstName,
      last_name: lastName,
      identification: {
        type: 'CPF',
        number: payer.cpf,
      },
    },
  };

  if (paymentMethod === 'pix') {
    payload.payment_method_id = 'pix';
    payload.date_of_expiration = pixExpiresAt.toISOString();
  } else if (paymentMethod === 'boleto') {
    payload.payment_method_id = 'bolbradesco';
    payload.date_of_expiration = boletoExpiresAt.toISOString();
    payload.payer.address = {
      zip_code: order.shipping_cep,
      street_name: order.shipping_street,
      street_number: order.shipping_number,
      neighborhood: order.shipping_neighborhood,
      city: order.shipping_city,
      federal_unit: order.shipping_state,
    };
  } else if (paymentMethod === 'credit_card') {
    if (!cardToken) {
      throw new Error('Token do cartão ausente. Refaça os dados do cartão.');
    }
    payload.token = cardToken;
    payload.installments = Math.max(1, Number(installments) || 1);
    if (paymentMethodId) payload.payment_method_id = paymentMethodId;
    if (issuerId) payload.issuer_id = issuerId;
  }

  const res = await fetch('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': `${brand.slug}-${order.order_number}-${paymentMethod}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const msg = data?.message || data?.cause?.[0]?.description || 'Falha ao processar pagamento no Mercado Pago.';
    throw new Error(msg);
  }

  const statusMap = {
    approved: 'approved',
    authorized: 'pending',
    in_process: 'pending',
    pending: 'pending',
    rejected: 'rejected',
    cancelled: 'cancelled',
    refunded: 'refunded',
  };

  return {
    mp_payment_id: String(data.id),
    mp_status: data.status,
    payment_status: statusMap[data.status] || 'pending',
    status_detail: data.status_detail || '',
    mp_qr_code: data.point_of_interaction?.transaction_data?.qr_code || '',
    mp_qr_code_base64: data.point_of_interaction?.transaction_data?.qr_code_base64 || '',
    qr_mime: 'image/png',
    mp_boleto_url: data.transaction_details?.external_resource_url || '',
    mp_boleto_barcode: data.barcode?.content || '',
    expires_at:
      paymentMethod === 'pix'
        ? new Date(Date.now() + 35 * 60 * 1000).toISOString()
        : paymentMethod === 'boleto'
        ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
        : null,
  };
}

export async function fetchMercadoPagoPaymentStatus(mpPaymentId) {
  const token = await getAccessToken();
  if (!token) {
    return null;
  }
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  return res.json();
}
