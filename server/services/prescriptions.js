import crypto from 'node:crypto';
import { hasDatabaseUrl, query, getLocalStore, withTransaction } from '../db/client.js';
import { logAudit } from './adminService.js';
import {
  encryptSensitive,
  hashSensitive,
} from '../utils/crypto.js';
import { formatCentsToBRL, onlyDigits } from '../utils/formatters.js';
import { brand } from '../config/brand.js';

export const PRESCRIPTION_STATUSES = [
  'recebida',
  'em_analise',
  'orcamento_enviado',
  'aprovada',
  'em_manipulacao',
  'pronta',
  'entregue',
  'cancelada',
];

export const PRESCRIPTION_STATUS_LABELS = {
  recebida: 'Recebida',
  em_analise: 'Em análise farmacêutica',
  orcamento_enviado: 'Orçamento enviado',
  aprovada: 'Aprovada pelo cliente',
  em_manipulacao: 'Em manipulação',
  pronta: 'Pronta para retirada/entrega',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 3;

export function generateProtocol() {
  return `RX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function signPrescriptionToken(protocol) {
  return hashSensitive(`rx-checkout:${String(protocol || '').trim().toUpperCase()}`).slice(0, 16);
}

export function buildPrescriptionPaymentUrl(protocol) {
  const clean = String(protocol || '').trim().toUpperCase();
  if (!clean) return '';
  return `/checkout?receita=${encodeURIComponent(clean)}&token=${signPrescriptionToken(clean)}`;
}

export function isValidProtocol(value) {
  return /^RX-[A-F0-9]{8}$/.test(String(value || '').trim().toUpperCase());
}

function cleanText(value, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}

function normalizePhone(value) {
  return onlyDigits(value);
}

function fileToDataUrl(file) {
  const mime = cleanText(file.mime_type || file.mimeType || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new Error('Formato de arquivo inválido. Envie imagem (JPG, PNG, WebP) ou PDF.');
  }
  const raw = String(file.data_base64 || file.dataBase64 || '');
  const match = raw.match(/^data:([^;]+);base64,(.+)$/);
  const base64 = match ? match[2] : raw;
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) throw new Error('Arquivo vazio ou inválido.');
  if (buffer.length > MAX_FILE_BYTES) {
    throw new Error('Cada arquivo pode ter no máximo 10 MB.');
  }
  return {
    filename: cleanText(file.filename || 'receita', 180).replace(/[^\w.\- ()]/g, '_') || 'receita',
    mime_type: mime,
    byte_size: buffer.length,
    file_url: `data:${mime};base64,${buffer.toString('base64')}`,
  };
}

function validatePrescriptionInput({ customer, files, notes, isControlled }) {
  const name = cleanText(customer?.name, 140);
  const phone = normalizePhone(customer?.phone);
  const email = cleanText(customer?.email, 160);
  const cpf = onlyDigits(customer?.cpf);
  const cep = onlyDigits(customer?.cep).slice(0, 8);
  const patientName = cleanText(customer?.patient_name || customer?.patientName, 140);
  const neighborhood = cleanText(customer?.neighborhood, 120);
  const city = cleanText(customer?.city || brand.address.city, 120) || brand.address.city;
  const controlledFlag = Boolean(isControlled ?? customer?.is_controlled ?? customer?.isControlled);
  const deliveryPreference = ['retirada', 'entrega', 'whatsapp'].includes(customer?.delivery_preference)
    ? customer.delivery_preference
    : 'whatsapp';

  if (name.length < 2) throw new Error('Informe o nome completo do responsável.');
  if (phone.length < 10) throw new Error('Informe um WhatsApp válido com DDD.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Informe um e-mail válido.');
  }
  const cleanedFiles = (Array.isArray(files) ? files : []).slice(0, MAX_FILES).map(fileToDataUrl);
  const plainNotes = cleanText(notes, 1200);
  if (!cleanedFiles.length && plainNotes.length < 15) {
    throw new Error('Anexe a receita ou descreva a prescrição com pelo menos 15 caracteres.');
  }

  return {
    name,
    phone,
    email,
    cpf,
    cep,
    patientName: patientName || name,
    neighborhood,
    city,
    isControlled: controlledFlag,
    deliveryPreference,
    notes: plainNotes,
    files: cleanedFiles,
  };
}

function toPublicTracking(record, events = []) {
  const quotedTotal = Number(record.quoted_total_cents || 0);
  const canPayOnline =
    quotedTotal > 0 &&
    ['orcamento_enviado', 'aprovada'].includes(record.status) &&
    !record.payment_order_number;
  const paymentUrl =
    canPayOnline ? record.payment_url || buildPrescriptionPaymentUrl(record.protocol) : '';

  return {
    protocol: record.protocol,
    status: record.status,
    status_label: PRESCRIPTION_STATUS_LABELS[record.status] || record.status,
    customer_name: String(record.customer_name || '').split(' ')[0] || '',
    patient_name: record.patient_name || '',
    cep: record.cep || '',
    city: record.city || brand.address.city,
    neighborhood: record.neighborhood || '',
    is_controlled: Boolean(record.is_controlled),
    manipulation_days: Number(record.manipulation_days || 1),
    quoted_total_cents: quotedTotal,
    quoted_total_label: formatCentsToBRL(quotedTotal),
    quote_items: Array.isArray(record.quote_items) ? record.quote_items : [],
    quote_notes: record.quote_notes || '',
    quote_valid_until: record.quote_valid_until || null,
    payment_url: paymentUrl,
    payment_order_number: record.payment_order_number || '',
    files_count: Number(record.files_count || 0),
    created_at: record.created_at,
    updated_at: record.updated_at,
    timeline: events
      .slice()
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      .map((e) => ({
        status: e.status,
        label: PRESCRIPTION_STATUS_LABELS[e.status] || e.status,
        note: e.note || '',
        created_at: e.created_at,
      })),
  };
}

export async function createPrescription({ customer, files, notes, isControlled }, { tx, rc2Ref = null } = {}) {
  const input = validatePrescriptionInput({ customer, files, notes, isControlled });
  const protocol = generateProtocol();
  const now = new Date().toISOString();
  const record = {
    protocol,
    customer_name: input.name,
    customer_email: input.email,
    customer_phone: input.phone,
    customer_cpf_encrypted: input.cpf ? encryptSensitive(input.cpf) : '',
    customer_cpf_hash: input.cpf ? hashSensitive(input.cpf) : '',
    customer_cpf_last4: input.cpf ? input.cpf.slice(-4) : '',
    patient_name: input.patientName,
    cep: input.cep,
    city: input.city,
    neighborhood: input.neighborhood,
    delivery_preference: input.deliveryPreference,
    is_controlled: input.isControlled,
    manipulation_days: 1,
    notes: input.notes,
    status: 'recebida',
    quoted_total_cents: 0,
    quote_items: [],
    quote_notes: '',
    quote_valid_until: null,
    payment_order_number: '',
    payment_url: '',
    admin_notes: '',
    files_count: input.files.length,
    created_at: now,
    updated_at: now,
  };

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    if (!store.prescriptions) store.prescriptions = [];
    if (!store.prescription_files) store.prescription_files = [];
    if (!store.prescription_events) store.prescription_events = [];
    record.id = (store.prescriptions.at(-1)?.id || 0) + 1;
    record.rc2_ref = rc2Ref;
    store.prescriptions.push(record);
    if (!rc2Ref) (store.rc2_prescription_deliveries ??= []).push({ prescription_id: record.id, acknowledged_at: null });
    for (const file of input.files) {
      store.prescription_files.push({
        id: (store.prescription_files.at(-1)?.id || 0) + 1,
        prescription_id: record.id,
        ...file,
        created_at: now,
      });
    }
    store.prescription_events.push({
      id: (store.prescription_events.at(-1)?.id || 0) + 1,
      prescription_id: record.id,
      status: 'recebida',
      note: 'Receita recebida pelo site. Aguardando análise farmacêutica.',
      admin_email: 'system',
      created_at: now,
    });
    return toPublicTracking(record, store.prescription_events.filter((e) => e.prescription_id === record.id));
  }

  const save = async (persist) => {
    const [saved] = await persist(
      `INSERT INTO prescriptions (
         protocol, customer_name, customer_email, customer_phone,
         customer_cpf_encrypted, customer_cpf_hash, customer_cpf_last4,
         patient_name, cep, city, neighborhood, delivery_preference,
         is_controlled, notes, status, files_count, rc2_ref
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'recebida',$15,$16)
       RETURNING *`,
      [
        record.protocol,
        record.customer_name,
        record.customer_email,
        record.customer_phone,
        record.customer_cpf_encrypted,
        record.customer_cpf_hash,
        record.customer_cpf_last4,
        record.patient_name,
        record.cep,
        record.city,
        record.neighborhood,
        record.delivery_preference,
        record.is_controlled,
        record.notes,
        record.files_count,
        rc2Ref,
      ]
    );

    for (const file of input.files) {
      await persist(
        `INSERT INTO prescription_files (prescription_id, filename, mime_type, byte_size, file_url)
         VALUES ($1,$2,$3,$4,$5)`,
        [saved.id, file.filename, file.mime_type, file.byte_size, file.file_url]
      );
    }
    await persist(
      `INSERT INTO prescription_events (prescription_id, status, note, admin_email)
       VALUES ($1,'recebida',$2,'system')`,
      [saved.id, 'Receita recebida pelo site. Aguardando análise farmacêutica.']
    );

    if (!rc2Ref) {
      await persist('INSERT INTO rc2_prescription_deliveries (prescription_id) VALUES ($1)', [saved.id]);
    }
    return toPublicTracking(saved, []);
  };
  return tx ? save(tx) : withTransaction(save);
}

export async function trackPrescription({ protocol, contact, token = '' }) {
  const cleanProtocol = String(protocol || '').trim().toUpperCase();
  if (!isValidProtocol(cleanProtocol)) {
    throw new Error('Informe o protocolo no formato RX-XXXXXXXX.');
  }
  const cleanToken = String(token || '').trim();
  const hasValidToken = Boolean(cleanToken && cleanToken === signPrescriptionToken(cleanProtocol));
  const cleanContact = String(contact || '').trim();
  if (!hasValidToken && cleanContact.length < 3) {
    throw new Error('Informe o WhatsApp ou CPF usado no envio da receita.');
  }
  const digits = normalizePhone(cleanContact);

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = (store.prescriptions || []).find((p) => p.protocol === cleanProtocol);
    if (!record) throw new Error('Protocolo não encontrado. Confira os dados e tente novamente.');
    const matches =
      hasValidToken ||
      normalizePhone(record.customer_phone) === digits ||
      (record.customer_cpf_last4 && record.customer_cpf_last4 === digits.slice(-4)) ||
      (record.customer_email && record.customer_email.toLowerCase() === cleanContact.toLowerCase());
    if (!matches) throw new Error('Os dados não conferem com este protocolo.');
    const events = (store.prescription_events || []).filter((e) => e.prescription_id === record.id);
    return toPublicTracking(record, events);
  }

  const rows = await query('SELECT * FROM prescriptions WHERE protocol = $1 LIMIT 1', [cleanProtocol]);
  if (!rows.length) throw new Error('Protocolo não encontrado. Confira os dados e tente novamente.');
  const record = rows[0];
  const matches =
    hasValidToken ||
    normalizePhone(record.customer_phone) === digits ||
    (record.customer_cpf_last4 && record.customer_cpf_last4 === digits.slice(-4)) ||
    (record.customer_email && record.customer_email.toLowerCase() === cleanContact.toLowerCase());
  if (!matches) throw new Error('Os dados não conferem com este protocolo.');

  const events = await query(
    'SELECT status, note, created_at FROM prescription_events WHERE prescription_id = $1 ORDER BY created_at ASC',
    [record.id]
  );
  return toPublicTracking(record, events);
}

export async function getPrescriptionRecordForCheckout({ protocol, contact = '', token = '' }) {
  const cleanProtocol = String(protocol || '').trim().toUpperCase();
  if (!isValidProtocol(cleanProtocol)) {
    throw new Error('Protocolo de receita inválido.');
  }
  const cleanToken = String(token || '').trim();
  const hasValidToken = Boolean(cleanToken && cleanToken === signPrescriptionToken(cleanProtocol));
  const cleanContact = String(contact || '').trim();
  const digits = normalizePhone(cleanContact);

  let record = null;
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    record = (store.prescriptions || []).find((p) => p.protocol === cleanProtocol) || null;
  } else {
    const rows = await query('SELECT * FROM prescriptions WHERE protocol = $1 LIMIT 1', [cleanProtocol]);
    record = rows[0] || null;
  }

  if (!record) throw new Error('Orçamento de receita não encontrado.');
  const matches =
    hasValidToken ||
    (digits && normalizePhone(record.customer_phone) === digits) ||
    (digits && record.customer_cpf_last4 && record.customer_cpf_last4 === digits.slice(-4)) ||
    (cleanContact && record.customer_email && record.customer_email.toLowerCase() === cleanContact.toLowerCase());
  if (!matches) {
    throw new Error('Use o link enviado pela farmácia ou confirme seu WhatsApp/CPF para pagar este orçamento.');
  }
  if (Number(record.quoted_total_cents || 0) <= 0) {
    throw new Error('Esta receita ainda não possui orçamento fechado para pagamento.');
  }
  if (record.status === 'cancelada') {
    throw new Error('Este orçamento foi cancelado.');
  }
  if (record.quote_valid_until && new Date(record.quote_valid_until).getTime() < Date.now() - 86400000) {
    throw new Error('Este orçamento venceu. Solicite atualização pelo WhatsApp.');
  }
  return record;
}

export async function linkPrescriptionToOrder({ protocol, orderNumber, paidNow = false }) {
  const cleanProtocol = String(protocol || '').trim().toUpperCase();
  if (!cleanProtocol) return;
  const nextStatus = paidNow ? 'em_manipulacao' : 'aprovada';
  const note = paidNow
    ? `Pagamento confirmado no pedido ${orderNumber}. Fórmula encaminhada à bancada.`
    : `Pedido ${orderNumber} gerado para pagamento do orçamento.`;

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = (store.prescriptions || []).find((p) => p.protocol === cleanProtocol);
    if (!record) return;
    record.payment_order_number = orderNumber;
    record.status = nextStatus;
    record.updated_at = new Date().toISOString();
    if (!store.prescription_events) store.prescription_events = [];
    store.prescription_events.push({
      id: (store.prescription_events.at(-1)?.id || 0) + 1,
      prescription_id: record.id,
      status: nextStatus,
      note,
      admin_email: 'checkout',
      created_at: record.updated_at,
    });
    return;
  }

  const rows = await query(
    `UPDATE prescriptions
     SET payment_order_number = $1,
         status = $2,
         updated_at = NOW()
     WHERE protocol = $3
     RETURNING id`,
    [orderNumber, nextStatus, cleanProtocol]
  );
  if (rows.length) {
    await query(
      `INSERT INTO prescription_events (prescription_id, status, note, admin_email)
       VALUES ($1, $2, $3, 'checkout')`,
      [rows[0].id, nextStatus, note]
    );
  }
}

export async function listAdminPrescriptions({ status = '', q = '' } = {}) {
  const cleanStatus = PRESCRIPTION_STATUSES.includes(status) ? status : '';
  const term = String(q || '').trim();

  let rows = [];
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    rows = (store.prescriptions || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  } else {
    const clauses = [];
    const params = [];
    if (cleanStatus) {
      params.push(cleanStatus);
      clauses.push(`status = $${params.length}`);
    }
    if (term) {
      params.push(`%${term}%`);
      const idx = params.length;
      clauses.push(`(protocol ILIKE $${idx} OR customer_name ILIKE $${idx} OR customer_phone ILIKE $${idx} OR patient_name ILIKE $${idx})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    rows = await query(
      `SELECT * FROM prescriptions ${where} ORDER BY created_at DESC LIMIT 200`,
      params
    );
  }

  if (!hasDatabaseUrl()) {
    if (cleanStatus) rows = rows.filter((p) => p.status === cleanStatus);
    if (term) {
      const t = term.toLowerCase();
      rows = rows.filter((p) =>
        [p.protocol, p.customer_name, p.customer_phone, p.patient_name]
          .map((v) => String(v || '').toLowerCase())
          .some((v) => v.includes(t))
      );
    }
  }

  return {
    prescriptions: rows.map((p) => ({
      id: p.id,
      protocol: p.protocol,
      customer_name: p.customer_name,
      customer_phone: p.customer_phone,
      customer_email: p.customer_email,
      patient_name: p.patient_name,
      cep: p.cep || '',
      city: p.city,
      neighborhood: p.neighborhood,
      delivery_preference: p.delivery_preference,
      is_controlled: Boolean(p.is_controlled),
      manipulation_days: Number(p.manipulation_days || 1),
      payment_url: p.payment_url || (Number(p.quoted_total_cents || 0) > 0 ? buildPrescriptionPaymentUrl(p.protocol) : ''),
      payment_order_number: p.payment_order_number || '',
      status: p.status,
      status_label: PRESCRIPTION_STATUS_LABELS[p.status] || p.status,
      quoted_total_cents: Number(p.quoted_total_cents || 0),
      quote_valid_until: p.quote_valid_until,
      files_count: Number(p.files_count || 0),
      created_at: p.created_at,
      updated_at: p.updated_at,
    })),
    counts: countByStatus(rows),
    statuses: PRESCRIPTION_STATUSES.map((id) => ({ id, label: PRESCRIPTION_STATUS_LABELS[id] })),
  };
}

