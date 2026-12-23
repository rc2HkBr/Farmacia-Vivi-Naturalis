/**
 * Confere a configuração antes de subir o container. Falha cedo, com mensagem
 * clara, em vez de deixar a loja no ar quebrada ou o painel exposto.
 */
import { resolveClientSlug } from '../clients/registry.js';

export function checkEnvironment(env = process.env) {
  const errors = [];
  const warnings = [];
  const has = (key) => Boolean(env[key]?.trim());

  for (const key of ['DATABASE_URL', 'DATA_ENCRYPTION_KEY', 'PUBLIC_BASE_URL']) {
    if (!has(key)) errors.push(`${key} é obrigatória.`);
  }
  if (has('PUBLIC_BASE_URL') && !/^https?:\/\//.test(env.PUBLIC_BASE_URL.trim())) {
    errors.push('PUBLIC_BASE_URL precisa começar com https:// (ou http:// em teste).');
  }
  if (env.ADMIN_OPEN_ACCESS === 'true') {
    errors.push('ADMIN_OPEN_ACCESS=true deixa o painel sem login. Remova a variável.');
  }
  try {
    resolveClientSlug(env);
  } catch (err) {
    errors.push(err.message);
  }

  if (!has('MERCADOPAGO_ACCESS_TOKEN')) {
    warnings.push('MERCADOPAGO_ACCESS_TOKEN ausente: pagamento online indisponível.');
  } else if (!has('MERCADOPAGO_WEBHOOK_SECRET')) {
    warnings.push('MERCADOPAGO_WEBHOOK_SECRET ausente: confirmações de pagamento serão recusadas.');
  }
  if (!has('RESEND_API_KEY')) warnings.push('RESEND_API_KEY ausente: e-mails não serão enviados.');
  return { errors, warnings };
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const { errors, warnings } = checkEnvironment();
  for (const w of warnings) console.warn(`[config] aviso: ${w}`);
  for (const e of errors) console.error(`[config] ERRO: ${e}`);
  if (errors.length) process.exit(1);
}
