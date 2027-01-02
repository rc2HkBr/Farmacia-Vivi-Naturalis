import '@fontsource-variable/archivo/wdth.css';
import React, { Suspense, addTransitionType, lazy, startTransition, useEffect, useState } from 'react';
import { Button } from '@heroui/react';
import { apiClient } from './api/client.js';
import { bindSpaLinks, navigate } from './router.js';
import { cartStore } from './store/cart.js';
import { applySeo } from './utils/seo.js';
import { StoreHeader } from './components/StoreHeader.jsx';
import { StoreFooter } from './components/StoreFooter.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { PageTransition } from './components/PageTransition.jsx';
import { WhatsAppSupportWidget } from './components/WhatsAppSupportWidget.jsx';
import { NumberPopIn } from './components/NumberPopIn.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { MatrixLoader } from './components/PageLoaders.jsx';
import { brand } from './config/brand.js';
import { BLOG_POSTS } from './data/viviContent.js';

// A home vem no pacote inicial; as outras páginas só carregam quando o cliente abre.
// Assim o visualizador 3D (Three.js) e o checkout não pesam no primeiro acesso.
const lazyPage = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const CategoryPage = lazyPage(() => import('./pages/CategoryPage.jsx'), 'CategoryPage');
const ProductPage = lazyPage(() => import('./pages/ProductPage.jsx'), 'ProductPage');
const CheckoutPage = lazyPage(() => import('./pages/CheckoutPage.jsx'), 'CheckoutPage');
const TrackPage = lazyPage(() => import('./pages/TrackPage.jsx'), 'TrackPage');
const ReturnsPage = lazyPage(() => import('./pages/ReturnsPage.jsx'), 'ReturnsPage');
const LegalPage = lazyPage(() => import('./pages/LegalPage.jsx'), 'LegalPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage.jsx'), 'ProfilePage');
const PrescriptionPage = lazyPage(() => import('./pages/PrescriptionPage.jsx'), 'PrescriptionPage');
const ContactPage = lazyPage(() => import('./pages/ContactPage.jsx'), 'ContactPage');
const AboutPage = lazyPage(() => import('./pages/AboutPage.jsx'), 'AboutPage');
const ViviAboutPage = lazyPage(() => import('./pages/ViviAboutPage.jsx'), 'ViviAboutPage');
const ViviHomePage = lazyPage(() => import('./pages/ViviHomePage.jsx'), 'ViviHomePage');
const ViviBlogPage = lazyPage(() => import('./pages/ViviBlogPage.jsx'), 'ViviBlogPage');
const DesignSystemPage = lazyPage(() => import('./pages/DesignSystemPage.jsx'), 'DesignSystemPage');

function PageFallback() {
  return (
    <section className="container" style={{ paddingBlock: '4rem', minHeight: '60vh' }}>
      <MatrixLoader label="Carregando…" />
    </section>
  );
}
import { applyPalette, applyTheme } from './utils/theme.js';

function readLocationState() {
  // a antiga Vivi TV virou a parte de vídeos da página Sobre
  if (brand.slug === 'vivinaturalis' && /^\/tv\/?$/.test(window.location.pathname)) {
    window.history.replaceState({}, '', '/sobre#videos');
  }
  return {
    pathname: window.location.pathname,
    search: window.location.search,
    fullPath: `${window.location.pathname}${window.location.search}`,
  };
}

const NAV_ICONS = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  catalog: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </>
  ),
  prescription: (
    <>
      <path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20z" />
      <path d="M14 3.5V8h4M9 12h6M9 16h4" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.6-3.6 3.4-5.4 7-5.4s6.4 1.8 7 5.4" />
    </>
  ),
};

