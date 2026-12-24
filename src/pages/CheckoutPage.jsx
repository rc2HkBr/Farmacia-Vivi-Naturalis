import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Chip, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { cartStore } from '../store/cart.js';
import {
  bindErrorClearOnInput,
  calcPixCents,
  formatBRL,
  formatCashLine,
  initCardTilt,
  parseReaisToCents,
  renderSuccessCheckMarkup,
  renderThinkingStatesMarkup,
  showToast,
  startThinkingStates,
  swapTextState,
  triggerErrorShake,
  triggerSuccessCheck,
} from '../utils/format.js';
import { Link } from '../components/Link.jsx';
import { brand, brandHelpers } from '../config/brand.js';
import { Shine } from '@animate-ui/react/primitives/effects/shine';

function loadMercadoPagoSdk() {
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.mercadopago.com/js/v2';
    script.async = true;
    script.onload = () => resolve(window.MercadoPago);
    script.onerror = () => reject(new Error('Não foi possível carregar o SDK do Mercado Pago.'));
    document.head.appendChild(script);
  });
}

const DRAFT_KEY = 'store_checkout_draft_v1';
const REMEMBER_KEY = 'store_remember_customer_v1';
const PENDING_PAYMENT_KEY = 'store_pending_payment_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function loadDraft() {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed?._ts && Date.now() - parsed._ts > DAY_MS) {
      window.sessionStorage.removeItem(DRAFT_KEY);
      return {};
    }
    return parsed || {};
  } catch {
    return {};
  }
}

function saveDraft(draft) {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, _ts: Date.now() }));
  } catch {
    // ignore
  }
}

