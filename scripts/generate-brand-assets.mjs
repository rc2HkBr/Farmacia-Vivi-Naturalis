/**
 * Gera a identidade visual editorial da marca ativa (CLIENT, padrão vivinaturalis):
 * ícones, imagem Open Graph, hero e fotos ilustrativas dos produtos.
 *
 * - Textos, cores e cidade vêm de clients/<CLIENT>/brand.js.
 * - Lista de produtos vem de createCatalog().products do cliente ativo.
 * - Escreve em clients/<slug>/public/ (overlay do vitePlugin sobre public/).
 *
 * Uso: npm run assets
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { getClient } from '../clients/registry.js';

const ROOT = process.cwd();
const { brand, createCatalog } = getClient();

const OUT_ROOT =
  path.join(ROOT, 'clients', brand.slug, 'public');
const PRODUCTS_DIR = path.join(OUT_ROOT, 'assets/products');
const BANNERS_DIR = path.join(OUT_ROOT, 'assets/banners');
const ICONS_DIR = path.join(OUT_ROOT, 'assets/icons');
const BRAND_DIR = path.join(OUT_ROOT, 'brand');
const FAVICON_PATH = path.join(OUT_ROOT, 'favicon.svg');

function mixHex(from, to, t) {
  const toRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = toRgb(from);
  const b = toRgb(to);
  return (
    '#' +
    a
      .map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

const PALETTE = {
  ink: '#18251D',
  botanical: brand.colors.brand,
  botanicalDark: mixHex(brand.colors.brand, '#000000', 0.35),
  sage: '#A9B9A3',
  ivory: '#F7F3EA',
  cream: '#EFE8D8',
  amber: '#C58B4A',
  terracotta: '#B56243',
  white: '#FFFDF8',
};

const WORDMARK = brand.wordmark;
const CITY_UF = `${brand.address.city}, ${brand.address.uf}`.toUpperCase();
const SEGMENT = brand.segment.toUpperCase();

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function labelLines(name) {
  const words = String(name).toUpperCase().split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) current = word;
    else if ((current + ' ' + word).length <= 13) current += ' ' + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

/** Tamanho de fonte que faz o nome da marca caber na largura do rótulo. */
function wordmarkSize(base, maxWidth, spacing) {
  const chars = Math.max(WORDMARK.length, 1);
  const widthAt = (size) => chars * (size * 0.62 + spacing);
  let size = base;
  while (size > 7 && widthAt(size) > maxWidth) size -= 0.5;
  return size;
}

