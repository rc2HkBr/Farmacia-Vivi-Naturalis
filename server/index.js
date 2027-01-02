/**
 * Servidor Node para rodar fora da Vercel (VPS, Coolify, Docker).
 *
 * Entrega o build de dist/, as funções de api/ e os arquivos enviados pelo
 * painel, com os mesmos rewrites e cabeçalhos do vercel.json, e executa o job
 * de expiração de pedidos. HTTPS e compressão ficam com o proxy (Traefik/Caddy).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hasDatabaseUrl } from './db/client.js';
import { expirePendingOrders } from './services/expiration.js';
import { reconcilePendingOrders } from './services/webhooks.js';
import { UPLOADS_ROUTE, getUploadsDir } from './services/storage.js';
import { sendJson } from './utils/http.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CRON_INTERVAL_MS = 10 * 60 * 1000;
/** De quanto em quanto tempo a loja pergunta ao Mercado Pago pelos pagamentos pendentes. */
const PAYMENTS_INTERVAL_MS = 60 * 1000;

const MIME = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const PREVIEW_BOTS =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot/;
// Arquivos com hash no nome, gerados pelo Vite (ex.: /assets/main-DUnqFDLL.js)
const HASHED_ASSET = /^\/assets\/[^/]+-[\w-]{8}\.(js|css|woff2?)$/;
// Caminhos que nunca caem no index.html da SPA
const NO_SPA_FALLBACK =
  /^\/(api|assets|uploads)\/|^\/(manifest\.webmanifest|sw\.js|offline\.html|robots\.txt)$/;

/** Cabeçalhos globais: o vercel.json é a fonte única (CSP, HSTS etc.). */
function loadSecurityHeaders() {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  return config.headers.find((h) => h.source === '/(.*)').headers;
}

function applySecurityHeaders(req, res, headers) {
  const isHttps = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  for (const { key, value } of headers) {
    // Em HTTP puro (teste por IP) estas duas regras impediriam o site de abrir.
    if (!isHttps && key === 'Strict-Transport-Security') continue;
    const isPlainCsp = !isHttps && key === 'Content-Security-Policy';
    res.setHeader(key, isPlainCsp ? value.replace(/;\s*upgrade-insecure-requests/, '') : value);
  }
}

/** Carrega todas as funções de api/ na partida: import quebrado derruba o deploy, não o cliente. */
async function loadApiRoutes() {
  const apiDir = path.join(ROOT, 'api');
  const routes = new Map();
  for (const file of fs.readdirSync(apiDir, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    const mod = await import(pathToFileURL(path.join(apiDir, file)).href);
    const route = `/api/${file.slice(0, -3).split(path.sep).join('/')}`;
    routes.set(route.replace(/\/index$/, ''), mod.default);
  }
  return routes;
}

/** Endereço oficial e a variante com/sem www, que só redireciona para ele. */
function resolveHosts(publicBaseUrl) {
  if (!publicBaseUrl) return null;
  const { origin, host } = new URL(publicBaseUrl);
  return { origin, alias: host.startsWith('www.') ? host.slice(4) : `www.${host}` };
}

async function readBody(req, maxBytes) {
  const tooLarge = () => Object.assign(new Error('Envio maior que o permitido.'), { status: 413 });
  if (Number(req.headers['content-length'] || 0) > maxBytes) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function handleApi(req, res, url, handler, maxBodyBytes) {
  if (!handler) return sendJson(res, 404, { error: 'Rota de API não encontrada.' });

  const raw = await readBody(req, maxBodyBytes);
  req.body = raw || undefined;
  if (raw && req.headers['content-type']?.includes('application/json')) {
    try {
      req.body = JSON.parse(raw);
    } catch {
      return sendJson(res, 400, { error: 'JSON inválido.' });
    }
  }
  req.query = Object.fromEntries(url.searchParams.entries());
  // Atalhos que a Vercel adiciona à resposta
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    sendJson(res, res.statusCode, payload);
    return res;
  };
  return handler(req, res);
}

/** Arquivo dentro de baseDir; null se o caminho escapar da pasta ou não existir. */
async function findFile(baseDir, urlPath) {
  const file = path.join(baseDir, urlPath);
  if (!file.startsWith(baseDir + path.sep)) return null;
  const stat = await fs.promises.stat(file).catch(() => null);
  return stat?.isFile() ? { file, stat } : null;
}

/** Intervalo pedido em `Range`: null = arquivo inteiro, false = inválido. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : false;
}

async function sendFile(req, res, { file, stat }, cacheControl) {
  const etag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
  res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('ETag', etag);
  res.setHeader('Accept-Ranges', 'bytes');

  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304;
    return res.end();
  }

  // Sem suporte a Range os vídeos não tocam no Safari/iOS.
  const range = parseRange(req.headers.range, stat.size);
  if (range === false) {
    res.statusCode = 416;
    res.setHeader('Content-Range', `bytes */${stat.size}`);
    return res.end();
  }
  if (range) {
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${stat.size}`);
  }
  res.setHeader('Content-Length', range ? range.end - range.start + 1 : stat.size);
  if (req.method === 'HEAD') return res.end();
  return pipeline(fs.createReadStream(file, range || {}), res);
}

