import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Accordion, Alert, Breadcrumbs, Button, Card, Chip, Modal } from '@heroui/react';
import { AnimatedAccordionPanel } from '../components/AnimatedAccordion.jsx';
import { PageTransitionShared } from '../components/PageTransition.jsx';
import { PackageViewer3D } from '../components/vivi3d/PackageViewer3D.jsx';
import { packagingForProduct, tintFor } from '../components/vivi3d/catalogPackaging.js';
import { ProductPageSkeleton } from '../components/PageLoaders.jsx';
import { ShimmeringText } from '@animate-ui/react/primitives/texts/shimmering';
import { Shine } from '@animate-ui/react/primitives/effects/shine';
import { apiClient } from '../api/client.js';
import { cartStore } from '../store/cart.js';
import { navigate } from '../router.js';
import { brand, brandHelpers } from '../config/brand.js';
import {
  bindErrorClearOnInput,
  calcPixCents,
  formatBRL,
  showToast,
  swapTextState,
  triggerErrorShake,
} from '../utils/format.js';

const IconRx = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M14 3v5h5M9 12h6M9 16h4" />
  </svg>
);

export function ProductPage({ slug, settings = {}, onOpenCart, onProductLoaded }) {
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [show3d, setShow3d] = useState(false);
  const pack3dCache = useRef(new Map());
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  const [cepInputVal, setCepInputVal] = useState(() => cartStore.getSavedCep() || '');
  const [cepLoading, setCepLoading] = useState(false);
  const [lastQuote, setLastQuote] = useState(null);
  const [questionFeedback, setQuestionFeedback] = useState({ text: '', ok: true });

  const touchStartX = useRef(0);
  const addLabelRef = useRef(null);
  const cepLabelRef = useRef(null);
  const cepWrapRef = useRef(null);
  const cepFieldRef = useRef(null);

  useEffect(() => {
    let active = true;
    setProduct(null);
    setError('');
    setLastQuote(null);
    setActiveImageIdx(0);
    setIsZoomed(false);
    setShow3d(false);

    apiClient
      .getProduct(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res);
        const first =
          (res.variants || []).find((v) => v.status === 'disponivel' && v.stock_qty > 0) ||
          (res.variants || [])[0];
        setSelectedVariantId(Number(first?.id || 0));
        onProductLoaded?.(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (cepWrapRef.current) bindErrorClearOnInput(cepWrapRef.current);
  }, [product]);

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3.5rem' }}>
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Produto não encontrado</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
        <a href="/catalogo" className="btn btn-primary" style={{ marginTop: '1.25rem' }}>
          Ver catálogo
        </a>
      </div>
    );
  }

  if (!product) {
    return (
      <ProductPageSkeleton
        statusNode={
          <ShimmeringText
            text="Carregando fórmula…"
            duration={1}
            color="var(--text-secondary)"
            shimmeringColor="var(--foreground)"
          />
        }
      />
    );
  }

  const pixBps = Number(settings.pix_discount_bps ?? 0);
  const maxInstallments = Number(settings.max_installments ?? 3);
  const whatsappDigits = String(settings.whatsapp || brand.whatsapp).replace(/\D+/g, '');
  const selectedVariant =
    product.variants.find((v) => Number(v.id) === Number(selectedVariantId)) ||
    product.variants[0];
  const quoteText = encodeURIComponent(
    `Olá ${brand.name}! Tenho dúvida sobre "${product.name}" (${selectedVariant?.size || ''}). Link: ${window.location.href}`
  );

  const isAvailable =
    selectedVariant?.status === 'disponivel' && Number(selectedVariant?.stock_qty) > 0;
  const priceCents = Number(selectedVariant?.price_cents || product.min_price_cents);
  const pixCents = calcPixCents(priceCents, pixBps);
  const installmentCents = Math.round(priceCents / Math.min(3, maxInstallments));
  const activeImg = product.images[activeImageIdx] || product.images[0] || {};
  // embalagem 3D do produto (mesma config do mostruário do hero, se houver)
  // (guardada por produto: o mesmo objeto evita reconstruir o 3D a cada render)
  let pack3d = null;
  // sem prazo de manipulação não há embalagem própria para desenhar
  if (brand.copy?.productViewer3d !== false && product.manipulation_days > 0) {
    pack3d = pack3dCache.current.get(product.slug);
    if (!pack3d) {
      const base = brand.copy?.showcase3d?.find((it) => it.slug === product.slug) || packagingForProduct(product);
      const accent = base.label?.accent || brand.colors?.electric || '#E87363';
      pack3d = { ...base, rim: accent, backdrop: base.backdrop || tintFor(accent), glow: base.glow || '#fffaf4' };
      pack3dCache.current.set(product.slug, pack3d);
    }
  }
  const isManipulated = product.is_manipulated;
  const formLabel =
    product.pharmaceutical_form ||
    (isManipulated ? 'Manipulado' : product.product_kind === 'suplemento' ? 'Suplemento' : 'Produto pronto');
  const isUnaiVariant = selectedVariant?.stock_mode === 'pronta_entrega_unai';
  const prescriptionRequired = Boolean(product.prescription_required);

  const handleSelectVariant = (vid) => setSelectedVariantId(Number(vid));

  const handleAdd = () => {
    if (!selectedVariant || !isAvailable) return;
    const originalText = `Adicionar à sacola • ${formatBRL(selectedVariant.price_cents)}`;
    swapTextState(addLabelRef.current, 'Adicionado!');
    setTimeout(() => swapTextState(addLabelRef.current, originalText), 1400);

    cartStore.addItem({
      variant_id: selectedVariant.id,
      product_id: product.id,
      category_id: product.category_id,
      category_slug: product.category_slug,
      slug: product.slug,
      sku: selectedVariant.sku,
      name: product.name,
      color_name: selectedVariant.color_name,
      color_hex: selectedVariant.color_hex,
      size: selectedVariant.size,
      product_kind: product.product_kind,
      prescription_required: prescriptionRequired,
      manipulation_days: Number(product.manipulation_days || 0),
      stock_mode: selectedVariant.stock_mode,
      stock_qty: selectedVariant.stock_qty,
      price_cents: selectedVariant.price_cents,
      lead_time_min_days: selectedVariant.lead_time_min_days,
      lead_time_max_days: selectedVariant.lead_time_max_days,
      thumb_url: product.images[0]?.url_thumb || '',
    });
    showToast('Produto adicionado à sacola!', { variant: 'success' });
    onOpenCart?.();
  };

  const handleCepSubmit = async (e) => {
    e.preventDefault();
    if (cepInputVal.replace(/\D+/g, '').length !== 8) {
      triggerErrorShake(cepWrapRef.current, 'Informe um CEP válido com 8 dígitos.');
      cepFieldRef.current?.focus();
      return;
    }
    cartStore.saveCep(cepInputVal);
    swapTextState(cepLabelRef.current, 'Calculando…');
    setCepLoading(true);
    try {
      const quote = await apiClient.quoteShipping({
        cep: cepInputVal,
        items: [{ variant_id: selectedVariant.id, quantity: 1 }],
      });
      setLastQuote(quote);
    } catch (err) {
      setLastQuote({ error: err.message });
    } finally {
      setCepLoading(false);
      swapTextState(cepLabelRef.current, 'Calcular');
    }
  };

  const handleQuestionSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    try {
      const res = await apiClient.askProductQuestion({
        product_id: product.id,
        customer_name: fd.get('customer_name'),
        customer_email: fd.get('customer_email'),
        question: fd.get('question'),
      });
      setQuestionFeedback({ text: res.message, ok: true });
      showToast(res.message || 'Enviado com sucesso!', { variant: 'success' });
      formEl.reset();
    } catch (err) {
      setQuestionFeedback({ text: err.message, ok: false });
    }
  };

  const variantOptions = product.variants || [];

  return (
    <div className="page-reveal">
      <article className="container colatto-product-detail">
        <div className="colatto-gallery">
          <Breadcrumbs aria-label="Caminho" className="breadcrumb mb-2">
            <Breadcrumbs.Item href="/" data-transition-types="nav-back">
              Início
            </Breadcrumbs.Item>
            <Breadcrumbs.Item
              href={`/categoria/${encodeURIComponent(product.category_slug)}`}
              data-transition-types="nav-back"
            >
              {product.category_name}
            </Breadcrumbs.Item>
            <Breadcrumbs.Item>{product.name}</Breadcrumbs.Item>
          </Breadcrumbs>

          <PageTransitionShared name={`cover-${product.slug}`}>
            {show3d && pack3d ? (
              <div className="colatto-gallery-main product-3d" key={`3d-${product.slug}`}>
                <PackageViewer3D config={pack3d} className="product-3d__viewer" />
                <button type="button" className="product-3d__close" onClick={() => setShow3d(false)}>
                  Ver fotos
                </button>
              </div>
            ) : (
              <div
                className={`colatto-gallery-main ${isZoomed ? 'is-zoomed' : ''}`}
                title="Clique para ampliar"
                onClick={() => setIsZoomed((z) => !z)}
                onTouchStart={(e) => {
                  touchStartX.current = e.changedTouches[0]?.clientX || 0;
                }}
                onTouchEnd={(e) => {
                  const dx = (e.changedTouches[0]?.clientX || 0) - touchStartX.current;
                  if (Math.abs(dx) > 40 && product.images.length > 1) {
                    setActiveImageIdx((prev) =>
                      dx < 0
                        ? (prev + 1) % product.images.length
                        : (prev - 1 + product.images.length) % product.images.length
                    );
                  }
                }}
              >
                <img
                  src={activeImg.url_full || activeImg.url_card || ''}
                  alt={activeImg.alt_text || product.name}
                  width="1000"
                  height="1333"
                />
                {pack3d ? (
                  <button
                    type="button"
                    className="product-3d__open"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShow3d(true);
                    }}
                  >
                    <span aria-hidden="true">⟲</span> Ver em 3D
                  </button>
                ) : null}
              </div>
            )}
          </PageTransitionShared>


          {product.images.length > 1 || pack3d ? (
            <div className="colatto-gallery-thumbs">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={!show3d && idx === activeImageIdx ? 'is-active' : ''}
                  aria-label={`Ver ${img.view_type}`}
                  onClick={() => {
                    setShow3d(false);
                    setActiveImageIdx(idx);
                  }}
                >
                  <img src={img.url_thumb} alt={img.alt_text} width="180" height="240" loading="lazy" />
                </button>
              ))}
              {pack3d ? (
                <button
                  type="button"
                  className={`product-3d__thumb${show3d ? ' is-active' : ''}`}
                  aria-label="Ver o produto em 3D"
                  onClick={() => setShow3d(true)}
                  style={{ '--thumb-bg': pack3d.backdrop }}
                >
                  <span className="product-3d__thumb-icon" aria-hidden="true">3D</span>
                  <span className="product-3d__thumb-label">Girar</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="colatto-product-info">
          <div className="colatto-product-meta">
            {isUnaiVariant ? (
              <span className="rx-badge">{isManipulated ? 'Manipulado' : 'Retirada'} em {brand.address.city}</span>
            ) : null}
            {prescriptionRequired ? (
              <span className="rx-badge rx-badge--danger">Sob prescrição</span>
            ) : null}
            <span className="rx-badge rx-badge--amber">{formLabel}</span>
            {product.manipulation_days > 0 ? (
              <span className="rx-badge">Pronto em {product.manipulation_days} dia(s)</span>
            ) : null}
          </div>

          <h1>{product.name}</h1>
          <p className="colatto-product-sub">{product.short_description || product.description}</p>

          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
            SKU: {selectedVariant?.sku || ''}
            {product.reviews_count ? ` · ★ ${product.rating_avg} (${product.reviews_count} avaliações)` : ''}
          </div>

          <div className="colatto-price-row">
            <strong className="colatto-price tabular-nums">{formatBRL(priceCents)}</strong>
            {product.compare_at_price_cents ? (
              <span className="colatto-price-old tabular-nums">
                {formatBRL(product.compare_at_price_cents)}
              </span>
            ) : null}
          </div>
          {pixBps > 0 ? (
            <div className="colatto-price-note">
              <strong style={{ color: 'var(--color-success)' }}>
                {formatBRL(pixCents)} no Pix ({Math.round(pixBps / 100)}% OFF)
              </strong>{' '}
              ou até 3x de {formatBRL(installmentCents)} sem juros
            </div>
          ) : (
            <div className="colatto-price-note">
              ou até {Math.min(3, maxInstallments)}x de {formatBRL(installmentCents)} sem juros
            </div>
          )}

          {variantOptions.length > 1 ? (
            <div className="colatto-option-group">
              <span>Apresentação</span>
              <div className="colatto-option-buttons">
                {variantOptions.map((v) => {
                  const out = v.status !== 'disponivel' || Number(v.stock_qty) <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={Number(v.id) === Number(selectedVariant?.id) ? 'is-active' : ''}
                      disabled={out}
                      aria-label={`${v.size}${out ? ' esgotado' : ''}`}
                      onClick={() => handleSelectVariant(v.id)}
                    >
                      {v.size}
                      {v.color_name && v.color_name !== 'Pote' ? ` · ${v.color_name}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className={`lead-time-box ${isUnaiVariant ? 'is-unai' : 'is-drop'}`} style={{ marginTop: '0.9rem' }}>
            {isUnaiVariant ? (
              <>
                <strong>{isManipulated ? 'Manipulado' : 'Retirada ou entrega'} em {brand.address.city}:</strong> {brand.copy.pickupNote || `retirada na ${brandHelpers.streetLine}`}, ou entrega por
                motoboy{isManipulated ? ' após a fórmula ficar pronta. O prazo é confirmado no orçamento.' : '.'}
              </>
            ) : (
              <>
                <strong>Prazo de envio:</strong> {selectedVariant?.lead_time_min_days || 2} a{' '}
                {selectedVariant?.lead_time_max_days || 5} dias úteis após a confirmação.
              </>
            )}
          </div>

          {prescriptionRequired ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '1rem' }}>
              <div className="rx-warning">
                <strong>Receita obrigatória.</strong> Este produto é manipulado sob prescrição. Envie a
                receita para a nossa farmacêutica conferir a dose e liberar o orçamento.
              </div>
              <Shine asChild enableOnHover enableOnTap color="#FFFDF8" opacity={0.22}>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="font-semibold"
                  onPress={() =>
                    navigate(
                      `/enviar-receita?produto=${encodeURIComponent(product.slug)}&variante=${encodeURIComponent(selectedVariant?.sku || '')}`,
                      { transitionTypes: ['push', 'nav-forward'] }
                    )
                  }
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <IconRx /> Enviar receita para orçamento
                  </span>
                </Button>
              </Shine>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${quoteText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ width: '100%' }}
              >
                Falar com a farmacêutica no WhatsApp
              </a>
            </div>
          ) : isAvailable ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '1rem' }}>
              <Shine asChild enableOnHover enableOnTap color="#FFFDF8" opacity={0.26}>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  id="add-to-bag-btn"
                  className="font-semibold"
                  onPress={handleAdd}
                >
                  <span
                    ref={addLabelRef}
                    className="t-text-swap t-shimmer t-shimmer-light"
                    data-text={`Adicionar à sacola • ${formatBRL(priceCents)}`}
                  >
                    Adicionar à sacola • {formatBRL(priceCents)}
                  </span>
                </Button>
              </Shine>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${quoteText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ width: '100%' }}
              >
                Dúvida sobre {isManipulated ? 'a fórmula' : 'o produto'}? Chamar no WhatsApp
              </a>
            </div>
          ) : (
            <Card variant="secondary" className="p-4 rounded-sm border border-[var(--border-subtle)] shadow-none">
              <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Apresentação esgotada</strong>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Fale com a farmácia pelo WhatsApp para verificar a disponibilidade{isManipulated ? ' de manipulação' : ''}.
              </p>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${quoteText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                Consultar disponibilidade
              </a>
            </Card>
          )}

          <div className="colatto-facts">
            <div className="colatto-fact">
              <strong>Forma</strong>
              <span>{formLabel}</span>
            </div>
            <div className="colatto-fact">
              <strong>{isManipulated ? 'Manipulação' : 'Conteúdo'}</strong>
              <span>
                {!isManipulated
                  ? selectedVariant?.size || 'Ver rótulo'
                  : product.manipulation_days > 0
                    ? `${product.manipulation_days} dia(s) útil(eis)`
                    : 'Prazo sob consulta'}
              </span>
            </div>
            <div className="colatto-fact">
              <strong>{isManipulated ? 'Registro' : 'Orientação'}</strong>
              <span>
                {!isManipulated
                  ? 'Leia o rótulo'
                  : product.regulatory_note
                    ? 'Conferido pela farmácia'
                    : brand.name}
              </span>
            </div>
          </div>

          <div className="colatto-shipping-box" ref={cepWrapRef}>
            <label
              htmlFor="product-cep-input"
              style={{ display: 'block', fontWeight: 600, fontSize: '0.82rem', marginBottom: '0.45rem' }}
            >
              Calcular entrega ou retirada
            </label>
            <form onSubmit={handleCepSubmit}>
              <input
                ref={cepFieldRef}
                id="product-cep-input"
                className="filter-input t-input"
                type="text"
                inputMode="numeric"
                maxLength={9}
                placeholder={brand.address.cep}
                value={cepInputVal}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D+/g, '').slice(0, 8);
                  setCepInputVal(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
                }}
              />
              <button type="submit" id="product-cep-submit">
                <span ref={cepLabelRef} className="t-text-swap">
                  Calcular
                </span>
              </button>
            </form>
            <p className="t-error-msg">Informe um CEP válido com 8 dígitos.</p>
            <div className="colatto-shipping-result">
              {cepLoading ? <div>Calculando frete…</div> : null}
              {!cepLoading && lastQuote?.error ? (
                <div style={{ color: 'var(--color-danger)' }}>{lastQuote.error}</div>
              ) : null}
              {!cepLoading && lastQuote && !lastQuote.error ? (
                <>
                  {lastQuote.address?.localidade ? (
                    <div>
                      Destino:{' '}
                      <strong>
                        {lastQuote.address.localidade} - {lastQuote.uf}
                      </strong>
                      {lastQuote.is_unai ? ' (entrega local disponível)' : ''}
                    </div>
                  ) : null}
                  {(lastQuote.options || []).map((opt) => (
                    <div key={opt.code} className="cep-option">
                      <div>
                        <strong>{opt.label}</strong>
                        <div style={{ fontSize: '0.74rem' }}>{opt.deadline_label}</div>
                      </div>
                      <strong
                        className="tabular-nums"
                        style={{ color: opt.price_cents === 0 ? 'var(--color-success)' : 'inherit' }}
                      >
                        {opt.price_cents === 0 ? 'Grátis' : formatBRL(opt.price_cents)}
                      </strong>
                    </div>
                  ))}
                </>
              ) : null}
            </div>
          </div>

          <div className="colatto-product-sections">
            <Accordion variant="surface" defaultExpandedKeys={['desc']} className="rounded-sm">
              <Accordion.Item id="desc">
                <Accordion.Heading>
                  <Accordion.Trigger className="display-heading text-base font-semibold uppercase">
                    Sobre {isManipulated ? 'esta fórmula' : 'este produto'}
                    <Accordion.Indicator />
                  </Accordion.Trigger>
                </Accordion.Heading>
                <AnimatedAccordionPanel>
                  <Accordion.Body>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      {product.description}
                    </p>
                  </Accordion.Body>
                </AnimatedAccordionPanel>
              </Accordion.Item>

              <Accordion.Item id="ativos">
                <Accordion.Heading>
                  <Accordion.Trigger className="display-heading text-base font-semibold uppercase">
                    Ativos & posologia
                    <Accordion.Indicator />
                  </Accordion.Trigger>
                </Accordion.Heading>
                <AnimatedAccordionPanel>
                  <Accordion.Body>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                      <strong>Ativos:</strong> {product.active_ingredients || product.fabric_composition}
                    </p>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                      <strong>Dose:</strong> {product.dosage}
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      <strong>Posologia:</strong> {product.posology || product.care_instructions}
                    </p>
                  </Accordion.Body>
                </AnimatedAccordionPanel>
              </Accordion.Item>

              <Accordion.Item id="cuidados">
                <Accordion.Heading>
                  <Accordion.Trigger className="display-heading text-base font-semibold uppercase">
                    Conservação & contraindicações
                    <Accordion.Indicator />
                  </Accordion.Trigger>
                </Accordion.Heading>
                <AnimatedAccordionPanel>
                  <Accordion.Body>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                      <strong>Conservação:</strong> {product.care_instructions}
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      <strong>Contraindicações:</strong> {product.contraindications}
                    </p>
                  </Accordion.Body>
                </AnimatedAccordionPanel>
              </Accordion.Item>

              <Accordion.Item id="entrega">
                <Accordion.Heading>
                  <Accordion.Trigger className="display-heading text-base font-semibold uppercase">
                    Entrega, retirada & receita
                    <Accordion.Indicator />
                  </Accordion.Trigger>
                </Accordion.Heading>
                <AnimatedAccordionPanel>
                  <Accordion.Body>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                      <strong>{brandHelpers.cityUfDash}:</strong> retirada na {brandHelpers.streetLine}, {brand.address.district}, ou entrega por
                      motoboy{isManipulated ? ' após a manipulação' : ''}.
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      <strong>Receita:</strong> fórmulas sob prescrição exigem conferência farmacêutica.
                      Envie pelo site e receba o orçamento pelo WhatsApp.
                    </p>
                  </Accordion.Body>
                </AnimatedAccordionPanel>
              </Accordion.Item>
            </Accordion>

            <button
              type="button"
              className="btn btn-outline"
              style={{ justifySelf: 'start', fontSize: '0.78rem' }}
              onClick={() => setInfoModalOpen(true)}
            >
              Ver informações {isManipulated ? 'da fórmula' : 'do produto'}
            </button>
          </div>
        </div>
      </article>

      <section
        className="container"
        style={{ paddingBottom: '4rem', display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }}
      >
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '2rem' }}>
          <h2 className="display-heading" style={{ fontSize: '1.6rem', marginBottom: '1rem' }}>
            Avaliações de clientes
          </h2>
          {product.reviews?.length ? (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {product.reviews.map((r, idx) => (
                <Card
                  key={idx}
                  className="p-4 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                    <strong>{r.customer_name}</strong>
                    <span style={{ color: 'var(--color-success)' }}>
                      ✓ Compra verificada • {'★'.repeat(Number(r.rating))}
                    </span>
                  </div>
                  {r.title ? <div style={{ fontWeight: 600, marginTop: '0.35rem' }}>{r.title}</div> : null}
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {r.comment}
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Apenas clientes com pedido entregue podem avaliar este produto.
            </p>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '2rem' }}>
          <h2 className="display-heading" style={{ fontSize: '1.6rem', marginBottom: '1rem' }}>
            Perguntas e respostas
          </h2>
          {product.questions?.length ? (
            <div style={{ display: 'grid', gap: '0.85rem', marginBottom: '1.25rem' }}>
              {product.questions.map((q, idx) => (
                <Card
                  key={idx}
                  className="p-4 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none"
                >
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    {q.customer_name}: {q.question}
                  </div>
                  {q.answer ? (
                    <div style={{ marginTop: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      <strong>{brand.name}:</strong> {q.answer}
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          ) : null}

          <Card className="p-4 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none max-w-[560px]">
            <form
              id="product-question-form"
              onSubmit={handleQuestionSubmit}
              style={{ display: 'grid', gap: '0.65rem' }}
            >
              <strong style={{ fontSize: '0.9rem' }}>Tem alguma dúvida sobre {isManipulated ? 'esta fórmula' : 'este produto'}?</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <input name="customer_name" required className="filter-input" placeholder="Seu nome" />
                <input name="customer_email" type="email" className="filter-input" placeholder="E-mail (opcional)" />
              </div>
              <textarea
                name="question"
                required
                rows={2}
                className="filter-input"
                style={{ height: 'auto', padding: '0.6rem 0.75rem' }}
                placeholder="Escreva sua pergunta sobre ativos, indicação ou entrega…"
              />
              <Button type="submit" variant="outline" className="justify-self-start rounded-sm font-semibold">
                Enviar pergunta
              </Button>
              {questionFeedback.text ? (
                <div
                  id="question-feedback"
                  style={{
                    fontSize: '0.82rem',
                    color: questionFeedback.ok ? 'var(--color-success)' : 'var(--color-danger)',
                  }}
                >
                  {questionFeedback.text}
                </div>
              ) : null}
            </form>
          </Card>
        </div>
      </section>

      {createPortal(
        <div className="mobile-sticky-cta">
          <div>
            <div className="tabular-nums" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
              {formatBRL(priceCents)}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--color-success)' }}>
              {pixBps > 0 ? `${formatBRL(pixCents)} no Pix` : `${isManipulated ? 'Manipulado' : 'Retirada'} em ${brand.address.city}`}
            </div>
          </div>
          {prescriptionRequired ? (
            <Button
              type="button"
              variant="primary"
              id="mobile-rx-btn"
              className="rounded-sm font-semibold"
              onPress={() => navigate('/enviar-receita')}
            >
              Enviar receita
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              id="mobile-add-btn"
              isDisabled={!isAvailable}
              className="rounded-sm font-semibold"
              onPress={handleAdd}
            >
              {isAvailable ? 'Adicionar à sacola' : 'Esgotado'}
            </Button>
          )}
        </div>,
        document.body
      )}

      {/* Modal HeroUI v3 com informações da fórmula */}
      <Modal isOpen={infoModalOpen} onOpenChange={setInfoModalOpen}>
        <Modal.Backdrop>
          <Modal.Container size="lg" placement="center">
            <Modal.Dialog className="rounded-sm border border-[var(--border-strong)] bg-[var(--bg-primary)] text-[var(--text-primary)]">
              <Modal.Header className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <Modal.Heading className="display-heading" style={{ fontSize: '1.5rem' }}>
                  Informações — {product.name}
                </Modal.Heading>
                <Modal.CloseTrigger aria-label="Fechar informações" />
              </Modal.Header>
              <Modal.Body className="py-3">
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0 }}>
                  {product.regulatory_note}.
                </p>
                <table className="size-table">
                  <thead>
                    <tr>
                      <th>Apresentação</th>
                      <th>Embalagem</th>
                      <th>Preço</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantOptions.map((v) => (
                      <tr key={v.id}>
                        <td>{v.size}</td>
                        <td>{v.color_name}</td>
                        <td>{formatBRL(v.price_cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div
                  style={{
                    marginTop: '1rem',
                    padding: '0.75rem',
                    background: 'var(--bg-surface)',
                    fontSize: '0.82rem',
                  }}
                >
                  <strong>Importante:</strong> este produto não substitui consulta, diagnóstico ou
                  tratamento. Siga a orientação do profissional habilitado e informe à farmácia se
                  usa outros medicamentos.
                </div>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
}
