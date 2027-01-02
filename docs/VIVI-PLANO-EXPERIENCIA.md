# Vivi Naturalis | Compra e atendimento

[Simular cliente e equipe](VIVI-JORNADA.html) · [Explorar a fila](VIVI-PROTOTIPO.html) · [Requisitos da loja](VIVI-ECOMMERCE.md) · [Pendências](VIVI-PENDENCIAS.md)

**Decisão de design** — A primeira tela da cliente responde “Como compro ou peço um orçamento?”. A primeira tela da vendedora responde “Quem está esperando por mim e o que preciso fazer?”. Toda passagem entre canais preserva o número da solicitação. A equipe vê o trabalho interno e a cliente vê o próximo passo que lhe cabe.

O protótipo cobre três exemplos em memória. Selecione um produto e conclua a simulação, ou use Enviar receita. Abra a fila, assuma e avance. Em Todas, selecione Ana para responder à conversa de WhatsApp. Reiniciar apaga a simulação. Preços, nomes, tempos e pagamento são ilustrativos. Os formulários foram abreviados para demonstrar a passagem entre telas.

## Evidências e limites

| Verificação | Consequência para o projeto |
|---|---|
| Na loja publicada, em 390 × 844, comprar e enviar receita já aparecem lado a lado. A consulta ao catálogo retornou 97 produtos. | Preservar as duas entradas. Dar acesso direto à busca e reduzir o espaço ocupado acima dos produtos. Conferir a árvore publicada com a cadastrada antes de renomear ou mover itens. |
| Em /enviar-receita o campo de nome começou a 804 px do topo. O arquivo está na terceira de quatro etapas. | Testar a captura primeiro. Tirar instruções repetidas e adiar endereço completo até ser necessário. |
| A loja e o RC2 locais já registram e confirmam entregas de receitas. A confirmação ocorre após salvar o atendimento. | Preservar a integração. Verificar se a migração 016 e ambos os serviços estão ativos na versão publicada. |
| A Central da loja e Pedidos no RC2 existem. Não identifiquei em orders.js e no importador de receitas um caminho equivalente para as compras comuns. | Rastrear uma venda de teste antes de criar outra integração. Comprovar a chegada pelo número do pedido, sem depender de a cliente abrir o WhatsApp. |
| O app publicado apresentou login. Atendimento, Pedidos e Magistral foram examinados no código local. Atendimento já tem atribuição, filtros, retorno e ações de orçamento. | Validar com uma vendedora conectada em homologação. Não inferir o conteúdo da fila real nem a disponibilidade do canal a partir do código. |

## 1 · Caminhos completos

1. **Compra direta** — Busca → produto disponível → sacola → entrega ou retirada → pagamento → revisão → pedido identificado → confirmação do pagamento → separação → entrega ou retirada confirmada.
2. **Manipulação** — Enviar receita → foto ou PDF → contato e revisão → protocolo → análise farmacêutica → orçamento com validade → aceite da versão vigente → pagamento → etapas técnicas autorizadas → retirada ou entrega. Se faltar informação, voltar ao mesmo protocolo para complementar.
3. **WhatsApp** — Mensagem → atendimento atribuído → identificar intenção → responder dúvida, criar compra, encaminhar receita ou localizar protocolo existente → confirmar desfecho. Uma dúvida pode terminar sem venda.
4. **Troca de canal** — Cliente retoma no WhatsApp um pedido do site → confirmar identidade e referência → anexar conversa ao pedido certo → responder com o próximo passo. Se houver dúvida, manter separado até conferência humana. Nunca juntar automaticamente por telefone de família.

## 2 · Loja no celular