function BottomNavItem({ icon, label, active = false, badge = 0, ...props }) {
  return (
    <button
      type="button"
      className={`mobile-bottom-item${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      {...props}
    >
      <span className="mobile-bottom-item__icon">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {NAV_ICONS[icon]}
        </svg>
        {badge > 0 ? <span className="mobile-bottom-item__badge">{badge > 99 ? '99+' : badge}</span> : null}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function App() {
  const [loc, setLoc] = useState(readLocationState);
  const [settings, setSettings] = useState({});
  const [catalogCategories, setCatalogCategories] = useState([]);
  const [cartCount, setCartCount] = useState(() => cartStore.getTotalQuantity());
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    bindSpaLinks(document);
    const applyRoute = (transitionTypes = []) => {
      startTransition(() => {
        if (typeof addTransitionType === 'function') {
          for (const type of transitionTypes) {
            if (type) addTransitionType(type);
          }
        }
        setLoc(readLocationState());
      });
    };
    const onPopState = () => applyRoute(['nav-back']);
    const onRoute = (event) => {
      const types = Array.isArray(event?.detail?.transitionTypes)
        ? event.detail.transitionTypes
        : [];
      applyRoute(types);
    };
    const onCart = () => setCartCount(cartStore.getTotalQuantity());

    window.addEventListener('popstate', onPopState);
    window.addEventListener('store:routechange', onRoute);
    window.addEventListener('store:cartchange', onCart);

    const applyHome = (home) => {
      setSettings(home.settings || {});
      setCatalogCategories(home.categories || []);
    };
    apiClient.getHome(applyHome).then(applyHome).catch(() => {});

    apiClient
      .getProfile()
      .then((res) => {
        if (res.authenticated && res.profile) {
          const prefTheme = res.profile.preferred_theme;
          if (prefTheme === 'dark' || prefTheme === 'light') {
            applyTheme(prefTheme, { persist: true });
          }
          if (res.profile.preferred_palette) {
            applyPalette(res.profile.preferred_palette, { persist: true });
          }
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('store:routechange', onRoute);
      window.removeEventListener('store:cartchange', onCart);
    };
  }, []);

  const { pathname, fullPath } = loc;

  useEffect(() => {
    document.body.classList.toggle('is-product-page', pathname.startsWith('/produto/'));
    return () => document.body.classList.remove('is-product-page');
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/' || pathname === '') {
      applySeo({ settings });
    } else if (pathname === '/catalogo') {
      applySeo({ title: `Catálogo de Fórmulas — ${brand.name}`, settings });
    } else if (pathname === '/enviar-receita') {
      applySeo({ title: `Enviar Receita para Orçamento — ${brand.name}`, settings });
    } else if (pathname.startsWith('/blog') && brand.slug === 'vivinaturalis') {
      const slug = pathname.replace('/blog/', '').replace('/blog', '');
      const article = slug ? BLOG_POSTS.find((item) => item.slug === slug) : null;
      applySeo({
        title: article ? `${article.title} — ${brand.name}` : `Dicas da farmácia — ${brand.name}`,
        description: article?.excerpt ||
          'Conteúdo editorial sobre manipulação, saúde, beleza e os bastidores da Vivi Naturalis.',
        settings,
      });
    } else if (pathname === '/contato' && brand.slug === 'vivinaturalis') {
      applySeo({ title: `Contato — ${brand.name}`, description: 'Endereço e canais de atendimento da Vivi Naturalis em Unaí.', settings });
    } else if (pathname === '/sobre') {
      applySeo({
        title: `Sobre nós — ${brand.name}`,
        description: brand.copy.metaDescription,
        settings,
      });
    } else if (pathname === '/receita') {
      applySeo({ title: `Acompanhar Receita — ${brand.name}`, settings });
    } else if (pathname === '/perfil') {
      applySeo({ title: `Perfil & Tema do Site — ${brand.name}`, settings });
    } else if (pathname.startsWith('/categoria/')) {
      const slug = decodeURIComponent(pathname.replace('/categoria/', '').split('/')[0]);
      const slugLabel = slug.replace(/-/g, ' ');
      const prettySlug = slugLabel.charAt(0).toUpperCase() + slugLabel.slice(1);
      applySeo({ title: `${prettySlug} — ${brand.name}`, settings });
    } else if (pathname === '/checkout') {
      applySeo({ title: `Finalizar Compra — ${brand.name}`, settings });
    } else if (pathname === '/rastrear') {
      applySeo({ title: `Rastrear Pedido — ${brand.name}`, settings });
    } else if (pathname === '/trocas') {
      applySeo({ title: `Solicitar Troca ou Devolução — ${brand.name}`, settings });
    } else if (
      pathname === '/privacidade' ||
      pathname === '/termos' ||
      pathname === '/politica-de-trocas'
    ) {
      applySeo({ title: `Informações Legais — ${brand.name}`, settings });
    }
  }, [pathname, settings]);

  const handleProductLoaded = (p) => {
    applySeo({
      title: `${p.name} — ${brand.name}`,
      description: p.description,
      image: p.images?.[0]?.url_card,
      product: p,
      settings,
    });
  };

  let pageNode = null;
  if (pathname === '/' || pathname === '') {
    pageNode =
      brand.slug === 'vivinaturalis' ? (
        <ViviHomePage onOpenCart={() => setCartOpen(true)} />
      ) : (
        <HomePage onOpenCart={() => setCartOpen(true)} />
      );
  } else if (pathname === '/blog' && brand.slug === 'vivinaturalis') {
    pageNode = <ViviBlogPage />;
  } else if (pathname.startsWith('/blog/') && brand.slug === 'vivinaturalis') {
    const slug = decodeURIComponent(pathname.replace('/blog/', '').split('/')[0]);
    pageNode = <ViviBlogPage slug={slug} />;
  } else if (pathname === '/catalogo' || pathname === '/moletons') {
    pageNode = (
      <CategoryPage currentUrl={fullPath} settings={settings} onOpenCart={() => setCartOpen(true)} />
    );
  } else if (pathname === '/design-system') {
    pageNode = <DesignSystemPage />;
  } else if (pathname === '/perfil') {
    pageNode = <ProfilePage />;
  } else if (pathname === '/contato' && brand.slug === 'vivinaturalis') {
    pageNode = <ContactPage settings={settings} />;
  } else if (pathname === '/sobre') {
    pageNode = brand.slug === 'vivinaturalis' ? <ViviAboutPage /> : <AboutPage />;
  } else if (pathname === '/enviar-receita' || pathname === '/receita') {
    pageNode = <PrescriptionPage defaultView={pathname === '/receita' ? 'track' : 'submit'} />;
  } else if (pathname.startsWith('/categoria/')) {
    const slug = decodeURIComponent(pathname.replace('/categoria/', '').split('/')[0]);
    pageNode = (
      <CategoryPage
        categorySlug={slug}
        currentUrl={fullPath}
        settings={settings}
        onOpenCart={() => setCartOpen(true)}
      />
    );
  } else if (pathname.startsWith('/produto/')) {
    const slug = decodeURIComponent(pathname.replace('/produto/', '').split('/')[0]);
    pageNode = (
      <ProductPage
        slug={slug}
        settings={settings}
        onOpenCart={() => setCartOpen(true)}
        onProductLoaded={handleProductLoaded}
      />
    );
  } else if (pathname === '/checkout') {
    pageNode = <CheckoutPage settings={settings} />;
  } else if (pathname === '/rastrear') {
    pageNode = <TrackPage />;
  } else if (pathname === '/trocas') {
    pageNode = <ReturnsPage />;
  } else if (
    pathname === '/privacidade' ||
    pathname === '/termos' ||
    pathname === '/politica-de-trocas'
  ) {
    pageNode = <LegalPage pageType={pathname.slice(1)} settings={settings} />;
  } else {
    pageNode = (
      <section className="container" style={{ paddingBlock: '4rem' }}>
        <h1 className="display-heading" style={{ fontSize: '2rem' }}>
          Página não encontrada
        </h1>
        <p style={{ color: 'var(--text-secondary)', margin: '0.75rem 0 1.5rem' }}>
          O endereço acessado não existe ou foi movido.
        </p>
        <Button
          type="button"
          variant="primary"
          onPress={() => navigate('/', { transitionTypes: ['nav-back'] })}
        >
          Voltar para a vitrine
        </Button>
      </section>
    );
  }

  return (
    <div
      id="app-shell"
      className={
        pathname === '/checkout'
          ? 'is-checkout-page'
          : pathname.startsWith('/produto/')
            ? 'is-product-page'
            : undefined
      }
    >
      <StoreHeader
        currentPath={fullPath}
        cartCount={cartCount}
        settings={settings}
        catalogCategories={catalogCategories}
        onOpenCart={() => setCartOpen(true)}
      />
      <main id="app-main" tabIndex={-1}>
        <PageTransition pageKey={pathname}>
          <Suspense fallback={<PageFallback />}>{pageNode}</Suspense>
        </PageTransition>
      </main>
      <StoreFooter settings={settings} catalogCategories={catalogCategories} />
      <CartDrawer isOpen={cartOpen} onOpenChange={setCartOpen} settings={settings} />
      <button
        type="button"
        id="floating-cart-fab"
        className={`floating-circle-fab floating-cart-fab ${pathname.startsWith('/checkout') ? 'is-checkout' : ''}`}
        aria-label={`Abrir sacola (${cartCount} itens)`}
        title={`Sacola (${cartCount})`}
        onClick={() => setCartOpen(true)}
      >
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M6 8h12l1 12H5L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
        {cartCount > 0 ? (
          <span className="floating-cart-count" aria-hidden="true">
            <NumberPopIn value={cartCount > 99 ? '99+' : cartCount} />
          </span>
        ) : null}
      </button>
      <WhatsAppSupportWidget settings={settings} currentPath={fullPath} />
      <nav className="mobile-bottom-nav" aria-label="Navegação rápida mobile">
        <BottomNavItem icon="home" label="Início" active={pathname === '/'} onClick={() => navigate('/')} />
        <BottomNavItem
          icon="catalog"
          label="Catálogo"
          active={pathname === '/catalogo' || pathname.startsWith('/categoria/')}
          onClick={() => navigate('/catalogo')}
        />
        <BottomNavItem
          icon="prescription"
          label="Receita"
          active={pathname === '/enviar-receita' || pathname === '/receita'}
          onClick={() => navigate('/enviar-receita')}
        />
        <BottomNavItem
          icon="bag"
          label="Sacola"
          badge={cartCount}
          aria-label={`Abrir sacola (${cartCount} itens)`}
          onClick={() => setCartOpen(true)}
        />
        <BottomNavItem
          icon="profile"
          label="Perfil"
          active={pathname === '/perfil'}
          onClick={() => navigate('/perfil')}
        />
      </nav>
    </div>
  );
}
