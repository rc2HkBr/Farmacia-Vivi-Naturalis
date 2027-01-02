ALTER TABLE store_settings
  ADD COLUMN IF NOT EXISTS storefront_presentation JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS hide_packaging_art BOOLEAN NOT NULL DEFAULT FALSE;
