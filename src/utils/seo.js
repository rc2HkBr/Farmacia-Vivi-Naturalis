import { brand, brandHelpers } from '../config/brand.js';

function setMetaTag(selector, attrName, attrVal, content) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

function setJsonLd(id, payload) {
  let script = document.getElementById(id);
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applySeo({
  title = brand.copy.metaTitle ||
    `${brand.name} — Fórmulas manipuladas e dermocosméticos em ${brandHelpers.cityUfDash}`,
  description = brand.copy.metaDescription ||
    `Farmácia de manipulação em ${brandHelpers.cityUfDash}. Envie sua receita, receba o orçamento pelo WhatsApp, retire na ${brandHelpers.streetLine} ou receba em casa.`,
  image = '/assets/banners/hero-desktop.webp',
  product = null,
  settings = {},
} = {}) {
  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);

  const absImage = image.startsWith('http') ? image : `${window.location.origin}${image}`;
  const canonical = brandHelpers.url(window.location.pathname);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', absImage);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonical);
  setCanonical(canonical);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', brand.name);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', product ? 'product' : 'website');

  setJsonLd('ld-local-business', {
    '@context': 'https://schema.org',
    '@type': 'Pharmacy',
    name: brand.name,
    url: window.location.origin,
    email: settings.email || brand.email,
    telephone: settings.phone_primary || brand.phones[0],
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address || `${brandHelpers.streetLine} — ${brand.address.district}`,
      addressLocality: brand.address.city,
      addressRegion: brand.address.uf,
      postalCode: brand.address.cep,
      addressCountry: 'BR',
    },
    openingHours: brand.hours.schema,
    areaServed: [`${brand.address.city} - ${brand.address.uf}`, 'Brasil'],
  });

  if (product) {
    setJsonLd('ld-product', {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: absImage,
      brand: { '@type': 'Brand', name: brand.name },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'BRL',
        price: (Number(product.min_price_cents || 0) / 100).toFixed(2),
        availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: window.location.href,
      },
    });
  } else {
    document.getElementById('ld-product')?.remove();
  }
}
