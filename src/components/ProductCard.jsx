import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Chip, ToggleButton } from '@heroui/react';
import { calcPixCents, formatBRL, initAvatarGroupHover } from '../utils/format.js';
import { Link } from './Link.jsx';
import { navigate } from '../router.js';
import { PageTransitionShared } from './PageTransition.jsx';
import { brand } from '../config/brand.js';

/**
 * Card editorial D2C estruturado com HeroUI Card/Chip e swatches .t-avatar-group.
 */
export function ProductCard({
  product,
  pixDiscountBps = 500,
  maxNoInterest = 3,
  onQuickAdd,
  sharedTransitionName,
}) {
  const defaultColor = product.colors?.[0]?.name || '';
  const [selectedColor, setSelectedColor] = useState(defaultColor);
  const [isFav, setIsFav] = useState(() => {
    try {
      const list = JSON.parse(window.localStorage.getItem('store_favorites_v1') || '[]');
      return Array.isArray(list) && list.includes(Number(product.id));
    } catch {
      return false;
    }
  });
  const swatchesRef = useRef(null);

  const toggleFavorite = () => {
    setIsFav((prev) => {
      const next = !prev;
      try {
        const raw = JSON.parse(window.localStorage.getItem('store_favorites_v1') || '[]');
        const set = new Set(Array.isArray(raw) ? raw : []);
        if (next) set.add(Number(product.id));
        else set.delete(Number(product.id));
        window.localStorage.setItem('store_favorites_v1', JSON.stringify(Array.from(set)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    setSelectedColor(product.colors?.[0]?.name || '');
  }, [product]);

  useEffect(() => {
    if (swatchesRef.current) {
      initAvatarGroupHover(swatchesRef.current.parentElement || swatchesRef.current);
    }
  }, [product.colors?.length]);

  const primaryImg = product.images?.[0] || {};
  const pixPrice = calcPixCents(product.min_price_cents, pixDiscountBps);
  const installmentPrice = Math.round(Number(product.min_price_cents || 0) / maxNoInterest);
  const compareAt = Number(product.compare_at_price_cents || 0);
  const discountPct =
    compareAt > Number(product.min_price_cents || 0)
      ? Math.round(((compareAt - Number(product.min_price_cents || 0)) / compareAt) * 100)
      : 0;

  const availableVariants = (product.variants || []).filter(
    (v) => v.status === 'disponivel' && v.stock_qty > 0
  );
  const isSoldOut = availableVariants.length === 0;
  const variantsForColor = (product.variants || []).filter((v) => v.color_name === selectedColor);

  // no toque não há "passar o mouse": uma apresentação vai direto para a sacola,
  // várias (ou receita obrigatória) abrem a página para a pessoa escolher
  const addsDirectly =
    availableVariants.length === 1 && !product.prescription_required && typeof onQuickAdd === 'function';
  const handleTouchBuy = () => {
    if (addsDirectly) onQuickAdd(product, availableVariants[0]);
    else navigate(`/produto/${encodeURIComponent(product.slug)}`);
  };

  const minLead = availableVariants.length
    ? Math.min(...availableVariants.map((v) => Number(v.lead_time_min_days)))
    : 2;
  const maxLead = availableVariants.length
    ? Math.max(...availableVariants.map((v) => Number(v.lead_time_max_days)))
    : 5;

  let badgeText = `${product.is_manipulated ? 'Manipulação' : 'Envio'} ${minLead}–${maxLead} dias`;
  let badgeColor = 'default';
  if (isSoldOut) {
    badgeText = 'Esgotado';
    badgeColor = 'danger';
  } else if (product.prescription_required) {
    badgeText = 'Sob prescrição';
    badgeColor = 'warning';
  } else if (product.has_unai_ready) {
    badgeText = product.is_manipulated
      ? brand.copy.stockBadge || `Manipulado em ${brand.address.city}`
      : `Disponível em ${brand.address.city}`;
    badgeColor = 'success';
  } else if (product.sales_count >= 30) {
    badgeText = 'Mais Vendido';
    badgeColor = 'accent';
  }

  const mediaAnchor = (
    <Link
      href={`/produto/${encodeURIComponent(product.slug)}`}
      transitionTypes={['push', 'nav-forward']}
      aria-label={`Ver ${product.name}`}
      style={{ display: 'block', width: '100%', height: '100%' }}
    >
      <img
        src={primaryImg.url_card || ''}
        srcSet={`${primaryImg.url_card || ''} 600w, ${primaryImg.url_full || primaryImg.url_card || ''} 1000w`}
        sizes="(max-width: 767px) 48vw, 24vw"
        alt={primaryImg.alt_text || product.name}
        width="600"
        height="800"
        loading="lazy"
        decoding="async"
      />
    </Link>
  );

  return (
    <Card className="product-card p-0 gap-0 rounded-none shadow-none" data-product-slug={product.slug}>
      <div className="product-card-media">
        {sharedTransitionName ? (
          <PageTransitionShared
            name={sharedTransitionName}
            style={{ width: '100%', height: '100%' }}
          >
            {mediaAnchor}
          </PageTransitionShared>
        ) : (
          mediaAnchor
        )}

        <Chip
          size="sm"
          variant="soft"
          color={badgeColor}
          data-badge-color={badgeColor}
          className="product-card-badge font-semibold"
        >
          {badgeText}
        </Chip>

        <div className="product-card-top-right">
          {discountPct > 0 ? (
            <span className="product-discount-pill">-{discountPct}%</span>
          ) : null}
          <ToggleButton
            isIconOnly
            size="sm"
            className={`product-fav-btn ${isFav ? 'is-fav' : ''}`}
            aria-label={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            isSelected={isFav}
            onChange={toggleFavorite}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 21s-7-4.5-9.5-8.5C.5 9.2 2.4 5 6.3 5c2.2 0 3.7 1.2 4.7 2.6C12 6.2 13.5 5 15.7 5 19.6 5 21.5 9.2 19.5 12.5 17 16.5 12 21 12 21Z" />
            </svg>
          </ToggleButton>
        </div>

        {!isSoldOut ? (
          <div className="quick-add-bar" aria-label="Adicionar rapidamente">
          <div className="quick-add-title">Escolha a apresentação</div>
          <div className="quick-add-sizes">
            {variantsForColor.map((v) => {
              const out = v.status !== 'disponivel' || Number(v.stock_qty) <= 0;
              return (
                <Button
                  key={v.id}
                  type="button"
                  size="sm"
                  className="quick-size-btn"
                  data-quick-variant-id={v.id}
                  data-product-id={product.id}
                  isDisabled={out}
                  aria-label={out ? `${v.size} esgotado` : `Adicionar ${v.size}`}
                  onPress={() => {
                    if (typeof onQuickAdd === 'function') onQuickAdd(product, v);
                  }}
                >
                  {v.size}
                </Button>
              );
            })}
          </div>
        </div>
        ) : null}
      </div>

      <div className="product-card-body">
        <span className="product-card-category">{product.category_name}</span>
        <h3 className="product-card-title">
          <a href={`/produto/${encodeURIComponent(product.slug)}`}>{product.name}</a>
        </h3>

        {(product.colors || []).length > 1 ? (
          <div className="product-card-swatches t-avatar-group" ref={swatchesRef}>
            {(product.colors || []).slice(0, 4).map((color) => (
              <button
                key={color.name}
                type="button"
                className={`swatch-dot-btn t-avatar ${color.name === selectedColor ? 'is-active' : ''}`}
                style={{ backgroundColor: color.hex }}
                data-card-color={color.name}
                title={color.name}
                aria-label={`Selecionar cor ${color.name}`}
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedColor(color.name);
                }}
              />
            ))}
          </div>
        ) : null}

        <div className="product-card-footer">
          <div className="price-anchor-row">
            {compareAt > 0 ? <span className="price-compare">{formatBRL(compareAt)}</span> : null}
            <span className="product-price">{formatBRL(product.min_price_cents)}</span>
            {!isSoldOut ? (
              <Button
                type="button"
                variant="primary"
                isIconOnly
                className="card-buy-btn"
                aria-label={addsDirectly ? `Adicionar ${product.name} à sacola` : `Escolher ${product.name}`}
                onPress={handleTouchBuy}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </Button>
            ) : null}
          </div>
          <div className="product-installment-hint">
            ou {maxNoInterest}x de {formatBRL(installmentPrice)} <span>sem juros</span>
          </div>
          {pixDiscountBps > 0 ? (
            <div className="product-pix-hint">
              {formatBRL(pixPrice)} no Pix ({Math.round(pixDiscountBps / 100)}% OFF)
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