function countByStatus(rows) {
  const counts = { total: rows.length };
  for (const status of PRESCRIPTION_STATUSES) counts[status] = 0;
  for (const row of rows) counts[row.status] = (counts[row.status] || 0) + 1;
  return counts;
}

export async function getAdminPrescription(id, admin = null, { skipViewAudit = false } = {}) {
  const numericId = Number(id);
  if (!numericId) throw new Error('Receita inválida.');

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = (store.prescriptions || []).find((p) => Number(p.id) === numericId);
    if (!record) throw new Error('Receita não encontrada.');
    const files = (store.prescription_files || []).filter((f) => Number(f.prescription_id) === numericId);
    const events = (store.prescription_events || []).filter((e) => Number(e.prescription_id) === numericId);
    if (!skipViewAudit && admin) {
      await logAudit({
        admin,
        action: 'view_prescription',
        entityType: 'prescription',
        entityId: record.protocol,
        afterData: { files_count: files.length, is_controlled: Boolean(record.is_controlled) },
      });
    }
    return {
      prescription: {
        ...record,
        payment_url:
          record.payment_url ||
          (Number(record.quoted_total_cents || 0) > 0 ? buildPrescriptionPaymentUrl(record.protocol) : ''),
      },
      files,
      events: sortEvents(events),
    };
  }

  const rows = await query('SELECT * FROM prescriptions WHERE id = $1 LIMIT 1', [numericId]);
  if (!rows.length) throw new Error('Receita não encontrada.');
  const [files, events] = await Promise.all([
    query('SELECT id, filename, mime_type, byte_size, file_url, created_at FROM prescription_files WHERE prescription_id = $1 ORDER BY id ASC', [numericId]),
    query('SELECT id, status, note, admin_email, created_at FROM prescription_events WHERE prescription_id = $1 ORDER BY created_at ASC', [numericId]),
  ]);
  const record = rows[0];
  if (!skipViewAudit && admin) {
    await logAudit({
      admin,
      action: 'view_prescription',
      entityType: 'prescription',
      entityId: record.protocol,
      afterData: { files_count: files.length, is_controlled: Boolean(record.is_controlled) },
    });
  }
  return {
    prescription: {
      ...record,
      payment_url:
        record.payment_url ||
        (Number(record.quoted_total_cents || 0) > 0 ? buildPrescriptionPaymentUrl(record.protocol) : ''),
    },
    files,
    events: sortEvents(events),
  };
}