| Tela | Organização e ação principal | Recuperação e aceite |
|---|---|---|
| Início | Marca, sacola, busca visível e duas ações. Uma foto própria, categorias, seleção, responsáveis e bastidores mais abaixo. Manter navegação inferior. | Busca e duas ações visíveis em 360 × 800. Vídeo opcional sem som automático. Botão flutuante não cobre navegação. |
| Catálogo e busca | Termo, total, Filtros e Ordenar. Duas colunas com foto, nome, apresentação, preço e ação adequada. Categorias da loja como fonte única. | Buscar sem acento, limpar filtro isolado e voltar do produto na mesma posição. Sem resultado, oferecer limpar filtros e falar com equipe. |
| Produto | Galeria, apresentação, preço, disponibilidade, CEP e prazo. Uma ação fixa no celular conforme elegibilidade. Descrição revisada e informações de embalagem acessíveis. | Comprar apenas se permitido. Caso contrário, solicitar orçamento ou avisar disponibilidade. Manter aviso de imagem ilustrativa e excluir apresentações inadequadas da arte. |
| Sacola | Quantidade editável, remoção reversível, frete discriminado e total antes de avançar. | Se preço ou estoque mudar, destacar o item e solicitar nova revisão. Conservar os demais itens. |
| Checkout | Preservar Dados → Entrega → Pagamento → Conferir. Reaproveitar CEP, ocultar endereço de entrega na retirada quando dispensável. Mostrar custo e prazo junto da opção. Resumo editável. | Validar junto ao campo. Voltar sem perder dados não sensíveis. Clique repetido não cria segunda cobrança. Mostrar só métodos homologados na conta e no rodapé. |
| Receita | Primeira tela com Fotografar ou Escolher arquivo. Prévia local, remover e substituir. Depois contato, paciente quando aplicável, preferência e revisão. Explicar finalidade antes de transmitir. | Arquivo inválido explica como corrigir. Falha preserva campos em memória enquanto a tela estiver aberta. Confirmar envio só com protocolo salvo. Sem anexo em métricas, URL ou armazenamento público. |
| Conta e rastreio | Abas Compras e Orçamentos, data da última atualização, histórico e ajuda. Mostrar prazo somente quando confirmado. | Sessão expirada pede nova identificação. Pagamento pendente oferece consultar situação antes de repetir. Retirada só após liberação. |
| Rodapé e ajuda | Contato, horário, políticas, dados sanitários verificados, links da conta e pagamentos habilitados. | Validar textos, imagens e promessa de resposta com a responsável. Sem recomendações automáticas de tratamento. |

## 3 · App.vivi para quem vende

**Computador** — A fila ocupa cerca de 30%, a conversa 44% e o resumo 26%. Deixar configurações e relatórios fora da área de resposta. No tablet, resumo em painel recolhível. No celular, Fila → Conversa → Detalhes, com retorno à seleção anterior, rascunho privado por atendimento e ação acima do teclado.

**Fila inicial** — Mostrar primeiro retornos vencidos e clientes aguardando a equipe, do mais antigo para o recente dentro de cada grupo. Explicar o motivo da posição. Fixar Sem responsável, Minhas, Retornos e Todas. Origem, etapa, etiqueta e período como filtros combináveis. Distinguir “A equipe precisa responder” de “Esperando cliente”. Não zerar espera por mensagem automática. Busca por protocolo, pedido e contato conforme permissão.

**Conversa** — Cada linha traz nome abreviado, origem, tipo, tempo, responsável e próxima ação. Ao assumir, pausar automação e confirmar atribuição exclusiva. Se outra pessoa assumir primeiro, mostrar quem atende. Distinguir visualmente nota interna de mensagem externa, com botões separados. Exibir prévia e destinatário antes de enviar. Áudio com controles, anexos restritos e falha com Tentar novamente. Texto sugerido sempre editável. Transferir exige destino e resumo. Alertas discretos sem dados de saúde.

**Resumo** — Exibir pedido selecionado, valor, situação de pagamento, retirada ou entrega e próximo compromisso. Se houver vários pedidos, exigir seleção explícita. Cada ação relevante registra pessoa, hora e resultado.

| Situação | Ação em destaque | O que a cliente vê |
|---|---|---|
| Contato novo | Assumir atendimento | Recebimento confirmado apenas se registrado |
| Receita recebida | Encaminhar à farmacêutica | Recebemos sua receita. A equipe vai conferir o documento. |
| Documento ilegível | Solicitar novo arquivo por canal protegido | Precisamos de uma foto mais nítida. Complementar envio |
| Orçamento liberado | Revisar e enviar versão com valor, validade e prazo | Ver orçamento e decidir |
| Versão vencida | Solicitar atualização e bloquear aceite antigo | Solicitar novo orçamento |
| Pagamento pendente | Consultar confirmação | Estamos aguardando a confirmação. Acompanhar pedido |
| Compra paga e liberada | Iniciar separação ou encaminhar à etapa autorizada | Em preparação |
| Retirada liberada | Avisar e conferir retirada | Pode retirar. Mostrar endereço e horário verificados |
| Entrega em curso | Consultar entrega e registrar exceção | Acompanhar entrega |
| Cancelamento ou estorno | Encaminhar ao perfil autorizado e acompanhar | Solicitação recebida ou estorno confirmado, conforme evento |

**Pedidos e administração** — Manter Atendimento para conversas e Pedidos para execução, ligados nos dois sentidos. Preservar filas existentes de orçamento, aceite, conferência, laboratório, etiqueta e entrega. Vendedora conduz a conversa, farmacêutica decide a parte técnica, expedição confirma a saída, gestão trata exceções. No admin da loja, manter cadastro, descrição, imagens, categorias e desativação. Acrescentar prévia móvel e filtro de itens sem foto, descrição ou revisão. Alterações em lote com prévia, contagem e confirmação. Preservar histórico de produtos desativados.

## 4 · Continuidade entre sistemas

