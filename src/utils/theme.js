const THEME_STORAGE_KEY = 'store_theme';
const PALETTE_STORAGE_KEY = 'store_palette';

export const THEME_PALETTES = [
  { id: 'botanico', name: 'Verde Botânico', swatch: '#2F5D46', description: 'Cores da marca' },
  { id: 'terracota', name: 'Terracota Clínico', swatch: '#A9563B', description: 'Acolhimento e calor editorial' },
  { id: 'areia', name: 'Areia Âmbar', swatch: '#80613F', description: 'Neutro quente atemporal' },
  { id: 'grafite', name: 'Grafite Laboratório', swatch: '#2C3B31', description: 'Monocromático contemporâneo' },
  { id: 'oceano', name: 'Azul Mineral', swatch: '#2A5A73', description: 'Contraste técnico e nítido' },
];

const VALID_PALETTES = new Set(THEME_PALETTES.map((p) => p.id));

export function getSavedPalette() {
  try {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY);
    return saved && VALID_PALETTES.has(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function getCurrentPalette() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-palette');
    if (attr && VALID_PALETTES.has(attr)) return attr;
  }
  return getSavedPalette() || 'botanico';
}

export function applyPalette(palette, { persist = false } = {}) {
  const next = VALID_PALETTES.has(palette) ? palette : 'botanico';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-palette', next);
  }
  if (persist) {
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('store:palettechange', { detail: { palette: next } }));
  }
  return next;
}

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'light' ? saved : null;
  } catch {
    return null;
  }
}

export function getCurrentTheme() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
  }
  return getSavedTheme() || getSystemTheme();
}

export function syncThemeToggles(theme = getCurrentTheme()) {
  if (typeof document === 'undefined') return;
  const isDark = theme === 'dark';
  document.querySelectorAll('.t-toggle[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('data-on', isDark ? 'true' : 'false');
    btn.setAttribute('aria-checked', isDark ? 'true' : 'false');
    const control = btn.closest('.theme-switch-control');
    if (control) {
      control.title = isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro';
      const label = control.querySelector('.theme-switch-label');
      if (label) label.textContent = isDark ? 'Escuro' : 'Claro';
    }
  });
}

export function applyTheme(theme, { persist = false } = {}) {
  const next = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      // barra do navegador no celular acompanha o fundo da marca
      const bg = typeof getComputedStyle === 'function'
        ? getComputedStyle(document.documentElement).getPropertyValue('--bg-primary').trim()
        : '';
      metaTheme.setAttribute('content', bg || (next === 'dark' ? '#0A0B0C' : '#FFFFFF'));
    }
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }
  syncThemeToggles(next);
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('store:themechange', { detail: { theme: next } }));
  }
  return next;
}

export function toggleTheme() {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
  return applyTheme(next, { persist: true });
}

let mediaBound = false;

// a Vivi abre sempre no claro, salvo a escolha de quem já alternou
const DEFAULTS_TO_LIGHT = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.client === 'vivinaturalis';

export function initTheme() {
  const initial = getSavedTheme() || (DEFAULTS_TO_LIGHT() ? 'light' : getSystemTheme());
  applyTheme(initial, { persist: false });
  applyPalette(getSavedPalette() || 'botanico', { persist: false });

  if (!mediaBound && typeof window !== 'undefined' && window.matchMedia) {
    mediaBound = true;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener?.('change', (e) => {
      if (!getSavedTheme() && !DEFAULTS_TO_LIGHT()) {
        applyTheme(e.matches ? 'dark' : 'light', { persist: false });
      }
    });
  }
  return initial;
}

export function renderThemeToggleMarkup({ id = 'theme-toggle-btn', variant = 'header' } = {}) {
  const isDark = getCurrentTheme() === 'dark';
  const wrapClass = variant === 'admin' ? 'theme-switch-control theme-switch-admin' : 'theme-switch-control';
  const safeTitle = isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro';
  return `
    <div class="${wrapClass}" title="${safeTitle}">
      <button
        type="button"
        id="${id}"
        class="t-toggle theme-toggle-track"
        role="switch"
        data-theme-toggle="true"
        data-on="${isDark ? 'true' : 'false'}"
        aria-checked="${isDark ? 'true' : 'false'}"
        aria-label="Alternar modo escuro e claro"
      >
        <span class="t-toggle-thumb theme-toggle-thumb" aria-hidden="true">
          <svg class="theme-icon-sun" viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
            <circle cx="8" cy="8" r="2.8" />
            <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" />
          </svg>
          <svg class="theme-icon-moon" viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13.2 9.9A5.4 5.4 0 0 1 6.1 2.8a5.5 5.5 0 1 0 7.1 7.1Z" />
          </svg>
        </span>
      </button>
      <label class="theme-switch-label" for="${id}">${isDark ? 'Escuro' : 'Claro'}</label>
    </div>
  `;
}

export function bindThemeToggle(container = document) {
  if (!container) return;
  container.querySelectorAll('.t-toggle[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      // Marca .is-init apenas na primeira interação para não animar no mount
      document.querySelectorAll('.t-toggle[data-theme-toggle]').forEach((el) => {
        el.classList.add('is-init');
      });
      toggleTheme();
    });
  });
}
