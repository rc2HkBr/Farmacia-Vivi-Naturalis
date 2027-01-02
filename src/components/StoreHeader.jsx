import React, { useEffect, useRef, useState } from 'react';
import { Button, Dropdown, SearchField } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { navigate } from '../router.js';
import { closeDropdownMenu, formatBRL, openDropdownMenu } from '../utils/format.js';
import { ThemeToggleButton } from './ThemeToggleButton.jsx';
import { NumberPopIn } from './NumberPopIn.jsx';
import { brand, brandHelpers } from '../config/brand.js';
import { getDutyMessage } from '../utils/duty.js';

const NAV_LINKS = [
  { href: '/categoria/suplementos', label: 'Suplementos' },
  { href: '/sobre', label: 'Sobre nós' },
  { href: '/catalogo?modalidade=pronta_entrega_unai', label: 'Pronta Entrega' },
  { href: '/categoria/dermocosmeticos', label: 'Dermocosméticos' },
  { href: '/enviar-receita', label: 'Enviar Receita' },
];

const CATEGORY_MENU_LINKS = [
  { href: '/catalogo', label: 'Todo o Catálogo' },
  { href: '/categoria/suplementos', label: 'Suplementos' },
  { href: '/categoria/higiene-bucal', label: 'Higiene Bucal' },
  { href: '/categoria/infantil', label: 'Infantil & Bebê' },
  { href: '/categoria/emagrecimento', label: 'Emagrecimento & Metabolismo' },
  { href: '/categoria/dermocosmeticos', label: 'Dermocosméticos & Skincare' },
  { href: '/categoria/queda-capilar', label: 'Queda Capilar' },
  { href: '/categoria/imunidade-vitaminas', label: 'Imunidade & Vitaminas' },
  { href: '/categoria/saude-esportiva', label: 'Saúde Esportiva' },
  { href: '/categoria/sono-ansiedade', label: 'Sono & Ansiedade' },
  { href: '/categoria/florais-homeopatia', label: 'Florais & Homeopatia' },
  { href: '/categoria/protocolos', label: 'Protocolos com desconto' },
  { href: '/enviar-receita', label: 'Enviar receita para orçamento' },
];

const IconSearch = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.2-3.2" />
  </svg>
);

const IconBag = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 8h12l1 12H5L6 8Z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
  </svg>
);

const IconTrack = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
    <path d="M3 7.5 12 12l9-4.5M12 12v9" />
  </svg>
);

const IconRx = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M14 3v5h5M9 12h6M9 16h4" />
  </svg>
);