function bottleSvg({ base, accent, cap, label, name, kind = 'bottle', bgA, bgB, badge = 'MANIPULAÇÃO' }) {
  const lines = labelLines(name);
  const labelY = kind === 'jar' ? 402 : 452;
  const lineHeight = 25;
  const textStart = labelY + 10 - ((lines.length - 1) * lineHeight) / 2;

  const capsule = (cx, cy, rotate) => `
    <g transform="rotate(${rotate} ${cx} ${cy})">
      <rect x="${cx - 34}" y="${cy - 13}" width="68" height="26" rx="13" fill="${PALETTE.white}" stroke="rgba(24,37,29,.18)" stroke-width="1.5"/>
      <path d="M${cx} ${cy - 13}h24a13 13 0 0 1 0 26h-24z" fill="${accent}" opacity=".82"/>
    </g>`;

  const container = {
    bottle: `
      <g>
        <ellipse cx="300" cy="704" rx="120" ry="20" fill="rgba(24,37,29,.12)"/>
        <rect x="256" y="212" width="88" height="54" rx="10" fill="${cap}"/>
        <rect x="246" y="254" width="108" height="30" rx="8" fill="${cap}" opacity=".82"/>
        <path d="M224 292c0-18 14-32 32-32h88c18 0 32 14 32 32v356c0 25-20 45-45 45h-62c-25 0-45-20-45-45z" fill="${base}"/>
        <path d="M238 300c0-11 9-20 20-20h26v390h-8c-21 0-38-17-38-38z" fill="#FFFFFF" opacity=".18"/>
        <rect x="232" y="${kind === 'jar' ? 340 : 360}" width="136" height="${kind === 'jar' ? 176 : 210}" rx="7" fill="${PALETTE.ivory}" opacity=".97"/>
        <rect x="244" y="${kind === 'jar' ? 352 : 372}" width="112" height="1.5" fill="${accent}" opacity=".55"/>
        <text x="300" y="${kind === 'jar' ? 386 : 398}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${wordmarkSize(17, 100, 3)}" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
        <text x="300" y="${kind === 'jar' ? 405 : 417}" text-anchor="middle" font-family="Arial, sans-serif" font-size="6" letter-spacing="1.2" fill="${PALETTE.ink}" opacity=".62">${esc(SEGMENT)}</text>
        ${lines
          .map(
            (line, i) =>
              `<text x="300" y="${textStart + i * lineHeight}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" fill="${PALETTE.ink}">${esc(line)}</text>`
          )
          .join('')}
        <text x="300" y="${kind === 'jar' ? 496 : 552}" text-anchor="middle" font-family="Arial, sans-serif" font-size="7" letter-spacing="1.6" fill="${PALETTE.botanical}" opacity=".8">${esc(badge)}</text>
        <rect x="244" y="${kind === 'jar' ? 510 : 566}" width="112" height="1.5" fill="${accent}" opacity=".55"/>
      </g>`,
    pump: `
      <g>
        <ellipse cx="300" cy="718" rx="112" ry="18" fill="rgba(24,37,29,.12)"/>
        <rect x="270" y="170" width="60" height="36" rx="8" fill="${PALETTE.ivory}" stroke="${PALETTE.sage}" stroke-width="2"/>
        <rect x="286" y="206" width="28" height="42" fill="${PALETTE.ivory}" stroke="${PALETTE.sage}" stroke-width="2"/>
        <path d="M286 246h64v10h-64z" fill="${PALETTE.sage}"/>
        <path d="M224 264c0-12 10-22 22-22h108c12 0 22 10 22 22v382c0 28-22 50-50 50h-52c-28 0-50-22-50-50z" fill="${base}"/>
        <path d="M238 274c0-7 6-13 13-13h18v386h-5c-14 0-26-12-26-26z" fill="#FFFFFF" opacity=".16"/>
        <rect x="238" y="344" width="124" height="220" rx="6" fill="${PALETTE.ivory}" opacity=".97"/>
        <text x="300" y="384" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${wordmarkSize(17, 100, 3)}" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
        ${lines
          .map(
            (line, i) =>
              `<text x="300" y="${422 + i * 24}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17.5" fill="${PALETTE.ink}">${esc(line)}</text>`
          )
          .join('')}
        <text x="300" y="528" text-anchor="middle" font-family="Arial, sans-serif" font-size="7" letter-spacing="1.5" fill="${PALETTE.botanical}">${esc(badge)}</text>
      </g>`,
    dropper: `
      <g>
        <ellipse cx="300" cy="710" rx="106" ry="18" fill="rgba(24,37,29,.12)"/>
        <rect x="280" y="158" width="40" height="58" rx="12" fill="${cap}"/>
        <rect x="270" y="214" width="60" height="18" rx="5" fill="${cap}" opacity=".85"/>
        <rect x="294" y="232" width="12" height="72" fill="rgba(255,255,255,.55)" stroke="rgba(24,37,29,.16)"/>
        <path d="M228 304c0-12 10-22 22-22h100c12 0 22 10 22 22v334c0 24-19 43-43 43h-58c-24 0-43-19-43-43z" fill="${base}"/>
        <path d="M242 316c0-7 6-13 13-13h22v366h-2c-18 0-33-15-33-33z" fill="#FFFFFF" opacity=".2"/>
        <rect x="240" y="386" width="120" height="190" rx="4" fill="${PALETTE.ivory}" opacity=".97"/>
        <text x="300" y="422" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" letter-spacing="2.8" fill="${PALETTE.botanical}">${WORDMARK}</text>
        ${lines
          .map(
            (line, i) =>
              `<text x="300" y="${458 + i * 23}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16.5" fill="${PALETTE.ink}">${esc(line)}</text>`
          )
          .join('')}
        <text x="300" y="552" text-anchor="middle" font-family="Arial, sans-serif" font-size="7" letter-spacing="1.5" fill="${PALETTE.botanical}">${esc(badge)}</text>
      </g>`,
    sachet: `
      <g>
        <ellipse cx="300" cy="712" rx="140" ry="20" fill="rgba(24,37,29,.12)"/>
        <rect x="186" y="228" width="228" height="438" rx="10" fill="${base}"/>
        <rect x="186" y="228" width="228" height="34" rx="10" fill="${PALETTE.botanicalDark}" opacity=".82"/>
        <rect x="204" y="286" width="192" height="170" rx="4" fill="${PALETTE.ivory}" opacity=".97"/>
        <text x="300" y="326" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
        ${lines
          .map(
            (line, i) =>
              `<text x="300" y="${362 + i * 23}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" fill="${PALETTE.ink}">${esc(line)}</text>`
          )
          .join('')}
        <text x="300" y="510" text-anchor="middle" font-family="Arial, sans-serif" font-size="7" letter-spacing="1.5" fill="${PALETTE.botanical}">${esc(badge)}</text>
        <rect x="204" y="548" width="192" height="1.5" fill="${accent}" opacity=".55"/>
        <g transform="translate(258 586)">${capsule(0, 0, -24)}${capsule(46, 18, 12)}</g>
      </g>`,
  }[kind];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${bgA}"/>
        <stop offset="1" stop-color="${bgB}"/>
      </linearGradient>
      <radialGradient id="halo" cx="50%" cy="42%" r="48%">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/>
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <filter id="soft"><feGaussianBlur stdDeviation="16"/></filter>
    </defs>
    <rect width="600" height="800" fill="url(#bg)"/>
    <circle cx="300" cy="360" r="250" fill="url(#halo)" opacity=".7"/>
    <circle cx="490" cy="120" r="90" fill="${accent}" opacity=".08"/>
    <circle cx="104" cy="682" r="120" fill="${PALETTE.botanical}" opacity=".06"/>
    <g opacity=".45">
      <path d="M74 640c54-76 104-104 168-108-18 72-72 120-168 108Z" fill="${PALETTE.sage}" opacity=".36"/>
      <path d="M76 642c42-38 88-66 164-108" stroke="${PALETTE.botanical}" stroke-width="1.5" fill="none" opacity=".35"/>
      <path d="M512 250c-38-58-78-82-130-88 12 56 54 94 130 88Z" fill="${PALETTE.sage}" opacity=".3"/>
      <path d="M512 250c-34-30-70-54-128-86" stroke="${PALETTE.botanical}" stroke-width="1.4" fill="none" opacity=".3"/>
    </g>
    ${container}
    <g opacity=".6"><circle cx="468" cy="666" r="3" fill="${PALETTE.botanical}"/><circle cx="486" cy="684" r="1.6" fill="${PALETTE.botanical}"/><circle cx="122" cy="196" r="2.4" fill="${PALETTE.terracotta}"/></g>
  </svg>`;
}

const PRODUCT_ART = [
  { slug: 'metabolismo-ativo', kind: 'bottle', base: '#B96E3F', accent: '#6E8B62', cap: '#2F5D46', bgA: '#F3EBDD', bgB: '#E7DCC8', badge: 'CÁPSULAS VEGETAIS' },
  { slug: 'termogenico-verde', kind: 'bottle', base: '#4A6B4E', accent: '#C58B4A', cap: '#1E3B2C', bgA: '#ECEFE5', bgB: '#D9E0D2', badge: 'CÁPSULAS VEGETAIS' },
  { slug: 'serum-vitamina-c', kind: 'dropper', base: '#C58B4A', accent: '#B56243', cap: '#2F5D46', bgA: '#F6EEE2', bgB: '#EFE2CD', badge: 'DERMOCOSMÉTICO' },
  { slug: 'gel-creme-hialuronico', kind: 'jar', base: '#E8E0D0', accent: '#7E9A76', cap: '#B58A58', bgA: '#F0F1E8', bgB: '#DFE5D6', badge: 'POTE 50 G' },
  { slug: 'shampoo-antiqueda', kind: 'pump', base: '#4F6B52', accent: '#C58B4A', cap: '#2F5D46', bgA: '#EDEFE6', bgB: '#DDE3D6', badge: 'USO CAPILAR' },
  { slug: 'tonico-minoxidil', kind: 'dropper', base: '#9A6239', accent: '#6E8B62', cap: '#2F5D46', bgA: '#F2E9DC', bgB: '#E4D7C5', badge: 'USO TÓPICO' },
  { slug: 'vitamina-d3-k2', kind: 'bottle', base: '#F0E9D9', accent: '#C58B4A', cap: '#2F5D46', bgA: '#F5F0E4', bgB: '#E7E1D2', badge: 'CÁPSULAS VEGETAIS' },
  { slug: 'imunidade-zinco', kind: 'bottle', base: '#B76A3F', accent: '#7E9A76', cap: '#1E3B2C', bgA: '#F4E9DA', bgB: '#E8D9C4', badge: 'CÁPSULAS VEGETAIS' },
  { slug: 'creatina-beta-alanina', kind: 'sachet', base: '#2F5D46', accent: '#C58B4A', cap: '#1E3B2C', bgA: '#ECEFE5', bgB: '#DBE2D4', badge: '30 SACHÊS' },
  { slug: 'pre-treino-natural', kind: 'sachet', base: '#B56243', accent: '#7E9A76', cap: '#2F5D46', bgA: '#F4E8DE', bgB: '#E8D6C8', badge: '30 SACHÊS' },
  { slug: 'melatonina-magnesio', kind: 'bottle', base: '#33463A', accent: '#C58B4A', cap: '#1E3B2C', bgA: '#E9EDE5', bgB: '#D6DED0', badge: 'CÁPSULAS VEGETAIS' },
  { slug: 'relax-passiflora', kind: 'bottle', base: '#78906E', accent: '#C58B4A', cap: '#2F5D46', bgA: '#EEF0E6', bgB: '#DCE3D3', badge: 'FITOTERÁPICO' },
  { slug: 'floral-rescue', kind: 'dropper', base: '#C58B4A', accent: '#B56243', cap: '#2F5D46', bgA: '#F6EEE2', bgB: '#EADCC8', badge: 'FLORAL 30 ML' },
  { slug: 'homeopatia-ansiedade', kind: 'dropper', base: '#496A72', accent: '#C58B4A', cap: '#1E3B2C', bgA: '#E9EEED', bgB: '#D7E0DF', badge: 'GOTAS 30 ML' },
];

const STYLE_BY_SLUG = Object.fromEntries(PRODUCT_ART.map((art) => [art.slug, art]));

// Produto sem arte própria: estilo derivado da marca, em rodízio de embalagens.
function genericStyle(index) {
  const kinds = ['bottle', 'dropper', 'jar', 'pump', 'sachet'];
  const kind = kinds[index % kinds.length];
  const badgeByKind = { bottle: 'CÁPSULAS', dropper: 'GOTAS', jar: 'POTE 50 G', pump: 'USO TÓPICO', sachet: 'SACHÊS' };
  return {
    kind,
    base: [PALETTE.botanical, PALETTE.terracotta, PALETTE.amber, PALETTE.sage, PALETTE.botanicalDark][index % 5],
    accent: PALETTE.amber,
    cap: PALETTE.botanicalDark,
    bgA: PALETTE.ivory,
    bgB: PALETTE.cream,
    badge: badgeByKind[kind],
  };
}

function logoSvg(size = 512, background = PALETTE.botanical) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="112" fill="${background}"/>
    <path d="M156 344c0-94 62-160 200-172-12 126-82 184-200 172Z" fill="${PALETTE.ivory}" opacity=".16"/>
    <path d="M164 352c54-72 118-124 190-178" stroke="${PALETTE.ivory}" stroke-width="8" stroke-linecap="round" fill="none" opacity=".9"/>
    <text x="256" y="318" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="190" fill="${PALETTE.ivory}">${esc(brand.shortName.trim().charAt(0).toUpperCase())}</text>
    <text x="256" y="390" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" letter-spacing="9" fill="${PALETTE.ivory}" opacity=".92">${WORDMARK}</text>
  </svg>`;
}

