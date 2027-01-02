import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Chip, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import {
  Boxes,
  CalendarClock,
  ArrowUpRight,
  ChevronDown,
  BarChart3,
  CalendarDays,
  ClipboardList,
  HelpCircle,
  LayoutDashboard,
  Plug,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  XCircle,
  Store,
  Ticket,
  Truck,
  Upload,
  Wallet,
} from 'lucide-react';
import { PhotoBulkUpload } from './PhotoBulkUpload.jsx';
import { StorefrontPresentationForm } from './StorefrontPresentationForm.jsx';
import { FiscalPanel } from './FiscalPanel.jsx';
import { IntegrationsPanel } from './IntegrationsPanel.jsx';
import { PdvPanel } from './erp/PdvPanel.jsx';
import { AbcPanel } from './erp/AbcPanel.jsx';
import { HelpPanel } from './HelpPanel.jsx';
import { PrescriptionPanel } from './PrescriptionPanel.jsx';
import {
  bindErrorClearOnInput,
  formatBRL,
  formatCashLine,
  renderReasoningStreamMarkup,
  showToast,
  startReasoningStream,
  triggerErrorShake,
} from '../utils/format.js';
import { ThemeToggleButton } from '../components/ThemeToggleButton.jsx';
import { AdminAuthSkeleton, AdminModuleSkeleton } from '../components/PageLoaders.jsx';
import { ProductDataTable } from './ProductDataTable.jsx';
import { ProductEditModal } from './ProductEditModal.jsx';
import { brand, brandHelpers } from '../config/brand.js';
import { BLOG_POSTS, INSTAGRAM_POSTS, PHARMACY_VIDEOS } from '../data/viviContent.js';

async function adminFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Erro HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const ADMIN_TAB_ENDPOINTS = {
  dashboard: '/api/admin/dashboard',
  orders: '/api/admin/orders',
  logistics: '/api/admin/orders',
  products: '/api/admin/products',
  shipping: '/api/admin/settings',
  duty: '/api/admin/duty',
  marketing: '/api/admin/settings',
  audit: '/api/admin/audit',
};

const ADMIN_FIELD_LABEL_STYLE = {
  display: 'flex',
  alignItems: 'flex-end',
  minHeight: '2.5em',
  fontSize: '0.82rem',
  fontWeight: 600,
  marginBottom: '0.3rem',
};

function AdminTextField({ name, label, type = 'text', placeholder, defaultValue, required = false, ...inputProps }) {
  return (
    <TextField
      name={name}
      type={type}
      defaultValue={defaultValue}
      isRequired={required}
      validationBehavior="native"
      className="w-full"
    >
      <Label style={ADMIN_FIELD_LABEL_STYLE}>{label}</Label>
      <Input className="admin-input" placeholder={placeholder} {...inputProps} />
    </TextField>
  );
}

function AdminSelect({ name, label, defaultSelectedKey, children }) {
  return (
    <Select
      name={name}
      defaultSelectedKey={defaultSelectedKey}
      className="w-full"
    >
      <Label style={ADMIN_FIELD_LABEL_STYLE}>{label}</Label>
      <Select.Trigger className="admin-select">
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>{children}</ListBox>
      </Select.Popover>
    </Select>
  );
}

const ADMIN_TABS = [
  { id: 'dashboard', label: 'Dashboard', group: 'Operação', icon: LayoutDashboard },
  { id: 'prescriptions', label: 'Receitas & Orçamentos', group: 'Operação', icon: ClipboardList },
  { id: 'orders', label: brand.slug === 'vivinaturalis' ? 'Pedidos' : 'Pedidos & Logística', group: 'Operação', icon: ShoppingCart },
  ...(brand.slug === 'vivinaturalis' ? [{ id: 'logistics', label: 'Logística & Entregas', group: 'Operação', icon: Truck }] : []),
  { id: 'pdv', label: 'PDV (Caixa)', group: 'Operação', icon: Wallet },
  { id: 'products', label: 'Produtos & Estoque', group: 'Catálogo', icon: Boxes },
  { id: 'import', label: 'Importação CSV / Sync', group: 'Catálogo', icon: Upload },
  { id: 'abc', label: 'Curva ABC & Margem', group: 'Catálogo', icon: BarChart3 },
  ...(brand.slug === 'vivinaturalis'
    ? [{ id: 'content', label: 'Conteúdo & Mídia', group: 'Loja', icon: Store }]
    : []),
  { id: 'shipping', label: `Bairros ${brand.address.city} & Frete`, group: 'Loja', icon: Truck },
  { id: 'duty', label: 'Plantão', group: 'Loja', icon: CalendarClock },
  { id: 'marketing', label: 'Cupons, Q&A & Trocas', group: 'Loja', icon: Ticket },
  { id: 'fiscal', label: 'Nota Fiscal (NF-e)', group: 'Sistema', icon: Receipt },
  { id: 'integrations', label: 'Integrações', group: 'Sistema', icon: Plug },
  { id: 'audit', label: 'Auditoria & Webhooks', group: 'Sistema', icon: ShieldCheck },
  { id: 'ajuda', label: 'Ajuda & Glossário', group: 'Sistema', icon: HelpCircle },
];

const ADMIN_TAB_GROUPS = ADMIN_TABS.reduce((groups, tab) => {
  let group = groups.find((item) => item.name === tab.group);
  if (!group) {
    group = { name: tab.group, tabs: [] };
    groups.push(group);
  }
  group.tabs.push(tab);
  return groups;
}, []);

const PRODUCT_VIEWS = [
  { id: 'produtos', label: 'Produtos' },
  { id: 'categorias', label: 'Categorias' },
  { id: 'cadastro', label: 'Cadastro & Fotos' },
  { id: 'insumos', label: 'Insumos & Embalagens' },
];

const EMPTY_CATEGORY_FORM = {
  id: null,
  name: '',
  slug: '',
  description: '',
  sort_order: 0,
  active: true,
};

function summarizeProducts(products = []) {
  return products.reduce(
    (acc, product) => {
      for (const variant of product.variants || []) {
        const stock = Number(variant.stock_qty || 0);
        acc.units += stock;
        if (stock <= 2 || variant.status === 'esgotado') acc.low += 1;
      }
      return acc;
    },
    { units: 0, low: 0 }
  );
}

const SAMPLE_CSV = [
  'sku,produto,categoria,genero,cor,cor_hex,tamanho,modalidade,estoque,custo_centavos,preco_centavos,codigo_fornecedor',
  'FC-VITD3-60,Vitamina D3 2000UI + K2 MK-7,imunidade-vitaminas,unissex,Frasco Âmbar,#2F5D46,60 cápsulas,pronta_entrega_unai,15,2400,6990,COL-VITD3-60',
].join('\n');

const MAGISTRAL_ORDER_STATUSES = [
  'recebido',
  'pagamento_confirmado',
  'aprovado',
  'em_conferencia_farmaceutica',
  'em_manipulacao',
  'controle_de_qualidade',
  'pronto_para_retirada',
  'saiu_entrega_unai',
  'postado',
  'em_transito',
  'entregue',
  'cancelado',
];

const ORDER_STATUS_META = {
  recebido: { label: 'Recebido', tone: 'new', next: 'em_conferencia_farmaceutica', cta: 'Iniciar conferência' },
  pagamento_confirmado: { label: 'Pagamento confirmado', tone: 'new', next: 'em_conferencia_farmaceutica', cta: 'Iniciar conferência' },
  aprovado: { label: 'Aprovado', tone: 'new', next: 'em_conferencia_farmaceutica', cta: 'Iniciar conferência' },
  pedido_fornecedor: { label: 'Pedido ao fornecedor', tone: 'new', next: 'em_conferencia_farmaceutica', cta: 'Iniciar conferência' },
  em_conferencia_farmaceutica: { label: 'Em conferência', tone: 'conference', next: 'em_manipulacao', cta: 'Liberar para manipulação' },
  em_manipulacao: { label: 'Em manipulação', tone: 'production', next: 'controle_de_qualidade', cta: 'Enviar para qualidade' },
  controle_de_qualidade: { label: 'Controle de qualidade', tone: 'quality', next: 'pronto_para_retirada', cta: 'Marcar como pronto' },
  pronto_para_retirada: { label: 'Pronto', tone: 'ready', next: 'delivery_or_pickup', cta: 'delivery_or_pickup' },
  saiu_entrega_unai: { label: 'Saiu para entrega', tone: 'delivery', next: 'entregue', cta: 'Confirmar entrega' },
  postado: { label: 'Postado', tone: 'delivery', next: 'em_transito', cta: 'Marcar em trânsito' },
  em_transito: { label: 'Em trânsito', tone: 'delivery', next: 'entregue', cta: 'Confirmar entrega' },
  entregue: { label: 'Entregue', tone: 'done', next: null, cta: '' },
  cancelado: { label: 'Cancelado', tone: 'cancelled', next: null, cta: '' },
};

const ORDER_FILTERS = [
  { id: '', label: 'Todos' },
  { id: 'fila', label: 'Na fila' },
  { id: 'producao', label: 'Em produção' },
  { id: 'prontos', label: 'Prontos' },
  { id: 'entrega', label: 'Em entrega' },
  { id: 'concluidos', label: 'Concluídos' },
  { id: 'cancelados', label: 'Cancelados' },
];

const ORDER_STEPS = ['Recebido', 'Conferência', 'Manipulação', 'Qualidade', 'Pronto', 'Entrega', 'Entregue'];

const ORDER_PRIORITY = {
  recebido: 0,
  pagamento_confirmado: 0,
  aprovado: 0,
  pedido_fornecedor: 0,
  em_conferencia_farmaceutica: 1,
  em_manipulacao: 2,
  controle_de_qualidade: 3,
  pronto_para_retirada: 4,
  saiu_entrega_unai: 5,
  postado: 5,
  em_transito: 5,
  entregue: 6,
  cancelado: 7,
};

const PAYMENT_STATUS_LABELS = {
  pending: 'Aguardando pagamento',
  approved: 'Pago',
  rejected: 'Recusado',
  cancelled: 'Cancelado',
  expired: 'Expirado',
};

const PAYMENT_METHOD_LABELS = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  boleto: 'Boleto',
  cash: 'Dinheiro na entrega',
  pix_pickup: 'Pix na retirada',
  card_machine_credit: 'Cartão na máquina',
  card_machine_debit: 'Débito na máquina',
  whatsapp_arrange: 'Combinar no WhatsApp',
};

function orderStatusMeta(status) {
  return ORDER_STATUS_META[status] || { label: status || '—', tone: 'new', next: null, cta: '' };
}

function nextStatusFor(order) {
  const meta = orderStatusMeta(order.order_status);
  if (!meta.next) return null;
  if (meta.next === 'delivery_or_pickup') {
    return order.shipping_method === 'unai_motoboy' ? 'saiu_entrega_unai' : 'entregue';
  }
  return meta.next;
}

function nextActionLabelFor(order) {
  const meta = orderStatusMeta(order.order_status);
  if (meta.cta === 'delivery_or_pickup') {
    return order.shipping_method === 'unai_motoboy' ? 'Saiu para entrega' : 'Confirmar retirada';
  }
  return meta.cta || 'Avançar etapa';
}

function orderGroup(status) {
  if (['recebido', 'pagamento_confirmado', 'aprovado', 'pedido_fornecedor'].includes(status)) return 'fila';
  if (['em_conferencia_farmaceutica', 'em_manipulacao', 'controle_de_qualidade'].includes(status)) return 'producao';
  if (status === 'pronto_para_retirada') return 'prontos';
  if (['saiu_entrega_unai', 'postado', 'em_transito'].includes(status)) return 'entrega';
  if (status === 'entregue') return 'concluidos';
  if (status === 'cancelado') return 'cancelados';
  return 'fila';
}

function orderStepIndex(status) {
  if (['recebido', 'pagamento_confirmado', 'aprovado', 'pedido_fornecedor'].includes(status)) return 0;
  if (status === 'em_conferencia_farmaceutica') return 1;
  if (status === 'em_manipulacao') return 2;
  if (status === 'controle_de_qualidade') return 3;
  if (status === 'pronto_para_retirada') return 4;
  if (['saiu_entrega_unai', 'postado', 'em_transito'].includes(status)) return 5;
  if (status === 'entregue') return 6;
  return -1;
}

