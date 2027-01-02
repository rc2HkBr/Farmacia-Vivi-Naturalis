import test from 'node:test';
import assert from 'node:assert/strict';

import { resetLocalStore, getLocalStore } from '../server/db/client.js';
import { acknowledgeRc2Deliveries, createPrescription, importRc2Prescription, listPendingRc2Deliveries, updateAdminPrescription } from '../server/services/prescriptions.js';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const base = {
  ref: 'ATD-2026-0042-3',
  origin: 'whatsapp_simulado',
  name: 'Paciente Inventado',
  phone: '(00) 98000-0042',
  patientName: 'Paciente Inventado',
  notes: 'Teste inventado',
  files: [{ filename: 'receita.png', mime_type: 'image/png', data_base64: PNG }],
};

test('receita do RC2 entra como recebida, com a origem indicada', async () => {
  resetLocalStore();
  const created = await importRc2Prescription(base);
  assert.equal(created.duplicate, false);
  assert.match(created.protocol, /^RX-/);
  const row = getLocalStore().prescriptions.find((p) => p.protocol === created.protocol);
  assert.equal(row.status, 'recebida');
  assert.match(row.notes, /\[RC2 ATD-2026-0042-3\] Origem: WhatsApp/);
  assert.equal(row.files_count, 1);
});

test('o mesmo envio do RC2 não duplica a receita', async () => {
  resetLocalStore();
  const first = await importRc2Prescription(base);
  const again = await importRc2Prescription(base);
  assert.equal(again.protocol, first.protocol);
  assert.equal(again.duplicate, true);
  assert.equal(getLocalStore().prescriptions.length, 1);
});

test('referência fora do formato é recusada', async () => {
  resetLocalStore();
  await assert.rejects(importRc2Prescription({ ...base, ref: "x'; drop" }), { status: 400 });
});

test('site continua na fila após análise e WhatsApp reentregue tem um só protocolo', async () => {
  resetLocalStore();
  const website = await createPrescription({
    customer: { name: 'Pessoa Teste Site', phone: '00980000315' },
    files: base.files,
  });
  const siteRecord = getLocalStore().prescriptions.find((p) => p.protocol === website.protocol);
  await updateAdminPrescription({ id: siteRecord.id, status: 'em_analise', admin: { email: 'teste@example.test' } });

  const [whatsapp, repeat] = await Promise.all([
    importRc2Prescription(base),
    importRc2Prescription(base),
  ]);
  assert.equal(whatsapp.protocol, repeat.protocol);
  assert.equal(getLocalStore().prescriptions.length, 2);
  assert.equal(siteRecord.status, 'em_analise');

  const delivery = await listPendingRc2Deliveries();
  assert.equal(delivery.length, 1);
  assert.equal(delivery[0].protocol, website.protocol);
  assert.deepEqual(await listPendingRc2Deliveries(), delivery);
  assert.equal(Object.hasOwn(delivery[0], 'files'), false);
  await acknowledgeRc2Deliveries([delivery[0].id]);
  await acknowledgeRc2Deliveries([delivery[0].id]);
  assert.deepEqual(await listPendingRc2Deliveries(), []);
});
