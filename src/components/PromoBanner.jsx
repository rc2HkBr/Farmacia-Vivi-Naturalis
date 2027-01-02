import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button, Link } from '@heroui/react';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle } from 'lucide-react';
import { Shine } from '@animate-ui/react/primitives/effects/shine';
import { navigate } from '../router.js';
import { brand, brandHelpers } from '../config/brand.js';
import { MutedVideo } from './MutedVideo.jsx';
import { openWhatsAppTriage } from './WhatsAppSupportWidget.jsx';

const DEFAULT_INTERVAL = 9000;

const copyVariants = {
  enter: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
  exit: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
};
const itemVariants = {
  initial: { opacity: 0, y: 18, filter: 'blur(6px)' },
  enter: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -10, filter: 'blur(4px)', transition: { duration: 0.2 } },
};
const mediaVariants = {
  initial: (dir) => ({ opacity: 0, x: dir * 60, rotate: dir * 6, scale: 0.94 }),
  enter: { opacity: 1, x: 0, rotate: 2.5, scale: 1, transition: { type: 'spring', stiffness: 140, damping: 18 } },
  exit: (dir) => ({ opacity: 0, x: dir * -60, rotate: dir * -6, scale: 0.94, transition: { duration: 0.25 } }),
};

function PromoMedia({ promo }) {
  if (promo.video) {
    // autoPlay: false no brand.js = mostra a capa e só baixa o vídeo se o cliente tocar
    const autoPlay = promo.autoPlay !== false;
    return (
      <MutedVideo
        src={promo.video}
        poster={promo.poster || promo.image}
        frameClassName="promo-banner__video"
        autoPlay={autoPlay}
        loop
        controls={!autoPlay}
        soundToggle={promo.soundToggle !== false}
        preload="none"
        ariaLabel={promo.imageAlt || promo.title}
      />
    );
  }
  if (!promo.image) return null;
  return (
    <div className="promo-banner__still">
      <img
        className={promo.aspect ? 'promo-banner__kenburns promo-banner__kenburns--soft' : 'promo-banner__kenburns'}
        src={promo.image}
        alt={promo.imageAlt || promo.title}
        loading="lazy"
        width="720"
        height="1080"
      />
    </div>
  );
}

/**
 * Anúncios de produtos em destaque, logo abaixo do hero da home.
 * Conteúdo vem de `brand.copy.promos` (lista) ou `brand.copy.promo` (um só),
 * em clients/<slug>/brand.js; sem nenhum, não renderiza.
 * Cada anúncio aceita vídeo (`video` + `poster`) ou foto (`image`, com zoom lento),
 * e cores próprias (`background`, `accent`, `accentInk`).
 */