function orderAgeHours(iso) {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, (Date.now() - ts) / 36e5);
}

function orderAge(iso) {
  const hours = orderAgeHours(iso);
  if (hours < 1 / 60) return 'agora';
  if (hours < 1) return `há ${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 24) return `há ${Math.floor(hours)} h`;
  return `há ${Math.floor(hours / 24)} d`;
}

function paymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] || status || '—';
}

function orderPaymentLabel(order) {
  if (order.payment_mode === 'in_person' && order.payment_status === 'pending') {
    return order.payment_method === 'cash' ? 'Cobrar na entrega' : 'Pagar no recebimento';
  }
  return paymentStatusLabel(order.payment_status);
}

function paymentMethodLabel(method) {
  return PAYMENT_METHOD_LABELS[method] || method || '—';
}

const SHIPPING_METHOD_LABELS = {
  unai_motoboy: 'Motoboy em Unaí',
  unai_hub_recebimento: 'Retirada no hub',
  unai_retirada: 'Retirada na farmácia',
};

function shippingMethodLabel(method) {
  return SHIPPING_METHOD_LABELS[method] || method || 'A combinar';
}

function orderWhatsAppHref(order) {
  const digits = String(order.customer_phone || '').replace(/\D+/g, '');
  if (!digits) return null;
  const phone = digits.startsWith('55') ? digits : `55${digits}`;
  const firstName = String(order.customer_name || '').trim().split(' ')[0] || '';
  const text = `Olá${firstName ? `, ${firstName}` : ''}! Falamos da ${brand.name} sobre o pedido ${order.order_number}.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function escHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openWeighingSheetPrint(order) {
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) {
    showToast('Permita pop-ups para imprimir a Ficha de Pesagem.', { variant: 'warning' });
    return;
  }
  const itemsHtml = (order.items || [])
    .map(
      (it, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escHtml(it.product_name)}</strong><br><small>SKU: ${escHtml(it.sku)}</small></td>
          <td>${escHtml(it.color_name)} / ${escHtml(it.size)}</td>
          <td>${Number(it.quantity || 1)}</td>
          <td>_____________</td>
          <td>____/____/____</td>
        </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
  <html lang="pt-BR"><head><meta charset="utf-8" />
  <title>Ficha de Pesagem — ${escHtml(order.order_number)}</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #111; padding: 24px; max-width: 780px; margin: 0 auto; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #444; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 12px; }
    th, td { border: 1px solid #bbb; padding: 8px; text-align: left; }
    th { background: #f2f2f2; }
    .box { border: 1px solid #999; padding: 10px; font-size: 12px; margin-top: 12px; }
    .qr { float: right; border: 1px solid #111; padding: 8px 12px; font-family: monospace; font-size: 11px; text-align: center; }
    @media print { button { display: none; } }
  </style></head><body>
    <div class="qr">CONF: ${escHtml(order.order_number)}<br>${order.prescription_protocol ? `RX: ${escHtml(order.prescription_protocol)}` : 'PADRONIZADO'}</div>
    <h1>${brand.name} — Ordem de Manipulação / Ficha de Pesagem</h1>
    <div class="meta">${brand.legalName} · CNPJ ${brand.cnpj} · ${brand.address.street}, ${brand.address.number} — ${brand.address.district}, ${brandHelpers.cityUfDash}</div>
    <p style="font-size:13px;"><strong>Pedido:</strong> ${escHtml(order.order_number)} &nbsp;|&nbsp; <strong>Paciente/Cliente:</strong> ${escHtml(order.customer_name)} &nbsp;|&nbsp; <strong>Telefone:</strong> ${escHtml(order.customer_phone)}</p>
    <p style="font-size:12px;"><strong>Entrega:</strong> ${escHtml(order.shipping_carrier)} — ${escHtml(order.shipping_street)}, ${escHtml(order.shipping_number)} (${escHtml(order.shipping_neighborhood)}, ${escHtml(order.shipping_city)}/${escHtml(order.shipping_state)})</p>
    <table>
      <thead><tr><th>#</th><th>Fórmula / Ativo</th><th>Emb. / Apres.</th><th>Qtd</th><th>Lote Insumo</th><th>Validade</th></tr></thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div class="box">
      <strong>Excipiente / Observações de Bancada:</strong> ________________________________________________<br><br>
      <strong>Conferência Pesagem:</strong> _______________________ &nbsp;&nbsp; <strong>Controle de Qualidade / RT:</strong> _______________________
    </div>
    <p style="margin-top:16px;"><button onclick="window.print()">Imprimir Ficha</button></p>
  </body></html>`);
  win.document.close();
}

/** Data 'YYYY-MM-DD' → 'sex, 18/12/2026' (pt-BR). */
function formatDutyDate(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Data de hoje no fuso local, 'YYYY-MM-DD'. */
function localIsoDate() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function openMotoboyManifestPrint(manifest = []) {
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) return;
  const rowsHtml = manifest
    .map(
      (m) => `<tr>
        <td><strong>${escHtml(m.order_number)}</strong></td>
        <td>${escHtml(m.customer_name)}<br><small>${escHtml(m.customer_phone)}</small></td>
        <td><strong>${escHtml(m.neighborhood)}</strong> — ${escHtml(m.address)}</td>
        <td>${escHtml(m.payment_note)}</td>
        <td>${escHtml(m.items_summary)}</td>
      </tr>`
    )
    .join('');
  win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
    <title>Romaneio Motoboy ${brand.address.city} — ${brand.name}</title>
    <style>body{font-family:system-ui,sans-serif;padding:24px;font-size:12px;} table{width:100%;border-collapse:collapse;margin-top:12px;} th,td{border:1px solid #bbb;padding:7px;text-align:left;} th{background:#f2f2f2;} @media print{button{display:none;}}</style>
    </head><body>
    <h1 style="font-size:18px;margin:0 0 4px;">Romaneio Motoboy ${brandHelpers.cityUfDash} — ${brand.name}</h1>
    <div>Saída ${brand.address.street}, ${brand.address.number} — ${brand.address.district} · Gerado em ${new Date().toLocaleString('pt-BR')}</div>
    <table><thead><tr><th>Pedido</th><th>Cliente</th><th>Bairro / Endereço</th><th>Cobrança</th><th>Itens</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    <p style="margin-top:14px;"><button onclick="window.print()">Imprimir Romaneio</button></p>
    </body></html>`);
  win.document.close();
}

export function AdminApp() {
  const [admin, setAdmin] = useState(null);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showTotpField, setShowTotpField] = useState(false);
  const [currentTab, setCurrentTab] = useState('dashboard');
  const activeTabRef = useRef('dashboard');
  const tabRequestRef = useRef(null);
  const [tabData, setTabData] = useState(null);
  const [tabError, setTabError] = useState('');
  const [orderStageFilter, setOrderStageFilter] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderActionId, setOrderActionId] = useState(null);
  const [productsView, setProductsView] = useState('produtos');
  const [dashboardRefreshing, setDashboardRefreshing] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [createProductError, setCreateProductError] = useState('');
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [viviChartRange, setViviChartRange] = useState(14);
  const [openNavGroups, setOpenNavGroups] = useState({ Operação: true });
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM);

  // Import CSV state
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvMarkMissing, setCsvMarkMissing] = useState(false);
  const [csvResult, setCsvResult] = useState(null);

  // 2FA activation state (when admin logs in before enabling TOTP)
  const [totpSetup, setTotpSetup] = useState({ secret: '', otpauthUrl: '', code: '', error: '', loading: false });

  const totpWrapRef = useRef(null);
  const auditStreamRef = useRef(null);

  useEffect(() => {
    adminFetch('/api/admin/auth')
      .then((res) => {
        if (res.authenticated) setAdmin(res.admin);
      })
      .catch(() => {})
      .finally(() => setBootstrapped(true));
  }, []);

  useEffect(() => {
    const group = ADMIN_TABS.find((tab) => tab.id === currentTab)?.group;
    if (!group) return;
    setOpenNavGroups((current) => (current[group] ? current : { ...current, [group]: true }));
  }, [currentTab]);

  useEffect(() => {
    if (totpWrapRef.current) {
      bindErrorClearOnInput(totpWrapRef.current);
      if (loginError) triggerErrorShake(totpWrapRef.current, loginError);
    }
  }, [loginError, admin]);

  function clearAdminSession() {
    tabRequestRef.current?.abort();
    setTabData(null);
    setTabError('');
    setAdmin(null);
  }

  const loadTabData = async (tab = currentTab) => {
    const endpoint = ADMIN_TAB_ENDPOINTS[tab];
    if (!endpoint || tab !== activeTabRef.current) return;

    tabRequestRef.current?.abort();
    const request = new AbortController();
    tabRequestRef.current = request;
    setTabError('');
    try {
      const res = await adminFetch(endpoint, { signal: request.signal });
      if (!request.signal.aborted && tab === activeTabRef.current) setTabData(res);
    } catch (err) {
      if (request.signal.aborted || tab !== activeTabRef.current) return;
      if (err.status === 401) {
        clearAdminSession();
        setLoginError('Sessão expirada. Faça login novamente.');
        return;
      }
      setTabError(err.message);
    }
  };

  useEffect(() => {
    if (admin) loadTabData(currentTab);
    return () => tabRequestRef.current?.abort();
  }, [admin, currentTab]);

  useEffect(() => {
    if (currentTab !== 'audit' || !tabData || !auditStreamRef.current) return undefined;
    const box = auditStreamRef.current.querySelector('#admin-audit-stream');
    const ctrl = box ? startReasoningStream(box) : null;
    return () => ctrl?.stop?.();
  }, [currentTab, tabData]);

  if (!bootstrapped) {
    return <AdminAuthSkeleton />;
  }

  if (!admin) {
    const handleLogin = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      setLoginError('');
      try {
        const res = await adminFetch('/api/admin/auth', {
          method: 'POST',
          body: JSON.stringify({
            email: fd.get('email'),
            password: fd.get('password'),
            totp_code: fd.get('totp_code'),
          }),
        });
        setAdmin(res.admin);
      } catch (err) {
        if (/2FA|TOTP/i.test(err.message)) {
          setShowTotpField(true);
        }
        setLoginError(err.message);
      }
    };

    return (
      <main className={`admin-login-wrap admin-login-wrap--${brand.slug}`}>
        <Card className="admin-login-card rounded-xl shadow-md border border-[var(--border)] bg-[var(--surface)]">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div className="brand-wordmark">
              Farmácia <span>{brand.shortName}</span>
            </div>
            <ThemeToggleButton id="theme-toggle-admin-login" variant="header" />
          </div>
          <h1 className="display-heading" style={{ fontSize: '1.75rem', marginBottom: '0.25rem' }}>
            Painel Administrativo
          </h1>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            Acesso administrativo {brand.name}.
          </p>

          {loginError ? (
            <Alert status="danger" className="mb-4">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>{loginError}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          <form id="admin-login-form" onSubmit={handleLogin} style={{ display: 'grid', gap: '0.85rem' }}>
            <div>
              <label htmlFor="adm-email" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                E-mail
              </label>
              <input id="adm-email" name="email" type="email" required className="admin-input" placeholder="seu@email.com" autoComplete="username" />
            </div>
            <div>
              <label htmlFor="adm-password" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                Senha
              </label>
              <input id="adm-password" name="password" type="password" required autoComplete="current-password" className="admin-input" />
            </div>
            {showTotpField ? (
              <div className={`t-input-wrap ${loginError ? 'is-error' : ''}`} id="adm-totp-wrap" ref={totpWrapRef}>
                <label htmlFor="adm-totp" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                  Código 2FA (6 dígitos)
                </label>
                <input
                  id="adm-totp"
                  name="totp_code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  className={`admin-input t-input tabular-nums ${loginError ? 'is-error' : ''}`}
                  placeholder="000000"
                />
                <p className="t-error-msg">{loginError || 'Credenciais ou código 2FA inválidos.'}</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowTotpField(true)}
                style={{
                  justifySelf: 'start',
                  background: 'none',
                  border: 0,
                  padding: 0,
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                }}
              >
                Tenho código 2FA (opcional)
              </button>
            )}
            <Button type="submit" variant="primary" fullWidth className="rounded-sm font-semibold">
              Entrar no Painel
            </Button>
          </form>
        </Card>
      </main>
    );
  }

  const handleLogout = async () => {
    await adminFetch('/api/admin/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
    clearAdminSession();
    setLoginError('');
  };

  const handleRevokeAll = async () => {
    await adminFetch('/api/admin/auth', { method: 'POST', body: JSON.stringify({ action: 'revoke_all' }) });
    clearAdminSession();
    setLoginError('Todas as sessões administrativas foram encerradas.');
  };

  const handleStartTotpSetup = async () => {
    setTotpSetup((prev) => ({ ...prev, error: '', loading: true }));
    try {
      const res = await adminFetch('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'setup_2fa' }),
      });
      setTotpSetup({ secret: res.secret, otpauthUrl: res.otpauth_url, code: '', error: '', loading: false });
    } catch (err) {
      setTotpSetup((prev) => ({ ...prev, error: err.message, loading: false }));
    }
  };

  const handleConfirmTotpSetup = async (e) => {
    e.preventDefault();
    setTotpSetup((prev) => ({ ...prev, error: '', loading: true }));
    try {
      await adminFetch('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'enable_2fa', totp_code: totpSetup.code }),
      });
      setAdmin((prev) => (prev ? { ...prev, totp_enabled: true } : prev));
      setTotpSetup({ secret: '', otpauthUrl: '', code: '', error: '', loading: false });
      showToast('2FA ativado com sucesso! Próximos logins exigirão o código de 6 dígitos.', { variant: 'success' });
    } catch (err) {
      setTotpSetup((prev) => ({ ...prev, error: err.message, loading: false }));
    }
  };

  const handleOrderPatch = async (orderId, version, e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await adminFetch('/api/admin/orders', {
      method: 'PATCH',
      body: JSON.stringify({
        order_id: orderId,
        version,
        order_status: fd.get('order_status'),
        tracking_code: fd.get('tracking_code'),
        nfe_number: fd.get('nfe_number'),
      }),
    });
    showToast('Pedido atualizado!', { variant: 'success' });
    loadTabData(currentTab);
  };

  const handleConfirmInPersonPayment = async (orderId, version) => {
    await adminFetch('/api/admin/orders', {
      method: 'POST',
      body: JSON.stringify({
        action: 'confirm_in_person_payment',
        order_id: orderId,
        version,
        status: 'approved',
      }),
    });
    showToast('Pagamento presencial confirmado!', { variant: 'success' });
    loadTabData(currentTab);
  };

  const handleDeleteOrder = async (orderId) => {
    await adminFetch('/api/admin/orders', {
      method: 'POST',
      body: JSON.stringify({ action: 'delete_order', order_id: orderId }),
    });
    showToast('Pedido removido e estoque estornado.', { variant: 'success' });
    loadTabData(currentTab);
  };

  const handleAdvanceOrder = async (order) => {
    const nextStatus = nextStatusFor(order);
    if (!nextStatus) return;
    setOrderActionId(order.id);
    try {
      const res = await adminFetch('/api/admin/orders', {
        method: 'PATCH',
        body: JSON.stringify({
          order_id: order.id,
          version: order.version,
          order_status: nextStatus,
        }),
      });
      setTabData((prev) =>
        prev && Array.isArray(prev.orders)
          ? {
              ...prev,
              orders: prev.orders.map((o) =>
                Number(o.id) === Number(order.id) ? { ...o, ...(res.order || {}) } : o
              ),
            }
          : prev
      );
      showToast(`${order.order_number}: ${orderStatusMeta(nextStatus).label}`, { variant: 'success' });
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    } finally {
      setOrderActionId(null);
    }
  };

  const handleCopyOrderAddress = async (order) => {
    const address = [
      `${order.customer_name} — ${order.customer_phone}`,
      `${order.shipping_street}, ${order.shipping_number}${order.shipping_complement ? ` (${order.shipping_complement})` : ''}`,
      `${order.shipping_neighborhood} — ${order.shipping_city}/${order.shipping_state}`,
      `CEP ${order.shipping_cep}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(address);
      showToast('Endereço copiado.', { variant: 'success' });
    } catch {
      showToast('Não foi possível copiar o endereço.', { variant: 'warning' });
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (creatingProduct) return;
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    setCreatingProduct(true);
    setCreateProductError('');
    try {
      await adminFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      showToast('Fórmula/produto cadastrado no catálogo!', { variant: 'success' });
      formEl.reset();
      await loadTabData('products');
    } catch (err) {
      setCreateProductError(err.message);
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleSaveRawMaterial = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    try {
      await adminFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_raw_material',
          code: fd.get('code'),
          name: fd.get('name'),
          kind: fd.get('kind'),
          unit: fd.get('unit'),
          stock_qty: Number(fd.get('stock_qty')),
          min_stock_qty: Number(fd.get('min_stock_qty')),
          supplier_lot: fd.get('supplier_lot'),
          expires_at: fd.get('expires_at') || null,
          equivalence_factor: Number(fd.get('equivalence_factor') || 1),
          cost_per_unit_cents: Number(fd.get('cost_per_unit_cents') || 0),
        }),
      });
      showToast('Insumo salvo com sucesso!', { variant: 'success' });
      formEl.reset();
      loadTabData('products');
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    }
  };

  const handleToggleProduct = async (prod) => {
    await adminFetch('/api/admin/products', {
      method: 'PATCH',
      body: JSON.stringify({ id: Number(prod.id), active: !prod.active }),
    });
    showToast(prod.active ? 'Produto desativado' : 'Produto reativado', { variant: 'success' });
    loadTabData('products');
  };

  const handleSaveProduct = async (payload) => {
    await adminFetch('/api/admin/products', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    showToast('Produto, estoque e preços atualizados!', { variant: 'success' });
    await loadTabData('products');
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    try {
      await adminFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_category',
          ...categoryForm,
          sort_order: Number(categoryForm.sort_order || 0),
        }),
      });
      showToast(categoryForm.id ? 'Categoria atualizada!' : 'Categoria criada!', { variant: 'success' });
      setCategoryForm(EMPTY_CATEGORY_FORM);
      await loadTabData('products');
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    }
  };

  const handleEditCategory = (category) => {
    setCategoryForm({
      id: category.id,
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      sort_order: Number(category.sort_order || 0),
      active: category.active !== false,
    });
  };

  const handleDeleteCategory = async (category) => {
    if (!window.confirm(`Excluir a categoria "${category.name}"?`)) return;
    try {
      await adminFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_category', id: category.id }),
      });
      showToast('Categoria excluída.', { variant: 'success' });
      if (Number(categoryForm.id) === Number(category.id)) setCategoryForm(EMPTY_CATEGORY_FORM);
      await loadTabData('products');
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    }
  };

  const handleAddVariant = async (payload) => {
    const res = await adminFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ action: 'add_variant', ...payload }),
    });
    setEditingProduct((current) =>
      current && Number(current.id) === Number(payload.product_id)
        ? { ...current, variants: [...(current.variants || []), res.variant] }
        : current
    );
    setTabData((current) =>
      current
        ? {
            ...current,
            products: current.products.map((product) =>
              Number(product.id) === Number(payload.product_id)
                ? { ...product, variants: [...(product.variants || []), res.variant] }
                : product
            ),
          }
        : current
    );
    showToast('Variação adicionada!', { variant: 'success' });
    return res.variant;
  };

  const handleToggleVariant = async (variant, productId) => {
    const res = await adminFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ action: 'toggle_variant', id: variant.id }),
    });
    const replace = (variants) =>
      (variants || []).map((item) => (Number(item.id) === Number(variant.id) ? res.variant : item));
    setEditingProduct((current) =>
      current ? { ...current, variants: replace(current.variants) } : current
    );
    setTabData((current) =>
      current
        ? {
            ...current,
            products: current.products.map((product) =>
              Number(product.id) === Number(productId)
                ? { ...product, variants: replace(product.variants) }
                : product
            ),
          }
        : current
    );
    showToast(res.variant.active ? 'Variação reativada.' : 'Variação desativada.', {
      variant: 'success',
    });
  };

  const handleCsvPreview = async () => {
    const res = await adminFetch('/api/admin/import', {
      method: 'POST',
      body: JSON.stringify({ mode: 'preview', raw_text: csvText }),
    });
    setCsvResult({ type: 'preview', ...res });
  };

  const handleCsvApply = async () => {
    try {
      const res = await adminFetch('/api/admin/import', {
        method: 'POST',
        body: JSON.stringify({ mode: 'apply', raw_text: csvText, mark_missing_out_of_stock: csvMarkMissing }),
      });
      setCsvResult({ type: 'apply', ...res });
      showToast('Catálogo CSV sincronizado!', { variant: 'success' });
    } catch (err) {
      setCsvResult({ type: 'error', message: err.message });
    }
  };

  const handleSaveStoreSettings = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await adminFetch('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        action: 'update_store',
        settings: {
          announcement_text: fd.get('announcement_text'),
          free_shipping_unai_cents: Number(fd.get('free_shipping_unai_cents')),
          free_shipping_national_cents: Number(fd.get('free_shipping_national_cents')),
          pix_discount_bps: Number(fd.get('pix_discount_bps')),
          local_pickup_enabled: Boolean(fd.get('local_pickup_enabled')),
          pharmacist_name: fd.get('pharmacist_name'),
          pharmacist_crf: fd.get('pharmacist_crf'),
          phone_primary: fd.get('phone_primary'),
          phone_secondary: fd.get('phone_secondary'),
          support_hours: fd.get('support_hours'),
          quote_validity_days: Number(fd.get('quote_validity_days') || 7),
          anvisa_notice: fd.get('anvisa_notice'),
        },
      }),
    });
    showToast('Configurações salvas!', { variant: 'success' });
    loadTabData('shipping');
  };

  const handleSaveNeighborhood = async (id, feeCents) => {
    await adminFetch('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'update_neighborhood', id, fee_cents: Number(feeCents) }),
    });
    showToast('Taxa do bairro atualizada!', { variant: 'success' });
    loadTabData('shipping');
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    await adminFetch('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        action: 'create_coupon',
        code: fd.get('code'),
        discount_type: fd.get('discount_type'),
        discount_value: Number(fd.get('discount_value')),
        min_order_cents: Number(fd.get('min_order_cents')),
        unai_only: Boolean(fd.get('unai_only')),
      }),
    });
    showToast('Cupom criado!', { variant: 'success' });
    formEl.reset();
    loadTabData('marketing');
  };

  const handleAnswerQuestion = async (id, e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await adminFetch('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'answer_question', id, answer: fd.get('answer') }),
    });
    showToast('Resposta publicada na loja!', { variant: 'success' });
    loadTabData('marketing');
  };

  const handleSaveDuty = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    try {
      const res = await adminFetch('/api/admin/duty', {
        method: 'POST',
        body: JSON.stringify({
          duty_date: fd.get('duty_date'),
          starts_at: fd.get('starts_at'),
          ends_at: fd.get('ends_at'),
          note: fd.get('note'),
        }),
      });
      setTabData({ shifts: res.shifts });
      formEl.reset();
      showToast('Plantão salvo!', { variant: 'success' });
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    }
  };

  const handleDeleteDuty = async (shift) => {
    if (!window.confirm(`Remover o plantão de ${formatDutyDate(shift.duty_date)}?`)) return;
    try {
      const res = await adminFetch(`/api/admin/duty?id=${encodeURIComponent(shift.id)}`, { method: 'DELETE' });
      setTabData({ shifts: res.shifts });
      showToast('Plantão removido.', { variant: 'success' });
    } catch (err) {
      showToast(err.message, { variant: 'danger' });
    }
  };

  let auditStreamLines = [];
  if (currentTab === 'audit' && tabData) {
    auditStreamLines = [
      ...(tabData.audit_logs || []).slice(0, 8).map(
        (a) => `✓ Auditoria: ${a.admin_email} executou "${a.action}" em ${a.entity_type} #${a.entity_id}`
      ),
      ...(tabData.webhook_events || []).slice(0, 8).map(
        (w) => `• Webhook ${w.event_id} (${w.resource_id}) — HMAC ${w.signature_valid ? 'válida' : 'inválida'}`
      ),
    ];
    if (!auditStreamLines.length) {
      auditStreamLines = [
        '✓ Sistema operacional online • monitoramento de webhooks Mercado Pago ativo',
        '• Auditoria administrativa pronta para registrar alterações de estoque e pedidos',
        '✓ Verificação HMAC e proteção contra reenvio duplicado habilitadas',
      ];
    }
  }

  const isLogistics = currentTab === 'logistics';
  const isOrderBoard = currentTab === 'orders' || isLogistics;
  const logisticsGroups = ['prontos', 'entrega', 'concluidos'];
  const orderFilters = isLogistics ? ORDER_FILTERS.filter((f) => !f.id || logisticsGroups.includes(f.id)) : ORDER_FILTERS;
  function openAdminTab(tab, filter = '') {
    setOrderStageFilter(filter);
    setOrderSearch('');
    if (tab !== currentTab) {
      activeTabRef.current = tab;
      tabRequestRef.current?.abort();
      setTabData(null);
      setTabError('');
      setCurrentTab(tab);
    }
    setOpenNavGroups((current) => ({ ...current, [ADMIN_TABS.find((entry) => entry.id === tab).group]: true }));
    setAdminMenuOpen(false);
  }

  const ordersForBoard =
    isOrderBoard && tabData?.orders
      ? tabData.orders.filter((order) => !isLogistics || logisticsGroups.includes(orderGroup(order.order_status))).sort((a, b) => {
          const pa = ORDER_PRIORITY[a.order_status] ?? 9;
          const pb = ORDER_PRIORITY[b.order_status] ?? 9;
          if (pa !== pb) return pa - pb;
          return new Date(a.created_at) - new Date(b.created_at);
        })
      : [];

  const orderStageCounts = { fila: 0, producao: 0, prontos: 0, entrega: 0 };
  ordersForBoard.forEach((o) => {
    const group = orderGroup(o.order_status);
    if (group in orderStageCounts) orderStageCounts[group] += 1;
  });
  const lateOrders = ordersForBoard.filter(
    (o) => !['entregue', 'cancelado'].includes(o.order_status) && orderAgeHours(o.created_at) >= 24
  ).length;
  const orderSearchTerm = orderSearch.trim().toLowerCase();
  const visibleOrders = ordersForBoard.filter((o) => {
    if (orderStageFilter && orderGroup(o.order_status) !== orderStageFilter) return false;
    if (!orderSearchTerm) return true;
    return [o.order_number, o.prescription_protocol, o.customer_name, o.customer_phone, o.shipping_neighborhood, o.shipping_city]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(orderSearchTerm);
  });

  const stockSummary = tabData?.products ? summarizeProducts(tabData.products) : { units: 0, low: 0 };
  const viviDashboard = brand.slug === 'vivinaturalis' && currentTab === 'dashboard';

  return (
    <div className={`admin-shell admin-shell--${brand.slug}`}>
      <aside className="admin-sidebar">
        <div className="brand-wordmark" style={{ color: '#FFFFFF', marginBottom: '0.25rem', whiteSpace: 'nowrap' }}>
          {brand.shortName.split(' ')[0]}{' '}
          <span>{brand.shortName.split(' ').slice(1).join(' ')}</span>
        </div>
        <button
          type="button"
          className="admin-mobile-menu-toggle"
          aria-expanded={adminMenuOpen}
          aria-controls="admin-nav-scroll"
          onClick={() => setAdminMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{adminMenuOpen ? '×' : '☰'}</span>
          Menu
        </button>
        <div className="admin-account-label" style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.68)', marginBottom: '1rem' }}>
          {admin.email}
        </div>
        <div id="admin-nav-scroll" className={`admin-nav-scroll ${adminMenuOpen ? 'is-open' : ''}`}>
          {ADMIN_TAB_GROUPS.map((group) => {
            const isOpen = Boolean(openNavGroups[group.name]);
            return (
              <div
                key={group.name}
                className={`admin-nav-group ${isOpen ? 'is-open' : ''}`}
              >
                <button
                  type="button"
                  className="admin-nav-group__title"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenNavGroups((current) => {
                      const next = {};
                      for (const item of ADMIN_TAB_GROUPS) next[item.name] = false;
                      next[group.name] = !current[group.name];
                      return next;
                    })
                  }
                >
                  <span>{group.name}</span>
                  <ChevronDown size={13} aria-hidden="true" />
                </button>
                {isOpen
                  ? group.tabs.map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`admin-nav-btn ${currentTab === t.id ? 'is-active' : ''}`}
                          aria-current={currentTab === t.id ? 'page' : undefined}
                          data-tab={t.id}
                          onClick={() => openAdminTab(t.id)}
                        >
                          {Icon ? <Icon size={16} strokeWidth={1.8} aria-hidden="true" /> : null}
                          <span>{t.label}</span>
                        </button>
                      );
                    })
                  : null}
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 'auto',
            paddingTop: '1rem',
            borderTop: '1px solid rgba(255,255,255,0.14)',
            display: 'grid',
            gap: '0.5rem',
          }}
        >
          <ThemeToggleButton id="theme-toggle-admin" variant="admin" />
          <a href={brand.slug === 'vivinaturalis' ? brand.baseUrl : '/'} className="admin-nav-btn admin-store-link">
            Ir para loja
          </a>
          {admin.open_access ? null : (
            <>
              <button type="button" id="adm-revoke-all" className="admin-nav-btn admin-revoke-btn" onClick={handleRevokeAll}>
                Encerrar todas sessões
              </button>
              <button type="button" id="adm-logout" className="admin-nav-btn" onClick={handleLogout}>
                Sair
              </button>
            </>
          )}
        </div>
      </aside>

      <main className="admin-main" id="admin-content">
        {!admin.open_access && !viviDashboard ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
            <span className="admin-env-label">Painel operacional</span>
          </div>
        ) : null}
        {admin.open_access ? (
          <div className="admin-open-banner" role="status">
            <strong>Modo teste</strong>
            <span>Painel liberado sem senha. Reative a autenticação antes de publicar.</span>
          </div>
        ) : null}

        {!admin.open_access && !admin.totp_enabled ? (
          <Card className={`admin-panel rounded-none shadow-none mb-4${brand.slug === 'vivinaturalis' ? ' admin-vivi-2fa' : ''}`} style={{ borderColor: 'var(--color-warning, #d97706)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div>
                <h2 className="display-heading" style={{ fontSize: '1.2rem' }}>
                  Ativar autenticação 2FA (TOTP)
                </h2>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Seu usuário ainda não possui 2FA ativo. Ative agora para proteger os próximos acessos ao painel.
                </p>
              </div>
              {!totpSetup.secret ? (
                <Button type="button" variant="primary" size="sm" isDisabled={totpSetup.loading} onPress={handleStartTotpSetup}>
                  {totpSetup.loading ? 'Gerando chave…' : 'Ativar 2FA agora'}
                </Button>
              ) : null}
            </div>

            {totpSetup.secret ? (
              <form onSubmit={handleConfirmTotpSetup} style={{ marginTop: '0.9rem', display: 'grid', gap: '0.75rem' }}>
                <div style={{ fontSize: '0.84rem', background: 'var(--bg-surface)', padding: '0.75rem', border: '1px solid var(--border-subtle)' }}>
                  <div>
                    <strong>Chave manual (Google Authenticator / Authy):</strong>{' '}
                    <code className="tabular-nums" style={{ fontWeight: 700 }}>{totpSetup.secret}</code>
                  </div>
                  <div style={{ marginTop: '0.35rem', wordBreak: 'break-all', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    URI: {totpSetup.otpauthUrl}
                  </div>
                </div>
                {totpSetup.error ? (
                  <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{totpSetup.error}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    className="admin-input tabular-nums"
                    style={{ maxWidth: '180px' }}
                    placeholder="Código 6 dígitos"
                    value={totpSetup.code}
                    onChange={(e) => setTotpSetup((prev) => ({ ...prev, code: e.target.value }))}
                  />
                  <Button type="submit" variant="primary" size="sm" isDisabled={totpSetup.loading}>
                    {totpSetup.loading ? 'Validando…' : 'Confirmar e ativar 2FA'}
                  </Button>
                </div>
              </form>
            ) : null}
          </Card>
        ) : null}

        {tabError ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>Erro: {tabError}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : ADMIN_TAB_ENDPOINTS[currentTab] && !tabData ? (
          <AdminModuleSkeleton />
        ) : null}

        {/* DASHBOARD */}
        {currentTab === 'dashboard' && tabData ? (
          <>
            {viviDashboard ? (
              <header className="admin-vivi-dashboard-header">
                <div>
                  <time dateTime={new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}>
                    {new Intl.DateTimeFormat('pt-BR', {
                      dateStyle: 'full',
                      timeZone: 'America/Sao_Paulo',
                    }).format(new Date())}
                  </time>
                  <h1>Visão geral</h1>
                </div>
                <div className="admin-vivi-dashboard-actions">
                  <button type="button" onClick={async () => {
                    setDashboardRefreshing(true);
                    try {
                      await loadTabData('dashboard');
                    } finally {
                      setDashboardRefreshing(false);
                    }
                  }} disabled={dashboardRefreshing}>
                    <RefreshCw size={17} aria-hidden="true" /> {dashboardRefreshing ? 'Atualizando…' : 'Atualizar'}
                  </button>
                  <button type="button" className="admin-vivi-dashboard-action-main" onClick={() => {
                    setProductsView('cadastro');
                    openAdminTab('products');
                  }}>
                    <Plus size={18} aria-hidden="true" /> Novo produto
                  </button>
                </div>
              </header>
            ) : (
              <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
                Visão Geral {brand.name}
              </h1>
            )}
            {brand.slug === 'vivinaturalis' && (
              <section className="admin-panel admin-operational-queue" aria-labelledby="admin-queue-title">
                <h2 id="admin-queue-title">Fila operacional</h2>
                <div className="admin-queue-grid">
                  {[
                    { Icon: ClipboardList, label: 'Receitas para analisar', count: tabData.alerts.pending_prescriptions_count, tab: 'prescriptions', filter: '' },
                    { Icon: ShoppingCart, label: 'Pedidos em produção', count: tabData.alerts.in_manipulation_count, tab: 'orders', filter: 'producao' },
                    { Icon: Truck, label: 'Pedidos prontos', count: tabData.metrics.status_breakdown?.pronto_para_retirada, tab: 'logistics', filter: 'prontos' },
                    { Icon: Boxes, label: 'Estoque baixo ou esgotado', count: tabData.alerts.low_stock_count, tab: 'products', filter: '' },
                  ].map(({ Icon, label, count, tab, filter }) => (
                    <button key={label} type="button" onClick={() => openAdminTab(tab, filter)}>
                      <Icon className="admin-queue-icon" size={20} aria-hidden="true" />
                      <span className="admin-queue-value">
                        <strong>{count ?? 0}</strong>
                        <span>{label}</span>
                      </span>
                      <ArrowUpRight className="admin-queue-arrow" size={16} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {viviDashboard ? <h2 className="admin-vivi-kpi-heading">Indicadores de vendas</h2> : null}
            {viviDashboard ? (
              <div className="kpi-grid admin-vivi-kpis">
                {[
                  { Icon: CalendarDays, tone: 'green', label: 'Vendas hoje', value: formatBRL(tabData.metrics.sales_today_cents) },
                  { Icon: Wallet, tone: 'blue', label: 'Vendas no mês', value: formatBRL(tabData.metrics.sales_month_cents) },
                  { Icon: Receipt, tone: 'violet', label: 'Ticket médio', value: formatBRL(tabData.metrics.ticket_avg_cents) },
                  { Icon: TrendingUp, tone: 'gold', label: 'Margem bruta estimada', value: formatBRL(tabData.metrics.gross_margin_cents) },
                  { Icon: XCircle, tone: 'red', label: 'Cancelamento', value: `${tabData.metrics.cancellation_rate_pct}%` },
                ].map(({ Icon, tone, label, value }) => (
                  <Card key={label} className="kpi-card admin-vivi-kpi rounded-xl shadow-none">
                    <span className={`admin-vivi-kpi-icon admin-vivi-kpi-icon--${tone}`} aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <div className="kpi-label">{label}</div>
                    <div className="kpi-value">{value}</div>
                  </Card>
                ))}
              </div>
            ) : null}
            {!viviDashboard ? (
            <div className="kpi-grid">
              <Card className="kpi-card rounded-none shadow-none">
                <div className="kpi-label">Vendas hoje</div>
                <div className="kpi-value">{formatBRL(tabData.metrics.sales_today_cents)}</div>
              </Card>
              <Card className="kpi-card rounded-none shadow-none">
                <div className="kpi-label">Vendas no mês</div>
                <div className="kpi-value">{formatBRL(tabData.metrics.sales_month_cents)}</div>
              </Card>
              <Card className="kpi-card rounded-none shadow-none">
                <div className="kpi-label">Ticket médio</div>
                <div className="kpi-value">{formatBRL(tabData.metrics.ticket_avg_cents)}</div>
              </Card>
              <Card className="kpi-card rounded-none shadow-none">
                <div className="kpi-label">Margem bruta estimada</div>
                <div className="kpi-value" style={{ color: 'var(--color-success)' }}>
                  {formatBRL(tabData.metrics.gross_margin_cents)}
                </div>
              </Card>
              <Card className="kpi-card rounded-none shadow-none">
                <div className="kpi-label">Cancelamento</div>
                <div className="kpi-value">{tabData.metrics.cancellation_rate_pct}%</div>
              </Card>
            </div>
            ) : null}
            {viviDashboard ? (
              <section className="admin-panel admin-vivi-chart" aria-labelledby="admin-vivi-chart-title">
                {(() => {
                  const all = tabData.metrics.daily_sales_90d || [];
                  const days = all.slice(-viviChartRange);
                  const total = days.reduce((acc, d) => acc + d.cents, 0);
                  const maxVal = Math.max(0, ...days.map((d) => d.cents));
                  const magnitude = maxVal > 0 ? 10 ** Math.floor(Math.log10(maxVal)) : 100;
                  const step = magnitude / 2;
                  const top = Math.max(step, Math.ceil(maxVal / step) * step);
                  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => top * f);
                  const shortDate = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
                  return (
                    <>
                      <div className="admin-vivi-chart-head">
                        <div className="admin-vivi-chart-title">
                          <span className="admin-vivi-kpi-icon admin-vivi-kpi-icon--green" aria-hidden="true">
                            <BarChart3 size={18} />
                          </span>
                          <div>
                            <h2 id="admin-vivi-chart-title">Vendas e entradas</h2>
                            <p>Faturamento diário · últimos {viviChartRange} dias · {formatBRL(total)}</p>
                          </div>
                        </div>
                        <div className="admin-vivi-range" role="group" aria-label="Período do gráfico">
                          {[14, 30, 90].map((n) => (
                            <button
                              key={n}
                              type="button"
                              className={viviChartRange === n ? 'is-active' : ''}
                              aria-pressed={viviChartRange === n}
                              onClick={() => setViviChartRange(n)}
                            >
                              {n} dias
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="admin-vivi-chart-plot">
                        <div className="admin-vivi-yaxis" aria-hidden="true">
                          {ticks.map((v) => (
                            <span key={v}>{formatBRL(v)}</span>
                          ))}
                        </div>
                        <div className="admin-vivi-bars" style={{ '--vivi-bars': days.length }} role="img" aria-label={`Gráfico de faturamento diário dos últimos ${viviChartRange} dias`}>
                          {ticks.map((v) => (
                            <span key={`g-${v}`} className="admin-vivi-grid" aria-hidden="true" />
                          ))}
                          {days.map((d) => (
                            <div className="admin-vivi-bar-col" key={d.date} title={`${shortDate(d.date)}: ${formatBRL(d.cents)}`}>
                              <div className="admin-vivi-bar" style={{ height: `${Math.max(1.5, (d.cents / top) * 100)}%` }} />
                              {days.length <= 14 || d === days[days.length - 1] || days.indexOf(d) % 7 === 0 ? (
                                <span>{shortDate(d.date)}</span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </section>
            ) : null}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '1rem' }}>
              <Card className="admin-panel rounded-none shadow-none">
                <h2 className="display-heading" style={{ fontSize: '1.35rem', marginBottom: '0.6rem' }}>
                  {brandHelpers.cityUfDash} vs. outras localidades
                </h2>
                <p style={{ margin: '0.35rem 0' }}>
                  <strong>{brandHelpers.cityUfDash}:</strong> {tabData.metrics.region_comparison.unai.count} pedidos aprovados (
                  {formatBRL(tabData.metrics.region_comparison.unai.revenue_cents)})
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  <strong>Brasil:</strong> {tabData.metrics.region_comparison.brasil.count} pedidos aprovados (
                  {formatBRL(tabData.metrics.region_comparison.brasil.revenue_cents)})
                </p>
              </Card>
              <Card className="admin-panel rounded-none shadow-none">
                <h2 className="display-heading" style={{ fontSize: '1.35rem', marginBottom: '0.6rem' }}>
                  Alertas Operacionais &amp; Bancada
                </h2>
                <p style={{ margin: '0.35rem 0' }}>
                  • Receitas aguardando orçamento:{' '}
                  <strong>{tabData.alerts.pending_prescriptions_count ?? 0}</strong>
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  • Pedidos em bancada de manipulação:{' '}
                  <strong>{tabData.alerts.in_manipulation_count ?? 0}</strong>
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  • Pedidos pagos aguardando despacho: <strong>{tabData.alerts.awaiting_dispatch_count}</strong>
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  • Insumos/frascos abaixo do mínimo:{' '}
                  <strong>{tabData.alerts.low_raw_materials_count ?? 0}</strong>
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  • Variações com estoque baixo / esgotado: <strong>{tabData.alerts.low_stock_count}</strong>
                </p>
                <p style={{ margin: '0.35rem 0' }}>
                  • Trocas / ocorrências pendentes: <strong>{tabData.alerts.pending_returns_count}</strong>
                </p>
              </Card>
            </div>

            {tabData.alerts.low_raw_materials?.length ? (
              <Card className="admin-panel rounded-none shadow-none">
                <h2 className="display-heading" style={{ fontSize: '1.25rem', marginBottom: '0.6rem' }}>
                  Insumos / Frascos Abaixo do Estoque Mínimo
                </h2>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Insumo</th>
                      <th>Tipo</th>
                      <th>Lote</th>
                      <th>Estoque / Mínimo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tabData.alerts.low_raw_materials.map((rm) => (
                      <tr key={rm.code}>
                        <td><code>{rm.code}</code></td>
                        <td>{rm.name}</td>
                        <td>{rm.kind}</td>
                        <td>{rm.supplier_lot || '—'}</td>
                        <td>
                          <strong>{rm.stock_qty} {rm.unit}</strong> / mín. {rm.min_stock_qty} {rm.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ) : null}

            {tabData.alerts.low_stock?.length ? (
              <Card className="admin-panel rounded-none shadow-none">
                <h2 className="display-heading" style={{ fontSize: '1.25rem', marginBottom: '0.6rem' }}>
                  Estoque Crítico / Esgotado
                </h2>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Produto</th>
                      <th>Cor / Tam</th>
                      <th>Modalidade</th>
                      <th>Qtd</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tabData.alerts.low_stock.map((item) => (
                      <tr key={item.sku}>
                        <td>{item.sku}</td>
                        <td>{item.product_name}</td>
                        <td>
                          {item.color_name} / {item.size}
                        </td>
                        <td>{item.stock_mode}</td>
                        <td>
                          <strong>{item.stock_qty}</strong> ({item.status})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ) : null}
          </>
        ) : null}

        {/* ORDERS */}
        {isOrderBoard && tabData ? (
          <>
            <div className="admin-orders-head">
              <div>
                <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '0.15rem' }}>
                  {isLogistics ? 'Logística & Entregas' : 'Central de Pedidos'}
                </h1>
                <p className="admin-orders-sub">
                  {isLogistics ? 'Acompanhe pedidos prontos, em rota e entregues.' : 'Acompanhe cada pedido da entrada até a expedição.'}
                </p>
              </div>
              <div className="admin-orders-kpis">
                <div className="admin-orders-kpi">
                  <span>{isLogistics ? 'Em entrega' : 'Na fila'}</span>
                  <strong>{isLogistics ? orderStageCounts.entrega : orderStageCounts.fila}</strong>
                </div>
                <div className="admin-orders-kpi">
                  <span>{isLogistics ? 'Entregues' : 'Em produção'}</span>
                  <strong>{isLogistics ? ordersForBoard.filter((order) => order.order_status === 'entregue').length : orderStageCounts.producao}</strong>
                </div>
                <div className="admin-orders-kpi">
                  <span>Prontos</span>
                  <strong>{orderStageCounts.prontos}</strong>
                </div>
                <div className={`admin-orders-kpi${lateOrders ? ' is-alert' : ''}`}>
                  <span>+24 h</span>
                  <strong>{lateOrders}</strong>
                </div>
              </div>
            </div>

            {tabData.motoboy_manifest?.length ? (
              <details className="admin-orders-manifest">
                <summary>
                  Romaneio motoboy {brandHelpers.cityUfDash} · {tabData.motoboy_manifest.length} entrega(s)
                </summary>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onPress={() => openMotoboyManifestPrint(tabData.motoboy_manifest)}
                  >
                    Imprimir romaneio
                  </Button>
                </div>
                <div className="admin-table-wrap" style={{ marginTop: '0.5rem' }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Bairro / Endereço</th>
                        <th>Pagamento</th>
                        <th>Itens</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tabData.motoboy_manifest.map((m) => (
                        <tr key={m.order_number}>
                          <td>
                            <strong>{m.order_number}</strong>
                          </td>
                          <td>
                            {m.customer_name}
                            <br />
                            <small>{m.customer_phone}</small>
                          </td>
                          <td>
                            <strong>{m.neighborhood}</strong> — {m.address}
                          </td>
                          <td>{m.payment_note || 'Pago online'}</td>
                          <td>{m.items_summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ) : null}

            <div className="admin-orders-toolbar">
              <input
                type="search"
                className="admin-input admin-orders-search"
                placeholder="Pedido, protocolo RX, cliente ou bairro"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                aria-label="Buscar pedidos"
              />
              <div className="admin-orders-filters" role="group" aria-label="Filtrar por etapa">
                {orderFilters.map((filter) => {
                  const count = filter.id
                    ? ordersForBoard.filter((o) => orderGroup(o.order_status) === filter.id).length
                    : ordersForBoard.length;
                  return (
                    <button
                      key={filter.id || 'all'}
                      type="button"
                      className={`admin-order-filter${orderStageFilter === filter.id ? ' is-active' : ''}`}
                      aria-pressed={orderStageFilter === filter.id}
                      onClick={() => setOrderStageFilter(filter.id)}
                    >
                      {filter.label}
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleOrders.length === 0 ? (
              <Card className="admin-panel">
                <div className="admin-orders-empty">
                  <strong>Nenhum pedido nesta visão.</strong>
                  <span>Ajuste a busca ou selecione outra etapa.</span>
                </div>
              </Card>
            ) : (
              <div className="admin-order-list">
                {visibleOrders.map((o) => {
                  const meta = orderStatusMeta(o.order_status);
                  const nextStatus = nextStatusFor(o);
                  const step = orderStepIndex(o.order_status);
                  const waHref = orderWhatsAppHref(o);
                  const busy = orderActionId === o.id;
                  return (
                    <article key={o.id} className={`admin-order-card admin-order-card--${meta.tone}`}>
                      <header className="admin-order-card__head">
                        <div className="admin-order-card__id">
                          <strong>{o.order_number}</strong>
                          <span className="admin-order-status">{meta.label}</span>
                          <span className={`admin-order-pay admin-order-pay--${o.payment_status}`}>
                            {orderPaymentLabel(o)}
                          </span>
                          {o.is_unai ? <span className="admin-order-region">Unaí</span> : null}
                        </div>
                        <span className="admin-order-age">{orderAge(o.created_at)}</span>
                      </header>

                      <div className="admin-order-card__body">
                        <div className="admin-order-customer">
                          <strong>{o.customer_name}</strong>
                          <span>{o.customer_phone}</span>
                          <span>
                            {o.shipping_neighborhood} · {o.shipping_city}/{o.shipping_state} · {shippingMethodLabel(o.shipping_method)}
                          </span>
                        </div>
                        <div className="admin-order-total">
                          <span>Total</span>
                          <strong>{formatBRL(o.total_cents)}</strong>
                          <span>{paymentMethodLabel(o.payment_method)}</span>
                        </div>
                      </div>

                      <div className="admin-order-items">
                        {(o.items || []).slice(0, 3).map((item) => (
                          <span key={item.id}>
                            {item.quantity}× {item.product_name}
                          </span>
                        ))}
                        {(o.items || []).length > 3 ? <span>+{o.items.length - 3} item(ns)</span> : null}
                        {o.payment_method === 'cash' ? (
                          <span className="is-money">Troco: {o.cash_line || 'sem troco'}</span>
                        ) : null}
                      </div>

                      {step >= 0 ? (
                        <div className="admin-order-steps" aria-label={`Etapa atual: ${meta.label}`}>
                          {ORDER_STEPS.map((label, index) => (
                            <span
                              key={label}
                              className={`admin-order-step${index <= step ? ' is-done' : ''}${index === step ? ' is-current' : ''}`}
                            >
                              <i aria-hidden="true" />
                              {label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="admin-order-cancelled">Pedido cancelado — estoque estornado.</p>
                      )}

                      <div className="admin-order-card__actions">
                        {nextStatus ? (
                          <Button
                            variant="primary"
                            size="sm"
                            className="admin-order-next"
                            isDisabled={busy}
                            onPress={() => handleAdvanceOrder(o)}
                          >
                            {busy ? 'Salvando…' : nextActionLabelFor(o)}
                          </Button>
                        ) : (
                          <span className="admin-order-done">
                            {o.order_status === 'entregue' ? 'Pedido entregue' : 'Pedido encerrado'}
                          </span>
                        )}
                        {waHref ? (
                          <a className="admin-order-wa" href={waHref} target="_blank" rel="noopener noreferrer">
                            WhatsApp do cliente
                          </a>
                        ) : null}
                        <Button variant="outline" size="sm" onPress={() => openWeighingSheetPrint(o)}>
                          Ficha de pesagem
                        </Button>
                        <Button variant="ghost" size="sm" onPress={() => handleCopyOrderAddress(o)}>
                          Copiar endereço
                        </Button>
                        {o.payment_mode === 'in_person' && o.payment_status !== 'approved' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onPress={() => handleConfirmInPersonPayment(o.id, o.version)}
                          >
                            Confirmar pagamento
                          </Button>
                        ) : null}
                      </div>

                      <details className="admin-order-details">
                        <summary>Endereço completo, itens e ajustes</summary>
                        <div className="admin-order-details__grid">
                          <div>
                            <h4>Entrega</h4>
                            <p>
                              {o.shipping_street}, {o.shipping_number}
                              {o.shipping_complement ? ` — ${o.shipping_complement}` : ''}
                            </p>
                            <p>
                              {o.shipping_neighborhood} — {o.shipping_city}/{o.shipping_state} · CEP{' '}
                              {o.shipping_cep}
                            </p>
                            {o.shipping_reference ? <p>Referência: {o.shipping_reference}</p> : null}
                            <p>
                              {o.shipping_carrier ? `${o.shipping_carrier} · ` : ''}
                              {shippingMethodLabel(o.shipping_method)}
                            </p>
                            {o.prescription_protocol ? (
                              <p>
                                Receita: <strong>{o.prescription_protocol}</strong>
                              </p>
                            ) : null}
                            {o.tracking_code ? (
                              <p>
                                Rastreio: <strong>{o.tracking_code}</strong>
                              </p>
                            ) : null}
                            {o.nfe_number ? (
                              <p>
                                NF-e: <strong>{o.nfe_number}</strong>
                              </p>
                            ) : null}
                          </div>
                          <div>
                            <h4>Itens ({o.items.length})</h4>
                            <ul>
                              {o.items.map((item) => (
                                <li key={item.id}>
                                  {item.quantity}× {item.product_name} — {item.color_name}/{item.size}
                                </li>
                              ))}
                            </ul>
                            {o.supplier_po_text ? (
                              <details>
                                <summary>Ordem de compra p/ fornecedor</summary>
                                <pre>{o.supplier_po_text}</pre>
                              </details>
                            ) : null}
                          </div>
                        </div>

                        <form className="admin-order-form" onSubmit={(e) => handleOrderPatch(o.id, o.version, e)}>
                          <select
                            name="order_status"
                            className="admin-select"
                            aria-label="Status do pedido"
                            defaultValue={o.order_status}
                          >
                            {MAGISTRAL_ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {orderStatusMeta(status).label}
                              </option>
                            ))}
                          </select>
                          <input
                            name="tracking_code"
                            className="admin-input"
                            aria-label="Código de rastreio"
                            placeholder="Rastreio (opcional)"
                            defaultValue={o.tracking_code || ''}
                          />
                          <input
                            name="nfe_number"
                            className="admin-input"
                            aria-label="Número da NF-e"
                            placeholder="Número NF-e (opcional)"
                            defaultValue={o.nfe_number || ''}
                          />
                          <Button type="submit" variant="secondary" size="sm">
                            Salvar ajustes
                          </Button>
                        </form>

                        {o.payment_status !== 'approved' ? (
                          <div className="admin-order-danger">
                            <Button type="button" variant="danger" size="sm" onPress={() => handleDeleteOrder(o.id)}>
                              Apagar pedido e estornar estoque
                            </Button>
                          </div>
                        ) : null}
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : null}

        {/* CONTENT — Vivi Naturalis */}
        {currentTab === 'content' && brand.slug === 'vivinaturalis' ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>
              Conteúdo &amp; Mídia
            </h1>
            <p style={{ color: 'var(--ad-muted)', margin: '0 0 1rem', maxWidth: '70ch' }}>
              Vídeos da farmácia e artigos da página Dicas que estão no site.
            </p>

            <div className="admin-orders-kpis" style={{ marginBottom: '1rem' }}>
              <div className="admin-orders-kpi">
                <span>Vídeos</span>
                <strong>{PHARMACY_VIDEOS.length}</strong>
              </div>
              <div className="admin-orders-kpi">
                <span>Artigos</span>
                <strong>{BLOG_POSTS.length}</strong>
              </div>
            </div>

            <Card className="admin-panel" style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                <h2 className="display-heading" style={{ fontSize: '1.35rem', margin: 0 }}>
                  Vídeos da farmácia
                </h2>
                <Button type="button" size="sm" variant="outline" onPress={() => window.open('/sobre#videos', '_blank', 'noopener,noreferrer')}>
                  Ver no site
                </Button>
              </div>
              <div className="admin-table-wrap" style={{ marginTop: '0.7rem' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Vídeo</th>
                      <th>Descrição</th>
                      <th>Duração</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PHARMACY_VIDEOS.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{item.title}</strong></td>
                        <td>{item.text}</td>
                        <td>{item.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="admin-panel" style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                <h2 className="display-heading" style={{ fontSize: '1.35rem', margin: 0 }}>
                  Dicas da farmácia
                </h2>
                <Button type="button" size="sm" variant="outline" onPress={() => window.open('/blog', '_blank', 'noopener,noreferrer')}>
                  Abrir as dicas
                </Button>
              </div>
              <div className="admin-table-wrap" style={{ marginTop: '0.7rem' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Artigo</th>
                      <th>Categoria</th>
                      <th>Data</th>
                      <th>Validação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BLOG_POSTS.map((post) => (
                      <tr key={post.slug}>
                        <td><strong>{post.title}</strong></td>
                        <td>{post.category}</td>
                        <td>{new Date(`${post.date}T12:00:00`).toLocaleDateString('pt-BR')}</td>
                        <td>
                          <span className="admin-order-pay admin-order-pay--pending">Revisar com a farmacêutica</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="admin-panel">
              <h2 className="display-heading" style={{ fontSize: '1.2rem', marginTop: 0 }}>
                Direto do Instagram
              </h2>
              <p style={{ color: 'var(--ad-muted)', fontSize: '0.82rem', margin: '0 0 0.7rem' }}>
                {INSTAGRAM_POSTS.length} publicações oficiais mapeadas. O site incorpora o post mais
                recente e mantém os demais como link para o perfil.
              </p>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onPress={() => window.open(brand.instagramUrl, '_blank', 'noopener,noreferrer')}
              >
                Abrir {brand.instagram}
              </Button>
            </Card>
          </>
        ) : null}

        {/* PRODUCTS */}
        {currentTab === 'products' && tabData ? (
          <>
            <div className="admin-page-head">
              <div>
                <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>
                  Produtos &amp; Estoque
                </h1>
                <p className="admin-page-sub">
                  {tabData.products.length} produtos · {stockSummary.units} unidades em estoque ·{' '}
                  {stockSummary.low} variação(ões) em atenção
                </p>
              </div>
              <Button type="button" variant="primary" onPress={() => setProductsView('cadastro')}>
                + Novo produto
              </Button>
            </div>

            <div className="admin-subtabs" role="tablist" aria-label="Seções de produtos e estoque">
              {PRODUCT_VIEWS.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  role="tab"
                  aria-selected={productsView === view.id}
                  className={`admin-subtab ${productsView === view.id ? 'is-active' : ''}`}
                  onClick={() => setProductsView(view.id)}
                >
                  {view.label}
                </button>
              ))}
            </div>

            {productsView === 'produtos' ? (
              <>
                <div className="admin-stock-summary">
                  <div className="admin-stock-card">
                    <span className="admin-stock-card__label">Produtos ativos</span>
                    <strong className="admin-stock-card__value">
                      {tabData.products.filter((p) => p.active).length}
                    </strong>
                  </div>
                  <div className="admin-stock-card">
                    <span className="admin-stock-card__label">Unidades em estoque</span>
                    <strong className="admin-stock-card__value">{stockSummary.units}</strong>
                  </div>
                  <div className="admin-stock-card admin-stock-card--attention">
                    <span className="admin-stock-card__label">Estoque baixo / esgotado</span>
                    <strong className="admin-stock-card__value">{stockSummary.low}</strong>
                  </div>
                  <div className="admin-stock-card">
                    <span className="admin-stock-card__label">Categorias</span>
                    <strong className="admin-stock-card__value">{tabData.categories.length}</strong>
                  </div>
                </div>

                <ProductDataTable
                  products={tabData.products}
                  onToggle={handleToggleProduct}
                  onEdit={setEditingProduct}
                />
              </>
            ) : null}

            {productsView === 'categorias' ? (
              <>
                <Card className="admin-panel rounded-none shadow-none">
                  <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.35rem' }}>
                    Categorias ({tabData.categories.length})
                  </h2>
                  <p style={{ margin: '0 0 0.9rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Organize a vitrine por objetivo. Categorias com produtos vinculados não podem ser
                    excluídas — desative-as para tirar da loja sem perder o histórico.
                  </p>
                  <form className="admin-category-form" onSubmit={handleSaveCategory}>
                    <label className="admin-field">
                      <span>Nome</span>
                      <input
                        className="admin-input"
                        value={categoryForm.name}
                        onChange={(event) =>
                          setCategoryForm((current) => ({ ...current, name: event.target.value }))
                        }
                        placeholder="Ex.: Emagrecimento & Metabolismo"
                        required
                      />
                    </label>
                    <label className="admin-field">
                      <span>Slug (opcional)</span>
                      <input
                        className="admin-input"
                        value={categoryForm.slug}
                        onChange={(event) =>
                          setCategoryForm((current) => ({ ...current, slug: event.target.value }))
                        }
                        placeholder="gerado a partir do nome"
                      />
                    </label>
                    <label className="admin-field admin-field--wide">
                      <span>Descrição</span>
                      <input
                        className="admin-input"
                        value={categoryForm.description}
                        onChange={(event) =>
                          setCategoryForm((current) => ({ ...current, description: event.target.value }))
                        }
                        placeholder="Resumo curto para a vitrine"
                      />
                    </label>
                    <label className="admin-field">
                      <span>Ordem</span>
                      <input
                        type="number"
                        min="0"
                        className="admin-input"
                        value={categoryForm.sort_order}
                        onChange={(event) =>
                          setCategoryForm((current) => ({ ...current, sort_order: event.target.value }))
                        }
                      />
                    </label>
                    <label className="admin-field admin-field--check">
                      <input
                        type="checkbox"
                        checked={categoryForm.active}
                        onChange={(event) =>
                          setCategoryForm((current) => ({ ...current, active: event.target.checked }))
                        }
                      />
                      <span>Categoria ativa</span>
                    </label>
                    <div className="admin-category-actions">
                      {categoryForm.id ? (
                        <button
                          type="button"
                          className="admin-modal-btn"
                          onClick={() => setCategoryForm(EMPTY_CATEGORY_FORM)}
                        >
                          Cancelar edição
                        </button>
                      ) : null}
                      <button type="submit" className="admin-modal-btn admin-modal-btn--primary">
                        {categoryForm.id ? 'Salvar alterações' : 'Criar categoria'}
                      </button>
                    </div>
                  </form>
                </Card>

                <Card className="admin-panel rounded-none shadow-none">
                  <div className="admin-table-wrap" style={{ border: 0 }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Categoria</th>
                          <th>Slug</th>
                          <th>Produtos</th>
                          <th>Ordem</th>
                          <th>Status</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tabData.categories.length ? (
                          tabData.categories.map((category) => {
                            const productCount = tabData.products.filter(
                              (product) => Number(product.category_id) === Number(category.id)
                            ).length;
                            return (
                              <tr key={category.id}>
                                <td>
                                  <strong>{category.name}</strong>
                                  <span className="admin-category-desc">
                                    {category.description || 'Sem descrição'}
                                  </span>
                                </td>
                                <td><code>{category.slug}</code></td>
                                <td>{productCount}</td>
                                <td>{category.sort_order || 0}</td>
                                <td>
                                  <span
                                    className={`admin-stock-pill ${
                                      category.active !== false
                                        ? 'admin-stock-pill--ok'
                                        : 'admin-stock-pill--out'
                                    }`}
                                  >
                                    {category.active !== false ? 'Ativa' : 'Inativa'}
                                  </span>
                                </td>
                                <td>
                                  <div className="admin-row-actions">
                                    <button
                                      type="button"
                                      className="admin-table-action"
                                      onClick={() => handleEditCategory(category)}
                                    >
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-table-action admin-table-action--danger"
                                      onClick={() => handleDeleteCategory(category)}
                                    >
                                      Excluir
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6}>Nenhuma categoria cadastrada.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            ) : null}

            {productsView === 'cadastro' ? (
              <>
                <Card className="admin-panel rounded-none shadow-none">
                  <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.35rem' }}>
                    Padrão fiscal do catálogo
                  </h2>
                  <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Aplica o nome do modelo e o NCM (classificação fiscal) a cada produto da vitrine. Não altera preço, estoque nem fotos.
                    O NCM deve ser conferido com o contador antes da primeira NF-e em produção.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onPress={async () => {
                      try {
                        const res = await adminFetch('/api/admin/products', {
                          method: 'POST',
                          body: JSON.stringify({ action: 'apply_catalog' }),
                        });
                        showToast(`Cadastro aplicado em ${res.updated} produto(s).${res.missing?.length ? ` Não encontrados: ${res.missing.join(', ')}` : ''}`, { variant: 'success' });
                        loadTabData('products');
                      } catch (err) {
                        showToast(err.message, { variant: 'danger' });
                      }
                    }}
                  >
                    Aplicar modelo e NCM a todos
                  </Button>
                </Card>

                <PhotoBulkUpload products={tabData.products || []} />

                <Card className="admin-panel rounded-none shadow-none">
                  <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>
                    Novo Produto Rápido
                  </h2>
                  {createProductError && <p role="alert" className="admin-form-error">{createProductError}</p>}
                  <form
                    id="adm-new-product"
                    onSubmit={handleCreateProduct}
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '0.65rem' }}
                  >
                    <AdminTextField name="name" label="Nome do produto" required placeholder="Nome do produto" />
                    <AdminTextField name="sku" label="SKU" required placeholder="SKU (ex.: CS-NOV-01-M)" />
                    <AdminSelect
                      name="category_id"
                      label="Categoria"
                      defaultSelectedKey={
                        tabData.categories[0] ? String(tabData.categories[0].id) : undefined
                      }
                    >
                      {tabData.categories.map((c) => (
                        <ListBox.Item key={c.id} id={String(c.id)} textValue={c.name}>
                          {c.name}
                        </ListBox.Item>
                      ))}
                    </AdminSelect>
                    <AdminSelect name="default_stock_mode" label="Modalidade" defaultSelectedKey="pronta_entrega_unai">
                      <ListBox.Item id="pronta_entrega_unai" textValue={`Pronta Entrega ${brand.address.city}`}>
                        Pronta Entrega {brand.address.city}
                      </ListBox.Item>
                      <ListBox.Item id="dropshipping" textValue="Dropshipping Fornecedor">
                        Dropshipping Fornecedor
                      </ListBox.Item>
                    </AdminSelect>
                    <AdminTextField name="color_name" label="Embalagem" required placeholder="Embalagem (ex.: Frasco)" />
                    <AdminTextField name="size" label="Apresentação" required placeholder="Apresentação (ex.: 60 cápsulas)" />
                    <AdminTextField name="stock_qty" type="number" label="Estoque" required placeholder="Estoque" defaultValue={5} />
                    <AdminTextField name="cost_cents" type="number" label="Custo (centavos)" required placeholder="Custo em centavos" defaultValue={5000} />
                    <AdminTextField name="price_cents" type="number" label="Preço (centavos)" required placeholder="Preço venda centavos" defaultValue={12990} />
                    <label className="admin-field admin-product-description">
                      <span>Descrição do produto</span>
                      <textarea className="admin-textarea" name="description" rows={4} required />
                    </label>
                    <Button type="submit" variant="primary" isDisabled={creatingProduct} className="self-end rounded-sm font-semibold">
                      {creatingProduct ? 'Cadastrando…' : 'Cadastrar Produto'}
                    </Button>
                  </form>
                </Card>
              </>
            ) : null}

            {productsView === 'insumos' ? (
              <Card className="admin-panel rounded-none shadow-none" style={{ overflowX: 'auto' }}>
                <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>
                  Matérias-Primas, Excipientes &amp; Embalagens ({(tabData.raw_materials || []).length})
                </h2>
                <form
                  id="adm-raw-material"
                  onSubmit={handleSaveRawMaterial}
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '0.55rem', marginBottom: '1rem' }}
                >
                  <AdminTextField name="code" label="Código" required placeholder="Código (ex.: MP-ZN-01)" />
                  <AdminTextField name="name" label="Ativo / insumo" required placeholder="Nome do ativo / insumo" />
                  <AdminSelect name="kind" label="Tipo" defaultSelectedKey="ativo">
                    <ListBox.Item id="ativo" textValue="Ativo">Ativo</ListBox.Item>
                    <ListBox.Item id="excipiente" textValue="Excipiente">Excipiente</ListBox.Item>
                    <ListBox.Item id="capsula" textValue="Cápsula">Cápsula</ListBox.Item>
                    <ListBox.Item id="embalagem" textValue="Embalagem / Frasco">Embalagem / Frasco</ListBox.Item>
                  </AdminSelect>
                  <AdminSelect name="unit" label="Unidade" defaultSelectedKey="g">
                    <ListBox.Item id="g" textValue="g (gramas)">g (gramas)</ListBox.Item>
                    <ListBox.Item id="mg" textValue="mg">mg</ListBox.Item>
                    <ListBox.Item id="ml" textValue="ml">ml</ListBox.Item>
                    <ListBox.Item id="un" textValue="un (unidades)">un (unidades)</ListBox.Item>
                  </AdminSelect>
                  <AdminTextField name="stock_qty" type="number" label="Estoque atual" required placeholder="Estoque atual" defaultValue={500} />
                  <AdminTextField name="min_stock_qty" type="number" label="Estoque mínimo" required placeholder="Estoque mínimo" defaultValue={100} />
                  <AdminTextField name="supplier_lot" label="Lote do fornecedor" placeholder="Lote fornecedor" />
                  <AdminTextField name="expires_at" type="date" label="Validade do lote" />
                  <AdminTextField name="equivalence_factor" type="number" step="0.01" label="Fator de equivalência" placeholder="Fator equiv. (1.0)" defaultValue="1.0" />
                  <AdminTextField name="cost_per_unit_cents" type="number" label="Custo por unidade (centavos)" placeholder="Custo/un (centavos)" defaultValue={15} />
                  <Button type="submit" variant="primary" className="self-end rounded-sm font-semibold">
                    Salvar Insumo
                  </Button>
                </form>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Insumo</th>
                      <th>Tipo</th>
                      <th>Estoque / Mín.</th>
                      <th>Lote &amp; Validade</th>
                      <th>Fator Eq.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(tabData.raw_materials || []).length ? (
                      (tabData.raw_materials || []).map((rm) => (
                        <tr key={rm.code}>
                          <td><code>{rm.code}</code></td>
                          <td><strong>{rm.name}</strong></td>
                          <td>{rm.kind}</td>
                          <td>
                            <strong style={{ color: Number(rm.stock_qty) <= Number(rm.min_stock_qty) ? 'var(--color-danger)' : 'inherit' }}>
                              {rm.stock_qty} {rm.unit}
                            </strong>{' '}
                            / {rm.min_stock_qty} {rm.unit}
                          </td>
                          <td>{rm.supplier_lot || '—'} · {rm.expires_at ? String(rm.expires_at).slice(0, 10) : '—'}</td>
                          <td>{rm.equivalence_factor || 1}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} style={{ color: 'var(--text-secondary)' }}>
                          Nenhum insumo cadastrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>
            ) : null}

            {editingProduct ? (
              <ProductEditModal
                key={editingProduct.id}
                product={editingProduct}
                onClose={() => setEditingProduct(null)}
                onSave={handleSaveProduct}
                onAddVariant={handleAddVariant}
                onToggleVariant={handleToggleVariant}
              />
            ) : null}
          </>
        ) : null}

        {/* IMPORT CSV */}
        {currentTab === 'prescriptions' ? <PrescriptionPanel /> : null}
        {currentTab === 'fiscal' ? <FiscalPanel /> : null}
        {currentTab === 'integrations' ? <IntegrationsPanel /> : null}
        {currentTab === 'pdv' ? <PdvPanel /> : null}
        {currentTab === 'abc' ? <AbcPanel /> : null}
        {currentTab === 'ajuda' ? <HelpPanel /> : null}
        {currentTab === 'import' ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
              Importação CSV / Planilha &amp; Sincronização
            </h1>
            <Card className="admin-panel rounded-none shadow-none">
              <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Cole linhas CSV ou diretamente do Excel/Google Sheets (separado por vírgula, ponto e vírgula ou tabulação). Clique em{' '}
                <strong>Pré-visualizar</strong> para conferir erros antes de gravar.
              </p>
              <textarea
                id="csv-input"
                rows={7}
                className="admin-textarea"
                style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.85rem', alignItems: 'center' }}>
                <label style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="checkbox"
                    id="csv-mark-missing"
                    checked={csvMarkMissing}
                    onChange={(e) => setCsvMarkMissing(e.target.checked)}
                  />
                  Marcar como esgotado o que o fornecedor não enviou
                </label>
                <Button type="button" variant="outline" id="csv-preview-btn" onPress={handleCsvPreview}>
                  Pré-visualizar Erros
                </Button>
                <Button type="button" variant="primary" id="csv-apply-btn" onPress={handleCsvApply}>
                  Importar e Sincronizar
                </Button>
              </div>
              {csvResult ? (
                <div id="csv-result" style={{ marginTop: '1rem' }}>
                  {csvResult.type === 'preview' ? (
                    <div style={{ padding: '0.85rem', background: 'var(--bg-surface)' }}>
                      <strong>Prévia:</strong> {csvResult.valid_count} linhas válidas •{' '}
                      <strong style={{ color: csvResult.error_count ? 'var(--color-danger)' : 'var(--color-success)' }}>
                        {csvResult.error_count} erros
                      </strong>
                      {csvResult.errors?.length ? (
                        <ul>
                          {csvResult.errors.map((err, i) => (
                            <li key={i}>
                              Linha {err.line}: {err.message}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                  {csvResult.type === 'apply' ? (
                    <Alert status="success">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Description>
                          Sincronização concluída! {csvResult.log.updated_rows} variações atualizadas ({csvResult.log.out_of_stock_count} esgotadas).
                        </Alert.Description>
                      </Alert.Content>
                    </Alert>
                  ) : null}
                  {csvResult.type === 'error' ? (
                    <Alert status="danger">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Description>{csvResult.message}</Alert.Description>
                      </Alert.Content>
                    </Alert>
                  ) : null}
                </div>
              ) : null}
            </Card>
          </>
        ) : null}

        {/* SHIPPING SETTINGS */}
        {currentTab === 'shipping' && tabData ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
              Logística {brandHelpers.cityUfDash} &amp; Frete
            </h1>
            <Card className="admin-panel rounded-none shadow-none">
              <form id="adm-store-settings" onSubmit={handleSaveStoreSettings} style={{ display: 'grid', gap: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    Faixa superior do site (Announcement Bar)
                  </label>
                  <input name="announcement_text" className="admin-input" defaultValue={tabData.settings.announcement_text || ''} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Frete Grátis {brand.address.city} (centavos)</label>
                    <input
                      name="free_shipping_unai_cents"
                      type="number"
                      className="admin-input"
                      defaultValue={Number(tabData.settings.free_shipping_unai_cents || 19900)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Frete Grátis Brasil (centavos)</label>
                    <input
                      name="free_shipping_national_cents"
                      type="number"
                      className="admin-input"
                      defaultValue={Number(tabData.settings.free_shipping_national_cents || 39900)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Desconto Pix (bps, ex 500 = 5%)</label>
                    <input
                      name="pix_discount_bps"
                      type="number"
                      className="admin-input"
                      defaultValue={Number(tabData.settings.pix_discount_bps || 0)}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Responsável Técnico (Nome Completo)</label>
                    <input
                      name="pharmacist_name"
                      className="admin-input"
                      defaultValue={tabData.settings.pharmacist_name || brand.pharmacist.name}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>CRF-MG (ANVISA RDC 67/2007)</label>
                    <input
                      name="pharmacist_crf"
                      className="admin-input"
                      defaultValue={tabData.settings.pharmacist_crf || brand.pharmacist.crf}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Telefone Principal</label>
                    <input
                      name="phone_primary"
                      className="admin-input"
                      defaultValue={tabData.settings.phone_primary || brand.phones[0]}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Telefone Secundário</label>
                    <input
                      name="phone_secondary"
                      className="admin-input"
                      defaultValue={tabData.settings.phone_secondary || brand.phones[1]}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Horário de Atendimento</label>
                    <input
                      name="support_hours"
                      className="admin-input"
                      defaultValue={tabData.settings.support_hours || brand.hours.full}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Validade do Orçamento (dias)</label>
                    <input
                      name="quote_validity_days"
                      type="number"
                      className="admin-input"
                      defaultValue={Number(tabData.settings.quote_validity_days || 7)}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Aviso Padrão ANVISA (Rodapé)</label>
                  <input
                    name="anvisa_notice"
                    className="admin-input"
                    defaultValue={tabData.settings.anvisa_notice || ''}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem' }}>
                  <input
                    type="checkbox"
                    name="local_pickup_enabled"
                    defaultChecked={Boolean(tabData.settings.local_pickup_enabled)}
                  />
                  Retirada Local na {brand.name} ({brand.address.street}, {brand.address.number} — {brand.address.district}, {brandHelpers.cityUfDash})
                </label>
                <Button type="submit" variant="primary" className="justify-self-start rounded-sm font-semibold">
                  Salvar Configurações
                </Button>
              </form>
            </Card>

            <StorefrontPresentationForm
              presentation={tabData.settings.storefront_presentation}
              adminFetch={adminFetch}
              showToast={showToast}
            />

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.35rem', marginBottom: '0.75rem' }}>
                Taxas por Bairro de {brandHelpers.cityUfDash}
              </h2>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bairro</th>
                    <th>Zona</th>
                    <th>Taxa Motoboy</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {tabData.neighborhoods.map((nb) => (
                    <tr key={nb.id}>
                      <td>
                        <strong>{nb.name}</strong>
                      </td>
                      <td>{nb.zone}</td>
                      <td>
                        <input
                          id={`nb-fee-${nb.id}`}
                          type="number"
                          className="admin-input"
                          defaultValue={nb.fee_cents}
                          style={{ maxWidth: '120px' }}
                        />
                      </td>
                      <td>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onPress={() => {
                            const val = document.getElementById(`nb-fee-${nb.id}`)?.value;
                            handleSaveNeighborhood(nb.id, val);
                          }}
                        >
                          Salvar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        ) : null}

        {/* MARKETING & RETURNS */}
        {currentTab === 'marketing' && tabData ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
              Cupons, Perguntas &amp; Trocas
            </h1>
            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.65rem' }}>
                Novo Cupom
              </h2>
              <form
                id="adm-new-coupon"
                onSubmit={handleCreateCoupon}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '0.6rem' }}
              >
                <AdminTextField name="code" label="Código do cupom" required placeholder={`Código (ex.: ${brand.copy.localCoupon})`} />
                <AdminSelect name="discount_type" label="Tipo de desconto" defaultSelectedKey="percent">
                  <ListBox.Item id="percent" textValue="Percentual (bps)">Percentual (bps)</ListBox.Item>
                  <ListBox.Item id="fixed" textValue="Valor fixo (centavos)">Valor fixo (centavos)</ListBox.Item>
                </AdminSelect>
                <AdminTextField name="discount_value" type="number" label="Valor do desconto" required placeholder="1500 = 15% ou R$15" />
                <AdminTextField name="min_order_cents" type="number" label="Pedido mínimo (centavos)" placeholder="Mínimo centavos" defaultValue={10000} />
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', alignSelf: 'end', paddingBottom: '0.55rem' }}>
                  <input type="checkbox" name="unai_only" /> Só {brand.address.city}
                </label>
                <Button type="submit" variant="primary" className="self-end rounded-sm font-semibold">
                  Criar Cupom
                </Button>
              </form>
              <div style={{ marginTop: '0.85rem' }}>
                {tabData.coupons.length ? (
                  tabData.coupons.map((c) => (
                    <div key={c.code}>
                      <code>{c.code}</code> — {c.discount_type} ({c.discount_value}) • usos: {c.uses_count}
                      {c.unai_only ? ` • ${brandHelpers.cityUfDash}` : ''}
                    </div>
                  ))
                ) : (
                  <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Nenhum cupom cadastrado.</p>
                )}
              </div>
            </Card>

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.65rem' }}>
                Perguntas Pendentes / Moderadas ({tabData.questions.length})
              </h2>
              {tabData.questions.length ? (
                tabData.questions.map((q) => (
                  <form
                    key={q.id}
                    className="adm-answer-q"
                    onSubmit={(e) => handleAnswerQuestion(q.id, e)}
                    style={{ borderBottom: '1px solid var(--border-subtle)', paddingBlock: '0.65rem', display: 'grid', gap: '0.4rem' }}
                  >
                    <div>
                      <strong>{q.customer_name}:</strong> {q.question}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                      <div style={{ flex: 1 }}>
                        <AdminTextField
                          name="answer"
                          label="Resposta à pergunta"
                          placeholder="Responder e publicar na loja..."
                          defaultValue={q.answer || ''}
                        />
                      </div>
                      <Button type="submit" variant="secondary" className="btn-dark rounded-sm font-semibold">
                        Publicar
                      </Button>
                    </div>
                  </form>
                ))
              ) : (
                <p style={{ color: 'var(--text-secondary)' }}>Nenhuma pergunta pendente.</p>
              )}
            </Card>

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.65rem' }}>
                Chamados de Troca e Devolução ({tabData.returns?.length || 0})
              </h2>
              {tabData.returns?.length ? (
                tabData.returns.map((r) => (
                  <div key={r.protocol_number} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBlock: '0.65rem' }}>
                    <strong>{r.protocol_number}</strong> • {r.request_type} • Status: <strong>{r.status}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{r.reason}</div>
                  </div>
                ))
              ) : (
                <p style={{ color: 'var(--text-secondary)' }}>Nenhuma solicitação de troca aberta.</p>
              )}
            </Card>
          </>
        ) : null}

        {/* PLANTÃO */}
        {currentTab === 'duty' && tabData ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
              Escala de plantão
            </h1>
            <Card className="admin-panel rounded-none shadow-none">
              <p style={{ margin: '0 0 0.85rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Cadastre os dias em que a farmácia está de plantão. O aviso aparece sozinho no site no dia do plantão e some no dia seguinte.
              </p>
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.65rem' }}>
                Novo plantão
              </h2>
              <form
                id="adm-new-duty"
                onSubmit={handleSaveDuty}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '0.6rem', alignItems: 'end' }}
              >
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem' }}>
                  Data
                  <input type="date" name="duty_date" required className="admin-input" />
                </label>
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem' }}>
                  Início
                  <input type="time" name="starts_at" required defaultValue="07:00" className="admin-input tabular-nums" />
                </label>
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem' }}>
                  Término
                  <input type="time" name="ends_at" required defaultValue="22:00" className="admin-input tabular-nums" />
                </label>
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem' }}>
                  Observação
                  <input
                    type="text"
                    name="note"
                    maxLength={140}
                    className="admin-input"
                    placeholder="Ex.: plantão da escala municipal"
                  />
                </label>
                <Button type="submit" variant="primary" className="rounded-sm font-semibold">
                  Salvar plantão
                </Button>
              </form>
            </Card>

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>
                Próximos plantões ({tabData.shifts?.length || 0})
              </h2>
              {tabData.shifts?.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Horário</th>
                        <th>Observação</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tabData.shifts.map((s) => {
                        const isToday = s.duty_date === localIsoDate();
                        const dateLabel = formatDutyDate(s.duty_date);
                        return (
                          <tr key={s.id} style={isToday ? { background: 'var(--bg-surface)', fontWeight: 600 } : undefined}>
                            <td>
                              {dateLabel}{' '}
                              {isToday ? (
                                <Chip color="success" variant="soft" size="sm">
                                  Hoje
                                </Chip>
                              ) : null}
                            </td>
                            <td className="tabular-nums">
                              {String(s.starts_at).slice(0, 5)}–{String(s.ends_at).slice(0, 5)}
                            </td>
                            <td>{s.note || '—'}</td>
                            <td>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                aria-label={`Remover plantão de ${dateLabel}`}
                                onPress={() => handleDeleteDuty(s)}
                              >
                                Remover
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ color: 'var(--text-secondary)' }}>Nenhum plantão cadastrado. Adicione o primeiro acima.</p>
              )}
            </Card>
          </>
        ) : null}

        {/* AUDIT */}
        {currentTab === 'audit' && tabData ? (
          <>
            <h1 className="display-heading" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
              Auditoria, Webhooks &amp; Logs
            </h1>
            <Card className="admin-panel rounded-none shadow-none" ref={auditStreamRef}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <h2 className="display-heading" style={{ fontSize: '1.3rem', margin: 0 }}>
                  Stream de Eventos em Tempo Real
                </h2>
                <Chip color="success" variant="soft" size="sm">
                  Ao vivo
                </Chip>
              </div>
              <div
                dangerouslySetInnerHTML={{
                  __html: renderReasoningStreamMarkup(auditStreamLines, { id: 'admin-audit-stream' }),
                }}
              />
            </Card>

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>
                Auditoria de Alterações ({tabData.audit_logs.length})
              </h2>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Admin</th>
                    <th>Ação</th>
                    <th>Entidade</th>
                  </tr>
                </thead>
                <tbody>
                  {tabData.audit_logs.slice(0, 20).map((a, idx) => (
                    <tr key={idx}>
                      <td>{a.created_at}</td>
                      <td>{a.admin_email}</td>
                      <td>{a.action}</td>
                      <td>
                        {a.entity_type} #{a.entity_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="admin-panel rounded-none shadow-none">
              <h2 className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.5rem' }}>
                Webhooks Mercado Pago ({tabData.webhook_events.length})
              </h2>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Recurso</th>
                    <th>HMAC</th>
                    <th>Processado</th>
                  </tr>
                </thead>
                <tbody>
                  {tabData.webhook_events.slice(0, 20).map((w, idx) => (
                    <tr key={idx}>
                      <td>{w.event_id}</td>
                      <td>{w.resource_id}</td>
                      <td>{w.signature_valid ? 'Válida' : 'Inválida'}</td>
                      <td>{w.processed ? 'Sim' : 'Não'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        ) : null}
      </main>
    </div>
  );
}
