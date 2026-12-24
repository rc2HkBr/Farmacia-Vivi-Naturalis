import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import brandPlugin from './clients/vitePlugin.js';

function localApiPlugin() {
  return {
    name: 'local-api',
    async configureServer(server) {
      // Mesmo catálogo do site no ar: aplica os lotes ao cadastro em memória.
      // Import por URL: precisa ser a mesma instância que as rotas em api/ usam.
      const load = (file) => import(pathToFileURL(path.resolve(process.cwd(), file)).href);
      const { getLocalStore } = await load('server/db/client.js');
      const { applyLotesToStore } = await load('server/db/localLotes.js');
      const { readLotes } = await load('db/import-lotes.js');
      const { resolveClientSlug } = await load('clients/registry.js');
      applyLotesToStore(getLocalStore(), readLotes(resolveClientSlug(process.env)));

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        try {
          const url = new URL(req.url, 'http://localhost');
          const cleanPath = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '');
          const apiDir = path.resolve(process.cwd(), 'api');
          let candidate = path.join(apiDir, `${cleanPath}.js`);

          if (!fs.existsSync(candidate)) {
            candidate = path.join(apiDir, cleanPath, 'index.js');
          }

          if (!fs.existsSync(candidate)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Rota de API não encontrada.' }));
            return;
          }

          // Collect body for POST/PUT/PATCH/DELETE
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          req.rawBody = rawBody;
          if (rawBody && req.headers['content-type']?.includes('application/json')) {
            try {
              req.body = JSON.parse(rawBody);
            } catch {
              req.body = undefined;
            }
          } else {
            req.body = rawBody || undefined;
          }

          req.query = Object.fromEntries(url.searchParams.entries());

          if (!res.status) {
            res.status = (code) => {
              res.statusCode = code;
              return res;
            };
          }
          if (!res.json) {
            res.json = (payload) => {
              if (!res.getHeader('Content-Type')) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
              }
              res.end(JSON.stringify(payload));
              return res;
            };
          }

          const mod = await import(`${pathToFileURL(candidate).href}?t=${Date.now()}`);
          const handler = mod.default;
          if (typeof handler !== 'function') {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'Handler inválido.' }));
            return;
          }
          await handler(req, res);
        } catch (error) {
          console.error('[local-api]', error);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Erro interno na API local.' }));
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // A API local roda dentro do Vite, que não popula process.env com o .env.local.
  // Expõe apenas a flag de acesso aberto ao admin (uso local), mantendo o
  // restante da configuração (ex.: DATABASE_URL) fora do processo.
  const fileEnv = loadEnv(mode, process.cwd(), '');
  if (fileEnv.CLIENT && !process.env.CLIENT) {
    process.env.CLIENT = fileEnv.CLIENT;
  }
  if (fileEnv.ADMIN_OPEN_ACCESS === 'true') {
    process.env.ADMIN_OPEN_ACCESS = 'true';
  }

  return {
    plugins: [brandPlugin(), react(), tailwindcss(), localApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), 'src'),
      },
    },
    // Porta fixa para não colidir com outros projetos locais (ex.: 5173 costuma estar ocupada).
    server: {
      port: 5230,
      strictPort: true,
      host: 'localhost',
    },
    build: {
      outDir: 'dist',
      rollupOptions: {
        input: {
          main: path.resolve(process.cwd(), 'index.html'),
          admin: path.resolve(process.cwd(), 'admin.html'),
        },
      },
    },
  };
});
