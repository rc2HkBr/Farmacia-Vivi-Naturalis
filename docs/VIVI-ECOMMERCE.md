# Vivi Naturalis · Requisitos do e-commerce

Especificação do site integrado ao RC2 Farma IA. Usar a Botica Erva Doce como referência de navegação, catálogo e apresentação comercial. Usar a marca, o conteúdo e as mídias autorizadas da Vivi Naturalis. As prioridades obrigatórias da primeira entrega são embalagem explicativa, categorias, identificação sanitária e formas de pagamento. Manter os pedidos integrados ao painel existente. A evolução fiscal fica para outra etapa.

[Referência funcional da Botica Erva Doce](https://www.boticaervadoce.com.br/produto/pqq-10mg-90-doses-2734)

## Arquitetura existente

| Fluxo | Base a preservar | Complemento desta etapa |
| --- | --- | --- |
| Vitrine | `StoreHeader`, `CategoryPage`, API de busca e cadastro de categorias em `AdminApp` | Hierarquia de categorias, ícones, SEO editável, menu responsivo e filtros coerentes com a árvore publicada |
| Produto | `ProductPage` já tem galeria, descrição, cálculo de frete, aviso de embalagem ilustrativa e pedido de aviso de disponibilidade | `PackagingInformation` reutilizável, arte única configurada no painel e regra de exibição por produto |
| Receita e conta | Páginas de receita e de perfil, serviços de protocolos, orçamentos e pedidos, integração com o painel | Verificar acesso a dados e anexos, histórico e integração ponta a ponta |
| Institucional | `StoreFooter`, `LegalPage` e dados da loja em `store_settings` | Identificação sanitária verificável, atalhos da conta e meios de pagamento coerentes com o checkout |
| Pagamento | Checkout, integração Mercado Pago, webhook com validação de assinatura, registro de eventos e atualização do pedido | Validar meios pela conta comercial e testar conciliação, cancelamento, estorno e reprocessamento |

## 1. Embalagem explicativa

Criar a arte original em português com foto aprovada da embalagem real e identidade Vivi. Usar chamadas legíveis para material do frasco, tampa, fechamento, vedação, rótulo, conteúdo e quantidade, datas de manipulação e validade, identificação da farmácia e nome do paciente quando aplicável. Explicar o preparo sob encomenda e a supervisão farmacêutica nos casos aprovados. Identificar a arte como ilustrativa e usar um rótulo demonstrativo sem dados de pacientes. Confirmar material, vedação e campos com a farmacêutica ou o fornecedor.

O painel deve aceitar uma arte ativa para a loja, com texto alternativo e configuração de publicação. `PackagingInformation` deve exibir essa arte automaticamente na galeria das fórmulas elegíveis, acompanhada por texto acessível. A política de elegibilidade deve permitir excluir produtos e apresentações para os quais a divulgação ou a arte seja inadequada. O aviso textual existente continua disponível quando a arte faltar. Aceite em desktop e celular com um produto elegível, um produto excluído e um produto de revenda.

No painel, abra **Logística & Frete → Embalagem e identificação sanitária** para cadastrar a arte e os dados verificados do rodapé. O formulário salva a arte como rascunho enquanto a opção de publicação estiver desmarcada. Em **Produtos → Editar**, use **Ocultar arte da embalagem neste produto** quando a arte não se aplicar. A arte também fica fora das páginas marcadas como sob prescrição.

## 2. Categorias e catálogo

Proposta de agrupamento para a Vivi. Os exemplos de subcategorias são rascunhos para validação farmacêutica.

| Grupo de referência | Proposta para a Vivi |
| --- | --- |
| GLP-1 | Revisão farmacêutica e regulatória antes de nomear ou publicar |
| Beleza | Limpeza facial, hidratação, proteção solar |
| Bem-estar e suplementação | Vitaminas e minerais, suplementos, chás e ervas |
| Cabelos e unhas | Cuidados capilares, unhas |
| Controle de peso | Revisão farmacêutica e regulatória antes de nomear ou publicar |
| Desempenho físico | Aminoácidos, proteínas, creatina |
| Homem | Barba, higiene, cuidados faciais |
| Home e Spa | Aromas para casa, banho, kits |
| Kids | Revisão farmacêutica pediátrica antes de nomear ou publicar |
| Saúde integrativa | Nomes e agrupamentos de florais e homeopatia sujeitos a revisão |
| Novidades | Vitrine dinâmica dos produtos ativos marcados como lançamento |

Gerenciar nome, slug, descrição, imagem, ícone, categoria pai, ordem, status e campos de SEO pelo painel. A desativação deve repercutir na navegação e preservar vínculos de produtos e histórico. Validar as subcategorias e os vínculos antes de ativá-los. Preservar URLs existentes por redirecionamento quando necessário. O mega menu responsivo deve aceitar navegação por teclado. A busca deve aceitar termos sem acentos, nomes e categorias, com filtros que reflitam o catálogo publicado.

A loja deve contar com CTA **Manipule sua receita**, WhatsApp, galeria, informações técnicas revisadas, cálculo de frete por CEP, aviso de disponibilidade, cadastro, área do cliente e histórico de pedidos. Incluir newsletter com consentimento próprio e opção de descadastro e faixa de benefícios baseada nas condições comerciais vigentes.

## 3. Rodapé e identificação sanitária

Organizar links institucionais (Sobre, Privacidade, Termos, Entregas e Devoluções), telefone, e-mail confirmado, WhatsApp, endereço, horário e atalhos para pedidos, dados da conta e receitas. Exibir nome fantasia, razão social, CNPJ, responsável técnico e CRF, alvará ou licença sanitária, AFE e AE quando aplicável. Usar somente dados comprovados. Incluir link textual para a consulta oficial. Qualquer uso de marca da Anvisa depende de autorização e não deve sugerir endosso.

Confirmar com a farmacêutica as regras aplicáveis à oferta de medicamentos, ao fluxo de receitas e à dispensação remota. Quando aplicáveis, verificar a exigência de domínio `.com.br`, informações na página principal e endereço do site na AFE. O aviso de embalagem não autoriza por si só a publicação das imagens do catálogo. [RDC 44/2009, arts. 52 a 55](https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2009/rdc0044_17_08_2009.html) · [Consulta oficial de empresas na Anvisa](https://consultas.anvisa.gov.br/#/empresas/empresas/)

## 4. Checkout e Mercado Pago

Validar cartão de crédito e parcelamento, Pix com QR Code e copia e cola, e boleto. Débito e saldo Mercado Pago entram conforme disponibilidade da conta e modalidade de checkout. Confirmar as bandeiras efetivamente aceitas entre Visa, Mastercard, Elo, Amex, Hipercard e Diners. Rodapé e checkout devem refletir a mesma configuração de meios habilitados.

Testar aprovação, pendência, recusa e confirmação pelo webhook. Proteger contra cobranças duplicadas em tentativas repetidas, processar eventos repetidos de forma idempotente e conferir a atualização na Central de Pedidos. Definir como conciliar transações e estornos com o extrato do provedor e testar cancelamento, reembolso e retorno de status. Usar dados de teste até a homologação da conta. [Mercado Pago Developers](https://www.mercadopago.com.br/developers/pt)

## Critérios de entrega

- A cliente aprova a arte sobre embalagem real e a farmacêutica aprova sua aplicação.
- A equipe cadastra, ordena, desativa e encontra categorias e produtos pelo painel.
- A farmácia valida os dados sanitários e o catálogo publicável.
- A conta comercial confirma os meios de pagamento divulgados. Um pedido de teste chega ao painel com eventos, status e rastreamento.
- Site validado em celular e desktop com teclado, leitores de tela, SEO, desempenho e proteção de dados. Receitas e anexos ficam privados, com acesso autorizado e histórico de tratamento. Publicar alegações e informações técnicas somente após revisão farmacêutica.