export function PromoBanner({ promos: promosProp, promo: single, interval = DEFAULT_INTERVAL }) {
  const promos = (promosProp?.length ? promosProp : single ? [single] : []).filter((p) => p?.title);
  const reduceMotion = useReducedMotion();
  const [[index, dir], setSlide] = useState([0, 1]);
  const [paused, setPaused] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const timerRef = useRef(null);
  const touchStartX = useRef(null);
  const count = promos.length;

  const go = useCallback(
    (next, direction) => {
      if (!count) return;
      setSlide([(next + count) % count, direction]);
    },
    [count],
  );

  const handleTouchStart = (event) => {
    if (event.touches.length !== 1) return;
    touchStartX.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (touchStartX.current == null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 45) return;
    if (delta < 0) go(index + 1, 1);
    else go(index - 1, -1);
  };

  useEffect(() => {
    setMobileExpanded(false);
  }, [index]);

  useEffect(() => {
    if (count < 2 || paused || reduceMotion) return undefined;
    timerRef.current = setTimeout(() => go(index + 1, 1), promos[index]?.duration || interval);
    return () => clearTimeout(timerRef.current);
  }, [index, paused, reduceMotion, count, interval, go, promos]);

  if (!count) return null;

  const promo = promos[index];
  // Destino do botão: página do produto > triagem do WhatsApp do site > link direto do WhatsApp.
  const productHref = promo.productSlug ? `/produto/${encodeURIComponent(promo.productSlug)}` : null;
  const ctaHref = productHref || (promo.triageTopic ? '#atendimento' : brandHelpers.whatsappLink(promo.ctaMessage || `Olá! Quero saber mais sobre ${promo.title}`));
  const ctaExternal = !productHref && !promo.triageTopic;
  const ctaContent = (
    <>
      <strong className="promo-banner__cta-label">{promo.ctaLabel || 'Quero saber mais'}</strong>
      {productHref && <strong className="promo-banner__cta-short">Ver produto</strong>}
      <span className="promo-banner__cta-icon" aria-hidden="true">
        {productHref ? <ArrowRight size={18} /> : <MessageCircle size={18} />}
      </span>
    </>
  );
  const titleId = 'promo-banner-title';

  return (
    <section
      className="promo-banner container"
      aria-roledescription={count > 1 ? 'carrossel' : undefined}
      aria-labelledby={titleId}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        // Cores fixas da marca (ou do anúncio): o card fica igual no modo claro e no escuro.
        '--promo-bg': promo.background || brand.colors?.brand,
        // Sem acento próprio, o anúncio segue o acento do tema (coral no claro,
        // dourado no escuro) em vez de fixar o laranja da marca.
        '--promo-ink': promo.accent || 'var(--accent-electric)',
        '--promo-accent-ink': promo.accentInk || 'var(--accent-electric-ink)',
      }}
    >
      <div className="promo-banner__card">
        <div className="promo-banner__glow" aria-hidden="true" />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`copy-${index}`}
            className="promo-banner__copy"
            variants={copyVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            aria-live={paused ? 'polite' : 'off'}
          >
            {promo.eyebrow && (
              <motion.span variants={itemVariants} className="promo-banner__eyebrow">
                {promo.eyebrow}
              </motion.span>
            )}
            <motion.h2 variants={itemVariants} id={titleId} className="promo-banner__title">
              {promo.title}
              {promo.emphasis && <em> {promo.emphasis}</em>}
            </motion.h2>
            {promo.text && (
              <motion.p
                variants={itemVariants}
                className={`promo-banner__text${mobileExpanded ? ' is-expanded' : ''}`}
              >
                {promo.text}
              </motion.p>
            )}
            {promo.bullets?.length > 0 && (
              <motion.ul
                variants={itemVariants}
                className={`promo-banner__bullets${mobileExpanded ? ' is-expanded' : ''}`}
              >
                {promo.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </motion.ul>
            )}
            {(promo.text?.length > 90 || promo.bullets?.length > 0) && (
              <button
                type="button"
                className="promo-banner__read-more"
                aria-expanded={mobileExpanded}
                onClick={() => setMobileExpanded((expanded) => !expanded)}
              >
                {mobileExpanded ? 'Mostrar menos' : 'Ver detalhes'}
                <span aria-hidden="true">{mobileExpanded ? '↑' : '↓'}</span>
              </button>
            )}
            <motion.div variants={itemVariants} className="promo-banner__actions">
              <Shine asChild loop loopDelay={2200} color="var(--promo-ink)" opacity={0.25}>
                {productHref || ctaExternal ? (
                  <Link
                    className="promo-banner__cta"
                    href={ctaHref}
                    aria-describedby={productHref ? titleId : undefined}
                    data-transition-types="push nav-forward"
                    {...(ctaExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {ctaContent}
                  </Link>
                ) : (
                  <Button
                    className="promo-banner__cta"
                    type="button"
                    onPress={() => openWhatsAppTriage(promo.triageTopic)}
                  >
                    {ctaContent}
                  </Button>
                )}
              </Shine>
              {promo.secondaryHref && (
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  className="promo-banner__secondary font-semibold"
                  onPress={() => navigate(promo.secondaryHref, { transitionTypes: ['push', 'nav-forward'] })}
                >
                  {promo.secondaryLabel || 'Ver mais'}
                </Button>
              )}
            </motion.div>
            {promo.disclaimer && (
              <motion.p variants={itemVariants} className="promo-banner__disclaimer">
                {promo.disclaimer}
              </motion.p>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="promo-banner__stage">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.figure
              key={`media-${index}`}
              className="promo-banner__media"
              style={promo.aspect ? { aspectRatio: promo.aspect, width: 'min(100%, 340px)' } : undefined}
              custom={dir}
              variants={reduceMotion ? undefined : mediaVariants}
              initial="initial"
              animate="enter"
              exit="exit"
            >
              <PromoMedia promo={promo} />
              {promo.badge && <span className="promo-banner__badge">{promo.badge}</span>}
            </motion.figure>
          </AnimatePresence>
        </div>

        {count > 1 && (
          <div className="promo-banner__nav">
            <Button
              isIconOnly
              variant="ghost"
              type="button"
              className="promo-banner__arrow"
              onPress={() => go(index - 1, -1)}
              aria-label="Anúncio anterior"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </Button>
            <div className="promo-banner__dots" role="tablist" aria-label="Escolher anúncio">
              {promos.map((p, i) => (
                <button
                  key={p.title}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={p.title}
                  className={`promo-banner__dot${i === index ? ' is-active' : ''}`}
                  onClick={() => go(i, i > index ? 1 : -1)}
                >
                  {i === index && (
                    <span
                      key={`${index}-${paused}`}
                      className="promo-banner__dot-fill"
                      style={{
                        animationDuration: `${promo.duration || interval}ms`,
                        animationPlayState: paused || reduceMotion ? 'paused' : 'running',
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
            <Button
              isIconOnly
              variant="ghost"
              type="button"
              className="promo-banner__arrow"
              onPress={() => go(index + 1, 1)}
              aria-label="Próximo anúncio"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
