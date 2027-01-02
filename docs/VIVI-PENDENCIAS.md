# Vivi Naturalis — Pendências e Próximas Fases

Atualizado em 03/12/2026. Itens marcados como **P0** bloqueiam publicação em
produção; **P1** são importantes para a operação; **P2** são evolução.

## Fechamento do site antes da ampliação

Os requisitos e critérios de entrega estão na [especificação do e-commerce](VIVI-ECOMMERCE.md).

1. **Revisão sanitária.** Conferir com a farmacêutica responsável os dados da loja, o horário, os contatos, o alvará sanitário, a AFE e a AE quando aplicável. Validar se as regras de solicitação remota de medicamentos se aplicam ao fluxo da Vivi. Nesse caso, verificar o domínio `.com.br`, o endereço informado na AFE, as informações acessíveis na página inicial e o procedimento de recebimento e avaliação de receitas. A farmácia precisa validar quais itens, imagens e textos podem aparecer na vitrine. [RDC 44/2009, arts. 52 a 55](https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2009/rdc0044_17_08_2009.html)
2. **Catálogo.** Usar **Produtos & Estoque → Cadastro** para incluir produtos e **Produtos → Editar** para atualizar as descrições. Usar **Desativar** para retirar um item da vitrine e o filtro **Inativos** para localizá-lo ou reativá-lo. Conferir preços e fotos com a equipe antes de publicar a versão.
3. **Publicação.** Verificar no site publicado as descrições, o aviso de embalagem ilustrativa e o vídeo da página institucional. Conferir a navegação e a compra em celular.
4. **Pedidos.** Validar em ambiente de teste um pedido do checkout até a **Central de Pedidos**, incluindo o status e o rastreamento. Depois da publicação, conferir a integração no ambiente da loja com a equipe.

## 1. Dados da empresa (P0)

| Item | Onde atualizar | Observação |
| --- | --- | --- |
| Razão social | `clients/vivinaturalis/brand.js` | hoje “a confirmar” |
| CNPJ | `clients/vivinaturalis/brand.js` | confirmado (rótulo e cliente, 24/12/2026) |
| Endereço completo | `brand.address` / configurações | confirmado (rótulo e cliente, 24/12/2026) |
| CEP | `brand.address.cep` | confirmar com a farmácia |
| Horário | `brand.hours` | hoje “Atendimento pelo WhatsApp” |
| Farmacêutica responsável + CRF | `brand.pharmacist` | confirmado (rótulo e cliente, 24/12/2026) |
| Domínio e e-mail | `brand.domain`, `brand.baseUrl`, `brand.email` | e-mail está com `emailConfirmed: false` |
| Instagram oficial | `brand.instagram`, `brand.instagramUrl` | já confirmado |
| WhatsApp | `brand.whatsapp` | confirmado pela bio |

## 2. Catálogo (P0/P1)

- Confirmar a lista oficial de produtos e quais podem ser vendidos online.
- Substituir preços, custos, estoque e prazos de demonstração.
- Substituir as fotos realistas compostas (embalagem neutra + rótulo Vivi) por fotos oficiais autorizadas.
- Validar categorias e nomes comerciais.
- Definir quais fórmulas exigem receita e quais são venda livre.
- Revisar textos de posologia, contraindicações e advertências com a farmacêutica.
- Revisar o NCM com o contador antes da primeira NF-e.

Arquivos: `clients/vivinaturalis/seed.js`, `clients/vivinaturalis/public/assets/products/`.

## 3. Mídia e Vivi TV (P0/P1)

- Receber autorização escrita para uso de fotos e vídeos do Instagram.
- Os 5 vídeos oficiais disponíveis já estão hospedados e rodando no site; receber os brutos autorizados para substituir/expandir.
- Tratar com `scripts/vivi-media.sh` (áudio, cor, enquadramento, legendas, MP4/WebM).
- Os vídeos oficiais estão em `public/assets/video/tv/oficial-*.mp4|webm`; novos arquivos entram pelo pipeline.
- Atualizar `OFFICIAL_VIDEOS` em `src/data/viviContent.js` ao adicionar novos vídeos.
- Revisar títulos, descrições e durações dos programas.
- Definir se haverá canal no YouTube e incorporar na TV.
- Criar capas oficiais para os programas hoje marcados como “Em produção”.

## 4. Blog (P1)

- Validar os quatro artigos de demonstração com a farmacêutica.
- Definir periodicidade e responsável editorial.
- Criar fluxo de aprovação antes de publicar.
- Adicionar imagens editoriais autorizadas (hoje são fotos realistas de embalagem).
- Incluir link para o Conselho Regional/Farmácia Responsável quando aplicável.

## 5. Comercial e pagamentos (P0)

- Configurar `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`.
- Configurar `VITE_MERCADOPAGO_PUBLIC_KEY`.
- Configurar `RESEND_API_KEY`, `EMAIL_FROM` e domínio verificado.
- Configurar `BLOB_READ_WRITE_TOKEN` para armazenar receitas com segurança.
- Definir frete, prazo e áreas de entrega em Unaí.
- Testar Pix, cartão, boleto, dinheiro na entrega e Pix na retirada.
- Definir política de trocas, devoluções e privacidade com a farmácia.

## 6. Painel e operação (P1)

- Criar CMS para vídeos, artigos, banners e destaques (hoje existe uma visão
  editorial read-only no painel; o conteúdo é versionado em código).
- Criar gestão de usuários e permissões (hoje o painel usa o usuário owner).
- Configurar perfis de impressão térmica 58 mm e 80 mm para ficha de pesagem,
  romaneio e comprovantes.
- Treinar a equipe na Central de Pedidos.
- Definir SLA de resposta de orçamento e de entrega.
- Criar alertas de pedidos novos/atrasados.
- Exportar relatórios comerciais para contabilidade.

## 7. Conteúdo e conformidade (P0)

- Revisar todas as promessas comerciais (“emagrecedor”, “detox”, “resultado”)
  com a farmacêutica e o jurídico.
- Não publicar recomendação automática de medicamentos.
- Garantir que conteúdos sobre ativos tenham fontes e aviso educativo.
- Revisar a política de privacidade/LGPD com o encarregado de dados.
- Definir prazo de retenção de receitas e dados de clientes.
- Confirmar exigências da Anvisa para venda à distância e manipulação.

## 8. Marketing e medição (P2)

- Configurar Google Analytics 4 / Meta Pixel, se aprovado.
- Criar UTM para campanhas do Instagram.
- Configurar sitemap e robots para o domínio final.
- Criar OG images específicas para TV e blog.
- Ativar push/PWA instalável com identidade final.

## 9. Técnico (P2)

- Substituir a foto 360×640 do Instagram por foto oficial em alta resolução.
- Substituir o filme institucional pelo vídeo real de bastidores quando a farmácia autorizar (o player e o autoplay já estão prontos).
- Adicionar testes E2E dos fluxos de TV/blog/checkout.
- Avaliar cache/CDN das mídias e conversão AVIF.
- Revisar acessibilidade (contraste, foco, leitores de tela) após os textos finais.
- Configurar backup e monitoramento do banco.

## 10. O que já está pronto

- Identidade visual e tema claro/escuro.
- Home, Vivi TV, blog e artigo.
- Catálogo, produto, sacola, checkout, receita, rastreio e área do cliente.
- Painel com Central de Pedidos.
- PWA, manifest e ícones.
- Pipeline de mídia documentado.
- 124 testes automatizados passando.