function sortEvents(events) {
  return events.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}

function cleanQuoteItems(items) {
  const list = Array.isArray(items) ? items.slice(0, 30) : [];
  return list
    .map((item) => {
      const description = cleanText(item.description, 180);
      const excipient = cleanText(item.excipient || '', 120);
      const capsuleType = cleanText(item.capsule_type || item.capsuleType || '', 80);
      const qty = Math.max(1, Math.min(999, Math.round(Number(item.quantity || 1))));
      const costCents = Math.max(0, Math.round(Number(item.cost_cents || 0)));
      const marginBps = Math.max(0, Math.min(50000, Math.round(Number(item.margin_bps || 0))));
      let unitPriceCents = Math.max(0, Math.round(Number(item.unit_price_cents || 0)));
      if (unitPriceCents === 0 && costCents > 0) {
        unitPriceCents = Math.round(costCents * (1 + marginBps / 10000));
      }
      return {
        description,
        excipient,
        capsule_type: capsuleType,
        quantity: qty,
        cost_cents: costCents,
        margin_bps: marginBps,
        unit_price_cents: unitPriceCents,
      };
    })
    .filter((item) => item.description && item.unit_price_cents >= 0);
}

export async function updateAdminPrescription({
  id,
  status,
  quoteItems,
  quoteNotes,
  quoteValidUntil,
  manipulationDays,
  adminNotes,
  admin,
}) {
  const numericId = Number(id);
  if (!numericId) throw new Error('Receita inválida.');
  const nextStatus = PRESCRIPTION_STATUSES.includes(status) ? status : null;
  const items = cleanQuoteItems(quoteItems);
  const quotedTotalCents = items.reduce(
    (sum, item) => sum + item.quantity * item.unit_price_cents,
    0
  );
  const cleanManipulationDays =
    manipulationDays !== undefined
      ? Math.max(0, Math.min(30, Math.round(Number(manipulationDays) || 0)))
      : undefined;

  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const record = (store.prescriptions || []).find((p) => Number(p.id) === numericId);
    if (!record) throw new Error('Receita não encontrada.');
    const before = { ...record };
    if (nextStatus) record.status = nextStatus;
    if (Array.isArray(quoteItems)) {
      record.quote_items = items;
      record.quoted_total_cents = quotedTotalCents;
      if (quotedTotalCents > 0 && !record.payment_url) {
        record.payment_url = buildPrescriptionPaymentUrl(record.protocol);
      }
    }
    if (cleanManipulationDays !== undefined) record.manipulation_days = cleanManipulationDays;
    if (quoteNotes !== undefined) record.quote_notes = cleanText(quoteNotes, 2000);
    if (quoteValidUntil !== undefined) record.quote_valid_until = quoteValidUntil || null;
    if (adminNotes !== undefined) record.admin_notes = cleanText(adminNotes, 2000);
    record.updated_at = new Date().toISOString();
    if (!store.prescription_events) store.prescription_events = [];
    store.prescription_events.push({
      id: (store.prescription_events.at(-1)?.id || 0) + 1,
      prescription_id: record.id,
      status: record.status,
      note: nextStatus
        ? `Status atualizado para ${PRESCRIPTION_STATUS_LABELS[nextStatus] || nextStatus}.`
        : 'Orçamento atualizado pela farmácia.',
      admin_email: admin?.email || 'system',
      created_at: record.updated_at,
    });
    await logAudit({
      admin,
      action: 'update_prescription',
      entityType: 'prescription',
      entityId: record.protocol,
      beforeData: before,
      afterData: record,
    });
    return getAdminPrescription(numericId, admin, { skipViewAudit: true });
  }

  const existing = await query('SELECT * FROM prescriptions WHERE id = $1 LIMIT 1', [numericId]);
  if (!existing.length) throw new Error('Receita não encontrada.');
  const before = existing[0];
  const sets = [];
  const params = [];
  if (nextStatus) {
    params.push(nextStatus);
    sets.push(`status = $${params.length}`);
  }
  if (Array.isArray(quoteItems)) {
    params.push(JSON.stringify(items));
    sets.push(`quote_items = $${params.length}::jsonb`);
    params.push(quotedTotalCents);
    sets.push(`quoted_total_cents = $${params.length}`);
    if (quotedTotalCents > 0) {
      params.push(buildPrescriptionPaymentUrl(before.protocol));
      sets.push(`payment_url = $${params.length}`);
    }
  }
  if (cleanManipulationDays !== undefined) {
    params.push(cleanManipulationDays);
    sets.push(`manipulation_days = $${params.length}`);
  }
  if (quoteNotes !== undefined) {
    params.push(cleanText(quoteNotes, 2000));
    sets.push(`quote_notes = $${params.length}`);
  }
  if (quoteValidUntil !== undefined) {
    params.push(quoteValidUntil || null);
    sets.push(`quote_valid_until = $${params.length}`);
  }
  if (adminNotes !== undefined) {
    params.push(cleanText(adminNotes, 2000));
    sets.push(`admin_notes = $${params.length}`);
  }
  if (!sets.length) return getAdminPrescription(numericId, admin, { skipViewAudit: true });

  params.push(numericId);
  const [updated] = await query(
    `UPDATE prescriptions SET ${sets.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} RETURNING *`,
    params
  );

  await query(
    `INSERT INTO prescription_events (prescription_id, status, note, admin_email)
     VALUES ($1,$2,$3,$4)`,
    [
      numericId,
      updated.status,
      nextStatus
        ? `Status atualizado para ${PRESCRIPTION_STATUS_LABELS[nextStatus] || nextStatus}.`
        : 'Orçamento atualizado pela farmácia.',
      admin?.email || 'system',
    ]
  );

  await logAudit({
    admin,
    action: 'update_prescription',
    entityType: 'prescription',
    entityId: updated.protocol,
    beforeData: before,
    afterData: updated,
  });

  return getAdminPrescription(numericId, admin, { skipViewAudit: true });
}

