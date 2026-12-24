import { getProductBySlug } from '../../server/db/catalogRepo.js';
import { getQuery, methodNotAllowed } from '../../server/utils/http.js';
import { brand, brandHelpers } from '../../server/config/brand.js';

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const { slug = '' } = getQuery(req);
  const product = await getProductBySlug(slug);
  const baseUrl = (process.env.PUBLIC_BASE_URL || `https://${req.headers?.host || 'localhost:5173'}`).replace(/\/+$/, '');

  if (!product) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html lang="pt-BR"><head><title>Fórmula não encontrada — ${brand.name}</title></head><body><h1>Produto não encontrado</h1></body></html>`);
    return;
  }

  const priceStr = (product.min_price_cents / 100).toFixed(2);
  const image = product.images[0]?.url_full || product.images[0]?.url_card || '/assets/banners/hero-desktop.webp';
  const imageUrl = /^https?:\/\//.test(image) ? image : `${baseUrl}${image}`;
  const canonical = `${baseUrl}/produto/${product.slug}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: imageUrl,
    description: product.description,
    brand: { '@type': 'Brand', name: brand.name },
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'BRL',
      price: priceStr,
      availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${esc(product.name)} — ${brand.name} ${brandHelpers.cityUfDash}</title>
  <meta name="description" content="${esc(product.description)}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="${brand.name}" />
  <meta property="og:title" content="${esc(product.name)} | ${brand.name}" />
  <meta property="og:description" content="${esc(product.description)}" />
  <meta property="og:image" content="${esc(imageUrl)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="product:price:amount" content="${priceStr}" />
  <meta property="product:price:currency" content="BRL" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <h1>${esc(product.name)}</h1>
  <p>${esc(product.description)}</p>
  <a href="${esc(canonical)}">Ver na ${brand.name}</a>
</body>
</html>`);
}
