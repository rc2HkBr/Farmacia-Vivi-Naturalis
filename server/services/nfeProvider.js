/**
 * Camada de integração fiscal (NF-e / NFC-e) preparada para Focus NFe / Bling / Tiny
 * usando o CNPJ do cliente configurado (brand + settings).
 */
export async function issueNfeForOrder(order, items = []) {
  const provider = process.env.NFE_PROVIDER?.trim() || 'manual';
  const token = process.env.NFE_API_TOKEN?.trim() || '';

  if (provider === 'manual' || !token) {
    return {
      mode: 'manual',
      message: 'Provedor fiscal automático não configurado. Preencha os campos da NF-e manualmente ou configure NFE_PROVIDER + NFE_API_TOKEN.',
      nfe_number: order.nfe_number || '',
      nfe_series: order.nfe_series || '1',
      nfe_access_key: order.nfe_access_key || '',
      nfe_danfe_url: order.nfe_danfe_url || '',
    };
  }

  // Estrutura preparada para envio ao provedor fiscal quando credenciais estiverem ativas
  return {
    mode: provider,
    queued: true,
    items_count: items.length,
    reference: order.order_number,
  };
}
