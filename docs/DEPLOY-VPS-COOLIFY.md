# Deploy em VPS e Coolify

O projeto roda em um container só (loja, painel, API e job de expiração de
pedidos), com um Postgres ao lado. O deploy na Vercel continua funcionando.

Ao subir, o container sempre:

1. confere as variáveis obrigatórias e para com uma mensagem clara se faltar algo;
2. aplica as migrações pendentes;
3. se o banco estiver **vazio**, cadastra o catálogo inicial e o admin;
4. cadastra, uma única vez, os lotes de produtos de `clients/<cliente>/lotes/`,
   **ocultos e sem estoque** até a equipe conferir preço e estoque no painel;
5. inicia o servidor na porta `3000`.

> O catálogo inicial da Vivi tem preços e estoque **de demonstração**. Revise no
> painel antes de divulgar o endereço.

**Servidor sugerido:** 2 vCPU e 4 GB de RAM (o build do front consome memória).

## Opção A: Coolify (recomendada)

### 1. Banco

1. No projeto da Coolify: **New Resource → PostgreSQL** (16 ou mais novo) e inicie.
2. Copie a **URL interna** (`postgres://...`). Não exponha o banco publicamente.
3. Na aba **Backups**, agende um backup diário, de preferência para um S3 externo.
   As receitas dos clientes ficam nesse banco.

### 2. Aplicação

1. **New Resource → Private Repository (GitHub App)**, no mesmo servidor e
   ambiente do banco.
2. Branch `vivi-naturalis`, **Build Pack: Dockerfile**, **Ports Exposes: 3000**.
3. Em **Domains**, coloque o endereço com `https://` (o certificado é automático).
   O DNS do domínio precisa ter um registro `A` apontando para o IP da VPS.
4. Em **Persistent Storage**, adicione um **Volume Mount** com destino
   `/data/uploads`. Sem ele, as fotos enviadas somem a cada deploy.
5. Cadastre as variáveis da tabela abaixo e clique em **Deploy**.

O healthcheck já está no Dockerfile. Não configure outro.

Também dá para usar o build pack **Docker Compose** com o `docker-compose.yml`
(app e banco juntos). O backup agendado do banco pela Coolify é mais simples
com o Postgres separado.

## Opção B: VPS sem painel

Com Docker instalado, o DNS apontado e as portas 80 e 443 livres:

```bash
git clone -b vivi-naturalis <url-do-repositorio> vivinaturalis
```

```bash
cd vivinaturalis && nano .env
```

Preencha com as variáveis abaixo, mais `DOMAIN` (sem `https://`) e
`POSTGRES_PASSWORD` (gere com `openssl rand -hex 24`). A `DATABASE_URL` é
montada pelo compose. Evite `$` nos valores: o compose interpreta esse caractere.

```bash
docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build
```

O Caddy emite e renova o certificado HTTPS sozinho. Para atualizar depois:

```bash
git pull && docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build
```

Backup do banco (agende no cron e copie para fora da VPS):

```bash
docker compose exec -T db pg_dump -U loja -Fc loja > backup-$(date +%F).dump
```

O volume `uploads` também precisa de backup.

## Variáveis

| Variável | Quando | Observação |
| --- | --- | --- |
| `CLIENT` | build e execução | `vivinaturalis` (já é o padrão do Dockerfile) |
| `VITE_MERCADOPAGO_PUBLIC_KEY` | **build** | chave pública; mudou, precisa de novo deploy |
| `DATABASE_URL` | obrigatória | URL interna do Postgres |
| `DATA_ENCRYPTION_KEY` | obrigatória | `openssl rand -hex 32`; **guarde uma cópia e nunca troque** |
| `PUBLIC_BASE_URL` | obrigatória | endereço oficial, ex.: `https://www.vivinaturalisunai.com`; a versão com/sem `www` redireciona para ele |
| `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD` | 1º deploy | cria o admin; depois disso não têm mais efeito |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | para vender online | sem elas, o pagamento online fica indisponível |
| `RESEND_API_KEY`, `EMAIL_FROM` | para enviar e-mail | domínio verificado na Resend |
| `SUPERFRETE_TOKEN`, `MELHOR_ENVIO_TOKEN`, `NFE_API_TOKEN` | opcionais | frete e nota fiscal |
| `DATABASE_SSL` | opcional | `disable` ou `require`; por padrão, decide pelo host |
| `MAX_BODY_MB` | opcional | limite de envio, padrão 20 |