function heroSvg(heroA, heroB) {
  const a = labelLines(heroA.name);
  const b = labelLines(heroB.name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
    <defs>
      <linearGradient id="hbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7F3EA"/><stop offset="1" stop-color="#E9E3D4"/></linearGradient>
      <radialGradient id="hglow" cx="70%" cy="40%" r="45%"><stop offset="0" stop-color="#FFFDF8" stop-opacity=".95"/><stop offset="1" stop-color="#FFFDF8" stop-opacity="0"/></radialGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="30"/></filter>
    </defs>
    <rect width="1920" height="1080" fill="url(#hbg)"/>
    <circle cx="1340" cy="440" r="460" fill="url(#hglow)"/>
    <path d="M0 900c340-90 580-86 860-12 300 80 560 66 1060-84v276H0Z" fill="#DDE4D5" opacity=".7"/>
    <ellipse cx="1390" cy="900" rx="430" ry="48" fill="rgba(24,37,29,.12)" filter="url(#blur)"/>
    <g opacity=".5">
      <path d="M1590 286c-80-132-190-186-340-190 38 122 148 196 340 190Z" fill="#A9B9A3" opacity=".45"/>
      <path d="M1592 284c-76-68-162-128-336-186" stroke="${PALETTE.botanical}" stroke-width="2" fill="none" opacity=".3"/>
      <path d="M1120 850c68-124 172-190 318-212-18 140-130 216-318 212Z" fill="#A9B9A3" opacity=".38"/>
      <path d="M1122 852c58-66 128-128 308-210" stroke="${PALETTE.botanical}" stroke-width="2" fill="none" opacity=".28"/>
    </g>
    <g transform="translate(1120 180) scale(1.32)">
      <ellipse cx="220" cy="640" rx="150" ry="22" fill="rgba(24,37,29,.13)"/>
      <rect x="150" y="250" width="72" height="48" rx="9" fill="${PALETTE.botanical}"/>
      <rect x="142" y="288" width="88" height="24" rx="7" fill="${PALETTE.botanical}" opacity=".85"/>
      <path d="M112 322c0-18 14-32 32-32h98c18 0 32 14 32 32v292c0 24-19 43-43 43h-76c-24 0-43-19-43-43z" fill="#B96E3F"/>
      <path d="M126 334c0-10 8-18 18-18h20v360h-4c-19 0-34-15-34-34z" fill="#FFF" opacity=".18"/>
      <rect x="126" y="398" width="134" height="180" rx="6" fill="#F7F3EA"/>
      <text x="193" y="438" text-anchor="middle" font-family="Georgia, serif" font-size="20" letter-spacing="4" fill="${PALETTE.botanical}">${WORDMARK}</text>
      ${a.map((line, i) => `<text x="193" y="${476 + i * 24}" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#18251D">${esc(line)}</text>`).join('')}
      <text x="193" y="542" text-anchor="middle" font-family="Arial" font-size="8" letter-spacing="2" fill="${PALETTE.botanical}">${esc(heroA.badge)}</text>
    </g>
    <g transform="translate(1420 330) scale(.9)">
      <ellipse cx="170" cy="600" rx="126" ry="18" fill="rgba(24,37,29,.12)"/>
      <rect x="126" y="168" width="40" height="58" rx="10" fill="${PALETTE.botanicalDark}"/>
      <rect x="118" y="220" width="56" height="16" rx="5" fill="${PALETTE.botanicalDark}"/>
      <path d="M86 254c0-10 8-18 18-18h132c10 0 18 8 18 18v254c0 22-18 40-40 40H126c-22 0-40-18-40-40z" fill="#78906E"/>
      <rect x="96" y="318" width="140" height="176" rx="4" fill="#F7F3EA"/>
      <text x="166" y="354" text-anchor="middle" font-family="Georgia, serif" font-size="16" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
      ${b.map((line, i) => `<text x="166" y="${388 + i * 19}" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#18251D">${esc(line)}</text>`).join('')}
    </g>
    <g opacity=".9">
      <rect x="1700" y="690" width="96" height="150" rx="8" fill="${PALETTE.botanical}" transform="rotate(8 1748 765)"/>
      <rect x="1700" y="690" width="96" height="24" rx="8" fill="${PALETTE.botanicalDark}" transform="rotate(8 1748 765)"/>
      <rect x="1714" y="730" width="68" height="68" rx="4" fill="#F7F3EA" transform="rotate(8 1748 765)"/>
      <text x="1748" y="770" text-anchor="middle" font-family="Georgia, serif" font-size="12" letter-spacing="2" fill="${PALETTE.botanical}" transform="rotate(8 1748 765)">${WORDMARK}</text>
    </g>
    <g fill="${PALETTE.amber}" opacity=".8">
      <circle cx="1590" cy="836" r="4"/><circle cx="1624" cy="862" r="2.2"/><circle cx="1558" cy="870" r="2.6"/>
    </g>
  </svg>`;
}

function mobileHeroSvg(heroA, heroB) {
  const a = labelLines(heroA.name);
  const b = labelLines(heroB.name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <defs>
      <linearGradient id="mbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7F3EA"/><stop offset="1" stop-color="#E4DFD2"/></linearGradient>
      <radialGradient id="mglow" cx="50%" cy="65%" r="55%"><stop offset="0" stop-color="#FFFDF8" stop-opacity=".92"/><stop offset="1" stop-color="#FFFDF8" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1080" height="1350" fill="url(#mbg)"/>
    <circle cx="540" cy="820" r="440" fill="url(#mglow)"/>
    <path d="M0 930c240-52 420-40 620 18 160 46 300 40 460-16v418H0Z" fill="#DCE4D4" opacity=".75"/>
    <g transform="translate(250 520) scale(1.12)">
      <ellipse cx="180" cy="600" rx="150" ry="22" fill="rgba(24,37,29,.13)"/>
      <rect x="126" y="150" width="64" height="46" rx="8" fill="${PALETTE.botanical}"/>
      <rect x="118" y="186" width="80" height="22" rx="6" fill="${PALETTE.botanical}" opacity=".85"/>
      <path d="M94 218c0-16 13-29 29-29h114c16 0 29 13 29 29v318c0 23-19 42-42 42h-88c-23 0-42-19-42-42z" fill="#B96E3F"/>
      <path d="M106 230c0-9 7-16 16-16h22v380h-6c-18 0-32-14-32-32z" fill="#FFF" opacity=".18"/>
      <rect x="108" y="300" width="144" height="192" rx="6" fill="#F7F3EA"/>
      <text x="180" y="340" text-anchor="middle" font-family="Georgia, serif" font-size="19" letter-spacing="4" fill="${PALETTE.botanical}">${WORDMARK}</text>
      ${a.map((line, i) => `<text x="180" y="${380 + i * 24}" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#18251D">${esc(line)}</text>`).join('')}
      <text x="180" y="${380 + a.length * 24 + 24}" text-anchor="middle" font-family="Arial" font-size="8" letter-spacing="2" fill="${PALETTE.botanical}">${esc(heroA.badge)}</text>
    </g>
    <g transform="translate(598 648) scale(.85)">
      <ellipse cx="170" cy="600" rx="126" ry="18" fill="rgba(24,37,29,.12)"/>
      <rect x="126" y="168" width="40" height="58" rx="10" fill="${PALETTE.botanicalDark}"/>
      <rect x="118" y="220" width="56" height="16" rx="5" fill="${PALETTE.botanicalDark}"/>
      <path d="M86 254c0-10 8-18 18-18h132c10 0 18 8 18 18v254c0 22-18 40-40 40H126c-22 0-40-18-40-40z" fill="#78906E"/>
      <rect x="96" y="318" width="140" height="176" rx="4" fill="#F7F3EA"/>
      <text x="166" y="354" text-anchor="middle" font-family="Georgia, serif" font-size="16" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
      ${b.map((line, i) => `<text x="166" y="${388 + i * 19}" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="#18251D">${esc(line)}</text>`).join('')}
    </g>
    <g opacity=".5">
      <path d="M760 330c-48-80-116-114-206-118 24 76 92 122 206 118Z" fill="#A9B9A3"/>
      <path d="M762 330c-46-42-100-80-204-116" stroke="${PALETTE.botanical}" stroke-width="2" fill="none"/>
    </g>
  </svg>`;
}

function ogSvg() {
  const shortName = brand.shortName;
  const head = brand.name.endsWith(shortName) ? brand.name.slice(0, -shortName.length) : `${brand.name} `;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#F7F3EA"/>
    <circle cx="950" cy="300" r="300" fill="#E6EBDD"/>
    <path d="M70 560c240-62 480-62 700 0" stroke="#D5DCCB" stroke-width="2" fill="none"/>
    <text x="80" y="200" font-family="Georgia, serif" font-size="78" fill="#18251D">${esc(head)}<tspan font-style="italic" fill="${PALETTE.botanical}">${esc(shortName)}</tspan></text>
    <text x="84" y="256" font-family="Arial, sans-serif" font-size="20" letter-spacing="4" fill="#5C6B61">${esc(`${SEGMENT} · ${CITY_UF}`)}</text>
    <text x="84" y="340" font-family="Georgia, serif" font-size="34" fill="${PALETTE.botanical}">${esc(brand.copy.tagline)}</text>
    <text x="84" y="386" font-family="Arial, sans-serif" font-size="20" fill="#5C6B61">Envie sua receita, receba o orçamento e retire na farmácia.</text>
    <g transform="translate(860 150)">
      <ellipse cx="110" cy="370" rx="92" ry="14" fill="rgba(24,37,29,.12)"/>
      <rect x="74" y="60" width="58" height="42" rx="8" fill="${PALETTE.botanical}"/>
      <rect x="68" y="94" width="70" height="18" rx="5" fill="${PALETTE.botanical}"/>
      <path d="M48 122c0-14 12-26 26-26h82c14 0 26 12 26 26v204c0 20-16 36-36 36h-62c-20 0-36-16-36-36z" fill="#B96E3F"/>
      <rect x="58" y="178" width="104" height="112" rx="4" fill="#F7F3EA"/>
      <text x="110" y="210" text-anchor="middle" font-family="Georgia, serif" font-size="15" letter-spacing="3" fill="${PALETTE.botanical}">${WORDMARK}</text>
      <text x="110" y="240" text-anchor="middle" font-family="Georgia, serif" font-size="12" fill="#18251D">FÓRMULA</text>
      <text x="110" y="258" text-anchor="middle" font-family="Georgia, serif" font-size="12" fill="#18251D">MAGISTRAL</text>
    </g>
  </svg>`;
}

async function renderSvg(svg, outPath, { width, height, quality = 88 } = {}) {
  let img = sharp(Buffer.from(svg));
  if (width || height) img = img.resize(width, height, { fit: 'cover' });
  await img.webp({ quality }).toFile(outPath);
}

async function renderPng(svg, outPath, size) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outPath);
}

