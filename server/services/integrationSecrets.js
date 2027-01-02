import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { encryptSensitive, decryptSensitive } from '../utils/crypto.js';
import { logAudit } from './adminService.js';

/** Chaves aceitas por provedor. Tudo é criptografado no banco e nunca volta ao painel em texto. */
export const PROVIDER_KEYS = {
  mercadopago: [
    { key: 'access_token', label: 'Access Token (produção APP_USR- ou teste TEST-)', secret: true },
    { key: 'public_key', label: 'Public Key (opcional)', secret: false },
    { key: 'webhook_secret', label: 'Assinatura secreta do webhook', secret: true },
  ],
  mercadolivre: [
    { key: 'app_id', label: 'App ID', secret: false },
    { key: 'client_secret', label: 'Chave secreta (Client Secret)', secret: true },
    { key: 'redirect_uri', label: 'URL de redirecionamento', secret: false },
    { key: 'seller_id', label: 'ID do vendedor (opcional)', secret: false },
    // Campos internos da conexão OAuth: gravados aqui, nunca mostrados no painel.
    { key: 'access_token', label: '', secret: true, hidden: true },
    { key: 'refresh_token', label: '', secret: true, hidden: true },
    { key: 'token_expires_at', label: '', secret: false, hidden: true },
    { key: 'oauth_state', label: '', secret: true, hidden: true },
    { key: 'oauth_state_at', label: '', secret: false, hidden: true },
  ],
};

const last4 = (v) => String(v || '').slice(-4);

export async function getIntegrationStatus(provider) {
  const defs = PROVIDER_KEYS[provider];
  if (!defs) throw Object.assign(new Error('Integração desconhecida.'), { status: 400 });

  const stored = {};
  if (!hasDatabaseUrl()) {
    for (const row of getLocalStore().integration_secrets || []) {
      if (row.provider === provider) stored[row.key] = row;
    }
  } else {
    const rows = await query('SELECT key, last4, updated_at FROM integration_secrets WHERE provider = $1', [provider]);
    for (const row of rows) stored[row.key] = row;
  }

  return defs.filter((def) => !def.hidden).map((def) => ({
    key: def.key,
    label: def.label,
    secret: def.secret,
    configured: Boolean(stored[def.key]),
    last4: stored[def.key]?.last4 || '',
    updated_at: stored[def.key]?.updated_at || null,
  }));
}

/** Grava só os campos preenchidos; campo vazio mantém o valor atual. */
export async function saveIntegrationValues(provider, values = {}, admin) {
  const defs = PROVIDER_KEYS[provider];
  if (!defs) throw Object.assign(new Error('Integração desconhecida.'), { status: 400 });

  const changed = [];
  for (const def of defs) {
    const raw = values[def.key];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    const clean = String(raw).trim();
    const encrypted = encryptSensitive(clean);
    const tail = def.secret ? last4(clean) : clean.slice(-4);

    if (!hasDatabaseUrl()) {
      const store = getLocalStore();
      if (!store.integration_secrets) store.integration_secrets = [];
      const existing = store.integration_secrets.find((r) => r.provider === provider && r.key === def.key);
      const row = { provider, key: def.key, value_encrypted: encrypted, last4: tail, updated_at: new Date().toISOString() };
      if (existing) Object.assign(existing, row);
      else store.integration_secrets.push(row);
    } else {
      await query(
        `INSERT INTO integration_secrets (provider, key, value_encrypted, last4, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (provider, key) DO UPDATE SET value_encrypted = $3, last4 = $4, updated_at = NOW()`,
        [provider, def.key, encrypted, tail]
      );
    }
    changed.push(def.key);
  }

  await logAudit({
    admin,
    action: 'integration_keys_saved',
    entityType: 'integration',
    entityId: provider,
    afterData: { keys: changed },
  });
  return changed;
}

/** Uso interno do servidor (ex.: para chamar a API do Mercado Livre). Nunca exposto por API. */
export async function readIntegrationSecret(provider, key) {
  if (!hasDatabaseUrl()) {
    const row = (getLocalStore().integration_secrets || []).find((r) => r.provider === provider && r.key === key);
    return row ? decryptSensitive(row.value_encrypted) : '';
  }
  const rows = await query('SELECT value_encrypted FROM integration_secrets WHERE provider = $1 AND key = $2', [provider, key]);
  return rows[0] ? decryptSensitive(rows[0].value_encrypted) : '';
}
