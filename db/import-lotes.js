/**
 * Aplica os lotes de produtos e configurações de clients/<CLIENT>/lotes/*.json.
 *
 * Cada lote roda uma única vez, em transação. Os produtos entram ocultos e sem
 * estoque: a equipe confere preço e estoque no painel e então ativa cada um.
 * O cadastro ignora produtos com slug existente. Descrições e configurações
 * provisórias só são atualizadas se o texto anterior ainda estiver em uso.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveClientSlug } from '../clients/registry.js';
import { hasDatabaseUrl, withTransaction } from '../server/db/client.js';

const SETTINGS_COLUMNS = new Set([
  'legal_name', 'cnpj', 'address', 'local_pickup_address', 'pharmacist_name', 'pharmacist_crf',
]);

const CLIENTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../clients');

export function readLotes(client) {
  const dir = path.join(CLIENTS_DIR, client, 'lotes');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
}

export function buildLoteProduct(item, lote) {
  const manipulated = item.kind === 'formula' || item.brand === 'Vivi Naturalis';
  return {
    ...item,
    active: false,
    stock_qty: 0,
    prescription_required: Boolean(item.prescription_required),
    description: item.description?.trim() || `${item.name}${item.brand ? `, ${item.brand}` : ''}. Conteúdo: ${item.size}.`,
    composition: 'Consulte a composição no rótulo do produto.',
    usage: 'Siga as orientações do rótulo ou do profissional de saúde.',
    regulatory_note: manipulated
      ? 'Produto manipulado. Uso sob orientação de profissional habilitado.'
      : 'Leia o rótulo antes de usar. Em caso de dúvida, fale com a nossa equipe.',
    image_url: `${lote.photo_base_url}/${item.slug}.webp`,
  };
}

export async function importLote(tx, lote) {
  const version = `lote:${lote.id}`;
  // Dois containers subindo juntos não cadastram o mesmo lote duas vezes.
  await tx("SELECT pg_advisory_xact_lock(hashtext('import_lotes'))");
  const [done] = await tx('SELECT 1 FROM schema_migrations WHERE version = $1', [version]);
  if (done) return null;

  // Categoria nova nasce oculta: a loja não deve mostrar categoria vazia.
  for (const c of lote.categories ?? []) {
    await tx(
      `INSERT INTO categories (name, slug, description, sort_order, active)
       VALUES ($1, $2, $3, $4, FALSE) ON CONFLICT (slug) DO NOTHING`,
      [c.name, c.slug, c.description, c.sort_order]
    );
  }

  for (const { slug, name, sort_order, parent_slug } of lote.category_updates ?? []) {
    await tx(
      `UPDATE categories SET name = COALESCE($2, name), sort_order = $3, parent_slug = $4
       WHERE slug = $1`,
      [slug, name ?? null, sort_order, parent_slug ?? null]
    );
  }

  let created = 0;
  for (const item of lote.products ?? []) {
    const p = buildLoteProduct(item, lote);
    const [category] = await tx('SELECT id FROM categories WHERE slug = $1', [p.category]);
    if (!category) throw new Error(`Categoria ${p.category} não encontrada (${p.slug}).`);

    const [product] = await tx(
      `INSERT INTO products (
         category_id, name, slug, description, short_description, gender,
         fabric_composition, active_ingredients, care_instructions, posology,
         weight_grams, height_cm, width_cm, length_cm,
         product_kind, prescription_required, manipulation_days, regulatory_note, active
       ) VALUES ($1, $2, $3, $4, $5, 'unissex', $6, $6, $7, $7, 300, 12, 10, 10, $8, $9, 0, $10, FALSE)
       ON CONFLICT (slug) DO NOTHING RETURNING id`,
      [
        category.id, p.name, p.slug, p.description, p.size, p.composition, p.usage,
        p.kind, p.prescription_required, p.regulatory_note,
      ]
    );
    if (!product) continue;

    await tx(
      `INSERT INTO product_variants (product_id, sku, color_name, color_hex, size, stock_qty, status, price_cents)
       VALUES ($1, $2, 'Unidade', '#2F5D46', $3, 0, 'esgotado', $4)`,
      [product.id, p.sku, p.size, p.price_cents]
    );
    await tx(
      `INSERT INTO product_images (product_id, color_name, view_type, url_thumb, url_card, url_full, alt_text, sort_order)
       VALUES ($1, 'Unidade', 'frente', $2, $2, $2, $3, 1)`,
      [product.id, p.image_url, p.name]
    );
    created += 1;
  }

  let descriptions = 0;
  if (lote.descriptions?.length) {
    const rows = await tx(
      `UPDATE products AS p
       SET description = item.description, updated_at = NOW()
       FROM jsonb_to_recordset($1::jsonb) AS item(slug text, previous_description text, description text)
       WHERE p.slug = item.slug
         AND (p.description = item.previous_description OR p.description ~ '^[[:space:]]*$')
       RETURNING p.id`,
      [JSON.stringify(lote.descriptions)]
    );
    descriptions = rows.length;
  }

  let settings = 0;
  for (const [column, { from, to }] of Object.entries(lote.settings ?? {})) {
    if (!SETTINGS_COLUMNS.has(column)) throw new Error(`Configuração ${column} não permitida.`);
    const rows = await tx(
      `UPDATE store_settings SET ${column} = $1, updated_at = NOW()
       WHERE id = 1 AND ${column} = $2 RETURNING id`,
      [to, from]
    );
    settings += rows.length;
  }

  let photos = 0;
  if (lote.photos) {
    const rows = await tx(
      `UPDATE product_images SET
         url_thumb = replace(url_thumb, $1, $2),
         url_card = replace(url_card, $1, $2),
         url_full = replace(url_full, $1, $2)
       WHERE starts_with(url_full, $1) RETURNING id`,
      [`${lote.photos.from}/`, `${lote.photos.to}/`]
    );
    photos = rows.length;
  }

  // Troca ou retira imagem do próprio site. Foto enviada pelo painel tem outra URL e fica.
  const asset = (name, size) => `/assets/products/${name}-${size}.webp`;
  for (const { from, to, view_type: view } of lote.images ?? []) {
    const rows = to
      ? await tx(
          `UPDATE product_images SET url_thumb = $1, url_card = $2, url_full = $3,
             view_type = COALESCE($4, view_type), alt_text = replace(alt_text, 'render 3D da embalagem', 'campanha')
           WHERE url_full = $5 RETURNING id`,
          [asset(to, 'thumb'), asset(to, 'card'), asset(to, 'full'), view ?? null, asset(from, 'full')]
        )
      : await tx('DELETE FROM product_images WHERE url_full = $1 RETURNING id', [asset(from, 'full')]);
    photos += rows.length;
  }

  // Só libera o que ainda está oculto e com o preço do cadastro. Não mexe no estoque.
  let released = 0;
  for (const { sku, from, to } of lote.release?.products ?? []) {
    const rows = await tx(
      `UPDATE product_variants v SET price_cents = $1 FROM products p
       WHERE v.sku = $2 AND v.price_cents = $3 AND p.id = v.product_id AND p.active = FALSE
       RETURNING v.product_id`,
      [to, sku, from]
    );
    if (!rows.length) continue;
    await tx('UPDATE products SET active = TRUE WHERE id = $1', [rows[0].product_id]);
    released += 1;
  }
  for (const slug of lote.release?.categories ?? []) {
    await tx('UPDATE categories SET active = TRUE WHERE slug = $1', [slug]);
  }

  // Tira do ar produtos de demonstração: ficam ocultos, sem apagar pedidos nem cadastro.
  let hidden = 0;
  for (const slug of lote.hide?.products ?? []) {
    const rows = await tx(
      'UPDATE products SET active = FALSE WHERE slug = $1 AND active = TRUE RETURNING id',
      [slug]
    );
    hidden += rows.length;
  }

  // Categoria retirada da loja: fica oculta no painel e pode ser reativada por lá.
  for (const slug of lote.hide?.categories ?? []) {
    await tx('UPDATE categories SET active = FALSE WHERE slug = $1', [slug]);
  }

  // Estoque inicial: só mexe no que ainda está zerado, para não desfazer ajuste do painel.
  let stocked = 0;
  for (const sku of lote.stock?.skus ?? []) {
    const rows = await tx(
      `UPDATE product_variants SET stock_qty = $1, status = 'disponivel', updated_at = NOW()
       WHERE sku = $2 AND stock_qty = 0 RETURNING id`,
      [Number(lote.stock.min), sku]
    );
    stocked += rows.length;
  }

  await tx('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
  return { products: created, descriptions, settings, photos, released, hidden, stocked };
}

export async function importLotes(client = resolveClientSlug(process.env)) {
  for (const lote of readLotes(client)) {
    const result = await withTransaction((tx) => importLote(tx, lote));
    console.log(
      result === null
        ? `Lote ${lote.id} já aplicado.`
        : `Lote ${lote.id}: ${result.products} produto(s) oculto(s) cadastrado(s), ${result.descriptions} descrição(ões), ${result.settings} configuração(ões) e ${result.photos} foto(s) atualizada(s), ${result.released} produto(s) publicado(s), ${result.hidden} ocultado(s), ${result.stocked} com estoque inicial.`
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!hasDatabaseUrl()) {
    console.error('Erro: defina DATABASE_URL para cadastrar os lotes.');
    process.exit(1);
  }
  importLotes().then(
    () => process.exit(0),
    (err) => {
      console.error('Falha ao cadastrar lotes:', err.message);
      process.exit(1);
    }
  );
}
