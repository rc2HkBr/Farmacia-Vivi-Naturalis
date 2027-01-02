ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS parent_slug TEXT REFERENCES categories(slug) ON UPDATE CASCADE ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_categories_parent_slug ON categories(parent_slug);