function cacheControlFor(urlPath) {
  if (HASHED_ASSET.test(urlPath)) return 'public, max-age=31536000, immutable';
  // Imagens e vídeos da marca mantêm o nome entre deploys: cache curto + ETag.
  if (urlPath.startsWith('/assets/') || urlPath.startsWith('/brand/')) return 'public, max-age=86400';
  return 'no-cache';
}

export async function createApp({
  distDir = path.join(ROOT, 'dist'),
  maxBodyBytes = Number(process.env.MAX_BODY_MB || 20) * 1024 * 1024,
  publicBaseUrl = process.env.PUBLIC_BASE_URL?.trim(),
} = {}) {
  const hosts = resolveHosts(publicBaseUrl);
  const securityHeaders = loadSecurityHeaders();
  const routes = await loadApiRoutes();

  async function handle(req, res) {
    applySecurityHeaders(req, res, securityHeaders);

    let url;
    let pathname;
    try {
      url = new URL(req.url, 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return sendJson(res, 400, { error: 'URL inválida.' });
    }

    if (pathname.startsWith('/api/')) {
      return handleApi(req, res, url, routes.get(pathname.replace(/\/+$/, '')), maxBodyBytes);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return sendJson(res, 405, { error: 'Método HTTP não permitido.' });
    }

    if (hosts && req.headers.host?.toLowerCase() === hosts.alias) {
      res.statusCode = 301;
      res.setHeader('Location', hosts.origin + req.url);
      return res.end();
    }

    if (pathname === '/sitemap.xml') return routes.get('/api/seo/sitemap')(req, res);

    const product = /^\/produto\/([^/]+)\/?$/.exec(pathname);
    if (product && PREVIEW_BOTS.test(req.headers['user-agent'] || '')) {
      req.query = { slug: product[1] };
      return routes.get('/api/seo/product-og')(req, res);
    }

    const uploadsDir = getUploadsDir();
    if (uploadsDir && pathname.startsWith(`${UPLOADS_ROUTE}/`)) {
      const upload = await findFile(uploadsDir, pathname.slice(UPLOADS_ROUTE.length));
      // O nome de cada envio é único, então o conteúdo nunca muda.
      if (upload) return sendFile(req, res, upload, 'public, max-age=31536000, immutable');
    }

    const asset = await findFile(distDir, pathname);
    if (asset) return sendFile(req, res, asset, cacheControlFor(pathname));

    if (NO_SPA_FALLBACK.test(pathname)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.end('Não encontrado.');
    }
    const page = /^\/admin(\/|$)/.test(pathname) ? '/admin.html' : '/index.html';
    const html = await findFile(distDir, page);
    if (!html) throw new Error(`${page} não encontrado em dist/. Rode npm run build.`);
    return sendFile(req, res, html, 'no-cache');
  }

  return http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      // Visitante fechou a página no meio do download: não é erro do servidor.
      if (err.code === 'ERR_STREAM_PREMATURE_CLOSE' || err.code === 'ECONNRESET') return;
      if (!err.status) console.error(`[server] ${req.method} ${req.url?.split('?')[0]}`, err);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err.status === 413) res.setHeader('Connection', 'close');
      sendJson(res, err.status || 500, { error: err.status ? err.message : 'Erro interno.' });
    });
  });
}

function startCron() {
  const run = async () => {
    try {
      const { expired_count: total } = await expirePendingOrders(new Date());
      if (total) console.log(`[cron] ${total} pedido(s) expirado(s).`);
    } catch (err) {
      console.error('[cron] falha ao expirar pedidos:', err.message);
    }
  };
  setInterval(run, CRON_INTERVAL_MS).unref();
  run();

  let checking = false;
  const checkPayments = async () => {
    if (checking) return;
    checking = true;
    try {
      const { approved } = await reconcilePendingOrders();
      if (approved.length) console.log(`[pagamentos] ${approved.length} pagamento(s) confirmado(s) na consulta da loja.`);
    } catch (err) {
      console.error('[pagamentos] falha na consulta:', err.message);
    } finally {
      checking = false;
    }
  };
  setInterval(checkPayments, PAYMENTS_INTERVAL_MS).unref();
  checkPayments();
}

async function start() {
  const server = await createApp();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => console.log(`[server] no ar na porta ${port}`));
  if (hasDatabaseUrl()) startCron();

  const shutdown = () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((err) => {
    console.error('[server] falha ao iniciar:', err);
    process.exit(1);
  });
}
