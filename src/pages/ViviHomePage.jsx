import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { cartStore } from '../store/cart.js';
import { navigate } from '../router.js';
import { formatBRL, showToast } from '../utils/format.js';
import { ProductCard } from '../components/ProductCard.jsx';
import { FormulaMagistral } from '../components/FormulaMagistral.jsx';
import { AnimatedAccordion } from '../components/AnimatedAccordion.jsx';
import { MutedVideo } from '../components/MutedVideo.jsx';
import { PromoBanner } from '../components/PromoBanner.jsx';
import { Link } from '../components/Link.jsx';
import { ViviShowcase3D } from '../components/vivi3d/ViviShowcase3D.jsx';
import { brand, brandHelpers } from '../config/brand.js';

const IconCheck = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 13 4 4L19 7" />
  </svg>
);

const IconArrow = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
    <path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconFlask = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3" />
    <path d="M7.5 15h9" />
  </svg>
);

const IconHeart = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
  </svg>
);

const IconUsers = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 20c0-3.3 2.5-5.6 5.5-5.6s5.5 2.3 5.5 5.6" />
    <path d="M16 5.2a3.2 3.2 0 0 1 0 6.2M18 14.6c2 .6 3.5 2.5 3.5 5.4" />
  </svg>
);

const IconDoc = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M14 3v5h5M9 12h6M9 16h4" />
  </svg>
);

const IconBag = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 8h12l1 12H5L6 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
);

const IconBox = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3Z" />
    <path d="M4 7.2 12 11.5l8-4.3M12 11.5V21" />
  </svg>
);

const IconBook = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z" />
    <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />
  </svg>
);

const IconLeaf = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z" />
    <path d="M5 19c3-4 6-6 10-7" />
  </svg>
);

const QUICK_LINKS = [
  { href: '/enviar-receita', label: 'Enviar receita', text: 'Orçamento pelo WhatsApp', icon: <IconDoc />, tone: 'coral' },
  { href: '/catalogo', label: 'Ver catálogo', text: 'Fórmulas e suplementos', icon: <IconBag />, tone: 'green' },
  { href: '/rastrear', label: 'Acompanhar pedido', text: 'Veja em que etapa está', icon: <IconBox />, tone: 'dark' },
  { href: '/blog', label: 'Universo', text: 'Informação que cuida', icon: <IconBook />, tone: 'sand' },
];

function Reveal({ children, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      el.classList.add('is-visible');
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          el.classList.add('is-visible');
          observer.disconnect();
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`vivi-reveal ${className}`.trim()}>
      {children}
    </div>
  );
}

const VIVI_FAQ = [
  {
    id: 'vivi-faq-receita',
    title: 'Preciso de receita para comprar?',
    content:
      'Fórmulas manipuladas exigem prescrição. Suplementos e dermocosméticos de pronta entrega podem ser comprados direto pelo site, sem receita.',
  },
  {
    id: 'vivi-faq-orcamento',
    title: 'Como funciona o orçamento da receita?',
    content:
      'Você envia a receita pelo site ou WhatsApp. A farmacêutica confere a prescrição, calcula o valor e responde em até 1 dia útil. Você só paga depois de aprovar.',
  },
  {
    id: 'vivi-faq-entrega',
    title: `Vocês entregam em ${brand.address.city}?`,
    content:
      `Sim. A retirada é na farmácia e a entrega é feita por motoboy em ${brand.address.city}. Para outras cidades, fale com a equipe pelo WhatsApp.`,
  },
  {
    id: 'vivi-faq-pagamento',
    title: 'Quais formas de pagamento vocês aceitam?',
    content:
      'Pix, cartão de crédito, débito e pagamento combinado no WhatsApp. Nada é cobrado antes da sua aprovação.',
  },
];