async function main() {
  await Promise.all([PRODUCTS_DIR, BANNERS_DIR, ICONS_DIR, BRAND_DIR].map((dir) => fs.mkdir(dir, { recursive: true })));

  const products = createCatalog().products.map((product, index) => ({
    ...(STYLE_BY_SLUG[product.slug] ?? genericStyle(index)),
    slug: product.slug,
    name: product.name,
  }));

  for (const art of products) {
    const svg = bottleSvg(art);
    await Promise.all([
      renderSvg(svg, path.join(PRODUCTS_DIR, `${art.slug}-thumb.webp`), { width: 300, height: 400 }),
      renderSvg(svg, path.join(PRODUCTS_DIR, `${art.slug}-card.webp`), { width: 600, height: 800 }),
      renderSvg(svg, path.join(PRODUCTS_DIR, `${art.slug}-full.webp`), { width: 1200, height: 1600 }),
    ]);
  }

  // Hero: usa os dois primeiros produtos do catálogo (fallback para o último se houver só um).
  const heroA = products[0];
  const heroB = products[1] ?? products[0];

  await Promise.all([
    renderSvg(heroSvg(heroA, heroB), path.join(BANNERS_DIR, 'hero-desktop.webp'), { width: 1920, height: 1080, quality: 86 }),
    renderSvg(mobileHeroSvg(heroA, heroB), path.join(BANNERS_DIR, 'hero-mobile.webp'), { width: 1080, height: 1350, quality: 86 }),
    sharp(Buffer.from(ogSvg())).resize(1200, 630).jpeg({ quality: 90 }).toFile(path.join(BRAND_DIR, 'og-image.jpg')),
  ]);

  const logo = logoSvg(512);
  await fs.writeFile(FAVICON_PATH, logoSvg(64), 'utf8');
  await Promise.all([
    renderPng(logo, path.join(ICONS_DIR, 'icon-192.png'), 192),
    renderPng(logo, path.join(ICONS_DIR, 'icon-512.png'), 512),
    renderPng(logo, path.join(BRAND_DIR, 'apple-touch-icon.png'), 180),
    renderPng(logo, path.join(BRAND_DIR, 'logo-mark.png'), 512),
  ]);

  console.log(`Identidade "${brand.slug}" gerada em ${path.relative(ROOT, OUT_ROOT) || '.'}: ${products.length} produtos + hero + ícones.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
