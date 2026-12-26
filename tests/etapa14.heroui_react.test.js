import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('HeroUI v3 — dependências @heroui/react, @heroui/styles, React 19 e Tailwind v4 configuradas', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  assert.ok(pkg.dependencies['@heroui/react'], '@heroui/react ausente');
  assert.ok(pkg.dependencies['@heroui/styles'], '@heroui/styles ausente');
  assert.ok(pkg.dependencies.react, 'react ausente');
  assert.ok(pkg.dependencies['react-dom'], 'react-dom ausente');
  assert.ok(pkg.dependencies.tailwindcss, 'tailwindcss ausente');
  assert.ok(pkg.dependencies['@tailwindcss/vite'], '@tailwindcss/vite ausente');
  assert.ok(pkg.dependencies['@vitejs/plugin-react'], '@vitejs/plugin-react ausente');

  const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.js'), 'utf8');
  assert.match(viteCfg, /@vitejs\/plugin-react/);
  assert.match(viteCfg, /@tailwindcss\/vite/);
});

test('HeroUI v3 — heroui.css importa tailwindcss + @heroui/styles e aplica a paleta da marca', () => {
  const herouiCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/heroui.css'), 'utf8');
  assert.match(herouiCss, /@import\s+"tailwindcss";/);
  // só os componentes usados: o pacote inteiro dobrava o CSS da loja
  assert.match(herouiCss, /@import\s+"@heroui\/styles\/components\/button\.css"/);
  assert.match(herouiCss, /@import\s+"@heroui\/styles\/themes\/default"/);
  assert.ok(herouiCss.indexOf('@import "tailwindcss"') < herouiCss.indexOf('@import "@heroui/styles/'));
  // O acento vem da marca do cliente (--brand-ink), com o preto da Colatto como fallback.
  assert.match(herouiCss, /--accent:\s*var\(--brand-ink,\s*#0A0B0C\);/);
  assert.match(herouiCss, /\[data-theme="dark"\]/);
});

test('HeroUI v3 — componentes da loja e admin utilizam @heroui/react', () => {
  const headerJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/StoreHeader.jsx'), 'utf8');
  const drawerJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CartDrawer.jsx'), 'utf8');
  const productJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ProductPage.jsx'), 'utf8');
  const adminJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/admin/AdminApp.jsx'), 'utf8');

  assert.match(headerJsx, /from '@heroui\/react'/);
  assert.match(headerJsx, /<Dropdown>/);
  assert.match(headerJsx, /<SearchField/);
  assert.match(drawerJsx, /<Drawer\s+isOpen=/);
  assert.match(productJsx, /<Modal\s+isOpen=/);
  assert.match(productJsx, /<Accordion/);
  assert.match(adminJsx, /from '@heroui\/react'/);
});

test('HeroUI v3 — cada componente usado tem o CSS importado em heroui.css', () => {
  const herouiCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/heroui.css'), 'utf8');
  const files = fs.readdirSync(path.resolve(process.cwd(), 'src'), { recursive: true }).filter((f) => /\.jsx?$/.test(f));
  const used = new Set();
  for (const file of files) {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src', file), 'utf8');
    for (const [, names] of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*'@heroui\/react'/g)) {
      names.split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean).forEach((n) => used.add(n));
    }
  }
  const missing = [...used]
    .map((n) => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase())
    .map((n) => (n === 'text-area' ? 'textarea' : n === 'text-field' ? 'textfield' : n))
    .filter((n) => !herouiCss.includes(`@heroui/styles/components/${n}.css`));
  assert.deepEqual(missing, []);
});