export function ViviHomePage({ onOpenCart }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getHome((fresh) => {
        if (!cancelled) setData(fresh);
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const settings = data?.settings || {};
  const categories = (data?.categories || []).filter((category) => category.active !== false);
  const bestsellers = data?.sections?.bestsellers || [];
  const showcaseAll = useMemo(() => {
    const lists = [
      data?.sections?.bestsellers,
      data?.sections?.featured,
      data?.sections?.launches,
      data?.sections?.unaiReady,
      data?.sections?.formulas,
      data?.sections?.supplements,
    ];
    const seen = new Set();
    const merged = [];
    const all = [];
    lists.forEach((list) => {
      (list || []).forEach((product) => {
        if (!product) return;
        all.push(product);
      });
    });
    // Shake Morosil é o carro-chefe citado no perfil; prioriza no hero e na vitrine.
    const flagship = all.find((product) => product.slug === 'shake-morosil');
    if (flagship) {
      seen.add(flagship.id);
      merged.push(flagship);
    }
    all.forEach((product) => {
      if (seen.has(product.id)) return;
      seen.add(product.id);
      merged.push(product);
    });
    return merged;
  }, [data]);
  const showcase = useMemo(() => showcaseAll.slice(0, 8), [showcaseAll]);
  const pixBps = Number(settings.pix_discount_bps ?? 0);
  const maxNoInterest = Math.min(3, Number(settings.max_installments ?? 3));
  const heroMedia = brand.copy.heroMedia || {};
  const processVideo = brand.copy.processVideo;
  const heroProduct = showcase[0] || null;
  const heroProductLink = heroProduct
    ? `/produto/${encodeURIComponent(heroProduct.slug)}`
    : '/produto/morosil';
  // A capa mostra a Vivi com o shake; no catálogo, a foto é só do produto.
  const heroProductImage =
    (heroProduct?.slug !== 'shake-morosil' && heroProduct?.images?.[0]?.url_full) ||
    '/assets/products/shake-morosil-full.webp';
  const heroProductName = heroProduct?.name || 'Morosil';
  const heroProductPrice = heroProduct ? formatBRL(heroProduct.min_price_cents) : 'R$ 119,90';
  const whatsappHref = brandHelpers.whatsappLink(
    'Olá! Vim pelo site da Vivi Naturalis e gostaria de falar com a equipe.'
  );

  const quickAddToCart = (product, variant) => {
    if (!product || !variant) return;
    cartStore.addItem({
      variant_id: variant.id,
      product_id: product.id,
      category_id: product.category_id,
      category_slug: product.category_slug,
      slug: product.slug,
      sku: variant.sku,
      name: product.name,
      color_name: variant.color_name,
      color_hex: variant.color_hex,
      size: variant.size,
      product_kind: product.product_kind,
      prescription_required: Boolean(product.prescription_required),
      manipulation_days: Number(product.manipulation_days || 0),
      stock_mode: variant.stock_mode,
      stock_qty: variant.stock_qty,
      price_cents: variant.price_cents,
      lead_time_min_days: variant.lead_time_min_days,
      lead_time_max_days: variant.lead_time_max_days,
      thumb_url: product.images?.[0]?.url_thumb || '',
    });
    showToast('Produto adicionado à sacola!', { variant: 'success' });
    onOpenCart?.();
  };

  return (
    <div className="vivi-home">
      {/* HERO */}
      <section className="vivi-hero" aria-labelledby="vivi-hero-title">
        <div className="container vivi-hero__inner">
          <div className="vivi-hero__copy">
            <span className="vivi-kicker">{brand.copy.kicker}</span>
            <h1 className="vivi-title" id="vivi-hero-title">
              {brand.copy.heroTitle.lead}
              <em>{brand.copy.heroTitle.emphasis}</em>
            </h1>
            <p className="vivi-intro">
              Compre suplementos de pronta entrega ou envie sua receita. A equipe farmacêutica
              confere, monta o orçamento e responde no WhatsApp em até 1 dia útil — você só paga
              depois de aprovar.
            </p>
            <div className="vivi-hero__social">
              <span className="vivi-hero__social-heart" aria-hidden="true">
                <IconHeart />
              </span>
              <span>
                <strong>{brand.instagramFollowers}</strong> pessoas acompanham a Vivi no Instagram
              </span>
            </div>
            <div className="vivi-actions">
              <Button
                variant="primary"
                size="lg"
                className="font-semibold"
                onPress={() => navigate('/catalogo')}
              >
                Comprar agora
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold"
                onPress={() => navigate('/enviar-receita')}
              >
                Enviar receita
              </Button>
              <a className="vivi-wa" href={whatsappHref} target="_blank" rel="noopener noreferrer">
                Falar no WhatsApp
              </a>
            </div>
            <ul className="vivi-proof" aria-label="Diferenciais da Vivi Naturalis">
              <li><IconCheck /> Manipulação própria</li>
              <li><IconCheck /> Orçamento em até 1 dia útil</li>
              <li><IconCheck /> Você só paga se aprovar</li>
            </ul>
          </div>

          <div className="vivi-hero__media">
            <div className="vivi-hero__frame vivi-hero__frame--product">
              {brand.copy.showcase3d?.length ? (
                <ViviShowcase3D
                  items={brand.copy.showcase3d}
                  products={showcaseAll}
                  fallback={heroProductImage}
                  accent={brand.colors?.electric}
                />
              ) : (
                <Link href={heroProductLink} className="vivi-hero__product-link">
                  <img
                    src={heroProductImage}
                    alt={heroProductName}
                    width="720"
                    height="900"
                    fetchPriority="high"
                  />
                  <span className="vivi-hero__product-badge">Mais vendido</span>
                  <span className="vivi-hero__product-card">
                    <strong>{heroProductName}</strong>
                    <span>{heroProductPrice}</span>
                    <em>Ver produto</em>
                  </span>
                </Link>
              )}
            </div>
            <p className="vivi-hero__caption">Manipulação própria em Unaí-MG</p>
          </div>
        </div>
      </section>

      {/* Anúncio de produto em destaque (brand.copy.promo) */}
      <PromoBanner promos={brand.copy.promos} promo={brand.copy.promo} />

      {/* CONFIANÇA */}
      <section className="vivi-trust" aria-label="Benefícios da Vivi Naturalis">
        <div className="container vivi-trust__grid">
          <div className="vivi-trust__item">
            <IconFlask />
            <div>
              <strong>Manipulação própria</strong>
              <span>Fórmulas preparadas na farmácia, com lote e validade.</span>
            </div>
          </div>
          <div className="vivi-trust__item">
            <IconHeart />
            <div>
              <strong>Conferência farmacêutica</strong>
              <span>Receita, dose e compatibilidade revisadas antes de manipular.</span>
            </div>
          </div>
          <div className="vivi-trust__item">
            <IconUsers />
            <div>
              <strong>Atendimento próximo</strong>
              <span>A equipe acompanha o pedido e responde pelo WhatsApp.</span>
            </div>
          </div>
          <div className="vivi-trust__item">
            <IconCheck />
            <div>
              <strong>Unaí-MG</strong>
              <span>Retirada na farmácia ou entrega na cidade.</span>
            </div>
          </div>
        </div>
      </section>

      {/* FAIXA DE MARCA */}
      <section className="vivi-marquee" aria-hidden="true">
        <div className="vivi-marquee__track">
          {[0, 1].map((copy) => (
            <span className="vivi-marquee__group" key={copy}>
              <span>Manipulação própria</span>
              <i aria-hidden="true">•</i>
              <span>Unaí-MG</span>
              <i aria-hidden="true">•</i>
              <span>Atendimento farmacêutico</span>
              <i aria-hidden="true">•</i>
              <span>Fórmulas personalizadas</span>
              <i aria-hidden="true">•</i>
              <span>Vivi Naturalis</span>
              <i aria-hidden="true">•</i>
            </span>
          ))}
        </div>
      </section>

      {/* ATALHOS DIRETOS */}
      <Reveal className="container vivi-quick">
        <div className="vivi-quick__head">
          <div>
            <span className="eyebrow">Direto ao ponto</span>
            <h2 className="section-title">Para onde você quer ir?</h2>
          </div>
          <a className="vivi-quick__wa" href={whatsappHref} target="_blank" rel="noopener noreferrer">
            Falar no WhatsApp <IconArrow />
          </a>
        </div>
        <div className="vivi-quick__grid">
          {QUICK_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className={`vivi-quick-card vivi-quick-card--${item.tone}`}>
              <span className="vivi-quick-card__icon">{item.icon}</span>
              <span className="vivi-quick-card__body">
                <strong>{item.label}</strong>
                <span>{item.text}</span>
              </span>
              <span className="vivi-quick-card__arrow" aria-hidden="true">
                <IconArrow />
              </span>
            </Link>
          ))}
        </div>
      </Reveal>

      {/* DIFERENCIAL */}
      <Reveal className="vivi-diff">
        <div className="container vivi-diff__inner">
          <div className="vivi-diff__media vivi-diff__media--products">
            <div className="vivi-diff__product vivi-diff__product--a">
              <img src="/assets/products/pill-food-turbinado-com-siliciumax.webp" alt="Pill Food em cápsulas" loading="lazy" />
            </div>
            <div className="vivi-diff__product vivi-diff__product--b">
              <img src="/assets/products/serum-pele-de-porcelana-ghk-cu.webp" alt="Sérum Pele de Porcelana GHK-Cu" loading="lazy" />
            </div>
            <div className="vivi-diff__product vivi-diff__product--c">
              <img src="/assets/products/sabonete-liquido-camomila-e-babosa.webp" alt="Sabonete líquido de camomila e babosa" loading="lazy" />
            </div>
            <span className="vivi-diff__badge">Manipulação própria</span>
          </div>
          <div className="vivi-diff__copy">
            <span className="eyebrow">Cuidado farmacêutico</span>
            <h2>Fórmulas feitas para você.</h2>
            <p>
              Cada receita passa por conferência farmacêutica, escolha de ativos e manipulação
              própria. O acompanhamento continua no WhatsApp, do orçamento à entrega.
            </p>
            <ul className="vivi-diff__list">
              <li>
                <IconHeart />
                <span>
                  <strong>Fórmulas personalizadas</strong>
                  Dose e forma ajustadas à sua prescrição.
                </span>
              </li>
              <li>
                <IconLeaf />
                <span>
                  <strong>Manipulação própria</strong>
                  Preparo com lote, validade e controle de qualidade.
                </span>
              </li>
              <li>
                <IconUsers />
                <span>
                  <strong>Projeto Viver de Melhor Idade</strong>
                  Cuidado especial para a melhor idade.
                </span>
              </li>
            </ul>
            <Button variant="outline" onPress={() => navigate('/sobre')}>
              Conhecer a farmácia
            </Button>
          </div>
        </div>
      </Reveal>

      {/* FÓRMULA MAGISTRAL INTERATIVA */}
      <Reveal className="formula-band">
        <div className="container formula-band__inner">
          <div className="formula-band__copy">
            <span className="eyebrow">Fórmula magistral</span>
            <h2>Do seu jeito, na dose certa.</h2>
            <p>
              Escolha a forma farmacêutica e veja a fórmula se adaptar. A dose final é sempre
              confirmada pela farmacêutica antes da manipulação.
            </p>
            <ul className="formula-band__list">
              <li><IconCheck /> Cápsula, creme ou gel</li>
              <li><IconCheck /> Dose personalizada</li>
              <li><IconCheck /> Conferência farmacêutica</li>
            </ul>
            <Button variant="outline" onPress={() => navigate('/enviar-receita')}>
              Enviar minha receita
            </Button>
          </div>
          <FormulaMagistral />
        </div>
      </Reveal>

      {/* CATEGORIAS */}
      <Reveal className="container vivi-categories">
        <div className="section-head">
          <div>
            <span className="eyebrow">Comece por aqui</span>
            <h2 className="section-title" style={{ marginTop: '0.45rem' }}>
              O que você quer cuidar?
            </h2>
          </div>
          <Link href="/catalogo" className="section-link">
            Ver catálogo completo
          </Link>
        </div>
        <div className="vivi-cat-grid">
          {categories.slice(0, 8).map((category, index) => (
            <Link key={category.id} href={`/categoria/${category.slug}`} className={`vivi-cat vivi-cat--${index % 4}`}>
              <span className="vivi-cat__icon">
                {index === 0 ? <IconLeaf /> : index === 1 ? <IconHeart /> : index === 2 ? <IconFlask /> : <IconBag />}
              </span>
              <strong>{category.name}</strong>
              <span>Ver fórmulas</span>
            </Link>
          ))}
        </div>
      </Reveal>

      {/* MAIS PEDIDOS */}
      <Reveal className="container vivi-products">
        <div className="section-head">
          <div>
            <span className="eyebrow">Seleção da casa</span>
            <h2 className="section-title" style={{ marginTop: '0.45rem' }}>
              Mais pedidos
            </h2>
          </div>
          <Link href="/catalogo" className="section-link">
            Ver catálogo
          </Link>
        </div>
        {showcase.length ? (
          <div className="product-grid product-grid--rail">
            {showcase.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                pixDiscountBps={pixBps}
                maxNoInterest={maxNoInterest}
                onQuickAdd={quickAddToCart}
              />
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>Carregando produtos…</p>
        )}
        <div className="vivi-products__more">
          <Button variant="outline" size="lg" onPress={() => navigate('/catalogo')}>
            Ver todos os produtos
          </Button>
        </div>
      </Reveal>

      {/* ATENDIMENTO DA VIVI — vídeo em ponto estratégico de confiança */}
      <Reveal className="container vivi-owner">
        <div className="vivi-owner__inner">
          <div className="vivi-owner__media">
            {processVideo ? (
              <MutedVideo
                src={processVideo.src}
                poster={processVideo.poster}
                frameClassName="vivi-owner__video"
                preload="metadata"
                autoPlay
                loop
                controls
                soundToggle={false}
                ariaLabel={processVideo.label}
              />
            ) : (
              <MutedVideo
                src={heroMedia.video}
                poster={heroMedia.poster || heroMedia.image}
                frameClassName="vivi-owner__video"
                preload="none"
                controls
                soundToggle={false}
                ariaLabel="Vivi, representante da Vivi Naturalis"
              />
            )}
            <span className="vivi-owner__badge">{processVideo?.badge || 'Atendimento da Vivi'}</span>
          </div>
          <div className="vivi-owner__copy">
            <span className="eyebrow">{processVideo?.eyebrow || 'Quem cuida da sua fórmula'}</span>
            <h2>{processVideo?.title || 'Atendimento de verdade, do orçamento à entrega.'}</h2>
            <p>
              {processVideo?.text ||
                'A equipe de farmacêuticas da Vivi acompanha cada etapa, do primeiro contato à entrega. É esse cuidado que faz a diferença na sua fórmula — e o motivo para comprar com a gente.'}
            </p>
            <p className="vivi-owner__social">
              <strong>{brand.instagramFollowers}</strong> pessoas acompanham a Vivi no Instagram.
            </p>
            <ul className="vivi-owner__list">
              <li><IconCheck /> Conversa direta pelo WhatsApp</li>
              <li><IconCheck /> Conferência farmacêutica antes de manipular</li>
              <li><IconCheck /> Retirada na farmácia ou entrega em Unaí</li>
            </ul>
            <div className="vivi-owner__actions">
              <Button variant="primary" onPress={() => navigate('/enviar-receita')}>
                Enviar minha receita
              </Button>
              <Button variant="outline" onPress={() => navigate('/sobre#videos')}>
                Ver mais vídeos
              </Button>
            </div>
          </div>
        </div>
      </Reveal>

      {/* RECEITA */}
      <Reveal className="container vivi-rx">
        <div className="vivi-rx__card">
          <div className="vivi-rx__grid">
            <div>
              <span className="eyebrow" style={{ color: '#f3b3a8' }}>Receita &amp; orçamento</span>
              <h2>Tem uma receita? A gente cuida.</h2>
              <p>
                Fotografe ou envie o PDF. A equipe confere, calcula o valor e responde pelo WhatsApp.
                Você só decide depois de aprovar.
              </p>
              <div className="vivi-rx__actions">
                <Button variant="primary" onPress={() => navigate('/enviar-receita')}>
                  Enviar minha receita
                </Button>
                <a className="btn btn-outline" href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  Falar no WhatsApp
                </a>
              </div>
            </div>
            <div className="vivi-rx__steps">
              <div className="vivi-rx__step">
                <b>1</b>
                <div>
                  <strong>Envie a receita</strong>
                  <span>Foto nítida ou PDF, com seu nome e contato.</span>
                </div>
              </div>
              <div className="vivi-rx__step">
                <b>2</b>
                <div>
                  <strong>Receba o orçamento</strong>
                  <span>Valor, prazo e opções de retirada ou entrega.</span>
                </div>
              </div>
              <div className="vivi-rx__step">
                <b>3</b>
                <div>
                  <strong>Aprove e receba</strong>
                  <span>Pagamento combinado e acompanhamento pelo WhatsApp.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* FAQ */}
      <Reveal className="container vivi-faq">
        <div className="section-head">
          <div>
            <span className="eyebrow">Dúvidas</span>
            <h2 className="section-title" style={{ marginTop: '0.45rem' }}>
              Antes de comprar
            </h2>
            <p>Receita, pagamento e entrega em Unaí.</p>
          </div>
          <Link href="/termos" className="section-link">
            Ver termos
          </Link>
        </div>
        <AnimatedAccordion
          className="vivi-faq__accordion"
          triggerClassName="vivi-faq__trigger"
          allowsMultipleExpanded
          items={VIVI_FAQ.map((item) => ({
            id: item.id,
            title: item.title,
            content: (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                {item.content}
              </p>
            ),
          }))}
        />
      </Reveal>
    </div>
  );
}
