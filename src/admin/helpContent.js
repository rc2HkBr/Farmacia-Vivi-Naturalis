/**
 * Conteúdo da Ajuda do painel admin: um guia por aba e um glossário.
 * Mantenha uma entrada por aba. O teste etapa35 falha se uma aba ficar sem guia.
 */

import { brand, brandHelpers } from '../config/brand.js';

export const HELP_SECTIONS = {
  dashboard: {
    title: 'Dashboard (Visão Geral)',
    what: 'Resumo do dia: vendas, ticket médio, margem estimada, fila de receitas, bancada e insumos.',
    how: [
      'Os cards mostram vendas de hoje, do mês, ticket médio e margem bruta estimada.',
      'Em "Alertas Operacionais & Bancada" aparecem receitas aguardando orçamento, pedidos em manipulação e insumos abaixo do estoque mínimo.',
      'Os números são calculados sobre os pedidos aprovados. Pedidos cancelados não entram.',
    ],
    tips: ['Se um número parecer errado, confira primeiro a aba Pedidos & Bancada e Receitas & Orçamentos.'],
  },
  prescriptions: {
    title: 'Receitas & Orçamentos',
    what: 'Fila de receitas enviadas pelos clientes em /enviar-receita, com análise farmacêutica, orçamento linha a linha e link de pagamento.',
    how: [
      'Clique em uma receita da fila para visualizar os anexos (cada visualização é registrada na auditoria).',
      'Verifique se há aviso de medicamento controlado / antimicrobiano (Portaria 344/98) — exija a via original ou ICP-Brasil antes da liberação.',
      'Monte os itens informando ativo/dose, excipiente, cápsula, custo e margem (bps) para calcular o preço em centavos.',
      'Clique em "Aprovar orçamento e gerar link" para liberar o pagamento online e enviar o resumo pelo WhatsApp.',
    ],
    tips: ['Nada é cobrado do cliente antes de o orçamento ser aprovado por ele no link ou balcão.'],
  },
  orders: {
    title: 'Pedidos & Bancada Magistral',
    what: 'Acompanhe pedidos por etapa magistral, imprima a Ficha de Pesagem e o Romaneio de Motoboy.',
    how: [
      'Use os botões de etapa para filtrar entre conferência farmacêutica, manipulação, controle de qualidade, pronto para retirada e postado.',
      'Use "Imprimir Ficha de Pesagem" para gerar a Ordem de Manipulação com espaços de lote e validade dos insumos.',
      `Em ${brandHelpers.cityUfDash}, use "Imprimir Romaneio" e "Confirmar pagamento presencial" quando o recebimento for na entrega/retirada.`,
    ],
    tips: ['O sistema confere a versão do pedido antes de salvar. Se aparecer "conflito de versão", recarregue a lista.'],
  },
  logistics: {
    title: 'Logística & Entregas',
    what: 'Acompanhe pedidos prontos para retirada, em rota e concluídos.',
    how: [
      'Use os filtros de etapa ou busque pelo número do pedido, protocolo RX ou cliente.',
      'Abra um pedido para conferir o endereço e registrar a etapa da entrega.',
    ],
    tips: ['Confira a forma de entrega antes de atualizar o pedido.'],
  },
  content: {
    title: 'Conteúdo & Mídia',
    what: 'Lista dos vídeos da farmácia e dos artigos da página Dicas, com atalhos para as páginas.',
    how: [
      'Confira os vídeos que aparecem na página Sobre, com título e duração.',
      'Abra os vídeos e o blog para revisar a experiência pública antes de apresentar ao cliente.',
    ],
    tips: [
      'A edição de vídeos, artigos e banners será feita no CMS numa próxima fase; nesta demonstração o conteúdo é versionado em código.',
      'Nunca publique um vídeo de banco de imagens como se fosse da farmácia.',
    ],
  },
  products: {
    title: 'Produtos, Fórmulas & Insumos',
    what: 'Cadastro de fórmulas padronizadas, apresentações, estoque e controle de matérias-primas/embalagens.',
    how: [
      'Em "Novo Produto Rápido", preencha a descrição que aparecerá na página do produto.',
      'Na lista de produtos, clique em "Editar" para atualizar a descrição de um item já cadastrado.',
      '"Aplicar modelo e NCM a todos" grava a linha e o NCM fiscal de cada produto da vitrine, sem mexer em preço ou estoque.',
      '"Matérias-Primas, Excipientes & Embalagens" controla lote, validade, fator de equivalência e estoque mínimo em g/mg/ml/un.',
    ],
    tips: [
      'O SKU precisa ser único (ex.: FC-VITD3-60). Fotos em lote usam o SKU no nome do arquivo: FC-VITD3-60_frente.webp.',
    ],
  },
  import: {
    title: 'Importação CSV / Sync',
    what: 'Cadastro e atualização em lote de fórmulas e insumos a partir de planilhas.',
    how: [
      'Cole o CSV no campo ou use o exemplo. Colunas obrigatórias: sku, produto, cor, tamanho, estoque e preco_centavos.',
      'Clique em "Pré-visualizar Erros" para validar todas as linhas antes de gravar no banco.',
      'Se a prévia estiver certa, confirme a importação.',
    ],
    tips: ['Valores em centavos: R$ 69,90 = 6990. Não use vírgula nem ponto no preço.'],
  },
  fiscal: {
    title: 'Nota Fiscal (NF-e)',
    what: 'Emissão opcional de NF-e pela Focus NFe. Fica desligada até você ativar.',
    how: [
      `Preencha razão social (${brand.legalName}), CNPJ (${brand.cnpj}), inscrição estadual, UF (${brand.address.uf}) e série.`,
      'Comece no ambiente de homologação (testes). A nota de homologação não tem valor fiscal.',
      'Marque "Ativar emissão" e salve. Na lista de pedidos pagos, clique em "Conferir" antes de emitir.',
    ],
    tips: ['Só passe para produção depois de testar em homologação e de o contador conferir NCM e tributação magistral.'],
  },
  integrations: {
    title: 'Integrações',
    what: 'Conexões com serviços externos e cofre criptografado de segredos.',
    how: [
      'Cole as credenciais da integração e salve. Segredos são gravados criptografados no servidor.',
      'Depois de salvas, as chaves secretas mostram apenas os últimos 4 caracteres.',
    ],
    tips: ['A URL de redirecionamento precisa ser idêntica à cadastrada no aplicativo externo.'],
  },
  pdv: {
    title: 'PDV (Balcão da Farmácia)',
    what: 'Frente de caixa integrada ao Postgres com leitor de código de barras, busca de fórmulas e orçamentos RX.',
    how: [
      'Abra o caixa informando o fundo de troco. Sem caixa aberto, não há venda.',
      'Bipe o EAN, digite o SKU/nome da fórmula ou o protocolo aprovado (RX-XXXXXXXX) e pressione Enter.',
      'Atalhos: F2 buscar, F4 remover o último item, F8 desconto, F10 finalizar.',
      'Sangria retira dinheiro do caixa e suprimento coloca — ambos exigem motivo.',
    ],
    tips: ['Fechar o caixa compara o valor esperado com o contado e apura a diferença (quebra).'],
  },
  abc: {
    title: 'Curva ABC & Margem',
    what: 'Ranking de fórmulas/produtos por faturamento e calculadora de preço e margem.',
    how: [
      'A Curva ABC separa os itens em A (até 80% do faturamento), B (até 95%) e C (o restante).',
      'Use a Curva A para priorizar compra de ativos e embalagens.',
      'A calculadora sugere o preço de venda em centavos a partir do custo e da margem desejada.',
    ],
    tips: ['Use a margem desejada junto ao fator de equivalência dos ativos antes de fechar tabelas de preço.'],
  },
  shipping: {
    title: `Bairros ${brand.address.city}, RT & Frete`,
    what: `Dados do Responsável Técnico (CRF-MG), horários, aviso ANVISA e taxas de motoboy por bairro de ${brand.address.city}.`,
    how: [
      'Preencha Nome Completo e CRF-MG do Responsável Técnico — exibidos no rodapé e documentos (ANVISA RDC 67/2007).',
      `Ajuste as taxas de motoboy por bairro de ${brandHelpers.cityUfDash} e salve na própria linha.`,
    ],
    tips: ['Taxa em centavos: R$ 7,00 = 700.'],
  },
  duty: {
    title: 'Plantão',
    what: 'Escala dos dias de plantão. No dia cadastrado, o site mostra o aviso sozinho e o remove no dia seguinte.',
    how: [
      'Escolha a data, o horário de início e de término do plantão e, se quiser, uma observação curta.',
      'Salve. Para trocar o horário de um dia, salve de novo com a mesma data: ele atualiza a linha.',
      'Para cancelar um plantão, use "Remover" na lista. O aviso sai do site na hora.',
    ],
    tips: ['Os horários seguem o fuso de Brasília. O aviso aparece na faixa do topo, na home e no rodapé.'],
  },
  marketing: {
    title: 'Cupons, Q&A & Trocas',
    what: 'Cupons de desconto, dúvidas enviadas para o farmacêutico e solicitações de troca/avaria.',
    how: [
      'Crie cupons com código, tipo de desconto, valor e pedido mínimo (ex.: 1500 = 15% ou R$ 15,00).',
      'Em Q&A, responda dúvidas sobre fórmulas e posologia; a resposta aparece na página do produto.',
      'Trocas e ocorrências (avaria, lacre violado, erro de manipulação) mostram fotos enviadas e status.',
    ],
    tips: ['Cupom com código duplicado é recusado automaticamente.'],
  },
  audit: {
    title: 'Auditoria & Webhooks',
    what: 'Trilha de auditoria completa: visualização/aprovação de receitas, pedidos, caixa, webhooks e e-mails.',
    how: [
      'Audit logs registram quem visualizou ou editou cada receita, alterou estoque ou fechou o caixa.',
      'Webhooks mostram as notificações do Mercado Pago com validação de assinatura HMAC.',
    ],
    tips: ['Toda visualização e edição de receita médica no painel gera registro automático na auditoria (LGPD).'],
  },
  ajuda: {
    title: 'Ajuda & Glossário',
    what: 'Manual rápido de cada aba do painel e glossário magistral/fiscal.',
    how: [
      'Use a busca no topo para filtrar guias e termos por palavra-chave (ex.: ANVISA, SKU, sangria, NF-e).',
      'Consulte "Guias por aba" para o passo a passo de cada módulo.',
    ],
    tips: ['Em caso de dúvida operacional, consulte primeiro o glossário abaixo.'],
  },
};