Na Coolify, deixe como **Build Variable** só `CLIENT` e
`VITE_MERCADOPAGO_PUBLIC_KEY`. As demais são segredos e não devem entrar no build.

Não use `ADMIN_OPEN_ACCESS`: com `true`, o container se recusa a subir, porque
o painel ficaria sem login. `BLOB_READ_WRITE_TOKEN` e `UPSTASH_*` são
dispensáveis: as fotos vão para o volume e o rate limit usa o Postgres. O
agendamento também é interno; `CRON_SECRET` só serve para chamar o job por fora.

## Integração com o app da Vivi Naturalis

No admin da loja, abra **Integrações → App Vivi Naturalis** para acessar o RC2 Farma.
Configure o mesmo `RC2_IMPORT_TOKEN` como segredo de execução nos dois serviços.
No RC2 Farma, configure também `RECEITAS_VIVI_URL=https://www.vivinaturalisunai.com/api/storefront/rc2-receita`
na instalação da Vivi.

O app consulta a fila persistente de novos protocolos e envia os anexos recebidos por lá.
Uma mudança de status da receita não remove o evento da fila. O app confirma
cada lote depois de gravar os atendimentos. Eventos sem confirmação são reenviados
e o CRM deduplica pelo protocolo. Envios originados no CRM são deduplicados
pela referência da mensagem e não retornam pela fila do site.
A migração recupera as entradas do site dos sete dias anteriores à instalação,
inclusive as que já mudaram de status.
O servidor exige o token nas duas operações. As consultas da fila retornam
somente protocolo, contato, cidade e horário. O acesso ao anexo fica no painel
da farmácia. O serial da licença é informado no app após o login da farmácia.
O serial e a credencial de integração são independentes.

## Depois do primeiro deploy

1. Abra `/api/health`: deve mostrar `"mode":"postgres"` e `"database":"ok"`.
2. Entre em `/admin` e ative o 2FA.
3. No Mercado Pago, aponte o webhook para `https://<domínio>/api/webhooks/mercadopago`.
4. Se usar Mercado Livre, atualize a URL de retorno para o domínio novo.

O login exige HTTPS (cookie seguro). Pelo IP em HTTP a loja abre, mas o painel
não mantém a sessão.

## Trazer os dados da Vercel/Neon

Faça **antes** do primeiro deploy, com o banco novo ainda vazio:

```bash
pg_dump --no-owner --no-acl "$URL_NEON" | psql "$URL_NOVA"
```

- Use a **mesma** `DATA_ENCRYPTION_KEY` da Vercel. Com outra, CPFs e chaves de
  integração já salvos ficam ilegíveis.
- Fotos antigas continuam no Vercel Blob. Não apague o Blob enquanto houver
  produtos usando esses endereços.
- Depois de virar o DNS, pause o projeto na Vercel.

## Comandos úteis

Rode no terminal do container (Coolify: aba **Terminal**):

```bash
NEW_ADMIN_PASSWORD='nova-senha-forte' ADMIN_EMAIL='email@do.admin' node db/set-admin-password.js
```

```bash
ADMIN_NAME='Nome' ADMIN_EMAIL='email@dela' ADMIN_PASSWORD='senha-forte' node db/create-admin.js
```

`node db/seed.js` sem `--if-empty` reescreve textos de produtos e dados da loja.
Não rode em uma loja já em uso.