export async function getPrescriptionQueueCounts() {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const rows = store.prescriptions || [];
    return countByStatus(rows);
  }
  const rows = await query('SELECT status, COUNT(*)::int AS count FROM prescriptions GROUP BY status');
  const counts = { total: 0 };
  for (const status of PRESCRIPTION_STATUSES) counts[status] = 0;
  for (const row of rows) {
    counts[row.status] = Number(row.count);
    counts.total += Number(row.count);
  }
  return counts;
}

/**
 * Recebe uma receita enviada pelo app RC2 (site ou WhatsApp).
 * A referência do RC2 evita duplicar quando o mesmo envio chega de novo.
 */
export async function importRc2Prescription({ ref, origin, name, phone, patientName, notes, files }) {
  if (typeof ref !== 'string' || !/^[A-Za-z0-9-]{4,64}$/.test(ref)) {
    throw Object.assign(new Error('Referência inválida.'), { status: 400 });
  }
  const originLabel = origin === 'site' ? 'site' : 'WhatsApp';
  const tag = `[RC2 ${ref}]`;
  const receive = async (tx) => {
    if (tx) await tx('SELECT pg_advisory_xact_lock(hashtext($1), 7812)', [ref]);
    const existing = tx
      ? await tx('SELECT protocol FROM prescriptions WHERE rc2_ref = $1 OR starts_with(notes, $2) LIMIT 1', [ref, tag])
      : (getLocalStore().prescriptions || []).filter((p) => p.rc2_ref === ref || p.notes?.startsWith(tag));
    if (existing.length) return { protocol: existing[0].protocol, duplicate: true };

    const created = await createPrescription({
      customer: { name, phone, patient_name: patientName, delivery_preference: 'whatsapp' },
      files: Array.isArray(files) ? files : [],
      notes: `${tag} Origem: ${originLabel}. ${String(notes || '')}`.slice(0, 1200),
      isControlled: false,
    }, { rc2Ref: ref, tx });
    return { protocol: created.protocol, duplicate: false };
  };
  return hasDatabaseUrl() ? withTransaction(receive) : receive();
}

