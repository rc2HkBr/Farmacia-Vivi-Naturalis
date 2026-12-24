import test from 'node:test';
import assert from 'node:assert/strict';

import { resetLocalStore } from '../server/db/client.js';
import {
  createPrescription,
  trackPrescription,
  getAdminPrescription,
  updateAdminPrescription,
} from '../server/services/prescriptions.js';
import { createOrderAndPayment } from '../server/services/orders.js';
import {
  getAdminDashboardData,
  listAdminProducts,
  saveRawMaterial,
  updateAdminOrder,
  updateAdminSettingsAction,
} from '../server/services/adminService.js';
import { createReturnRequest, trackPublicOrder } from '../server/services/postSale.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

const ADMIN = { id: 1, email: 'admin@farmaciacolatto.com.br', ip: '127.0.0.1' };
const SAMPLE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('Etapa 36 (receitas) — Receita controlada gera protocolo RX, criptografa CPF e registra auditoria ao visualizar/orçar', async () => {
  const store = resetLocalStore();

  const created = await createPrescription({
    isControlled: true,
    customer: {
      name: 'Maria Clara Oliveira',
      phone: '(38) 99826-9950',
      email: 'maria.rx@example.com',
      cpf: '52998224725',
      cep: '38610-000',
      city: 'Unaí',
      neighborhood: 'Centro',
      delivery_preference: 'retirada',
    },
    files: [{ filename: 'receita.png', mime_type: 'image/png', data_base64: SAMPLE_PNG }],
    notes: 'Preferência por cápsula vegetal sem lactose.',
  });

  assert.match(created.protocol, /^RX-[A-F0-9]{8}$/);
  assert.equal(created.is_controlled, true);
  assert.equal(created.cep, '38610000');
  assert.notEqual(store.prescriptions[0].customer_cpf_encrypted, '52998224725');

  const opened = await getAdminPrescription(store.prescriptions[0].id, ADMIN);
  assert.equal(opened.files.length, 1);
  assert.ok(store.audit_logs.some((a) => a.action === 'view_prescription' && a.entity_id === created.protocol));

  const quoted = await updateAdminPrescription({
    id: store.prescriptions[0].id,
    status: 'orcamento_enviado',
    manipulationDays: 2,
    quoteItems: [
      {
        description: 'Magnésio Quelato 300mg',
        excipient: 'Sem lactose',
        capsule_type: 'Vegetal #0',
        quantity: 1,
        cost_cents: 3000,
        margin_bps: 10000, // +100% -> 6000 centavos
        unit_price_cents: 0,
      },
    ],
    quoteNotes: 'Trazer receita física original na retirada (Rua São José, 768).',
    admin: ADMIN,
  });

  assert.equal(quoted.prescription.quoted_total_cents, 6000);
  assert.equal(quoted.prescription.manipulation_days, 2);
  assert.match(quoted.prescription.payment_url, /^\/checkout\?receita=RX-[A-F0-9]{8}&token=[a-f0-9]{16}$/);
  assert.ok(store.audit_logs.some((a) => a.action === 'update_prescription' && a.entity_id === created.protocol));

  const tracked = await trackPrescription({ protocol: created.protocol, contact: '38998269950' });
  assert.equal(tracked.quoted_total_cents, 6000);
  assert.equal(tracked.quote_items.length, 1);
  assert.match(tracked.payment_url, /^\/checkout\?receita=/);
});

