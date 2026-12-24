import test from 'node:test';
import assert from 'node:assert/strict';

import { getLocalStore, resetLocalStore } from '../server/db/client.js';
import { applyProductCatalog } from '../server/services/productCatalogService.js';
import { getIntegrationStatus, saveIntegrationValues, readIntegrationSecret } from '../server/services/integrationSecrets.js';
import { PRODUCT_CATALOG } from '../server/data/productCatalog.js';

const admin = { id: 1, email: 'teste@example.com' };

test('cadastro de modelo e NCM é aplicado aos produtos do catálogo de referência', async () => {
  resetLocalStore();
  const result = await applyProductCatalog(admin);
  assert.equal(result.updated, Object.keys(PRODUCT_CATALOG).length);
  assert.deepEqual(result.missing, []);
  const store = getLocalStore();
  const met = store.products.find((p) => p.slug === 'metabolismo-ativo');
  assert.equal(met.model, 'Linha Metabólica Vivi Naturalis');
  assert.equal(met.ncm, '21069030');
  for (const slug of Object.keys(PRODUCT_CATALOG)) {
    const p = store.products.find((x) => x.slug === slug);
    if (p) assert.match(p.ncm, /^\d{8}$/, `${p.slug} precisa de NCM de 8 dígitos`);
  }
});

test('chaves do Mercado Livre são criptografadas e nunca voltam em texto', async () => {
  resetLocalStore();
  await saveIntegrationValues('mercadolivre', { app_id: '1234567890', client_secret: 'segredo-super-longo-XYZ9', redirect_uri: 'https://clothstore-seven.vercel.app/callback' }, admin);

  const status = await getIntegrationStatus('mercadolivre');
  const secret = status.find((k) => k.key === 'client_secret');
  assert.equal(secret.configured, true);
  assert.equal(secret.last4, 'XYZ9');
  assert.ok(!JSON.stringify(status).includes('segredo-super-longo'), 'status não pode conter o segredo');

  const stored = getLocalStore().integration_secrets.find((r) => r.key === 'client_secret');
  assert.ok(!stored.value_encrypted.includes('segredo'), 'valor guardado precisa estar criptografado');
  assert.equal(await readIntegrationSecret('mercadolivre', 'client_secret'), 'segredo-super-longo-XYZ9');
});

test('campo vazio mantém a chave já salva', async () => {
  resetLocalStore();
  await saveIntegrationValues('mercadolivre', { client_secret: 'valor-original-1234' }, admin);
  const changed = await saveIntegrationValues('mercadolivre', { client_secret: '' }, admin);
  assert.deepEqual(changed, []);
  assert.equal(await readIntegrationSecret('mercadolivre', 'client_secret'), 'valor-original-1234');
});
