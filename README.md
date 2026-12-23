# Vivi Naturalis — Plataforma Digital (Demonstração RC2)

Demonstração comercial da nova plataforma da **Vivi Naturalis — Farmácia de Manipulação**, em **Unaí-MG**, desenvolvida pela **RC2 Tecnologia**.

O projeto parte da base white-label de farmácias já usada nos projetos Colatto e Pharma Flora, com uma identidade própria construída a partir do perfil oficial [@vivinaturalis_unai](https://www.instagram.com/vivinaturalis_unai/).

- **Pasta local:** `/home/kakuiaorus/Documents/Vivi Naturalis`
- **Branch:** `feat/vivi-naturalis`
- **Histórico Git:** preservado a partir do repositório `Farmacia-de-maniupalcao`
- **Cliente no build:** `CLIENT=vivinaturalis`

> **Status:** demonstração navegável e pronta para apresentação. Dados legais, endereço, horários, preços, produtos e mídias oficiais ainda dependem de confirmação da farmácia. Nada foi inventado como se fosse dado oficial.

---

## 1. Como rodar

Requisitos: Node.js 20+.

```bash
cd "/home/kakuiaorus/Documents/Vivi Naturalis"
npm install
CLIENT=vivinaturalis npm run dev -- --port 5239
```

Acesse:

- Loja: `http://localhost:5239`
- Vivi TV: `http://localhost:5239/tv`
- Universo Naturalis (blog): `http://localhost:5239/blog`
- Painel: `http://localhost:5239/admin`

Build de produção:

```bash
CLIENT=vivinaturalis npm run build
```

Testes:

```bash
npm test
```

Publicar em VPS ou Coolify: [docs/DEPLOY-VPS-COOLIFY.md](docs/DEPLOY-VPS-COOLIFY.md).

### Gerar mídia e assets

```bash
node scripts/vivi-assets.mjs          # marca, ícones, OG e banners
node scripts/vivi-product-photos.mjs  # fotos realistas de embalagem
node scripts/vivi-film.mjs            # filme 4:5 do hero + 16:9 da TV
```

O filme institucional é uma peça de marca feita com a foto real da representante,
as embalagens e a identidade visual. Ele não simula cenas de manipulação que a
farmácia ainda não enviou. Para os vídeos oficiais, use `scripts/vivi-media.sh`.

### Acesso ao painel na demonstração

O arquivo local `.env.local` contém:

```
ADMIN_OPEN_ACCESS=true
```

Isso libera o painel **somente neste ambiente de teste**. Em produção, remova a
variável: o login e o 2FA voltam a ser obrigatórios.

---

## 2. O que foi implementado

### Identidade

- Marca em caligrafia **“Vivi Naturalis”**, coração coral e assinatura “Farmácia de Manipulação”.
- Paleta: verde profundo, coral, creme e areia.
- Tipografia editorial: **Cormorant Garamond** para títulos, **Inter** para interface e **Parisienne** para a marca.
- Header, rodapé, checkout, e-mails e painel seguem a mesma identidade.

### Home

- Hero cinematográfico com a representante **Vivi**, moldura premium, animação suave de câmera e chamadas para:
  - enviar receita;
  - ver catálogo;
  - falar no WhatsApp;
  - assistir à Vivi TV.
- Hero com **filme institucional** em autoplay mudo, loop, poster e `playsInline`, montado com a foto real da representante e a identidade da marca. Quando a farmácia enviar o vídeo autorizado de bastidores, basta substituir os arquivos.
- Faixa de confiança, categorias, mais pedidos, Projeto Viver de Melhor Idade, prévia do blog, história da Vivi e faixa de receita.
- Layout responsivo com prioridade mobile.

### Vivi Naturalis TV (`/tv`)

- Página no estilo plataforma de streaming, com palco escuro, moldura de TV e identidade própria.
- Programa em destaque com player próprio (quando o MP4 autorizado é cadastrado) e fallback para o Instagram oficial.
- Busca, categorias, cards de programas, compartilhamento nativo/clipboard.
- Incorporação da publicação oficial mais recente do Instagram.
- Lista de publicações oficiais com link para o post original.
- Estrutura pronta para receber MP4/WebM, thumbnails e legendas (ver seção 5).

### Universo Naturalis (`/blog`)

- Central editorial com categorias:
  - Saúde e bem-estar;
  - Curiosidades farmacêuticas;
  - Bastidores do laboratório;
  - Beleza e cuidados pessoais;
  - Novidades;
  - Vídeos e informações educativas.
- Página de artigo com capa, tempo de leitura, conteúdo, aviso de validação farmacêutica e leitura relacionada.
- Conteúdo inicial é **editorial de demonstração**, sem recomendação de medicamentos. Deve ser validado pela farmacêutica antes de publicar.

### Plataforma comercial

Herdada e adaptada da base white-label:

- catálogo com categorias, busca e filtros;
- página de produto com apresentações, preços, estoque e prazo;
- sacola;
- checkout em 4 etapas (dados, entrega, pagamento, conferência);
- Pix, cartão e boleto (sujeitos às chaves de produção);
- retirada e entrega em Unaí;
- envio de receita com protocolo;
- acompanhamento de receita e pedido;
- cadastro/login de cliente;
- área do cliente com pedidos;
- integração com WhatsApp;
- PWA instalável (manifest, service worker e ícones).

### Fórmula magistral interativa

- Seção na home com o componente **Fórmula Magistral Interativa**:
  - cápsula que abre no hover/toque;
  - troca entre cápsula, creme e gel;
  - dose com number pop-in;
  - troca de nome/unidade com text swap;
  - botão com icon swap e label swap.
- Tokens de movimento do transitions.dev preservados e `prefers-reduced-motion` respeitado.

### Painel do cliente e Revisão de cobrança

- Componente **BillingReviewPanel** na página `/perfil`:
  - abas Remédios, Avisos e Perfil com pill deslizante e page slide;
  - lista de manipulados com **To-do reorder** (arraste para ordenar a rotina);
  - modal de revisão de cobrança que abre automaticamente quando há uma cobrança;
  - text swap no botão de pagamento e press feedback nos controles;
  - dados reais do cliente/pedidos quando há sessão; modo prévia ilustrativo caso contrário.
- CSS em `src/styles/billing-review.css`, com tokens mapeados para a Vivi e `prefers-reduced-motion`.

### Transições

- **Number pop-in** no contador da sacola e no demo de `/design-system`.
- **Modal open/close**, **Menu dropdown** e **To-do reorder** instalados e demonstráveis em `/design-system`.
- **To-do reorder** também aplicado à lista de manipulados do painel do cliente em `/perfil`.
- CSS em `src/styles/number-pop-in.css` e `src/styles/billing-review.css`, com tokens semânticos.

### shadcn/ui e Data Table

- **shadcn/ui** inicializado no Vite (Base UI, preset `nova`), com `components.json`.
- Página **`/design-system`** para preview do Card.
- **Produtos & Estoque** usa uma Data Table com TanStack Table v9:
  - busca por produto/SKU/apresentação;
  - ordenação por produto, estoque e preço;
  - paginação;
  - status e ação de ativar/desativar.
- Tokens shadcn mapeados para a identidade Vivi no admin.

### Painel administrativo

- Dashboard, receitas/orçamentos, pedidos, produtos e estoque, importação CSV, NF-e, integrações, PDV, curva ABC, bairros/frete, plantão, cupons/Q&A, auditoria e ajuda.
- **Central de Pedidos** operacional: fila por etapa, KPIs, busca, filtros, avanço com um clique, WhatsApp, ficha de pesagem, endereço, ajustes e romaneio do motoboy.
- **Conteúdo & Mídia:** visão editorial da Vivi TV e do blog, com status de publicação, contagem e atalhos. A edição em si entra na fase de CMS.
- Tema próprio da Vivi Naturalis (verde, creme, coral, cantos arredondados).
- Login + 2FA em produção; modo teste sem senha apenas com `ADMIN_OPEN_ACCESS=true`.

### Conteúdo e mídia

- Estrutura de pastas e pipeline `scripts/vivi-media.sh` para:
  - normalização de áudio;
  - correção de cor/enquadramento;
  - MP4 H.264, WebM VP9;
  - thumbnails;
  - legendas embutidas.
- Instruções em [clients/vivinaturalis/media/README.md](clients/vivinaturalis/media/README.md).
- Posts oficiais do Instagram são incorporados/linkados, não copiados como se fossem produção própria.

### Segurança, LGPD e Anvisa

- Receitas e dados sensíveis seguem a base: criptografia/hash, controle de acesso e auditoria.
- Nenhuma recomendação automática de medicamentos.
- Conteúdo farmacêutico exibe aviso e depende de validação profissional.
- Dados legais/endereço não confirmados são ocultados ou marcados como pendentes.

---

## 3. O que é real e o que é demonstração

### Real (fonte pública oficial)

- Nome, segmento e posicionamento: “A farmácia de manipulação queridinha de Unaí”.
- Instagram `@vivinaturalis_unai` e link da bio.
- WhatsApp público `+55 38 99667-8072`.
- Cidade: Unaí-MG.
- Produtos citados nos conteúdos: **Morosil**, **Cactinea**, **Metabody**, **Shake Morosil**.
- Projeto **Viver de Melhor Idade** ( letreiro da fachada no conteúdo oficial).
- Foto da representante **Vivi** e posts incorporados do perfil.

### Demonstração (não publicar sem confirmação)

- Preços, custos, estoque e prazos dos produtos.
- Fotos de produto: **renders fotográficos de embalagens neutras com rótulo Vivi Naturalis** (não são fotos oficiais dos produtos).
- Textos do blog (conteúdo editorial de demonstração).
- Programas da Vivi TV marcados como “Em produção”.
- Endereço completo, CNPJ, razão social, CRF, horário, domínio e e-mail.
- Depoimentos (não foram inventados; a lista está vazia).

---

## 4. Estrutura do projeto

```
clients/vivinaturalis/
  brand.js                 identidade, textos, cores, navegação
  seed.js                  catálogo de demonstração (19 produtos)
  public/
    brand/                 logo, marca, OG image, ícones
    assets/media/          foto real da representante
    assets/products/       fotos realistas de embalagens (demonstração)
    assets/video/tv/       MP4/WebM oficiais (a receber)
    assets/video/thumbs/   capas dos vídeos
    assets/video/legendas/ .srt/.vtt
  media/
    originais/             brutos (não versionados)
    tratados/              intermediários
src/
  pages/ViviHomePage.jsx   home premium
  pages/ViviTVPage.jsx     plataforma de vídeo
  pages/ViviBlogPage.jsx   blog e artigo
  data/viviContent.js      TV, posts do Instagram e artigos
  styles/vivinaturalis.css tema da loja
scripts/
  vivi-assets.mjs          gera marca, ícones e banners
  vivi-product-photos.mjs  gera as fotos realistas de embalagem
  vivi-film.mjs            renderiza o filme do hero e da TV
  vivi-media.sh            pipeline audiovisual
docs/
  VIVI-PESQUISA.md         pesquisa do Instagram
  VIVI-PENDENCIAS.md       backlog e dados a confirmar
```

---

## 5. Mídia e posts oficiais

- Perfil: https://www.instagram.com/vivinaturalis_unai/
- Posts usados como referência/embed: códigos listados em `src/data/viviContent.js`.
- Os vídeos oficiais do perfil foram organizados em `public/assets/video/tv/oficial-*.mp4|webm`, com posters em `video/thumbs/`.
- A página `/tv` reproduz esses arquivos diretamente no player nativo, sem iframe do Instagram.
- Cada vídeo mantém o link para a publicação original, preservando a autoria.
- Para trocar por arquivos brutos autorizados, use `scripts/vivi-media.sh` e atualize `OFFICIAL_VIDEOS` em `src/data/viviContent.js`.

Consulte [docs/VIVI-PESQUISA.md](docs/VIVI-PESQUISA.md) e
[clients/vivinaturalis/media/README.md](clients/vivinaturalis/media/README.md).

---

## 6. Pendências e dependências

O backlog completo está em [docs/VIVI-PENDENCIAS.md](docs/VIVI-PENDENCIAS.md).
Resumo:

| Item | Status |
| --- | --- |
| Endereço, CNPJ, razão social, CRF e horário | aguardando cliente |
| Domínio e e-mail oficiais | aguardando cliente |
| Lista real de produtos, preços e fotos | aguardando cliente |
| Vídeos autorizados da manipulação e da Vivi | aguardando cliente |
| Validação dos artigos pela farmacêutica | aguardando cliente |
| Chaves Mercado Pago / e-mail / Blob | configuração de produção |
| CMS de vídeos/artigos e usuários/permissões | próxima fase |
| Perfis de impressão 58 mm / 80 mm | próxima fase |
| Analytics e pixels | definir com a RC2 |

---

## 7. Testes executados

```bash
npm test
```

- **124 testes passando**
- Builds validados: `vivinaturalis`, `colatto`, `pharmaflora` e `demo`
- Home, TV, blog, catálogo, produto, checkout, receita, sobre e admin verificados em desktop e mobile.

---

## 8. Créditos

Desenvolvido pela **RC2 Tecnologia** para apresentação comercial à **Vivi Naturalis**.
A base white-label, o painel e os fluxos comerciais são compartilhados entre os
projetos de farmácia da RC2.