test('Etapa 36 (receitas) — Pagamento de orçamento via checkout vincula pedido e move receita para manipulação', async () => {
  const store = resetLocalStore();
  store.store_settings.pix_discount_bps = 500;

  const rx = await createPrescription({
    isControlled: false,
    customer: {
      name: 'Carlos Eduardo',
      phone: '38999990001',
      email: 'carlos@example.com',
      cpf: '52998224725',
      cep: '38610-000',
      city: 'Unaí',
      neighborhood: 'Centro',
      delivery_preference: 'entrega',
    },
    files: [{ filename: 'rx.png', mime_type: 'image/png', data_base64: SAMPLE_PNG }],
    notes: 'Fórmula dermatológica manipulada.',
  });

  const updated = await updateAdminPrescription({
    id: store.prescriptions[0].id,
    status: 'orcamento_enviado',
    manipulationDays: 2,
    quoteItems: [{ description: 'Sérum Personalizado 30ml', quantity: 1, unit_price_cents: 12000 }],
    admin: ADMIN,
  });

  const token = new URLSearchParams(updated.prescription.payment_url.split('?')[1]).get('token');
  const order = await createOrderAndPayment({
    prescription_protocol: rx.protocol,
    prescription_token: token,
    items: [],
    customer: {
      name: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@example.com',
      phone: '38999990001',
    },
    shipping: {
      cep: '38610-000',
      street: 'Rua São José',
      number: '768',
      neighborhood: 'Centro',
      method: 'unai_retirada',
    },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 1 },
  });

  assert.equal(order.prescription_protocol, rx.protocol);
  assert.equal(order.total_cents, 12000);
  assert.equal(store.prescriptions[0].status, 'em_manipulacao');
  assert.equal(store.prescriptions[0].payment_order_number, order.order_number);

  await updateAdminOrder({
    orderId: store.orders[0].id,
    orderStatus: 'controle_de_qualidade',
    admin: ADMIN,
  });

  const trackedOrder = await trackPublicOrder({
    orderNumber: order.order_number,
    verification: '52998224725',
  });
  assert.equal(trackedOrder.timeline.length, 7);
  assert.equal(trackedOrder.timeline[4].key, 'controle_de_qualidade');
  assert.equal(trackedOrder.timeline[4].current, true);
});

test('Etapa 36 (receitas) — Insumos, alertas no dashboard, RT/CRF e ocorrências ANVISA', async () => {
  const store = resetLocalStore();

  await saveRawMaterial(
    {
      code: 'MP-ZINCO-10',
      name: 'Zinco Quelato 20%',
      kind: 'ativo',
      unit: 'g',
      stock_qty: 30,
      min_stock_qty: 100,
      supplier_lot: 'LOT-ZN-2026',
      expires_at: '2027-12-31',
      equivalence_factor: 5,
      cost_per_unit_cents: 22,
    },
    ADMIN
  );

  const catalog = await listAdminProducts();
  assert.ok(catalog.raw_materials.some((r) => r.code === 'MP-ZINCO-10'));

  const dash = await getAdminDashboardData();
  assert.ok(dash.alerts.low_raw_materials_count >= 1);
  assert.ok(dash.alerts.low_raw_materials.some((r) => r.code === 'MP-ZINCO-10'));

  const updatedSettings = await updateAdminSettingsAction(
    {
      action: 'update_store',
      settings: {
        pharmacist_name: 'Dra. Ana Teste',
        pharmacist_crf: 'CRF-MG 12345',
      },
    },
    ADMIN
  );
  assert.equal(updatedSettings.settings.pharmacist_name, 'Dra. Ana Teste');
  assert.equal(updatedSettings.settings.pharmacist_crf, 'CRF-MG 12345');

  const order = await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Fernanda Unaí', cpf: '52998224725', email: 'fer@example.com', phone: '38999991234' },
    shipping: { cep: '38610-000', street: 'Rua A', number: '10', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 1 },
  });

  const ret = await createReturnRequest({
    orderNumber: order.order_number,
    cpf: '52998224725',
    requestType: 'lacre_violado',
    reason: 'O lacre da tampa chegou rompido na entrega.',
    photos: [{ filename: 'lacre.png', mime_type: 'image/png', data_base64: SAMPLE_PNG }],
  });
  assert.match(ret.protocol_number, /^TRK-/);
  assert.equal(store.return_requests[0].request_type, 'lacre_violado');
});