function loadRememberedCustomer() {
  try {
    const raw = window.localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?._ts && Date.now() - parsed._ts > 30 * DAY_MS) {
      window.localStorage.removeItem(REMEMBER_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveRememberedCustomer(draft, enabled) {
  try {
    if (!enabled) {
      window.localStorage.removeItem(REMEMBER_KEY);
      return;
    }
    window.localStorage.setItem(
      REMEMBER_KEY,
      JSON.stringify({
        name: draft.name,
        phone: draft.phone,
        email: draft.email,
        cpf: draft.cpf,
        cep: draft.cep,
        street: draft.street,
        number: draft.number,
        complement: draft.complement,
        neighborhood: draft.neighborhood,
        city: draft.city,
        state: draft.state,
        _ts: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

function savePendingPayment(order) {
  try {
    window.localStorage.setItem(
      PENDING_PAYMENT_KEY,
      JSON.stringify({
        order_number: order.order_number,
        total_cents: order.total_cents,
        items: (order.items || []).map((i) => ({
          product_name: i.product_name,
          size: i.size,
          quantity: i.quantity,
        })),
        _ts: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

function maskCPF(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function maskPhone(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function maskCEP(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

function detectCardBrand(digits) {
  if (/^4/.test(digits)) return 'VISA';
  if (/^(5[1-5]|222[1-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'MASTERCARD';
  if (/^3[47]/.test(digits)) return 'AMEX';
  if (/^(4011|4312|4389|4514|4576|5041|5066|509|6277|6362|6363|650|6516|6550)/.test(digits)) return 'ELO';
  if (/^6062/.test(digits)) return 'HIPERCARD';
  return 'MERCADO PAGO';
}

function formatCardPreviewNumber(digits) {
  const clean = String(digits || '').replace(/\D+/g, '').slice(0, 16);
  if (!clean) return '•••• •••• •••• ••••';
  const padded = clean.padEnd(16, '•');
  return `${padded.slice(0, 4)} ${padded.slice(4, 8)} ${padded.slice(8, 12)} ${padded.slice(12, 16)}`;
}

export function isValidCPFClient(cpfRaw) {
  const d = String(cpfRaw || '').replace(/\D+/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i);
  let r = (sum * 10) % 11;
  if (r >= 10) r = 0;
  if (r !== Number(d[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(d[i]) * (11 - i);
  r = (sum * 10) % 11;
  if (r >= 10) r = 0;
  return r === Number(d[10]);
}

function computeKitPreviewDiscount(items) {
  const byProduct = new Map();
  for (const item of items) {
    const isFormula =
      item.product_kind === 'formula' ||
      item.category_slug === 'protocolos' ||
      item.product_kind === 'dermocosmetico' ||
      item.product_kind === 'floral' ||
      item.product_kind === 'homeopatia';
    if (!isFormula) continue;
    const pid = Number(item.product_id || 0);
    const price = Number(item.price_cents || 0);
    if (!pid || price <= 0) continue;
    if (!byProduct.has(pid) || price < byProduct.get(pid)) byProduct.set(pid, price);
  }
  const prices = [...byProduct.values()].sort((a, b) => a - b);
  const sets = Math.floor(prices.length / 3);
  if (sets <= 0) return 0;
  let d = 0;
  for (let s = 0; s < sets; s++) {
    d += Math.round((prices[s * 3] + prices[s * 3 + 1] + prices[s * 3 + 2]) * 0.1);
  }
  return d;
}

const CLOSING_STATES_BY_METHOD = {
  credit_card: ['Validando estoque e CEP...', 'Autorizando no Mercado Pago...', 'Finalizando seu pedido...'],
  pix: ['Validando estoque e CEP...', 'Aplicando 5% OFF no Pix...', 'Gerando QR Code de pagamento...'],
  boleto: ['Validando estoque e CEP...', 'Gerando código do boleto...', 'Finalizando seu pedido...'],
  cash: ['Validando estoque e CEP...', 'Registrando troco e pedido...', 'Preparando confirmação no WhatsApp...'],
  pix_pickup: ['Validando estoque e retirada...', 'Registrando Pix na retirada...', 'Preparando confirmação no WhatsApp...'],
  card_machine_credit: ['Validando estoque e CEP...', 'Registrando crédito na maquininha...', 'Preparando confirmação no WhatsApp...'],
  card_machine_debit: ['Validando estoque e CEP...', 'Registrando débito na maquininha...', 'Preparando confirmação no WhatsApp...'],
  whatsapp_arrange: ['Validando estoque e CEP...', 'Registrando pedido na loja...', 'Abrindo atendimento no WhatsApp...'],
};

function generateClientOrderNumber() {
  const bytes = new Uint8Array(4);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `CS-${hex}`;
}

const PIX_PENDING_STATES = [
  'Aguardando pagamento no banco...',
  'Conferindo confirmação Pix...',
  'Atualizando pedido ao vivo...',
];

// Campo de texto do checkout em HeroUI v3 (TextField + Label + Input).
// Mantém as classes existentes no <Input> (field-control / t-input) para o layout e
// para o shake de erro (triggerErrorShake procura `.t-input` dentro do wrapper).
function CkTextField({ name, type, label, value, onChange, required, className = 'w-full', inputClassName = 'field-control', inputRef, ...inputProps }) {
  return (
    <TextField
      name={name}
      type={type}
      isRequired={required}
      validationBehavior="native"
      value={value}
      onChange={onChange}
      className={className}
    >
      {/* O HeroUI já marca campos obrigatórios com *, então removemos o * do texto */}
      <Label className="field-label">{required && typeof label === 'string' ? label.replace(/\s*\*\s*$/, '') : label}</Label>
      <Input ref={inputRef} className={inputClassName} {...inputProps} />
    </TextField>
  );
}

export function CheckoutPage({ settings = {} }) {
  const [items, setItems] = useState(() => cartStore.getItems());
  const [prescriptionCtx, setPrescriptionCtx] = useState(null);
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState('');
  const remembered = loadRememberedCustomer();
  const [rememberMe, setRememberMe] = useState(() => Boolean(remembered));
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => ({
    name: remembered?.name || '',
    cpf: remembered?.cpf || '',
    email: remembered?.email || '',
    phone: remembered?.phone || '',
    marketing_opt_in: false,
    cep: remembered?.cep || cartStore.getSavedCep() || '',
    street: remembered?.street || '',
    number: remembered?.number || '',
    complement: remembered?.complement || '',
    neighborhood: remembered?.neighborhood || '',
    city: remembered?.city || '',
    state: remembered?.state || '',
    reference: '',
    split_mixed_shipping: false,
    shipping_method: '',
    payment_method: 'pix',
    installments: 1,
    cash_need_change: false,
    cash_change_for: '',
    coupon_code: cartStore.getSavedCoupon() || '',
    ...loadDraft(),
  }));

  const [shippingQuote, setShippingQuote] = useState(null);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [copyPixMsg, setCopyPixMsg] = useState('');

  // Campos efêmeros de cartão (nunca gravados em sessionStorage por segurança PCI)
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardMonth, setCardMonth] = useState('');
  const [cardYear, setCardYear] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardDemoToken, setCardDemoToken] = useState('SANDBOX_APPROVED_TOKEN');

  const cpfWrapRef = useRef(null);
  const cpfInputRef = useRef(null);
  const cashWrapRef = useRef(null);
  const couponWrapRef = useRef(null);
  const submitLabelRef = useRef(null);
  const closingThinkRef = useRef(null);
  const tiltContainerRef = useRef(null);
  const confirmationRef = useRef(null);
  const pixThinkRef = useRef(null);
  const copyPixLabelRef = useRef(null);

  const pixDiscountBps = Number(settings.pix_discount_bps ?? 0);
  const maxInstallments = Number(settings.max_installments ?? 6);
  const noInterestInstallments = Number(settings.no_interest_installments ?? 3);
  const hasMpPublicKey = Boolean(import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY);

  const updateDraft = (patch) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveDraft(next);
      return next;
    });
  };

  const refreshShippingQuote = async (targetDraft = draft, rxOverride = prescriptionCtx) => {
    const cleanCep = String(targetDraft.cep || '').replace(/\D+/g, '');
    if (cleanCep.length !== 8) {
      setShippingQuote(null);
      return null;
    }
    try {
      const quote = await apiClient.quoteShipping({
        cep: cleanCep,
        neighborhood: targetDraft.neighborhood,
        split_mixed_shipping: targetDraft.split_mixed_shipping,
        ...(rxOverride
          ? { prescription_protocol: rxOverride.protocol, prescription_token: rxOverride.token }
          : { items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })) }),
      });
      if (brand.shipping?.localOnly) {
        quote.options = (quote.options || []).filter((option) => option.code.startsWith('unai_'));
      }
      setShippingQuote(quote);
      setDraft((prev) => {
        const next = { ...prev };
        if (quote.address) {
          if (!next.street && quote.address.logradouro) next.street = quote.address.logradouro;
          if (!next.neighborhood && quote.address.bairro) next.neighborhood = quote.address.bairro;
          if (quote.address.localidade) next.city = quote.address.localidade;
          if (quote.uf) next.state = quote.uf;
        }
        if (!next.neighborhood && quote.is_unai && quote.neighborhoods?.length) {
          next.neighborhood = quote.neighborhoods[0].name;
        }
        if (!quote.options.some((o) => o.code === next.shipping_method)) {
          next.shipping_method = quote.options[0]?.code || '';
        }
        if (!quote.is_unai && next.payment_method === 'cash') {
          next.payment_method = 'pix';
        }
        saveDraft(next);
        return next;
      });
      return quote;
    } catch {
      setShippingQuote(null);
      return null;
    }
  };

  const applyCouponIfPresent = async (codeOverride = draft.coupon_code) => {
    const cleanCode = String(codeOverride || '').trim().toUpperCase();
    if (!cleanCode) {
      setAppliedCoupon(null);
      setCouponError('');
      return;
    }
    try {
      const res = await apiClient.validateCoupon({
        code: cleanCode,
        cep: draft.cep,
        cpf: draft.cpf,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      });
      setAppliedCoupon(res);
      setCouponError('');
      cartStore.saveCoupon(cleanCode);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
      if (couponWrapRef.current) triggerErrorShake(couponWrapRef.current, err.message);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnOrder = params.get('pagamento');
    const rxProtocol = String(params.get('receita') || '').trim().toUpperCase();
    const rxToken = String(params.get('token') || '').trim();

    if (returnOrder) {
      apiClient
        .getOrderStatus(returnOrder)
        .then((res) => {
          if (res?.order) setCreatedOrder(res.order);
        })
        .catch(() => {});
    }

    if (rxProtocol) {
      setPrescriptionLoading(true);
      apiClient
        .trackPrescription(rxProtocol, '', rxToken)
        .then((res) => {
          const tracking = res?.tracking;
          if (!tracking || Number(tracking.quoted_total_cents || 0) <= 0) {
            setPrescriptionError('Este protocolo ainda não possui orçamento aprovado para pagamento.');
            return;
          }
          const quoteItems = Array.isArray(tracking.quote_items) && tracking.quote_items.length
            ? tracking.quote_items
            : [{ description: `Fórmula manipulada — ${tracking.protocol}`, quantity: 1, unit_price_cents: tracking.quoted_total_cents }];
          const mappedItems = quoteItems.map((qi, idx) => ({
            variant_id: `rx-${idx + 1}`,
            name: qi.description,
            color_name: qi.capsule_type || 'Manipulado',
            size: qi.excipient || 'Sob medida',
            quantity: Number(qi.quantity || 1),
            price_cents: Number(qi.unit_price_cents || 0),
          }));
          const ctx = { protocol: rxProtocol, token: rxToken, tracking };
          setPrescriptionCtx(ctx);
          setItems(mappedItems);
          const nextDraft = {
            ...draft,
            cep: tracking.cep ? maskCEP(tracking.cep) : draft.cep,
            city: tracking.city || draft.city,
            neighborhood: tracking.neighborhood || draft.neighborhood,
          };
          setDraft(nextDraft);
          refreshShippingQuote(nextDraft, ctx);
        })
        .catch((err) => setPrescriptionError(err.message))
        .finally(() => setPrescriptionLoading(false));
      return;
    }

    if (!items.length) return;
    refreshShippingQuote(draft);
    applyCouponIfPresent(draft.coupon_code);
  }, []);

  useEffect(() => {
    if (cpfWrapRef.current) bindErrorClearOnInput(cpfWrapRef.current);
    if (couponWrapRef.current) bindErrorClearOnInput(couponWrapRef.current);
  }, [createdOrder]);

  useEffect(() => {
    if (draft.payment_method === 'credit_card' && tiltContainerRef.current) {
      initCardTilt(tiltContainerRef.current, 14);
    }
  }, [draft.payment_method, createdOrder]);

  useEffect(() => {
    if (!submitting || !closingThinkRef.current) return undefined;
    const states = CLOSING_STATES_BY_METHOD[draft.payment_method] || CLOSING_STATES_BY_METHOD.pix;
    const box = closingThinkRef.current.querySelector('#checkout-closing-think');
    const ctrl = box ? startThinkingStates(box, states) : null;
    return () => ctrl?.stop?.();
  }, [submitting, draft.payment_method]);

  useEffect(() => {
    if (!createdOrder) return undefined;
    if (createdOrder.payment_status === 'approved' && confirmationRef.current) {
      triggerSuccessCheck(confirmationRef.current);
    }

    const isPixPending =
      createdOrder.payment_method === 'pix' && createdOrder.payment_status === 'pending';
    let thinkCtrl = null;
    let pollTimer = null;

    if (isPixPending) {
      const box = pixThinkRef.current?.querySelector('#pix-think-status');
      if (box) thinkCtrl = startThinkingStates(box, PIX_PENDING_STATES);

      pollTimer = setInterval(async () => {
        try {
          const res = await apiClient.getOrderStatus(createdOrder.order_number);
          if (res.order && res.order.payment_status !== createdOrder.payment_status) {
            setCreatedOrder(res.order);
          }
        } catch {
          // ignore
        }
      }, 5000);
    }

    return () => {
      thinkCtrl?.stop?.();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [createdOrder]);

  if (prescriptionLoading) {
    return (
      <section className="container ck-page-center">
        <h1 className="display-heading ck-title-sm">
          Carregando orçamento da receita…
        </h1>
      </section>
    );
  }

  if (prescriptionError) {
    return (
      <section className="container ck-page-center ck-page-narrow">
        <h1 className="display-heading ck-title-sm">
          Não foi possível abrir o pagamento da receita
        </h1>
        <p className="ck-lead">{prescriptionError}</p>
        <a href="/receita" className="btn btn-primary">
          Acompanhar protocolo
        </a>
      </section>
    );
  }

  if (!items.length && !createdOrder) {
    return (
      <section className="container ck-page-center">
        <h1 className="display-heading ck-title-md">
          Sua sacola está vazia
        </h1>
        <p className="ck-lead">
          Adicione fórmulas prontas ou envie sua receita para orçamento antes de finalizar.
        </p>
        <div className="ck-actions-center">
          <a href="/catalogo" className="btn btn-primary">
            Explorar fórmulas
          </a>
          <a href="/enviar-receita" className="btn btn-outline">
            Enviar receita
          </a>
        </div>
      </section>
    );
  }

  const PAYMENT_LABELS = {
    pix: 'Mercado Pago — Pix (online)',
    credit_card: 'Mercado Pago — Cartão de crédito (online)',
    debit_card: 'Mercado Pago — Cartão de débito (online)',
    boleto: 'Mercado Pago — Boleto (online)',
    cash: 'Dinheiro (entrega/retirada)',
    pix_pickup: 'Pix na retirada',
    card_machine_credit: 'Crédito na maquininha',
    card_machine_debit: 'Débito na maquininha',
    whatsapp_arrange: 'Combinar com a loja (WhatsApp)',
  };

  const IN_PERSON_SET = new Set([
    'cash',
    'pix_pickup',
    'card_machine_credit',
    'card_machine_debit',
    'whatsapp_arrange',
  ]);

  if (createdOrder) {
    const whatsappDigits = String(settings.whatsapp || brand.whatsapp).replace(/\D+/g, '');
    const cashLineText =
      createdOrder.payment_method === 'cash'
        ? createdOrder.cash_line || formatCashLine(createdOrder.cash)
        : '';

    const waLines = [
      `*Pedido ${createdOrder.order_number}* — ${brand.name}`,
      '',
      `*Cliente:* ${createdOrder.customer_name || draft.name}`,
      `*WhatsApp:* ${draft.phone || createdOrder.customer_phone || ''}`,
      '',
      '*Itens:*',
      ...createdOrder.items.map(
        (i) => `• ${i.quantity}x ${i.product_name} (${i.color_name}, ${i.size}) — ${formatBRL(i.total_cents || i.unit_price_cents * i.quantity)}`
      ),
      '',
      `*Total:* ${formatBRL(createdOrder.total_cents)}`,
      '',
      `*Entrega:* ${createdOrder.shipping_carrier || draft.shipping_method}`,
      `CEP: ${createdOrder.shipping_cep || draft.cep} • ${createdOrder.shipping_street || draft.street}, ${createdOrder.shipping_number || draft.number} — ${createdOrder.shipping_neighborhood || draft.neighborhood}`,
      '',
      `*Pagamento:* ${PAYMENT_LABELS[createdOrder.payment_method] || createdOrder.payment_method}`,
      `Situação: ${createdOrder.payment_status === 'approved' ? 'Pago' : 'Pendente'}`,
      ...(cashLineText ? [`Troco: ${cashLineText}`] : []),
    ].join('\n');

    const isPixPending =
      createdOrder.payment_method === 'pix' && createdOrder.payment_status === 'pending';
    const isInPersonOrder = IN_PERSON_SET.has(createdOrder.payment_method);
    const isCashOrder = isInPersonOrder;
    const isApproved = createdOrder.payment_status === 'approved';
    const isCancelled = createdOrder.order_status === 'cancelado';

    const handleCancelOrder = async () => {
      try {
        const res = await fetch('/api/checkout/order-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_number: createdOrder.order_number, action: 'cancel' }),
        });
        const data = await res.json();
        if (data.order) {
          setCreatedOrder(data.order);
          showToast('Pedido cancelado e estoque devolvido.', { variant: 'success' });
        }
      } catch {
        showToast('Não foi possível cancelar o pedido.', { variant: 'danger' });
      }
    };

    const handleCopyPix = async () => {
      try {
        await navigator.clipboard.writeText(createdOrder.mp_qr_code);
        swapTextState(copyPixLabelRef.current, 'Copiado!');
        setTimeout(() => swapTextState(copyPixLabelRef.current, 'Copiar'), 2200);
        setCopyPixMsg('Código Pix copiado!');
        showToast('Código Pix copiado!', { variant: 'success' });
      } catch {
        // ignore
      }
    };

    return (
      <section className="container ck-confirmation">
        <Card ref={confirmationRef} className="pix-panel rounded-none shadow-none">
          {isApproved ? (
            <div
              className="ck-confirmation-mark"
              dangerouslySetInnerHTML={{ __html: renderSuccessCheckMarkup(56) }}
            />
          ) : null}
          <Chip color={isApproved ? 'success' : 'accent'} variant="soft" className="self-center font-semibold">
            {isApproved ? 'Pagamento Aprovado' : isCashOrder ? 'Pagamento em Dinheiro' : 'Aguardando Pagamento'}
          </Chip>
          <h1 className="display-heading ck-title-lg ck-confirmation-title">
            Pedido {createdOrder.order_number}
          </h1>
          <p className="ck-confirmation-subtitle">
            {isApproved
              ? 'Pagamento confirmado! Já iniciamos a separação e você receberá as atualizações por e-mail.'
              : isCashOrder
                ? `Pedido reservado para pagamento em dinheiro na entrega/retirada (${cashLineText || 'Sem necessidade de troco'}). Envie a confirmação abaixo pelo WhatsApp para agilizar a rota em ${brandHelpers.cityUfDash}.`
                : createdOrder.payment_method === 'pix'
                  ? 'Escaneie o QR Code ou copie o código Pix abaixo. Este código expira em 30 minutos e a tela atualiza automaticamente após o pagamento.'
                  : 'Seu boleto foi gerado. Assim que compensado, seu pedido entra em preparação.'}
          </p>

          {isPixPending && createdOrder.mp_qr_code ? (
            <>
              <div className="checkout-think-box pix-think-wrap" ref={pixThinkRef}>
                <span className="think-dot" aria-hidden="true" />
                <span
                  dangerouslySetInnerHTML={{
                    __html: renderThinkingStatesMarkup(PIX_PENDING_STATES, { id: 'pix-think-status' }),
                  }}
                />
              </div>
              <div className="ck-pix-box">
                {createdOrder.mp_qr_code_base64 ? (
                  <img
                    src={`data:${createdOrder.qr_mime || 'image/png'};base64,${createdOrder.mp_qr_code_base64}`}
                    alt={`QR Code Pix ${brand.name}`}
                    width="210"
                    height="210"
                    loading="lazy"
                    className="ck-pix-qr"
                  />
                ) : null}
                <div className="ck-pix-copy">
                  <label htmlFor="pix-copy-input" className="field-label">
                    Pix Copia e Cola
                  </label>
                  <div className="ck-pix-copy-row">
                    <Input
                      id="pix-copy-input"
                      className="field-control tabular-nums"
                      readOnly
                      value={createdOrder.mp_qr_code}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      id="copy-pix-btn"
                      className="btn-dark rounded-sm font-semibold"
                      onPress={handleCopyPix}
                    >
                      <span ref={copyPixLabelRef} className="t-text-swap">
                        Copiar
                      </span>
                    </Button>
                  </div>
                  {copyPixMsg ? (
                    <div id="copy-pix-msg" className="ck-note-success">
                      {copyPixMsg}
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}

          {createdOrder.payment_method === 'boleto' && createdOrder.mp_boleto_barcode ? (
            <div className="ck-boleto-box">
              <strong>Linha digitável do Boleto:</strong>
              <div className="tabular-nums ck-boleto-code">
                {createdOrder.mp_boleto_barcode}
              </div>
            </div>
          ) : null}

          <div className="ck-order-summary">
            <h2 className="display-heading ck-title-xs">
              Resumo do Pedido
            </h2>
            {createdOrder.items.map((i, idx) => (
              <div key={idx} className="summary-line">
                <span>
                  {i.quantity}x {i.product_name} ({i.color_name} / {i.size})
                </span>
                <strong className="tabular-nums">{formatBRL(i.total_cents)}</strong>
              </div>
            ))}
            <div className="summary-line">
              <span>Frete ({createdOrder.shipping_carrier})</span>
              <span className="tabular-nums">
                {createdOrder.shipping_cents === 0 ? 'Grátis' : formatBRL(createdOrder.shipping_cents)}
              </span>
            </div>
            <div className="summary-total">
              <span>Total</span>
              <span className="tabular-nums">{formatBRL(createdOrder.total_cents)}</span>
            </div>
          </div>

          <div className="ck-actions-wrap">
            {isCashOrder ? (
              <>
                <a
                  id="cash-whatsapp-btn"
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(waLines)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  Confirmar pedido no WhatsApp
                </a>
                <a
                  href={`/rastrear?pedido=${encodeURIComponent(createdOrder.order_number)}`}
                  className="btn btn-outline"
                >
                  Acompanhar Pedido
                </a>
              </>
            ) : (
              <>
                <a href={`/rastrear?pedido=${encodeURIComponent(createdOrder.order_number)}`} className="btn btn-primary">
                  Acompanhar Pedido
                </a>
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(waLines)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                >
                  Enviar resumo no WhatsApp
                </a>
              </>
            )}
            {!isApproved && !isCancelled ? (
              <Button
                type="button"
                variant="outline"
                id="cancel-order-btn"
                onPress={handleCancelOrder}
              >
                Cancelar pedido
              </Button>
            ) : null}
          </div>
        </Card>
      </section>
    );
  }

  const subtotalCents = items.reduce(
    (sum, item) => sum + Number(item.price_cents || 0) * Number(item.quantity || 1),
    0
  );
  const kitDiscount = computeKitPreviewDiscount(items);
  const couponDiscount = appliedCoupon?.discountCents || 0;
  const afterCoupon = Math.max(0, subtotalCents - kitDiscount - couponDiscount);
  const pixDiscount =
    draft.payment_method === 'pix' ? afterCoupon - calcPixCents(afterCoupon, pixDiscountBps) : 0;
  const selectedShip = shippingQuote?.options?.find((o) => o.code === draft.shipping_method);
  const shippingCents = selectedShip ? Number(selectedShip.price_cents) : 0;
  const totalCents = Math.max(100, afterCoupon - pixDiscount + shippingCents);
  const isUnai = shippingQuote?.is_unai;

  const closingStates = CLOSING_STATES_BY_METHOD[draft.payment_method] || CLOSING_STATES_BY_METHOD.pix;
  const cardDigits = cardNumber.replace(/\D+/g, '');
  const expPreview = hasMpPublicKey
    ? `${(cardMonth || '').replace(/\D+/g, '').slice(0, 2).padEnd(2, 'M')}/${
        (cardYear || '').replace(/\D+/g, '').slice(-2).padEnd(2, 'A')
      }`
    : 'MM/AA';
  const cardBrandDisplay = hasMpPublicKey
    ? cardDigits
      ? detectCardBrand(cardDigits)
      : 'CARTÃO'
    : cardDemoToken === 'FORCE_REJECT'
      ? 'SIMULAR RECUSA'
      : 'SANDBOX';
  const cardNumberDisplay = hasMpPublicKey
    ? formatCardPreviewNumber(cardDigits)
    : '4111 •••• •••• 1111';

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setCheckoutError('');

    if (!isValidCPFClient(draft.cpf)) {
      triggerErrorShake(
        cpfWrapRef.current,
        'CPF inválido. Confira os 11 dígitos antes de prosseguir.'
      );
      cpfInputRef.current?.focus();
      return;
    }

    if (draft.payment_method === 'cash') {
      if (!shippingQuote?.is_unai) {
        setCheckoutError(`Pagamento em dinheiro está disponível apenas para entrega ou retirada em ${brandHelpers.cityUfDash}.`);
        return;
      }
      if (draft.cash_need_change) {
        const changeForCents = parseReaisToCents(draft.cash_change_for);
        if (changeForCents <= 0 || changeForCents < totalCents) {
          triggerErrorShake(
            cashWrapRef.current,
            `Informe um valor de troco igual ou maior que ${formatBRL(totalCents)}.`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    swapTextState(submitLabelRef.current, 'Fechando pedido...');
    const closingStartedAt = Date.now();

    try {
      let cardToken = cardDemoToken;
      const mpPublicKey = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY;
      if (draft.payment_method === 'credit_card' && mpPublicKey) {
        const MercadoPago = await loadMercadoPagoSdk();
        const mp = new MercadoPago(mpPublicKey, { locale: 'pt-BR' });
        const tokenResp = await mp.createCardToken({
          cardNumber: cardDigits,
          cardholderName: cardHolder || draft.name,
          cardExpirationMonth: cardMonth,
          cardExpirationYear: cardYear,
          securityCode: cardCvv,
          identificationType: 'CPF',
          identificationNumber: draft.cpf.replace(/\D+/g, ''),
        });
        if (!tokenResp?.id) {
          throw new Error('Não foi possível tokenizar o cartão. Confira os dados digitados.');
        }
        cardToken = tokenResp.id;
      }

      const res = await apiClient.createOrder({
        order_number: generateClientOrderNumber(),
        ...(prescriptionCtx
          ? {
              prescription_protocol: prescriptionCtx.protocol,
              prescription_token: prescriptionCtx.token,
              items: [],
            }
          : {
              items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
            }),
        coupon_code: draft.coupon_code,
        customer: {
          name: draft.name,
          cpf: draft.cpf,
          email: draft.email,
          phone: draft.phone,
          marketing_opt_in: draft.marketing_opt_in,
        },
        shipping: {
          cep: draft.cep,
          street: draft.street,
          number: draft.number,
          complement: draft.complement,
          neighborhood: draft.neighborhood,
          city: draft.city,
          state: draft.state,
          reference: draft.reference,
          method: draft.shipping_method,
          split_mixed_shipping: draft.split_mixed_shipping,
        },
        payment: {
          method: draft.payment_method,
          installments: Number(draft.installments || 1),
          card_token: cardToken,
          need_change: Boolean(draft.cash_need_change),
          change_for: draft.cash_change_for,
          change_for_cents: draft.cash_need_change ? parseReaisToCents(draft.cash_change_for) : 0,
        },
      });

      const elapsed = Date.now() - closingStartedAt;
      if (elapsed < 1200) {
        await new Promise((r) => setTimeout(r, 1200 - elapsed));
      }

      saveRememberedCustomer(draft, rememberMe);
      if (res.order?.payment_status !== 'approved') {
        savePendingPayment(res.order);
      }
      if (!prescriptionCtx) {
        cartStore.clear();
      }
      window.sessionStorage.removeItem(DRAFT_KEY);
      setSubmitting(false);
      setCreatedOrder(res.order);
    } catch (err) {
      setSubmitting(false);
      swapTextState(
        submitLabelRef.current,
        draft.payment_method === 'cash'
          ? `Confirmar e Enviar no WhatsApp • ${formatBRL(totalCents)}`
          : `Confirmar e Pagar • ${formatBRL(totalCents)}`
      );
      setCheckoutError(err.message);
    }
  };

  return (
    <>
      <header className="checkout-topbar">
        <div className="container checkout-topbar-inner">
          <a href="/" className="checkout-topbar-brand" aria-label={`${brand.name} — página inicial`}>
            <img src="/brand/logo-mark.png" alt="" width="34" height="34" />
            <span>{brand.shortName}</span>
          </a>
          <span className="checkout-topbar-secure">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="5" y="10" width="14" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            Compra segura
          </span>
          <Link href="/catalogo" transitionTypes={['nav-back']} className="checkout-topbar-back">
            ← Voltar ao catálogo
          </Link>
        </div>
      </header>

      <section className="container checkout-page">
        <div className="ck-header-row">
          <h1 className="display-heading ck-title-lg">
            Finalizar Compra
          </h1>
        </div>

      {checkoutError ? (
        <Alert status="danger" className="mt-4">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Não foi possível concluir o pagamento</Alert.Title>
            <Alert.Description>
              <div>{checkoutError}</div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                id="switch-to-pix-btn"
                className="mt-2 rounded-sm font-semibold"
                onPress={() => {
                  setCheckoutError('');
                  updateDraft({ payment_method: 'pix' });
                }}
              >
                Tentar novamente via Pix (5% OFF)
              </Button>
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <ol className="co-steps" aria-label="Etapas do checkout">
        {[
          { num: 1, label: 'Seus dados' },
          { num: 2, label: 'Entrega' },
          { num: 3, label: 'Pagamento' },
          { num: 4, label: 'Conferir' },
        ].map((s) => (
          <li key={s.num} data-state={step === s.num ? 'current' : step > s.num ? 'done' : 'todo'}>
            <button
              type="button"
              className="co-step-btn"
              aria-current={step === s.num ? 'step' : undefined}
              onClick={() => setStep(s.num)}
            >
              <span aria-hidden="true">{s.num}</span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>

      <form id="checkout-form" className="checkout-grid" noValidate onSubmit={handleCheckoutSubmit}>
        <div>
          {/* 1. Identificação */}
          <Card className="checkout-card rounded-none shadow-none" hidden={step !== 1}>
            <div className="checkout-step-head">
              <span className="step-badge">1</span>
              <h2 className="display-heading ck-title-section">
                Identificação
              </h2>
            </div>
            <div className="field-grid cols-2">
              <CkTextField
                id="ck-name"
                name="name"
                label="Nome completo *"
                required
                value={draft.name}
                placeholder="Maria Silva"
                onChange={(value) => updateDraft({ name: value })}
              />
              <div className="t-input-wrap" id="ck-cpf-wrap" ref={cpfWrapRef}>
                <CkTextField
                  id="ck-cpf"
                  name="cpf"
                  label="CPF *"
                  required
                  inputRef={cpfInputRef}
                  inputMode="numeric"
                  maxLength={14}
                  inputClassName="field-control t-input tabular-nums"
                  value={draft.cpf}
                  placeholder="000.000.000-00"
                  onChange={(value) => updateDraft({ cpf: maskCPF(value) })}
                />
                <p className="t-error-msg">CPF inválido. Verifique os 11 dígitos.</p>
              </div>
              <CkTextField
                id="ck-email"
                name="email"
                type="email"
                label="E-mail *"
                required
                value={draft.email}
                placeholder="voce@email.com"
                onChange={(value) => updateDraft({ email: value })}
              />
              <CkTextField
                id="ck-phone"
                name="phone"
                label="WhatsApp / Celular *"
                required
                inputMode="tel"
                maxLength={15}
                inputClassName="field-control tabular-nums"
                value={draft.phone}
                placeholder={brandHelpers.phonePlaceholder}
                onChange={(value) => updateDraft({ phone: maskPhone(value) })}
              />
            </div>
            <label className="ck-checkbox-row">
              <input
                type="checkbox"
                id="ck-remember-me"
                checked={rememberMe}
                onChange={(e) => {
                  setRememberMe(e.target.checked);
                  saveRememberedCustomer(draft, e.target.checked);
                }}
              />
              Lembrar meus dados neste aparelho (contato e endereço por até 30 dias)
            </label>
            <label className="ck-checkbox-row ck-checkbox-row--tight">
              <input
                type="checkbox"
                name="marketing_opt_in"
                checked={Boolean(draft.marketing_opt_in)}
                onChange={(e) => updateDraft({ marketing_opt_in: e.target.checked })}
              />
              Quero receber lançamentos e cupons da {brand.name} por e-mail (LGPD — você pode cancelar quando quiser).
            </label>
            <div className="ck-step-actions ck-step-actions--end">
              <Button type="button" variant="primary" size="sm" onPress={() => setStep(2)}>
                Continuar para entrega →
              </Button>
            </div>
          </Card>

          {/* 2. Entrega */}
          <Card className="checkout-card rounded-none shadow-none" hidden={step !== 2}>
            <div className="checkout-step-head">
              <span className="step-badge">2</span>
              <h2 className="display-heading ck-title-section">
                Endereço de Entrega
              </h2>
            </div>
            <div className="field-grid cols-3">
              <CkTextField
                id="ck-cep"
                name="cep"
                label="CEP *"
                required
                inputMode="numeric"
                maxLength={9}
                inputClassName="field-control tabular-nums"
                value={draft.cep}
                placeholder={brand.address.cep}
                onChange={async (value) => {
                  const masked = maskCEP(value);
                  const nextDraft = { ...draft, cep: masked };
                  updateDraft({ cep: masked });
                  cartStore.saveCep(masked);
                  if (masked.replace(/\D+/g, '').length === 8) {
                    await refreshShippingQuote(nextDraft);
                    await applyCouponIfPresent(nextDraft.coupon_code);
                  }
                }}
              />
              <CkTextField
                id="ck-city"
                name="city"
                label="Cidade"
                value={draft.city}
                placeholder={brand.address.city}
                onChange={(value) => updateDraft({ city: value })}
              />
              <CkTextField
                id="ck-state"
                name="state"
                label="UF"
                maxLength={2}
                value={draft.state}
                placeholder="MG"
                onChange={(value) => updateDraft({ state: value })}
              />
            </div>
            <div className="field-grid cols-3 ck-grid-offset">
              <CkTextField
                id="ck-street"
                name="street"
                label="Rua / Avenida *"
                required
                value={draft.street}
                onChange={(value) => updateDraft({ street: value })}
              />
              <CkTextField
                id="ck-number"
                name="number"
                label="Número *"
                required
                value={draft.number}
                onChange={(value) => updateDraft({ number: value })}
              />
              <CkTextField
                id="ck-complement"
                name="complement"
                label="Complemento"
                value={draft.complement}
                placeholder="Apto / Casa"
                onChange={(value) => updateDraft({ complement: value })}
              />
            </div>
            <div className="field-grid cols-2 ck-grid-offset">
              {isUnai && shippingQuote?.neighborhoods?.length ? (
                <Select
                  name="neighborhood"
                  className="w-full"
                  selectedKey={draft.neighborhood || null}
                  onSelectionChange={(key) => {
                    const nextDraft = { ...draft, neighborhood: String(key ?? '') };
                    updateDraft({ neighborhood: nextDraft.neighborhood });
                    refreshShippingQuote(nextDraft);
                  }}
                >
                  <Label className="field-label">Bairro *</Label>
                  <Select.Trigger className="field-control">
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {shippingQuote.neighborhoods.map((nb) => (
                        <ListBox.Item key={nb.name} id={nb.name} textValue={nb.name}>
                          {nb.name} ({nb.fee_cents === 0 ? 'Grátis' : formatBRL(nb.fee_cents)})
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              ) : (
                <CkTextField
                  id="ck-neighborhood"
                  name="neighborhood"
                  label="Bairro *"
                  required
                  value={draft.neighborhood}
                  onChange={(value) => updateDraft({ neighborhood: value })}
                />
              )}
              <CkTextField
                id="ck-reference"
                name="reference"
                label="Ponto de referência"
                value={draft.reference}
                placeholder="Opcional"
                onChange={(value) => updateDraft({ reference: value })}
              />
            </div>
          </Card>

          {/* 3. Frete */}
          <Card className="checkout-card rounded-none shadow-none" hidden={step !== 2}>
            <div className="checkout-step-head">
              <span className="step-badge">3</span>
              <h2 className="display-heading ck-title-section">
                Modalidade de Frete
              </h2>
            </div>

            {shippingQuote?.is_mixed_cart ? (
              <div className="ck-mixed-box">
                <strong>Pedido misto (Pronta Entrega {brand.address.city} + Encomenda):</strong>
                <label className="ck-mixed-check">
                  <input
                    type="checkbox"
                    id="ck-split-mixed"
                    checked={Boolean(draft.split_mixed_shipping)}
                    onChange={(e) => {
                      const nextDraft = { ...draft, split_mixed_shipping: e.target.checked };
                      updateDraft({ split_mixed_shipping: e.target.checked });
                      refreshShippingQuote(nextDraft);
                    }}
                  />
                  Receber itens de {brand.address.city} primeiro (motoboy/retirada) e aguardar o restante separado.
                </label>
              </div>
            ) : null}

            {shippingQuote?.options?.length ? (
              shippingQuote.options.map((opt) => (
                <label
                  key={opt.code}
                  className={`radio-option ${draft.shipping_method === opt.code ? 'is-selected' : ''}`}
                >
                  <span className="ck-radio-inner ck-radio-inner--top">
                    <input
                      type="radio"
                      name="shipping_method"
                      value={opt.code}
                      checked={draft.shipping_method === opt.code}
                      onChange={() => updateDraft({ shipping_method: opt.code })}
                    />
                    <span>
                      <strong>{opt.label}</strong>
                      <div className="ck-radio-desc">
                        {opt.deadline_label} — {opt.description || ''}
                      </div>
                    </span>
                  </span>
                  <strong
                    className="tabular-nums"
                    style={{ color: opt.price_cents === 0 ? 'var(--color-success)' : 'inherit' }}
                  >
                    {opt.price_cents === 0 ? 'Grátis' : formatBRL(opt.price_cents)}
                  </strong>
                </label>
              ))
            ) : (
              <p className="ck-shipping-empty">
                {brand.shipping?.localOnly
                  ? `Entregamos somente em ${brand.address.city} por motoboy. Confira o CEP ou fale com a equipe pelo WhatsApp.`
                  : `Informe seu CEP acima para calcular Motoboy ${brand.address.city} ou Correios (Mini Envios, PAC e SEDEX).`}
              </p>
            )}
            <div className="ck-step-actions">
              <Button type="button" variant="outline" size="sm" onPress={() => setStep(1)}>
                ← Voltar
              </Button>
              <Button type="button" variant="primary" size="sm" onPress={() => setStep(3)}>
                Continuar para pagamento →
              </Button>
            </div>
          </Card>

          {/* 3. Pagamento */}
          <Card className="checkout-card rounded-none shadow-none" hidden={step !== 3}>
            <div className="checkout-step-head">
              <span className="step-badge">3</span>
              <h2 className="display-heading ck-title-section">
                Pagamento online
              </h2>
              <span className="ck-online-chip">Mercado Pago</span>
            </div>

            <div className="ck-online-payment">
              <strong>Escolha Mercado Pago para pagar online</strong>
              <p>
                Pix ou cartão processados pelo Mercado Pago. O pedido só é confirmado depois da
                aprovação do pagamento.
              </p>
            </div>

            <label className={`radio-option ${draft.payment_method === 'pix' ? 'is-selected' : ''}`}>
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="pix"
                  checked={draft.payment_method === 'pix'}
                  onChange={() => updateDraft({ payment_method: 'pix' })}
                />
                <span>
                  <strong>Pix pelo Mercado Pago (online) — 5% OFF</strong>
                  <div className="ck-radio-desc">
                    Aprovação imediata, QR Code com validade de 30 minutos.
                  </div>
                </span>
              </span>
              <strong className="tabular-nums ck-price-success">
                {formatBRL(calcPixCents(subtotalCents - kitDiscount - couponDiscount, pixDiscountBps) + shippingCents)}
              </strong>
            </label>

            <label className={`radio-option ${draft.payment_method === 'credit_card' ? 'is-selected' : ''}`}>
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="credit_card"
                  checked={draft.payment_method === 'credit_card'}
                  onChange={() => updateDraft({ payment_method: 'credit_card' })}
                />
                <span>
                  <strong>Cartão pelo Mercado Pago (online) — até {maxInstallments}x</strong>
                  <div className="ck-radio-desc">
                    Até {noInterestInstallments}x sem juros • Processamento seguro Mercado Pago (Mercado Livre).
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">
                {formatBRL(subtotalCents - kitDiscount - couponDiscount + shippingCents)}
              </strong>
            </label>

            {draft.payment_method === 'credit_card' ? (
              <div
                ref={tiltContainerRef}
                className="ck-card-box"
              >
                <div className="mp-card-stage">
                  <div className="t-tilt mp-tilt-wrap" aria-label="Cartão de crédito processado pelo Mercado Pago">
                    <div className="t-tilt-card mp-credit-card">
                      <div className="mp-card-top">
                        <span className="mp-card-chip" aria-hidden="true" />
                        <span className="mp-processor-badge">Mercado Pago • Mercado Livre</span>
                        <strong id="mp-card-brand" className="ck-card-brand">
                          {cardBrandDisplay}
                        </strong>
                      </div>
                      <div id="mp-card-number-preview" className="mp-card-number tabular-nums">
                        {cardNumberDisplay}
                      </div>
                      <div className="mp-card-bottom">
                        <div className="ck-card-holder-wrap">
                          <div className="mp-card-meta-label">Titular</div>
                          <div
                            id="mp-card-holder-preview"
                            className="mp-card-meta-val ck-card-holder"
                          >
                            {(cardHolder.trim() || draft.name || 'TITULAR DO CARTÃO').toUpperCase()}
                          </div>
                        </div>
                        <div>
                          <div className="mp-card-meta-label">Validade</div>
                          <div id="mp-card-exp-preview" className="mp-card-meta-val tabular-nums">
                            {expPreview}
                          </div>
                        </div>
                        <div>
                          <div className="mp-card-meta-label">Parcelas</div>
                          <div id="mp-card-inst-preview" className="mp-card-meta-val tabular-nums">
                            {Number(draft.installments || 1)}x
                          </div>
                        </div>
                      </div>
                      <div className="t-tilt-glare" aria-hidden="true" />
                    </div>
                  </div>
                  <span className="ck-card-hint">
                    Passe o mouse ou arraste no cartão • Tokenização criptografada Mercado Pago (Mercado Livre)
                  </span>
                </div>

                <div className="field-grid cols-2">
                  <div>
                    <Select
                      name="installments"
                      className="w-full"
                      selectedKey={String(Number(draft.installments || 1))}
                      onSelectionChange={(key) => updateDraft({ installments: Number(key) })}
                    >
                      <Label className="field-label">Parcelas</Label>
                      <Select.Trigger className="field-control">
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {Array.from({ length: maxInstallments }, (_, i) => i + 1).map((n) => {
                            const base = subtotalCents - kitDiscount - couponDiscount + shippingCents;
                            const val = Math.round(base / n);
                            const label = `${n}x de ${formatBRL(val)}${n <= noInterestInstallments ? ' sem juros' : ''}`;
                            return (
                              <ListBox.Item key={n} id={String(n)} textValue={label}>
                                {label}
                              </ListBox.Item>
                            );
                          })}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                  </div>

                  {hasMpPublicKey ? (
                    <>
                      <CkTextField
                        id="ck-card-holder"
                        label="Nome impresso no cartão"
                        autoComplete="cc-name"
                        placeholder="Como no cartão"
                        value={cardHolder}
                        onChange={setCardHolder}
                      />
                      <CkTextField
                        id="ck-card-number"
                        label="Número do cartão"
                        inputMode="numeric"
                        maxLength={19}
                        inputClassName="field-control tabular-nums"
                        autoComplete="cc-number"
                        placeholder="0000 0000 0000 0000"
                        value={cardNumber}
                        onChange={(value) => {
                          const digits = value.replace(/\D+/g, '').slice(0, 16);
                          setCardNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
                        }}
                      />
                      <div className="ck-card-fields">
                        <CkTextField
                          id="ck-card-month"
                          label="Mês"
                          inputMode="numeric"
                          maxLength={2}
                          inputClassName="field-control tabular-nums"
                          placeholder="MM"
                          value={cardMonth}
                          onChange={setCardMonth}
                        />
                        <CkTextField
                          id="ck-card-year"
                          label="Ano"
                          inputMode="numeric"
                          maxLength={4}
                          inputClassName="field-control tabular-nums"
                          placeholder="AAAA"
                          value={cardYear}
                          onChange={setCardYear}
                        />
                        <CkTextField
                          id="ck-card-cvv"
                          label="CVV"
                          inputMode="numeric"
                          maxLength={4}
                          inputClassName="field-control tabular-nums"
                          placeholder="123"
                          value={cardCvv}
                          onChange={setCardCvv}
                        />
                      </div>
                    </>
                  ) : (
                    <Select
                      name="card_token_demo"
                      className="w-full"
                      selectedKey={cardDemoToken}
                      onSelectionChange={(key) => setCardDemoToken(String(key))}
                    >
                      <Label className="field-label">Modo Teste Local (Sandbox)</Label>
                      <Select.Trigger className="field-control">
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          <ListBox.Item id="SANDBOX_APPROVED_TOKEN" textValue="Cartão Teste Aprovado (Sandbox)">
                            Cartão Teste Aprovado (Sandbox)
                          </ListBox.Item>
                          <ListBox.Item id="FORCE_REJECT" textValue="Simular Cartão Recusado">
                            Simular Cartão Recusado
                          </ListBox.Item>
                        </ListBox>
                      </Select.Popover>
                    </Select>
                  )}
                </div>
              </div>
            ) : null}

            {settings.boleto_enabled !== false ? (
              <label className={`radio-option ${draft.payment_method === 'boleto' ? 'is-selected' : ''}`}>
                <span className="ck-radio-inner">
                  <input
                    type="radio"
                    name="payment_method"
                    value="boleto"
                    checked={draft.payment_method === 'boleto'}
                    onChange={() => updateDraft({ payment_method: 'boleto' })}
                  />
                  <span>
                    <strong>Boleto pelo Mercado Pago (online)</strong>
                    <div className="ck-radio-desc">
                      Vencimento em 2 dias úteis • Compensação em até 48h.
                    </div>
                  </span>
                </span>
              </label>
            ) : null}

            <label
              className={`radio-option ${draft.payment_method === 'pix_pickup' ? 'is-selected' : ''}`}
              style={
                !isUnai || (draft.shipping_method !== 'unai_retirada' && draft.shipping_method !== 'unai_hub_recebimento')
                  ? { opacity: 0.6, cursor: 'not-allowed' }
                  : undefined
              }
            >
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="pix_pickup"
                  disabled={!isUnai || (draft.shipping_method !== 'unai_retirada' && draft.shipping_method !== 'unai_hub_recebimento')}
                  checked={draft.payment_method === 'pix_pickup'}
                  onChange={() => updateDraft({ payment_method: 'pix_pickup' })}
                />
                <span>
                  <strong>Pix na retirada (presencial na loja)</strong>
                  <div className="ck-radio-desc">
                    Disponível apenas ao selecionar Retirada na Loja em {brandHelpers.cityUfDash}.
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">{formatBRL(totalCents)}</strong>
            </label>

            <label
              className={`radio-option ${draft.payment_method === 'card_machine_credit' ? 'is-selected' : ''}`}
              style={!isUnai ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
            >
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="card_machine_credit"
                  disabled={!isUnai}
                  checked={draft.payment_method === 'card_machine_credit'}
                  onChange={() => updateDraft({ payment_method: 'card_machine_credit' })}
                />
                <span>
                  <strong>Crédito na maquininha (entrega ou retirada)</strong>
                  <div className="ck-radio-desc">
                    Pagamento presencial com o motoboy ou na retirada em {brandHelpers.cityUfDash}.
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">{formatBRL(totalCents)}</strong>
            </label>

            <label
              className={`radio-option ${draft.payment_method === 'card_machine_debit' ? 'is-selected' : ''}`}
              style={!isUnai ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
            >
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="card_machine_debit"
                  disabled={!isUnai}
                  checked={draft.payment_method === 'card_machine_debit'}
                  onChange={() => updateDraft({ payment_method: 'card_machine_debit' })}
                />
                <span>
                  <strong>Débito na maquininha (entrega ou retirada)</strong>
                  <div className="ck-radio-desc">
                    Pagamento presencial no débito em {brandHelpers.cityUfDash}.
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">{formatBRL(totalCents)}</strong>
            </label>

            <label
              className={`radio-option ${draft.payment_method === 'whatsapp_arrange' ? 'is-selected' : ''}`}
              style={!isUnai ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
            >
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="whatsapp_arrange"
                  disabled={!isUnai}
                  checked={draft.payment_method === 'whatsapp_arrange'}
                  onChange={() => updateDraft({ payment_method: 'whatsapp_arrange' })}
                />
                <span>
                  <strong>Combinar com a loja (WhatsApp)</strong>
                  <div className="ck-radio-desc">
                    O pedido fica registrado e você combina os detalhes direto pelo WhatsApp.
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">{formatBRL(totalCents)}</strong>
            </label>

            <label
              className={`radio-option ${draft.payment_method === 'cash' ? 'is-selected' : ''}`}
              style={!isUnai ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
            >
              <span className="ck-radio-inner">
                <input
                  type="radio"
                  name="payment_method"
                  value="cash"
                  disabled={!isUnai}
                  checked={draft.payment_method === 'cash'}
                  onChange={() => updateDraft({ payment_method: 'cash' })}
                />
                <span>
                  <strong>Dinheiro (na entrega / retirada em {brandHelpers.cityUfDash})</strong>
                  <div className="ck-radio-desc">
                    {isUnai
                      ? 'Pague ao motoboy ou no ponto de retirada, com envio do resumo pelo WhatsApp.'
                      : `Disponível apenas para endereços em ${brandHelpers.cityUfDash} (informe um CEP de ${brand.address.city}).`}
                  </div>
                </span>
              </span>
              <strong className="tabular-nums">{formatBRL(totalCents)}</strong>
            </label>

            {draft.payment_method === 'cash' ? (
              <div
                id="ck-cash-wrap"
                ref={cashWrapRef}
                className="t-input-wrap ck-cash-box"
              >
                <label className="ck-cash-check">
                  <input
                    type="checkbox"
                    id="ck-cash-need-change"
                    checked={Boolean(draft.cash_need_change)}
                    onChange={(e) =>
                      updateDraft({
                        cash_need_change: e.target.checked,
                        ...(e.target.checked ? {} : { cash_change_for: '' }),
                      })
                    }
                  />
                  <span>Preciso de troco</span>
                </label>

                {draft.cash_need_change ? (
                  <div className="ck-cash-change">
                    <CkTextField
                      id="ck-cash-change-for"
                      name="cash_change_for"
                      label="Troco para quanto? (R$) *"
                      inputMode="decimal"
                      inputClassName="field-control t-input tabular-nums"
                      placeholder={`Ex.: ${Math.ceil(totalCents / 10000) * 100 || 200},00`}
                      value={draft.cash_change_for}
                      onChange={(value) => updateDraft({ cash_change_for: value })}
                    />
                    {(() => {
                      const cfCents = parseReaisToCents(draft.cash_change_for);
                      if (!draft.cash_change_for) return null;
                      if (cfCents < totalCents) {
                        return (
                          <div className="ck-note-danger">
                            O valor deve ser pelo menos {formatBRL(totalCents)}.
                          </div>
                        );
                      }
                      return (
                        <div className="ck-note-success-sm">
                          Troco estimado para o motoboy: <strong>{formatBRL(cfCents - totalCents)}</strong>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <p className="ck-cash-note">
                    Sem necessidade de troco (pagamento exato na entrega ou retirada).
                  </p>
                )}
                <p className="t-error-msg">Informe um valor de troco válido.</p>
              </div>
            ) : null}

            <div className="ck-step-actions">
              <Button type="button" variant="outline" size="sm" onPress={() => setStep(2)}>
                ← Voltar
              </Button>
              <Button type="button" variant="primary" size="sm" onPress={() => setStep(4)}>
                Revisar pedido →
              </Button>
            </div>
          </Card>

          {/* 4. Confira antes de enviar */}
          <Card className="checkout-card rounded-none shadow-none" hidden={step !== 4} id="ck-review-card">
            <div className="checkout-step-head">
              <span className="step-badge">4</span>
              <h2 className="display-heading ck-title-section">
                Confira antes de enviar
              </h2>
            </div>

            <div className="ck-review-list">
              <div className="ck-review-item">
                <div className="ck-review-text">
                  <strong>Seus dados</strong>
                  <div>{draft.name || '—'} • {draft.phone || '—'}</div>
                  <div className="ck-muted">CPF: {draft.cpf || '—'} • {draft.email || 'Sem e-mail'}</div>
                </div>
                <Button type="button" size="sm" variant="outline" onPress={() => setStep(1)}>
                  Alterar
                </Button>
              </div>

              <div className="ck-review-item">
                <div className="ck-review-text">
                  <strong>Como receber</strong>
                  <div>{selectedShip?.label || draft.shipping_method || 'Não selecionado'}</div>
                  <div className="ck-muted">
                    {draft.street}, {draft.number} — {draft.neighborhood} (CEP {draft.cep})
                  </div>
                </div>
                <Button type="button" size="sm" variant="outline" onPress={() => setStep(2)}>
                  Alterar
                </Button>
              </div>

              <div className="ck-review-item">
                <div className="ck-review-text">
                  <strong>Pagamento</strong>
                  <div>{PAYMENT_LABELS[draft.payment_method] || draft.payment_method}</div>
                  {draft.payment_method === 'cash' ? (
                    <div className="ck-muted">
                      {draft.cash_need_change ? `Troco para R$ ${draft.cash_change_for}` : 'Sem necessidade de troco'}
                    </div>
                  ) : null}
                </div>
                <Button type="button" size="sm" variant="outline" onPress={() => setStep(3)}>
                  Alterar
                </Button>
              </div>
            </div>

            <div className="ck-step-actions">
              <Button type="button" variant="outline" size="sm" onPress={() => setStep(3)}>
                ← Voltar
              </Button>
            </div>
          </Card>
        </div>

        {/* Resumo lateral */}
        <Card as="aside" className="summary-box rounded-none shadow-none" aria-label="Resumo do pedido">
          <h2 className="display-heading ck-summary-heading">
            Resumo do Pedido
          </h2>
          <div className="ck-summary-items">
            {items.map((i) => (
              <div
                key={i.variant_id}
                className="ck-summary-item"
              >
                <span>
                  {i.quantity}x {i.name}{' '}
                  <span className="ck-muted">
                    ({i.color_name}/{i.size})
                  </span>
                </span>
                <strong className="tabular-nums">{formatBRL(i.price_cents * i.quantity)}</strong>
              </div>
            ))}
          </div>

          <div className="t-input-wrap ck-coupon-wrap" id="ck-coupon-wrap" ref={couponWrapRef}>
            <div className="ck-coupon-row">
              <TextField
                aria-label="Cupom de desconto"
                value={draft.coupon_code}
                onChange={(value) => updateDraft({ coupon_code: value.toUpperCase() })}
                className="min-w-0 flex-1"
              >
                <Input
                  id="ck-coupon-input"
                  className="field-control t-input"
                  placeholder={`Cupom (ex.: ${brand.copy.localCoupon})`}
                />
              </TextField>
              <Button
                type="button"
                variant="outline"
                id="apply-coupon-btn"
                className="rounded-sm font-semibold"
                onPress={() => applyCouponIfPresent(draft.coupon_code)}
              >
                Aplicar
              </Button>
            </div>
            <p className="t-error-msg">{couponError || 'Cupom inválido.'}</p>
          </div>

          {appliedCoupon?.valid ? (
            <div className="ck-coupon-applied">
              Cupom {appliedCoupon.coupon.code} aplicado!
            </div>
          ) : null}

          <div className="summary-line">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatBRL(subtotalCents)}</span>
          </div>
          {kitDiscount > 0 ? (
            <div className="summary-line ck-summary-discount">
              <span>Desconto Protocolo 3 fórmulas (10%)</span>
              <span className="tabular-nums">- {formatBRL(kitDiscount)}</span>
            </div>
          ) : null}
          {couponDiscount > 0 ? (
            <div className="summary-line ck-summary-discount">
              <span>Cupom ({appliedCoupon?.coupon?.code})</span>
              <span className="tabular-nums">- {formatBRL(couponDiscount)}</span>
            </div>
          ) : null}
          {pixDiscount > 0 ? (
            <div className="summary-line ck-summary-discount">
              <span>Desconto Pix</span>
              <span className="tabular-nums">- {formatBRL(pixDiscount)}</span>
            </div>
          ) : null}
          <div className="summary-line">
            <span>Frete</span>
            <span className="tabular-nums">
              {selectedShip ? (shippingCents === 0 ? 'Grátis' : formatBRL(shippingCents)) : 'Informe o CEP'}
            </span>
          </div>

          <div className="summary-total">
            <span>Total</span>
            <span className="tabular-nums">{formatBRL(totalCents)}</span>
          </div>

          <Shine asChild enableOnHover enableOnTap color="#FFFFFF" opacity={0.26}>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              id="submit-order-btn"
              isDisabled={submitting}
              className="mt-4 rounded-sm font-semibold"
            >
              <span ref={submitLabelRef} className="t-text-swap">
                {draft.payment_method === 'cash'
                  ? `Confirmar e Enviar no WhatsApp • ${formatBRL(totalCents)}`
                  : `Confirmar e Pagar • ${formatBRL(totalCents)}`}
              </span>
            </Button>
          </Shine>

          <div
            id="checkout-closing-wrap"
            ref={closingThinkRef}
            className="checkout-think-box checkout-closing-think"
            hidden={!submitting}
          >
            <span className="think-dot" aria-hidden="true" />
            <span
              id="checkout-closing-slot"
              dangerouslySetInnerHTML={{
                __html: renderThinkingStatesMarkup(closingStates, { id: 'checkout-closing-think' }),
              }}
            />
          </div>

          <p className="ck-summary-footnote">
            Ambiente protegido. Pedidos Pix expiram em 35 minutos sem confirmação e devolvem automaticamente os itens ao estoque.
          </p>
        </Card>
      </form>
      </section>
    </>
  );
}