- Registrar separadamente origem inicial, canal atual, atendimento, pedido, protocolo de receita, versão do orçamento e pagamento. Uma conversa pode ter vários pedidos. Um pedido pode receber várias mensagens.
- A loja registra a compra do site. O app controla atribuição e retorno. O pagamento depende da confirmação conciliada do provedor. A equipe autorizada controla liberação técnica. Definir quem grava cada mudança antes de habilitar atualização nos dois sentidos.
- Para cada evento, usar identificador estável por loja e origem, gravar antes de confirmar, repetir com segurança e impedir regressão por eventos antigos. Conciliar recebidos, processados e pendentes. Exibir última sincronização e ação de recuperação para gestão. Falha de conexão nunca aparece como fila vazia.
- Para o WhatsApp, distinguir mensagem recebida, tentativa de resposta, envio confirmado e falha. Exibir entrega ou leitura só quando informada pelo canal. Impedir que reenvio técnico crie outra venda. Encaminhamento humano suspende resposta automática.
- Proteger originais de receitas e registrar acesso autorizado. Separar dados de testes, limitar acesso por função, excluir conteúdo de mensagens, telefones e documentos das métricas. Sem envio real em demonstrações.

## 5 · Direção visual e acessibilidade

Manter o verde #1B4D3A, creme #FBF8F2 e tinta #1E3A2C da Vivi. Coral em detalhes decorativos. Títulos editoriais na loja e fonte sem serifa para leitura, preços, formulários e painel. No app, superfícies neutras e verde-petróleo para a ação principal. Usar texto e ícone junto à cor para espera, falha e conclusão. Espaçamento em múltiplos de 4 px, texto de leitura de 16 px, alvos de pelo menos 44 px, foco visível, contraste de texto comum de pelo menos 4,5 para 1. Verificar teclado, leitor de tela, zoom de 200%, tema escuro e redução de movimento. Não deslocar o campo ativo ao chegar mensagem.

## 6 · Ordem de entrega e validação

| Ordem | Responsáveis propostos | Condição para avançar |
|---|---|---|
| 1. Provar a passagem dos pedidos | Engenharia, vendas e responsável farmacêutica | Compra, receita e WhatsApp localizáveis uma única vez após repetição, troca de status e reinício. Medir tempos atuais. |
| 2. Testar o desenho com a equipe | Design e vendas | Uma pessoa encontra e assume o caso correto, outra tenta assumir simultaneamente. A primeira consegue continuar, transferir e localizar o histórico sem repetir dados. |
| 3. Fechar a loja | Loja, engenharia e farmacêutica | Validar catálogo, arte, informações sanitárias, meios de pagamento, frete e textos. Compra e receita concluídas em celular e desktop com recuperação de erro. |
| 4. Validar um turno | Vendas, farmácia e gestão | Simular fila com oito conversas, áudio, PDF inválido, canal desconectado, retorno vencido, orçamento alterado, pagamento repetido, retirada e estorno. Conferir cada protocolo. |
| 5. Liberar gradualmente | Gestão e engenharia | Separar simulações, testar reversão, acompanhar divergências e manter acesso à Central anterior durante a transição. Emissão fiscal fora desta entrega. |

**Medição** — Comparar períodos equivalentes por canal e dispositivo, excluindo testes. Medir compras confirmadas por checkout iniciado, receitas protocoladas por envio iniciado, abandono por etapa, mediana e percentil 90 do tempo até primeira resposta humana em horário de atendimento, retornos vencidos e orçamentos aceitos por orçamento válido enviado. Contar pedidos distintos. Monitorar também tempo até aparecer na fila, falhas e duplicatas. Definir metas comerciais após medir a base.

**Teste de decisão** — Convidar cinco pessoas para comprar com retirada, enviar uma receita fictícia e localizar o andamento sem orientação. Observar duas vendedoras alternando entre site e WhatsApp. Registrar onde hesitam, erros e passos repetidos. Meta proposta de quatro em cinco concluindo cada tarefa sem ajuda. Qualquer perda, acesso indevido, cobrança duplicada ou resposta enviada à pessoa errada bloqueia liberação.

## Referências de implementação

Loja em src/pages/{ViviHomePage,CategoryPage,ProductPage,PrescriptionPage,CheckoutPage,ProfilePage,TrackPage}.jsx, src/components/{CartDrawer,PackagingInformation}.jsx, server/services/{orders,prescriptions}.js e api/storefront/rc2-receita.js. RC2 em rc2-farma-ia-demo/src/web/{Atendimento,Pedidos,Magistral}.tsx e src/server/{app,receitasVivi}.ts. Conferir também o plano de operação da Vivi no projeto RC2.

## 7 · Revisão conjunta da loja e do App Vivi

