import { createAdminRecordSeed } from '../services/adminAuth.js';
import { getClient } from '../../clients/registry.js';
import { brand, brandHelpers } from '../config/brand.js';

/**
 * Estado inicial do cliente ativo (CLIENT, padrão vivinaturalis).
 * Configurações da loja vêm de clients/<slug>/brand.js; o catálogo vem de
 * clients/<slug>/seed.js. Usado pelo seed do Postgres e pelo modo local.
 */

const isProduction = () =>
  process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';

/** Senha padrão só existe em desenvolvimento. Em produção a env é obrigatória. */
function initialAdminPassword() {
  if (process.env.ADMIN_INITIAL_PASSWORD) return process.env.ADMIN_INITIAL_PASSWORD;
  if (isProduction()) {
    throw new Error('Defina ADMIN_INITIAL_PASSWORD antes de rodar em produção.');
  }
  return 'Vivi#2026!';
}

function buildAdminUsers() {
  const users = [
    {
      id: 1,
      ...createAdminRecordSeed({
        name: 'Farmacêutica Responsável',
        email: process.env.ADMIN_INITIAL_EMAIL || `admin@${brand.domain}`,
        password: initialAdminPassword(),
        totpSecret: process.env.ADMIN_INITIAL_TOTP_SECRET || (isProduction() ? '' : 'JBSWY3DPEHPK3PXP'),
        totpEnabled: Boolean(process.env.ADMIN_INITIAL_TOTP_SECRET) || !isProduction(),
      }),
      last_login_at: null,
      created_at: '2026-11-30T10:00:00Z',
    },
  ];
  // Acesso de suporte do desenvolvedor: só é criado se a senha vier por env.
  if (process.env.ADMIN_KAKUI_PASSWORD) {
    users.push({
      id: 2,
      ...createAdminRecordSeed({
        name: 'Kakui Admin',
        email: process.env.ADMIN_KAKUI_EMAIL || 'kakui@gmail.com',
        password: process.env.ADMIN_KAKUI_PASSWORD,
        totpSecret: '',
        totpEnabled: false,
      }),
      last_login_at: null,
      created_at: '2026-11-30T11:44:00Z',
    });
  }
  return users;
}

export function createInitialLocalState() {
  const a = brand.address;
  const store_settings = {
    id: 1,
    store_name: brand.name,
    legal_name: brand.legalName,
    cnpj: brand.cnpj,
    city: a.city,
    state: a.uf,
    origin_cep: a.cep.replace(/\D/g, ''),
    unai_cep_start: brand.localDelivery.cepStart,
    unai_cep_end: brand.localDelivery.cepEnd,
    whatsapp: process.env.STORE_WHATSAPP || brand.whatsapp,
    phone_primary: brand.phones[0] || '',
    phone_secondary: brand.phones[1] || '',
    instagram: brand.instagram,
    email: brand.email,
    address: brand.copy.footerAddress || brandHelpers.fullAddress,
    support_hours: brand.hours.full,
    announcement_text:
      brand.copy.announcement ||
      `Envie sua receita e receba o orçamento pelo WhatsApp • Entrega hoje em ${a.city} • Retirada na ${brandHelpers.streetLine}`,
    pix_discount_bps: 0,
    max_installments: 3,
    no_interest_installments: 3,
    min_installment_cents: 3000,
    boleto_enabled: true,
    free_shipping_unai_cents: 15000,
    free_shipping_mg_df_cents: 25000,
    free_shipping_national_cents: 35000,
    local_pickup_enabled: true,
    local_pickup_address: brand.copy.pickupAddress || `${brand.name} — ${brandHelpers.shortAddress}`,
    local_pickup_hours: brand.hours.short,
    pharmacist_name: brand.pharmacist.name,
    pharmacist_crf: brand.pharmacist.crf,
    anvisa_notice:
      'Venda sob prescrição de profissional habilitado, podendo este ser o nosso farmacêutico. A automedicação pode representar risco à saúde.',
    prescription_validity_days: 30,
    quote_validity_days: 7,
  };

  const {
    categories,
    suppliers,
    unai_neighborhoods,
    banners,
    products,
    product_images,
    product_reviews,
    product_questions,
    coupons,
    raw_materials,
  } = getClient().createCatalog();

  const admin_users = buildAdminUsers();

  return {
    store_settings,
    categories,
    suppliers,
    unai_neighborhoods,
    banners,
    products,
    product_images,
    product_reviews,
    product_questions,
    stock_notifications: [],
    coupons,
    orders: [],
    order_items: [],
    order_status_history: [],
    webhook_events: [],
    email_logs: [],
    rate_limits: new Map(),
    admin_users,
    admin_sessions: [],
    customer_profiles: [],
    customer_sessions: [],
    audit_logs: [],
    supplier_sync_logs: [],
    error_logs: [],
    return_requests: [],
    lgpd_requests: [],
    prescriptions: [],
    prescription_files: [],
    prescription_events: [],
    raw_materials,
    duty_shifts: [],
  };
}
