import test from 'node:test';
import assert from 'node:assert/strict';

import { resetLocalStore } from '../server/db/client.js';
import {
  hashPasswordScrypt,
  verifyPasswordScrypt,
  generateTotpCode,
  verifyTotpCode,
  loginAdmin,
  authenticateAdminRequest,
  revokeAllAdminSessions,
} from '../server/services/adminAuth.js';
import { previewSupplierCsvImport, applySupplierCsvImport } from '../server/services/supplierSync.js';
import { createOrderAndPayment } from '../server/services/orders.js';
import { getAdminDashboardData, listAdminOrders, updateAdminOrder } from '../server/services/adminService.js';

process.env.DISABLE_EXTERNAL_VIACEP = 'true';

test('Etapa 5 — Hash scrypt de senha e verificação 2FA TOTP RFC 6238', () => {
  const hash = hashPasswordScrypt('SenhaForte!2026');
  assert.equal(verifyPasswordScrypt('SenhaForte!2026', hash), true);
  assert.equal(verifyPasswordScrypt('errada', hash), false);

  const secret = 'JBSWY3DPEHPK3PXP';
  const now = 1732800000000;
  const code = generateTotpCode(secret, now);
  assert.equal(code.length, 6);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, '000000', now), false);
});

test('Etapa 5 — Login Admin exige 2FA válido e revogação encerra todas as sessões', async () => {
  resetLocalStore();
  const validTotp = generateTotpCode('JBSWY3DPEHPK3PXP');

  await assert.rejects(
    () =>
      loginAdmin({
        email: 'admin@vivinaturalisunai.com',
        password: 'Vivi#2026!',
        totpCode: '999999',
        req: { headers: {} },
      }),
    /2FA/i
  );

  const logged = await loginAdmin({
    email: 'admin@vivinaturalisunai.com',
    password: 'Vivi#2026!',
    totpCode: validTotp,
    req: { headers: {} },
  });
  assert.ok(logged.sessionToken);

  const authed = await authenticateAdminRequest({
    headers: { authorization: `Bearer ${logged.sessionToken}` },
  });
  assert.equal(authed.email, 'admin@vivinaturalisunai.com');

  await revokeAllAdminSessions(logged.admin.id);
  const afterRevoke = await authenticateAdminRequest({
    headers: { authorization: `Bearer ${logged.sessionToken}` },
  });
  assert.equal(afterRevoke, null);
});

test('Etapa 5 — Prévia CSV detecta erros por linha e sync marca ausentes como esgotados', async () => {
  const store = resetLocalStore();

  const badCsv = [
    'sku,produto,categoria,genero,cor,cor_hex,tamanho,modalidade,estoque,custo_centavos,preco_centavos,codigo_fornecedor',
    'SKU-1,Fórmula Nova,emagrecimento,unissex,Pote,#2F5D46,60 cápsulas,pronta_entrega_unai,-3,5000,0,SUP-1',
  ].join('\n');

  const previewBad = previewSupplierCsvImport(badCsv);
  assert.equal(previewBad.error_count, 1);
  assert.match(previewBad.errors[0].message, /Estoque deve ser inteiro/i);

  // Importação válida do fornecedor 1 (PF-ATIVOS), marcando ausentes como esgotado
  const goodCsv = [
    'sku,produto,categoria,genero,cor,cor_hex,tamanho,modalidade,estoque,custo_centavos,preco_centavos,codigo_fornecedor',
    'PF-MET-60,Metabolismo Ativo,emagrecimento,unissex,Pote,#2F5D46,60 cápsulas,pronta_entrega_unai,25,3400,8990,PF-ATIVOS-MET-60',
  ].join('\n');

  const log = await applySupplierCsvImport({
    rawText: goodCsv,
    supplierId: 1,
    markMissingOutOfStock: true,
    adminEmail: 'admin@vivinaturalisunai.com',
  });

  assert.equal(log.updated_rows, 1);
  assert.ok(log.out_of_stock_count >= 1);
  const p1v2 = store.products.find((p) => p.id === 1).variants.find((v) => v.sku === 'PF-MET-120');
  assert.equal(p1v2.status, 'esgotado');
});

test('Etapa 5 — Dashboard Unaí vs Brasil, Romaneio Motoboy, Ordem de Manipulação e Auditoria', async () => {
  const store = resetLocalStore();

  await createOrderAndPayment({
    items: [{ variant_id: 101, quantity: 1 }],
    customer: { name: 'Lucas Unaí', cpf: '52998224725', email: 'lucas@example.com', phone: '38999990001' },
    shipping: { cep: '38610-000', street: 'Rua 1', number: '100', neighborhood: 'Centro', method: 'unai_motoboy' },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 1 },
  });

  await createOrderAndPayment({
    items: [{ variant_id: 401, quantity: 1 }],
    customer: { name: 'Carla SP', cpf: '52998224725', email: 'carla@example.com', phone: '11999990002' },
    shipping: { cep: '01310-100', street: 'Av Paulista', number: '1000', neighborhood: 'Bela Vista', method: 'correios_pac' },
    payment: { method: 'credit_card', card_token: 'SANDBOX_OK', installments: 2 },
  });

  const dash = await getAdminDashboardData();
  assert.equal(dash.metrics.region_comparison.unai.count, 1);
  assert.equal(dash.metrics.region_comparison.brasil.count, 1);
  assert.ok(dash.metrics.gross_margin_cents > 0);

  const list = await listAdminOrders({});
  assert.equal(list.motoboy_manifest.length, 1);
  assert.match(list.orders[0].supplier_po_text, /ORDEM DE MANIPULAÇÃO.*Vivi Naturalis/i);

  const updated = await updateAdminOrder({
    orderId: list.orders[0].id,
    orderStatus: 'postado',
    trackingCode: 'AA123456789BR',
    nfeNumber: '000123',
    admin: { id: 1, email: 'admin@vivinaturalisunai.com', ip: '127.0.0.1' },
  });
  assert.equal(updated.tracking_code, 'AA123456789BR');
  assert.ok(store.audit_logs.some((a) => a.action === 'update_order'));
});
