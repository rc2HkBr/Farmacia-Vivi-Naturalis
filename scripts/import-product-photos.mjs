#!/usr/bin/env node
/**
 * Importa fotos de produto geradas/fornecidas fora do projeto.
 *
 *   CLIENT=vivinaturalis node scripts/import-product-photos.mjs <pasta-com-as-fotos>
 *
 * Cada arquivo na pasta deve se chamar `<slug-do-produto>.jpg|png|webp`
 * (ex.: metabolismo-ativo.jpg). Para cada um, gera os três tamanhos
 * que o site usa (thumb 300x400, card 600x800, full 1200x1600) em webp,
 * dentro de clients/<CLIENT>/public/assets/products/.
 * Produtos sem foto continuam com a ilustração padrão.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const source = process.argv[2];
const client = process.env.CLIENT || 'vivinaturalis';
if (!source) {
  console.error('Uso: CLIENT=<slug> node scripts/import-product-photos.mjs <pasta>');
  process.exit(1);
}

const outDir = path.resolve('clients', client, 'public', 'assets', 'products');
await fs.mkdir(outDir, { recursive: true });

const SIZES = [
  ['thumb', 300, 400],
  ['card', 600, 800],
  ['full', 1200, 1600],
];

const files = (await fs.readdir(source)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
if (!files.length) {
  console.error(`Nenhuma imagem encontrada em ${source}`);
  process.exit(1);
}

for (const file of files) {
  const slug = path.parse(file).name.toLowerCase();
  const input = path.join(source, file);
  for (const [size, w, h] of SIZES) {
    await sharp(input)
      .resize(w, h, { fit: 'cover', position: 'centre' })
      .webp({ quality: 84 })
      .toFile(path.join(outDir, `${slug}-${size}.webp`));
  }
  console.log(`ok  ${slug}`);
}
console.log(`\n${files.length} produto(s) importado(s) para clients/${client}/public/assets/products/`);