[Simular os dois lados do mesmo caso](VIVI-JORNADA.html) · [Explorar o catálogo e a fila](VIVI-PROTOTIPO.html)

Na reunião, comece pela compra com retirada. A cada avanço, peça à cliente que diga quando pode ir à loja e à vendedora que indique sua próxima tarefa. Repita com a conversa de WhatsApp e com uma foto ilegível. A simulação mantém o progresso de cada caso enquanto a página estiver aberta. Os valores, prazos e dados são fictícios. A demonstração resume identificação, pagamento e conferência técnica.

### Prioridade de implementação

| Prioridade | Mudança na interface | Verificação para liberar |
|---|---|---|
| P0 · Recebimento | Na Central de Pedidos da loja, exibir número, origem, hora e recebimento confirmado pelo app. No app, permitir localizar esse número. Exibir pendência de sincronização e opção de tentar novamente para gestão. | Desconectar o app durante uma compra de teste. Reconectar e repetir o evento. Um único pedido aparece, com valor, itens e modalidade corretos. A confirmação ocorre após persistir. |
| P0 · Responsável | Na fila, separar “Sem responsável”, “Minhas” e “Retornos”. Exibir “Com Ana” para os demais. Numa transferência, manter responsável até o aceite do destino e registrar a passagem. | Duas pessoas tentam assumir. Apenas uma responde. Uma nova mensagem no mesmo caso não cria outro pedido. |
| P0 · Compra | No checkout, usar um único indicador com Dados, Entrega, Pagamento e Revisão. Hoje o bloco de entrega mostra os números 2 e 3, e Pagamento repete o 3. Agrupar endereço e modalidade na etapa 2. Priorizar a escolha de retirada antes do endereço de entrega. | Trocar entre retirada e entrega recalcula frete e prazo. Voltar preserva os dados válidos. Duplo toque em confirmar cria um pedido. |
| P0 · WhatsApp | Na conversa, abrir “Localizar pedido” antes de oferecer nova venda quando houver referência. Exibir o pedido vinculado acima do campo de resposta. Manter falhas na fila com o texto original. | Cliente pergunta sobre compra já feita no site. A vendedora confirma a identidade, vincula o número e responde. A contagem de vendas permanece em uma. |
| P1 · Descoberta | Deixar busca e atalhos de catálogo e receita visíveis na primeira tela. No celular, mostrar filtros ativos e total junto à grade. No computador, manter filtros ao lado e resumo da sacola visível na revisão. | Buscar “cha”, abrir produto, voltar, limpar um filtro e trocar de categoria sem perder a orientação. Repetir a 360, 390, 768 e 1440 px. |
| P1 · Pós-venda | Exibir andamento, próxima ação e data da última atualização na conta. Distinguir “Pagamento confirmado”, “Em separação”, “Pronto para retirar” e “Saiu para entrega”. | Uma cliente identifica quando pode sair de casa. Outra localiza uma entrega atrasada e consegue pedir ajuda com o número preenchido. |
| P1 · Turno | Ao fechar o expediente, mostrar os casos sem responsável, pagamentos pendentes, retornos vencidos e falhas de envio. Cada pendência recebe responsável e horário de retorno. | A próxima equipe recupera as pendências sem abrir conversa por conversa. O filtro de testes fica fora dos totais operacionais. |

### O que a equipe precisa validar

| Com quem | Decisão | Proposta para testar |
|---|---|---|
| Vivi e vendas | Quem atende a compra paga que dispensa conversa? | Ir direto para a fila de separação. Abrir conversa vinculada se houver dúvida, alteração ou contato da cliente. |
| Vendedoras | Como distribuir a fila no pico e nas pausas? | Assumir manualmente por ordem de espera, com reatribuição supervisionada e retorno marcado. |
| Farmacêutica | Quem pode abrir a receita, solicitar complemento e liberar a fórmula? | Exibir à vendedora protocolo, etapa e ação permitida. Reservar original e decisão técnica aos perfis autorizados. |
| Gestão | Quando devolver o atendimento à automação? | Exigir encerramento ou comando explícito. Com pedido em disputa, transferência pendente ou falha de envio, manter atendimento humano. |
| Expedição | Que confirmação encerra a venda? | Registrar retirada ou entrega efetiva. Tratar tentativa de entrega frustrada como pendência com retorno. |

**Evidência técnica desta revisão.** A loja expõe a fila de receitas em api/storefront/rc2-receita.js. O RC2 faz a importação em src/server/app.ts, função importarFilaVivi. O mesmo servidor processa o webhook OpenWA quando o canal está configurado. A ação order.create em src/web/Atendimento.tsx permite fechar um pedido na conversa. Esses caminhos exigem testes separados da chegada automática de uma compra comum do site. Registrar em homologação número de teste, hora na origem, hora no destino, responsável, estado final e número de registros após repetição.