/** Entradas do site para a fila de atendimento. Anexos e dados clínicos ficam no painel da Vivi. */
export async function listPrescriptionsForRc2(after) {
  const limit = 50;
  const cutoff = new Date(Date.now() - 7 * 86400000).toISOString();
  const rows = hasDatabaseUrl()
    ? await query(
        `SELECT id, protocol, customer_name, customer_phone, city, created_at
           FROM prescriptions
          WHERE id > $1 AND ($1 > 0 OR created_at >= $2)
            AND rc2_ref IS NULL AND COALESCE(notes, '') NOT LIKE '[RC2 %'
          ORDER BY id ASC LIMIT $3`,
        [after, cutoff, limit],
      )
    : (getLocalStore().prescriptions || [])
        .filter((p) => p.id > after && (after > 0 || p.created_at >= cutoff)
          && !p.rc2_ref && !p.notes?.startsWith('[RC2 '))
        .sort((a, b) => a.id - b.id).slice(0, limit);
  return toRc2Requests(rows);
}

function toRc2Requests(rows) {
  return rows.map(({ id, protocol, customer_name, customer_phone, city, created_at }) => ({
    id: Number(id), protocol, name: customer_name, phone: customer_phone, city, createdAt: created_at,
  }));
}

export async function listPendingRc2Deliveries() {
  if (!hasDatabaseUrl()) {
    const store = getLocalStore();
    const pending = new Set((store.rc2_prescription_deliveries || [])
      .filter((event) => !event.acknowledged_at).map((event) => event.prescription_id));
    return toRc2Requests(store.prescriptions.filter((record) => pending.has(record.id))
      .sort((a, b) => a.id - b.id).slice(0, 50));
  }
  const rows = await query(
    `SELECT p.id, p.protocol, p.customer_name, p.customer_phone, p.city, p.created_at
       FROM rc2_prescription_deliveries d JOIN prescriptions p ON p.id = d.prescription_id
      WHERE d.acknowledged_at IS NULL ORDER BY d.prescription_id LIMIT 50`
  );
  return toRc2Requests(rows);
}

export async function acknowledgeRc2Deliveries(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 50 ||
      ids.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
    throw Object.assign(new Error('Identificadores de entrega inválidos.'), { status: 400 });
  }
  if (!hasDatabaseUrl()) {
    const selected = new Set(ids);
    for (const event of getLocalStore().rc2_prescription_deliveries || []) {
      if (selected.has(event.prescription_id)) event.acknowledged_at ??= new Date().toISOString();
    }
    return;
  }
  await query(
    `UPDATE rc2_prescription_deliveries SET acknowledged_at = NOW()
      WHERE prescription_id = ANY($1::int[]) AND acknowledged_at IS NULL`, [ids]
  );
}