export function StoreHeader({ currentPath = '/', cartCount = 0, settings = {}, catalogCategories = [], onOpenCart }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState({ loaded: false, items: [], term: '' });
  const suggestionsRef = useRef(null);
  const searchInputRef = useRef(null);

  const isVivi = brand.slug === 'vivinaturalis';
  const closeMobileMenu = () => setMobileNavOpen(false);
  const viviCategoryLinks = [
    ...catalogCategories.filter((category) => !category.parent_slug).map((category) => ({
      href: `/categoria/${encodeURIComponent(category.slug)}`,
      label: category.name,
    })),
    { href: '/catalogo?lancamento=true', label: 'Novidades' },
  ];
  const categoryLinks = isVivi
    ? [
        { href: '/catalogo', label: 'Todo o catálogo' },
        ...viviCategoryLinks,
        { href: '/enviar-receita', label: 'Enviar receita para orçamento' },
      ]
    : brand.menuCategories || CATEGORY_MENU_LINKS;

  const dutyMessage = getDutyMessage(settings?.duty);
  const dutyBarActive = dutyMessage?.tone === 'active' || dutyMessage?.tone === 'today';

  const announcementText =
    settings?.announcement_text ||
    `Envie sua receita e receba o orçamento pelo WhatsApp • Entrega hoje em ${brand.address.city} • ${brandHelpers.streetLine}`;

  useEffect(() => {
    setMobileNavOpen(false);
    setSearchOpen(false);
    closeDropdownMenu(suggestionsRef.current);
  }, [currentPath]);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!searchOpen || trimmed.length < 2) {
      closeDropdownMenu(suggestionsRef.current);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.searchProducts(trimmed);
        if (cancelled) return;
        setSuggestions({ loaded: true, items: res.items || [], term: trimmed });
        openDropdownMenu(suggestionsRef.current);
      } catch {
        if (!cancelled) closeDropdownMenu(suggestionsRef.current);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm, searchOpen]);

  const handleToggleSearch = () => {
    closeMobileMenu();
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => searchInputRef.current?.focus(), 40);
      } else {
        closeDropdownMenu(suggestionsRef.current);
      }
      return next;
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const term = searchTerm.trim();
    closeDropdownMenu(suggestionsRef.current);
    setSearchOpen(false);
    navigate(term ? `/catalogo?q=${encodeURIComponent(term)}` : '/catalogo');
  };

  return (
    <>
      <div className={dutyBarActive ? 'announcement-bar announcement-bar--duty' : 'announcement-bar'}>
        {dutyBarActive ? dutyMessage.text : announcementText}
      </div>

      <header id="header-slot">
        <div className="site-header">
          <div className="container header-inner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                isIconOnly
                className="icon-btn mobile-menu-toggle"
                aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu'}
                aria-expanded={mobileNavOpen}
                aria-controls="mobile-nav-panel"
                onPress={() => {
                  setSearchOpen(false);
                  setMobileNavOpen((prev) => !prev);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
                  {mobileNavOpen ? (
                    <>
                      <path d="m6 6 12 12M18 6 6 18" />
                    </>
                  ) : (
                    <>
                      <path d="M4 7h16M4 12h16M4 17h16" />
                    </>
                  )}
                </svg>
              </Button>
              <a href="/" className="brand-wordmark" aria-label={`${brand.name} — página inicial`}>
                <span className="brand-wordmark-prefix">{brand.name.replace(brand.shortName, '').trim()}</span>{' '}
                <span className="brand-wordmark-name">{brand.shortName}</span>
              </a>
            </div>

            {brand.nav?.length ? (
              <nav className="header-nav" aria-label="Navegação principal">
                {brand.nav
                  .filter((item) => item.href !== '/enviar-receita')
                  .map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      aria-current={currentPath === item.href ? 'page' : undefined}
                    >
                      {item.label}
                    </a>
                  ))}
                <Dropdown>
                  <Dropdown.Trigger className="nav-dropdown-trigger">
                    Categorias <span aria-hidden="true" style={{ fontSize: '0.6rem' }}>▾</span>
                  </Dropdown.Trigger>
                  <Dropdown.Popover className="categories-popover">
                    <Dropdown.Menu onAction={(key) => navigate(String(key))}>
                      {categoryLinks.map((cat) => (
                        <Dropdown.Item key={cat.href} id={cat.href} textValue={cat.label}>
                          {cat.label}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown>
                <a
                  href="/enviar-receita"
                  aria-current={currentPath === '/enviar-receita' ? 'page' : undefined}
                  className="header-rx-link"
                >
                  <IconRx />
                  Enviar Receita
                </a>
              </nav>
            ) : (
            <nav className="header-nav" aria-label="Navegação principal">
              <a
                href={NAV_LINKS[0].href}
                aria-current={currentPath === NAV_LINKS[0].href ? 'page' : undefined}
              >
                {NAV_LINKS[0].label}
              </a>
              <a
                href={NAV_LINKS[1].href}
                aria-current={currentPath === NAV_LINKS[1].href ? 'page' : undefined}
              >
                {NAV_LINKS[1].label}
              </a>
              <a
                href={NAV_LINKS[2].href}
                aria-current={currentPath === NAV_LINKS[2].href ? 'page' : undefined}
              >
                {NAV_LINKS[2].label}
              </a>

              <Dropdown>
                <Dropdown.Trigger className="nav-dropdown-trigger">
                  Categorias <span aria-hidden="true" style={{ fontSize: '0.6rem' }}>▾</span>
                </Dropdown.Trigger>
                <Dropdown.Popover>
                  <Dropdown.Menu onAction={(key) => navigate(String(key))}>
                    {CATEGORY_MENU_LINKS.map((cat) => (
                      <Dropdown.Item key={cat.href} id={cat.href} textValue={cat.label}>
                        {cat.label}
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>

              <a
                href={NAV_LINKS[3].href}
                aria-current={currentPath === NAV_LINKS[3].href ? 'page' : undefined}
                className="header-nav-secondary"
              >
                {NAV_LINKS[3].label}
              </a>
              <a
                href={NAV_LINKS[4].href}
                aria-current={currentPath === NAV_LINKS[4].href ? 'page' : undefined}
                className="header-rx-link"
              >
                <IconRx />
                {NAV_LINKS[4].label}
              </a>
            </nav>
            )}

            <div className="header-actions">
              <a
                href="/perfil"
                className="btn btn-ghost header-profile-link"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.6rem', whiteSpace: 'nowrap' }}
                aria-label="Perfil e Tema"
              >
                Perfil
              </a>
              <ThemeToggleButton id="theme-toggle-header" variant="header" />

              <Button
                type="button"
                variant="ghost"
                size="sm"
                isIconOnly
                id="toggle-search-btn"
                className="icon-btn"
                aria-label="Buscar fórmulas e produtos"
                aria-expanded={searchOpen}
                aria-controls="header-search-wrap"
                onPress={handleToggleSearch}
              >
                <IconSearch />
              </Button>

              <a href="/rastrear" className="icon-btn" aria-label="Rastrear pedido" title="Rastrear pedido">
                <IconTrack />
              </a>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                isIconOnly
                id="open-cart-btn"
                className="icon-btn relative"
                aria-label="Abrir sacola de compras"
                onPress={() => onOpenCart?.()}
              >
                <IconBag />
                <span
                  className="t-badge"
                  id="header-cart-badge-wrap"
                  data-open={cartCount > 0 ? 'true' : 'false'}
                >
                  <span className="t-badge-dot">
                    <span className="cart-badge tabular-nums" id="header-cart-badge">
                      <NumberPopIn value={cartCount} />
                    </span>
                  </span>
                </span>
              </Button>
            </div>
          </div>

          {mobileNavOpen && isVivi ? (
            <nav id="mobile-nav-panel" className="mobile-nav-panel vivi-mobile-menu" aria-label="Menu principal">
              <div className="vivi-mobile-menu__shortcuts">
                <a href="/catalogo" onClick={closeMobileMenu}>
                  <span className="vivi-mobile-menu__icon"><IconBag /></span>
                  Catálogo
                </a>
                <a href="/enviar-receita" onClick={closeMobileMenu}>
                  <span className="vivi-mobile-menu__icon"><IconRx /></span>
                  Enviar receita
                </a>
              </div>

              {catalogCategories.length > 0 && (
                <details className="vivi-mobile-menu__categories">
                  <summary>
                    Categorias
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </summary>
                  <ul>
                    {viviCategoryLinks.map(({ label, href }) => (
                        <li key={href}>
                          <a href={href} aria-current={currentPath === href ? 'page' : undefined} onClick={closeMobileMenu}>
                            {label}
                          </a>
                        </li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="vivi-mobile-menu__links">
                <a href="/rastrear" onClick={closeMobileMenu}>Rastrear pedido</a>
                <a href="/perfil" onClick={closeMobileMenu}>Minha conta</a>
                <a href="/blog" onClick={closeMobileMenu}>Dicas</a>
                <a href="/sobre" onClick={closeMobileMenu}>Sobre a farmácia</a>
                <a href="/contato" onClick={closeMobileMenu}>Contato</a>
                <a href="/trocas" onClick={closeMobileMenu}>Trocas e devoluções</a>
              </div>

              <div className="mobile-nav-appearance">
                <ThemeToggleButton id="theme-toggle-mobile" variant="panel" />
              </div>
            </nav>
          ) : mobileNavOpen ? (
            <nav id="mobile-nav-panel" className="mobile-nav-panel" aria-label="Menu principal">
              <div className="mobile-nav-appearance">
                <ThemeToggleButton id="theme-toggle-mobile" variant="panel" />
              </div>

              <div className="mobile-nav-links">
                {(brand.nav || NAV_LINKS).map((item) => (
                  <a key={item.href} href={item.href} onClick={() => setMobileNavOpen(false)}>
                    {item.label}
                  </a>
                ))}
              </div>

              <details className="mobile-nav-details">
                <summary>
                  Categorias
                  <span aria-hidden="true">▾</span>
                </summary>
                <div className="mobile-nav-details__body">
                  {categoryLinks.map((cat) => (
                    <a key={cat.href} className="mobile-nav-sub-link" href={cat.href} onClick={() => setMobileNavOpen(false)}>
                      {cat.label}
                    </a>
                  ))}
                </div>
              </details>

              <details className="mobile-nav-details">
                <summary>
                  Ajuda e conta
                  <span aria-hidden="true">▾</span>
                </summary>
                <div className="mobile-nav-details__body">
                  <a className="mobile-nav-sub-link" href="/enviar-receita" onClick={() => setMobileNavOpen(false)}>
                    Enviar receita para orçamento
                  </a>
                  <a className="mobile-nav-sub-link" href="/rastrear" onClick={() => setMobileNavOpen(false)}>
                    Rastrear pedido
                  </a>
                  <a className="mobile-nav-sub-link" href="/trocas" onClick={() => setMobileNavOpen(false)}>
                    Trocas e devoluções
                  </a>
                  <a className="mobile-nav-sub-link" href="/perfil" onClick={() => setMobileNavOpen(false)}>
                    Perfil e tema
                  </a>
                </div>
              </details>
            </nav>
          ) : null}

          <div id="header-search-wrap" className="header-search-wrap" hidden={!searchOpen}>
            <div className="container">
              <form className="search-form" id="header-search-form" role="search" onSubmit={handleSearchSubmit}>
                <SearchField
                  name="q"
                  value={searchTerm}
                  onChange={(value) => {
                    setSearchTerm(value);
                    setSuggestions({ loaded: false, items: [], term: '' });
                    closeDropdownMenu(suggestionsRef.current);
                  }}
                  fullWidth
                  aria-label="Buscar fórmulas, dermocosméticos e vitaminas"
                >
                  <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input
                      ref={searchInputRef}
                      id="header-search-input"
                      placeholder="Buscar produtos e fórmulas"
                      autoComplete="off"
                    />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
                <button className="store-search-go" type="submit">Buscar</button>

                <div
                  ref={suggestionsRef}
                  id="search-suggestions"
                  className="search-suggestions t-dropdown"
                  data-origin="top-center"
                  aria-hidden={!suggestions.loaded}
                  hidden={!suggestions.loaded}
                >
                  {suggestions.loaded && suggestions.items.length === 0 ? (
                    <div style={{ padding: '0.85rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      Nenhum produto encontrado para &quot;{suggestions.term}&quot;.
                    </div>
                  ) : null}

                  {suggestions.items.map((item) => (
                    <a key={item.id} className="search-suggestion-item" href={`/produto/${encodeURIComponent(item.slug)}`}>
                      <img src={item.thumb_url} alt={item.name} width="44" height="56" loading="lazy" />
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '0.86rem' }}>{item.name}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          {item.category_name}
                          {item.has_unai_ready ? ` · ${item.is_manipulated ? 'Manipulado' : 'Disponível'} em ${brand.address.city}` : ''}
                        </div>
                      </div>
                      <strong className="tabular-nums" style={{ fontSize: '0.84rem' }}>
                        {formatBRL(item.min_price_cents)}
                      </strong>
                    </a>
                  ))}
                </div>
              </form>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
