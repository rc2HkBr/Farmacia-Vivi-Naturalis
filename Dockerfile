# ── Build da loja e do painel ────────────────────────────────
FROM node:24-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund

COPY . .
# Entram no bundle, então precisam existir no build (chave pública, não secreta)
ARG CLIENT=vivinaturalis
ARG VITE_MERCADOPAGO_PUBLIC_KEY=
RUN CLIENT="$CLIENT" VITE_MERCADOPAGO_PUBLIC_KEY="$VITE_MERCADOPAGO_PUBLIC_KEY" npm run build \
 && rm -rf clients/*/public

# ── Dependências do servidor: só o pg, nas versões do lockfile ──
FROM node:24-slim AS server-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync('package.json'));p.dependencies={pg:p.dependencies.pg};delete p.devDependencies;fs.writeFileSync('package.json',JSON.stringify(p))" \
 && npm install --omit=dev --ignore-scripts --no-audit --no-fund

# ── Imagem final ─────────────────────────────────────────────
FROM node:24-alpine
WORKDIR /app

ARG CLIENT=vivinaturalis
ENV NODE_ENV=production \
    PORT=3000 \
    CLIENT=$CLIENT \
    UPLOADS_DIR=/data/uploads

COPY --from=server-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/vercel.json ./
COPY --from=build /app/api ./api
COPY --from=build /app/server ./server
COPY --from=build /app/db ./db
COPY --from=build /app/clients ./clients
COPY --from=build /app/docker/entrypoint.sh ./docker/entrypoint.sh
COPY --from=build /app/dist ./dist

RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
VOLUME /data/uploads
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1

CMD ["./docker/entrypoint.sh"]
