import pg from 'pg';
import { resolveDbSsl } from '../server/db/ssl.js';
import { createInitialLocalState } from '../server/db/localSeedData.js';
import { brand } from '../server/config/brand.js';

const { Pool } = pg;

for (const envFile of ['.env', '.env.local']) {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // arquivo opcional
    }
  }
}

async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('Erro: defina DATABASE_URL no ambiente ou .env para executar db:seed.');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: resolveDbSsl(databaseUrl),
  });
  const sql = async (text, params = []) => {
    const res = await pool.query(text, params);
    return res.rows;
  };

  // Partida do container: só popula banco novo. Repetir o seed reescreveria
  // textos de produtos e dados da loja já editados no painel.
  if (process.argv.includes('--if-empty')) {
    const [row] = await sql('SELECT COUNT(*)::int AS total FROM admin_users');
    if (row.total > 0) {
      console.log('Banco já populado; seed ignorado.');
      await pool.end();
      return;
    }
  }

  const data = createInitialLocalState();
  const s = data.store_settings;

  console.log(`Populando configurações de ${brand.name}...`);
  await sql(
    `INSERT INTO store_settings (
      id, store_name, legal_name, cnpj, city, state, origin_cep, unai_cep_start, unai_cep_end,
      whatsapp, instagram, email, address, support_hours, announcement_text,
      pix_discount_bps, max_installments, no_interest_installments, min_installment_cents,
      boleto_enabled, free_shipping_unai_cents, free_shipping_mg_df_cents, free_shipping_national_cents,
      local_pickup_enabled, local_pickup_address, local_pickup_hours,
      phone_primary, phone_secondary, pharmacist_name, pharmacist_crf, anvisa_notice,
      prescription_validity_days, quote_validity_days
    ) VALUES (
      1, $1, $2, $3, $4, $5, $6, $7, $8,
      $9, $10, $11, $12, $13, $14,
      $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
      $26, $27, $28, $29, $30, $31, $32
    ) ON CONFLICT (id) DO UPDATE SET
      store_name = EXCLUDED.store_name,
      legal_name = EXCLUDED.legal_name,
      cnpj = EXCLUDED.cnpj,
      whatsapp = EXCLUDED.whatsapp,
      instagram = EXCLUDED.instagram,
      email = EXCLUDED.email,
      address = EXCLUDED.address,
      support_hours = EXCLUDED.support_hours,
      announcement_text = EXCLUDED.announcement_text,
      phone_primary = EXCLUDED.phone_primary,
      phone_secondary = EXCLUDED.phone_secondary,
      updated_at = NOW()`,
    [
      s.store_name, s.legal_name, s.cnpj, s.city, s.state, s.origin_cep,
      s.unai_cep_start, s.unai_cep_end, s.whatsapp, s.instagram, s.email,
      s.address, s.support_hours, s.announcement_text, s.pix_discount_bps,
      s.max_installments, s.no_interest_installments, s.min_installment_cents,
      s.boleto_enabled, s.free_shipping_unai_cents, s.free_shipping_mg_df_cents,
      s.free_shipping_national_cents, s.local_pickup_enabled,
      s.local_pickup_address, s.local_pickup_hours,
      s.phone_primary, s.phone_secondary, s.pharmacist_name, s.pharmacist_crf,
      s.anvisa_notice, s.prescription_validity_days, s.quote_validity_days,
    ]
  );

  for (const cat of data.categories) {
    await sql(
      `INSERT INTO categories (id, name, slug, description, sort_order, active)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description`,
      [cat.id, cat.name, cat.slug, cat.description, cat.sort_order, cat.active]
    );
  }

  for (const sup of data.suppliers) {
    await sql(
      `INSERT INTO suppliers (id, name, code, origin_cep, lead_time_min_days, lead_time_max_days, contact_email, contact_whatsapp, api_provider, last_sync_at, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, origin_cep = EXCLUDED.origin_cep`,
      [
        sup.id, sup.name, sup.code, sup.origin_cep, sup.lead_time_min_days,
        sup.lead_time_max_days, sup.contact_email, sup.contact_whatsapp,
        sup.api_provider, sup.last_sync_at, sup.active,
      ]
    );
  }

  for (const nb of data.unai_neighborhoods) {
    await sql(
      `INSERT INTO unai_neighborhoods (name, zone, fee_cents, delivery_note, same_day_cutoff_hour, active)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (name) DO UPDATE SET fee_cents = EXCLUDED.fee_cents, delivery_note = EXCLUDED.delivery_note`,
      [nb.name, nb.zone, nb.fee_cents, nb.delivery_note, nb.same_day_cutoff_hour, nb.active]
    );
  }

  const existingBanners = await sql('SELECT COUNT(*)::int AS total FROM banners');
  if ((existingBanners[0]?.total || 0) === 0) {
    for (const b of data.banners) {
      await sql(
        `INSERT INTO banners (title, subtitle, cta_label, cta_href, image_desktop_url, image_mobile_url, sort_order, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [b.title, b.subtitle, b.cta_label, b.cta_href, b.image_desktop_url, b.image_mobile_url, b.sort_order, b.active]
      );
    }
  }

  for (const p of data.products) {
    const [inserted] = await sql(
      `INSERT INTO products (
        category_id, supplier_id, name, slug, description, short_description, gender, tags,
        fabric_composition, care_instructions, size_chart,
        active_ingredients, pharmaceutical_form, dosage, posology, contraindications,
        manipulation_days, prescription_required, product_kind, ean, regulatory_note,
        benefits, compare_at_price_cents,
        weight_grams, height_cm, width_cm, length_cm,
        pricing_mode, margin_bps, default_stock_mode, active, featured, is_new, sales_count
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11::jsonb,
        $12, $13, $14, $15, $16,
        $17, $18, $19, $20, $21,
        $22::jsonb, $23,
        $24, $25, $26, $27,
        $28, $29, $30, $31, $32, $33, $34
      )
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        description = CASE WHEN products.description ~ '^[[:space:]]*$' THEN EXCLUDED.description ELSE products.description END,
        short_description = EXCLUDED.short_description,
        active_ingredients = EXCLUDED.active_ingredients,
        pharmaceutical_form = EXCLUDED.pharmaceutical_form,
        dosage = EXCLUDED.dosage,
        posology = EXCLUDED.posology,
        contraindications = EXCLUDED.contraindications,
        manipulation_days = EXCLUDED.manipulation_days,
        prescription_required = EXCLUDED.prescription_required,
        product_kind = EXCLUDED.product_kind,
        regulatory_note = EXCLUDED.regulatory_note,
        updated_at = NOW()
      RETURNING id`,
      [
        p.category_id, p.supplier_id, p.name, p.slug, p.description, p.short_description || '', p.gender || 'unissex', p.tags || [],
        p.fabric_composition || p.active_ingredients || '', p.care_instructions || p.posology || '', JSON.stringify(p.size_chart || []),
        p.active_ingredients || p.fabric_composition || '', p.pharmaceutical_form || '', p.dosage || '', p.posology || p.care_instructions || '', p.contraindications || '',
        Number(p.manipulation_days || 1), Boolean(p.prescription_required), p.product_kind || 'formula', p.ean || '', p.regulatory_note || '',
        JSON.stringify(p.benefits || []), Number(p.compare_at_price_cents || 0),
        p.weight_grams, p.height_cm, p.width_cm, p.length_cm,
        p.pricing_mode, p.margin_bps, p.default_stock_mode, p.active, p.featured, p.is_new, p.sales_count,
      ]
    );

    const productId = inserted.id;
    const imgs = data.product_images.filter((i) => i.product_id === p.id);
    for (const img of imgs) {
      const [existing] = await sql(
        'SELECT id FROM product_images WHERE product_id = $1 AND color_name = $2 AND view_type = $3 LIMIT 1',
        [productId, img.color_name, img.view_type]
      );
      if (existing) {
        await sql(
          `UPDATE product_images
             SET url_thumb = $1, url_card = $2, url_full = $3, alt_text = $4, sort_order = $5
           WHERE id = $6`,
          [img.url_thumb, img.url_card, img.url_full, img.alt_text, img.sort_order, existing.id]
        );
      } else {
        await sql(
          `INSERT INTO product_images (product_id, color_name, view_type, url_thumb, url_card, url_full, alt_text, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [productId, img.color_name, img.view_type, img.url_thumb, img.url_card, img.url_full, img.alt_text, img.sort_order]
        );
      }
    }

    for (const v of p.variants) {
      await sql(
        `INSERT INTO product_variants (
          product_id, sku, supplier_sku, color_name, color_hex, size,
          stock_mode, stock_qty, status, cost_cents, price_cents,
          lead_time_min_days, lead_time_max_days, ean, active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, TRUE)
        ON CONFLICT (sku) DO NOTHING`,
        [
          productId, v.sku, v.supplier_sku, v.color_name, v.color_hex, v.size,
          v.stock_mode, v.stock_qty, v.status, v.cost_cents, v.price_cents,
          v.lead_time_min_days, v.lead_time_max_days, v.ean || '',
        ]
      );
    }
  }

  for (const c of data.coupons || []) {
    await sql(
      `INSERT INTO coupons (code, discount_type, discount_value, min_order_cents, max_uses, max_uses_per_cpf, unai_only, first_purchase_only, expires_at, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (code) DO NOTHING`,
      [c.code, c.discount_type, c.discount_value, c.min_order_cents, c.max_uses, c.max_uses_per_cpf, c.unai_only, c.first_purchase_only, c.expires_at, c.active]
    );
  }

  for (const u of data.admin_users || []) {
    await sql(
      `INSERT INTO admin_users (name, email, password_hash, totp_secret_encrypted, totp_enabled, role, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (email) DO NOTHING`,
      [u.name, u.email, u.password_hash, u.totp_secret_encrypted, u.totp_enabled, u.role, u.active]
    );
  }

  for (const rm of data.raw_materials || []) {
    await sql(
      `INSERT INTO raw_materials (code, name, kind, unit, stock_qty, min_stock_qty, supplier_lot, expires_at, equivalence_factor, cost_per_unit_cents, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (code) DO NOTHING`,
      [rm.code, rm.name, rm.kind, rm.unit, rm.stock_qty, rm.min_stock_qty, rm.supplier_lot, rm.expires_at, rm.equivalence_factor, rm.cost_per_unit_cents, rm.active]
    );
  }

  await sql(`SELECT setval(pg_get_serial_sequence('categories', 'id'), COALESCE((SELECT MAX(id) FROM categories), 1))`);
  await sql(`SELECT setval(pg_get_serial_sequence('suppliers', 'id'), COALESCE((SELECT MAX(id) FROM suppliers), 1))`);
  await pool.end();
  console.log(`Seed de ${brand.name} concluído com ${data.products.length} fórmulas/produtos, ${(data.raw_materials || []).length} insumos e ${data.unai_neighborhoods.length} bairros de ${brand.address.city}-${brand.address.uf}.`);
}

runSeed().catch((err) => {
  console.error('Falha ao rodar seed:', err);
  process.exit(1);
});
