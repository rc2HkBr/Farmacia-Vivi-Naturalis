/**
 * Plugin Vite de white-label.
 *
 * - Alias `#brand` → clients/<CLIENT>/brand.js (só a marca ativa vai pro bundle).
 * - Troca %BRAND_*% em index.html, admin.html e nos arquivos de texto de
 *   public/ (manifest, offline, sw, favicon), em dev e no build.
 * - Injeta as cores da marca como CSS vars (--brand-*), que alimentam os
 *   tokens de heroui.css / variables.css.
 * - Se existir clients/<CLIENT>/public/, os arquivos dela substituem os de
 *   public/ (logo, og-image, banners, fotos de produto...).
 */
import fs from 'node:fs';
import path from 'node:path';
import { clients, resolveClientSlug } from './registry.js';

const TEMPLATED_PUBLIC_FILES = ['/manifest.webmanifest', '/offline.html', '/sw.js', '/favicon.svg', '/robots.txt'];

const MIME = {
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function brandPlaceholders(brand) {
  const c = brand.colors;
  return {
    SLUG: brand.slug,
    NAME: brand.name,
    SHORT_NAME: brand.shortName,
    WORDMARK: brand.wordmark,
    INITIAL: brand.shortName.trim().charAt(0).toUpperCase(),
    BASE_URL: brand.baseUrl.replace(/\/+$/, ''),
    CITY_UF: `${brand.address.city}-${brand.address.uf}`,
    META_TITLE: brand.copy.metaTitle,
    META_DESCRIPTION: brand.copy.metaDescription,
    OG_TITLE: brand.copy.ogTitle,
    OG_DESCRIPTION: brand.copy.ogDescription,
    COLOR_BRAND: c.brand,
    COLOR_BG: c.background,
    COLOR_INK: c.ink,
    COLOR_ELECTRIC: c.electric,
  };
}

export function applyPlaceholders(text, brand, { html = false } = {}) {
  const map = brandPlaceholders(brand);
  return text.replace(/%BRAND_([A-Z_]+)%/g, (match, key) => {
    if (!(key in map)) return match;
    return html ? escapeHtml(map[key]) : map[key];
  });
}

export function brandCssVars(brand) {
  const c = brand.colors;
  return [
    `:root{`,
    `--brand-ink:${c.ink};`,
    `--brand-ink-hover:${c.inkHover || c.ink};`,
    `--brand-electric:${c.electric};`,
    `--brand-electric-ink:${c.electricInk};`,
    `--brand-electric-dark:${c.electricDark || c.electric};`,
    `--brand-color:${c.brand};`,
    `}`,
  ].join('');
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

export default function brandPlugin() {
  const slug = resolveClientSlug(process.env);
  const { brand } = clients[slug];
  const root = process.cwd();
  const clientDir = path.resolve(root, 'clients', slug);
  const overrideDir = path.join(clientDir, 'public');
  let outDir = path.resolve(root, 'dist');

  return {
    name: 'white-label-brand',
    enforce: 'pre',
    config() {
      return {
        resolve: { alias: { '#brand': path.join(clientDir, 'brand.js') } },
        define: { 'import.meta.env.VITE_CLIENT': JSON.stringify(slug) },
      };
    },
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      console.log(`[white-label] cliente ativo: ${slug} (${brand.name})`);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const out = applyPlaceholders(html, brand, { html: true });
        return {
          html: out,
          tags: [
            {
              tag: 'style',
              attrs: { id: 'brand-tokens' },
              children: brandCssVars(brand),
              injectTo: 'head-prepend',
            },
          ],
        };
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = decodeURIComponent((req.url || '').split('?')[0]);
        if (!urlPath || urlPath.startsWith('/api/') || urlPath.includes('..')) return next();

        const override = path.join(overrideDir, urlPath);
        const base = path.join(root, 'public', urlPath);
        const templated = TEMPLATED_PUBLIC_FILES.includes(urlPath);
        const hasOverride = fs.existsSync(override) && fs.statSync(override).isFile();
        if (!hasOverride && !templated) return next();

        const file = hasOverride ? override : base;
        if (!fs.existsSync(file)) return next();
        res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
        if (templated) {
          res.end(applyPlaceholders(fs.readFileSync(file, 'utf8'), brand));
        } else {
          res.end(fs.readFileSync(file));
        }
      });
    },
    writeBundle() {
      copyDir(overrideDir, outDir);
      for (const rel of TEMPLATED_PUBLIC_FILES) {
        const file = path.join(outDir, rel);
        if (fs.existsSync(file)) {
          fs.writeFileSync(file, applyPlaceholders(fs.readFileSync(file, 'utf8'), brand));
        }
      }
    },
  };
}
