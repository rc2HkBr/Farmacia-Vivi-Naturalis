import React from 'react';
import { Card } from '@heroui/react';
import { brand } from '../config/brand.js';

const MATRIX_CORNERS = new Set([0, 3, 12, 15]);
const MATRIX_RING = [1, 2, 7, 11, 14, 13, 8, 4];
const MATRIX_INNER = new Set([5, 6, 9, 10]);
const MATRIX_TWINKLE = [7, 2, 11, 5, 14, 9, 0, 12, 3, 15, 6, 10, 13, 1, 8, 4];
const MATRIX_DEFAULT_CYCLE = 1200;

function computeDotProps(idx, variant, rounded, cycle) {
  if (rounded && MATRIX_CORNERS.has(idx)) {
    return { className: 'is-gap' };
  }
  if (variant === 'scan') {
    const col = idx % 4;
    return { style: { '--d': String(Math.round(col * (cycle / 10))) } };
  }
  if (variant === 'twinkle') {
    return { style: { '--d': String(Math.round(MATRIX_TWINKLE[idx] * (cycle / 16))) } };
  }
  if (variant === 'orbit') {
    const k = MATRIX_RING.indexOf(idx);
    if (k !== -1) {
      return { style: { '--d': String(Math.round(k * (cycle / 8))) } };
    }
    return { style: { animation: 'none' } };
  }
  if (variant === 'pulse') {
    const ring = MATRIX_INNER.has(idx) ? 0 : 1;
    return { style: { '--d': String(Math.round(ring * (cycle * 0.16))) } };
  }
  return {};
}

/** Inline 4x4 matrix dot loader matching transitions.dev. */
export function MatrixLoader({ variant = 'scan', rounded = false, label }) {
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <span className="t-matrix" data-variant={variant} data-rounded={rounded ? 'true' : undefined} aria-hidden="true">
        {Array.from({ length: 16 }, (_, idx) => {
          const props = computeDotProps(idx, variant, rounded, MATRIX_DEFAULT_CYCLE);
          return <i key={idx} {...props} />;
        })}
      </span>
      {label ? <span>{label}</span> : null}
    </span>
  );
}

/** 3:4 editorial product card placeholder matching ProductCard geometry. */
export function ProductCardSkeleton({ count = 4 }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="skel-product-card">
          <div className="skel-box skel-product-media" />
          <div className="skel-product-body">
            <div className="skel-box skel-line-sm ld-w-42" />
            <div className="skel-box skel-line ld-w-88" />
            <div className="skel-box skel-line ld-w-64" />
            <div className="ld-product-meta">
              <div className="skel-box skel-line ld-w-38 ld-h-16" />
              <div className="skel-box skel-line-sm ld-w-32" />
            </div>
            <div className="ld-product-swatches">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="skel-box skel-circle ld-square-16" />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Full-bleed hero + trust strip + product grid skeleton matching HomePage. */
export function HomePageSkeleton({ statusNode }) {
  return (
    <section className="container section-block" aria-busy="true" aria-label="Vitrine">
      <div role="status">{statusNode || 'Carregando fórmulas…'}</div>
      <div aria-hidden="true">
        <ProductCardSkeleton count={4} />
      </div>
    </section>
  );
}

/** Catalog sidebar + toolbar + product grid skeleton matching CategoryPage. */
export function CatalogPageSkeleton({ statusNode }) {
  return (
    <section className="container catalog-layout" aria-busy="true" aria-label="Carregando catálogo">
      <Card className="filters-panel rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none" aria-hidden="true">
        <div className="ld-filters-head">
          <div className="skel-box skel-line-lg ld-w-90px" />
          <div className="skel-box skel-line-sm ld-w-50px" />
        </div>
        <div className="ld-filters-list">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="ld-filter-group">
              <div className="skel-box skel-line-sm ld-w-48" />
              <div className="skel-box ld-field" />
            </div>
          ))}
          <div className="skel-box ld-field-lg" />
        </div>
      </Card>

      <div>
        <div className="catalog-toolbar ld-catalog-toolbar">
          <div className="ld-catalog-heading">
            <div className="skel-box skel-line-xl ld-w-240px" />
            <div className="skel-status-pill ld-justify-start">
              <MatrixLoader variant="scan" />
              <span>{statusNode || 'Carregando catálogo…'}</span>
            </div>
          </div>
          <div className="ld-catalog-actions" aria-hidden="true">
            <div className="skel-box ld-w-260px ld-h-38" />
            <div className="skel-box ld-w-190px ld-h-38" />
          </div>
        </div>
        <ProductCardSkeleton count={6} />
      </div>
    </section>
  );
}

