// Dados de teste para o PDV e a Curva ABC (não são vendas reais).
export const MOCK_CATALOG = [
  { sku: 'FC-MET-60', ean: '7898600010011', name: 'Metabolismo Ativo (60 cáps.)', price_cents: 13990, cost_cents: 4800, stock: 12 },
  { sku: 'FC-SER-30', ean: '7898600010028', name: 'Sérum Vitamina C 15% (30ml)', price_cents: 11990, cost_cents: 3900, stock: 9 },
  { sku: 'FC-VIT-D3K2', ean: '7898600010035', name: 'Vitamina D3 2000UI + K2 (60 cáps.)', price_cents: 7990, cost_cents: 2400, stock: 20 },
  { sku: 'FC-SHP-200', ean: '7898600010042', name: 'Shampoo Antiqueda Biotina (200ml)', price_cents: 8990, cost_cents: 2900, stock: 6 },
  { sku: 'FC-MEL-60', ean: '7898600010059', name: 'Melatonina + Magnésio Quelato (60 cáps.)', price_cents: 9490, cost_cents: 3100, stock: 4 },
  { sku: 'FC-CRE-300', ean: '7898600010066', name: 'Creatina + Beta-Alanina (300g)', price_cents: 15990, cost_cents: 6800, stock: 2 },
];

// Vendas dos últimos 30 dias por SKU, para a Curva ABC.
export const MOCK_SALES_30D = [
  { sku: 'FC-MET-60', name: 'Metabolismo Ativo (60 cáps.)', revenue_cents: 418000 },
  { sku: 'FC-SER-30', name: 'Sérum Vitamina C 15% (30ml)', revenue_cents: 352000 },
  { sku: 'FC-CRE-300', name: 'Creatina + Beta-Alanina (300g)', revenue_cents: 276000 },
  { sku: 'FC-MEL-60', name: 'Melatonina + Magnésio Quelato (60 cáps.)', revenue_cents: 115000 },
  { sku: 'FC-VIT-D3K2', name: 'Vitamina D3 2000UI + K2 (60 cáps.)', revenue_cents: 68000 },
  { sku: 'FC-SHP-200', name: 'Shampoo Antiqueda Biotina (200ml)', revenue_cents: 29000 },
];