export const GLOSSARY = [
  { term: 'RT / CRF-MG', def: 'Farmacêutico Responsável Técnico e registro no Conselho Regional de Farmácia de Minas Gerais (exigência ANVISA RDC 67/2007).' },
  { term: 'Protocolo RX', def: 'Código único (RX-XXXXXXXX) gerado ao enviar uma receita médica para orçamento e acompanhamento.' },
  { term: 'Portaria 344/98', def: 'Norma da ANVISA para medicamentos sujeitos a controle especial; exige retenção da receita física original ou ICP-Brasil.' },
  { term: 'Fator de Equivalência', def: 'Multiplicador usado para ajustar a pesagem de um ativo conforme sal/hidratação/teor do lote.' },
  { term: 'Ficha de Pesagem', def: 'Ordem de manipulação impressa com fórmulas, excipiente, lote de insumos, validade e conferência.' },
  { term: 'SKU', def: 'Código interno único da apresentação do produto (ex.: FC-VITD3-60).' },
  { term: 'EAN', def: 'Código de barras (EAN-13) impresso no rótulo ou embalagem para leitura rápida no PDV.' },
  { term: 'NCM', def: 'Classificação fiscal de 8 dígitos da mercadoria, obrigatória na emissão de NF-e.' },
  { term: 'CFOP', def: 'Código da operação fiscal (ex.: 5102 venda dentro de MG, 6102 fora do estado).' },
  { term: 'CSOSN / CST', def: 'Situação tributária do ICMS (Simples Nacional ou regime normal).' },
  { term: 'NF-e', def: 'Nota fiscal eletrônica de produto, emitida para vendas de mercadoria.' },
  { term: 'DANFE', def: 'Documento auxiliar em PDF da NF-e para impressão ou envio ao cliente.' },
  { term: 'Homologação', def: 'Ambiente de testes da SEFAZ sem valor fiscal.' },
  { term: 'Focus NFe', def: 'Serviço transmissor de notas fiscais à SEFAZ.' },
  { term: 'Curva ABC', def: 'Ranking de faturamento: A = até 80%, B = até 95%, C = restante.' },
  { term: 'Margem', def: 'Percentual de lucro bruto sobre o preço de venda: (preço - custo) / preço.' },
  { term: 'Estoque mínimo', def: 'Quantidade de alerta para reposição de fórmulas ou insumos.' },
  { term: 'Fundo de troco', def: 'Valor inicial em dinheiro deixado no caixa do PDV na abertura.' },
  { term: 'Sangria', def: 'Retirada de dinheiro do caixa durante o turno, com motivo obrigatório.' },
  { term: 'Suprimento', def: 'Reforço de dinheiro no caixa durante o turno, com motivo obrigatório.' },
  { term: 'Quebra de caixa', def: 'Diferença entre o valor contado e o esperado ao fechar o turno no PDV.' },
  { term: 'Pix', def: 'Pagamento instantâneo confirmado automaticamente via webhook do Mercado Pago.' },
  { term: 'Webhook', def: 'Notificação automática enviada pelo Mercado Pago quando um pagamento muda de status.' },
  { term: '2FA / TOTP', def: 'Autenticação em duas etapas com código temporário de 6 dígitos no login administrativo.' },
  { term: 'Rastreio', def: `Código dos Correios ou status de entrega local por motoboy em ${brandHelpers.cityUfDash}.` },
  { term: 'Versão (pedido)', def: 'Controle otimista que evita sobrescrever alterações simultâneas em pedidos.' },
];