/** 2-column PDP skeleton matching ProductPage gallery + options column. */
export function ProductPageSkeleton({ statusNode }) {
  return (
    <section className="container product-page-grid" aria-busy="true" aria-label="Carregando detalhes do produto">
      <div className="gallery-wrap" aria-hidden="true">
        <div className="skel-box skel-line ld-gallery-caption" />
        <div className="skel-box ld-media-3x4" />
        <div className="gallery-thumbs">
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} className="skel-box ld-media-3x4" />
          ))}
        </div>
      </div>

      <div className="product-info-col">
        <div className="skel-status-pill ld-status-start">
          <MatrixLoader variant="orbit" />
          <span>{statusNode || 'Carregando produto…'}</span>
        </div>

        <div className="ld-product-heading" aria-hidden="true">
          <div className="skel-box ld-w-150px ld-h-24" />
          <div className="skel-box skel-line-xl ld-w-84" />
          <div className="skel-box skel-line-sm ld-w-48" />
        </div>

        <div className="ld-pdp-divider" aria-hidden="true">
          <div className="skel-box skel-line-xl ld-w-44 ld-h-28" />
          <div className="skel-box skel-line ld-w-62" />
        </div>

        <div className="ld-option-group" aria-hidden="true">
          <div className="skel-box skel-line-sm ld-w-90px" />
          <div className="ld-option-row">
            <div className="skel-box ld-w-96px ld-h-36" />
            <div className="skel-box ld-w-96px ld-h-36" />
          </div>
        </div>

        <div className="ld-option-group" aria-hidden="true">
          <div className="skel-box skel-line-sm ld-w-110px" />
          <div className="ld-swatch-row">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="skel-box ld-w-54px ld-h-40" />
            ))}
          </div>
        </div>

        <div className="skel-box ld-cta-block" aria-hidden="true" />
        <div className="skel-box ld-desc-block" aria-hidden="true" />
      </div>
    </section>
  );
}

/** Centered card skeleton while verifying admin session cookie. */
export function AdminAuthSkeleton() {
  return (
    <main className="admin-login-wrap" aria-busy="true" aria-label="Verificando sessão administrativa">
      <Card className="admin-login-card rounded-none shadow-none">
        <div className="ld-auth-card">
          <div className="ld-auth-head">
            <div className="brand-wordmark">
              {brand.name}
            </div>
            <MatrixLoader variant="orbit" />
          </div>
          <div className="skel-status-pill ld-justify-start">
            <MatrixLoader variant="scan" />
            <span>Verificando sessão administrativa…</span>
          </div>
          <div className="skel-box ld-field" aria-hidden="true" />
          <div className="skel-box ld-field" aria-hidden="true" />
          <div className="skel-box ld-auth-submit" aria-hidden="true" />
        </div>
      </Card>
    </main>
  );
}

/** Admin dashboard/module skeleton matching KPI cards and data tables. */
export function AdminModuleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando módulo administrativo">
      <div className="ld-admin-head">
        <div className="skel-box skel-line-lg ld-w-240px ld-h-28" aria-hidden="true" />
        <div className="skel-status-pill">
          <MatrixLoader variant="scan" />
          <span>Carregando dados do módulo…</span>
        </div>
      </div>

      <div className="kpi-grid" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Card key={i} className="kpi-card rounded-none shadow-none ld-kpi-card">
            <div className="skel-box skel-line-sm ld-w-58" />
            <div className="skel-box skel-line-xl ld-w-74 ld-h-30" />
          </Card>
        ))}
      </div>

      <div className="ld-admin-cards" aria-hidden="true">
        {Array.from({ length: 2 }, (_, idx) => (
          <Card key={idx} className="admin-panel rounded-none shadow-none ld-admin-card">
            <div className="skel-box skel-line-lg ld-w-48" />
            {Array.from({ length: 4 }, (_, r) => (
              <div key={r} className="skel-box ld-row-block" />
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Tracking result placeholder shown while querying an order on TrackPage. */
export function TrackingResultSkeleton() {
  return (
    <Card
      className="mt-6 p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none"
      aria-busy="true"
      aria-label="Consultando rastreio do pedido"
    >
      <div className="ld-tracking-head">
        <div className="ld-tracking-heading">
          <div className="skel-status-pill ld-justify-start">
            <MatrixLoader variant="pulse" />
            <span>Buscando histórico e código de rastreio…</span>
          </div>
          <div className="skel-box skel-line-lg ld-w-210px" aria-hidden="true" />
        </div>
        <div className="ld-tracking-side" aria-hidden="true">
          <div className="skel-box ld-w-96px ld-h-24" />
          <div className="skel-box skel-line ld-w-80px" />
        </div>
      </div>

      <div className="ld-tracking-list" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skel-box ld-tracking-row" />
        ))}
      </div>
    </Card>
  );
}
