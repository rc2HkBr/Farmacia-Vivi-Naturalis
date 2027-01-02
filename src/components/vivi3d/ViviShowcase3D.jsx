import React, { useEffect, useRef, useState } from 'react';
import { Link } from '../Link.jsx';
import { formatBRL } from '../../utils/format.js';

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Mostruário 3D no hero: expositor giratório com as embalagens dos produtos
 * (brand.copy.showcase3d). A foto aparece primeiro e o 3D carrega sob demanda.
 */
export function ViviShowcase3D({ items = [], products = [], fallback, accent = '#E87363' }) {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const [mode, setMode] = useState('poster');
  const ready = mode === 'ready';
  const [index, setIndex] = useState(0);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    if (mode !== 'loading' || !items.length || !hostRef.current) return undefined;
    if (!supportsWebGL()) {
      setMode('unavailable');
      return undefined;
    }
    let disposed = false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const load = () => (items[0].labelTexture
      ? import('./shakeScene.js').then(({ createShakeShowcase }) =>
          createShakeShowcase(hostRef.current, { item: items[0], reducedMotion, onInteract: () => setHint(false) }),
        )
      : import('./showcaseScene.js').then(({ createShowcase }) =>
        createShowcase(hostRef.current, {
          items,
          reducedMotion,
          accent,
          frame: { top: 0.13, bottom: 0.22 },
          onChange: setIndex,
          onInteract: () => setHint(false),
        }),
      ));
    load().then((scene) => {
      if (disposed) {
        scene.dispose();
        return;
      }
      sceneRef.current = scene;
      setMode('ready');
    }).catch(() => {
      if (!disposed) setMode('unavailable');
    });

    return () => { disposed = true; };
  }, [items, accent, mode]);

  useEffect(() => () => {
    sceneRef.current?.dispose();
    sceneRef.current = null;
  }, []);

  const item = items[index] || {};
  const product = products.find((p) => p.slug === item.slug);
  const price = product ? formatBRL(product.min_price_cents) : item.priceLabel;
  const href = `/produto/${encodeURIComponent(item.slug || '')}`;

  return (
    <div
      className={`vivi3d${ready ? ' is-ready' : ''}${item.poster ? ' vivi3d--studio' : ''}`}
      style={{
        '--vivi3d-bg': item.backdrop || '#efe4d4',
        '--vivi3d-glow': item.glow || '#fffaf2',
        '--vivi3d-accent': item.label?.accent || accent,
      }}
    >
      <span className="vivi3d__orb" aria-hidden="true" />
      {(item.poster || fallback) && (
        <img className="vivi3d__fallback" src={item.poster || fallback} alt="" width="720" height="900" fetchPriority="high" aria-hidden={ready} />
      )}
      <div
        ref={hostRef}
        className="vivi3d__host"
        role="img"
        aria-label={`Mostruário 3D dos produtos da Vivi Naturalis: ${items.map((i) => i.name).join(', ')}`}
      />

      {item.badge && <span className="vivi3d__badge">{item.badge}</span>}

      {!ready && mode !== 'unavailable' && (
        <button
          type="button"
          className="vivi3d__launch"
          disabled={mode === 'loading'}
          onClick={() => setMode('loading')}
        >
          {mode === 'loading' ? 'Carregando 3D…' : 'Ver em 3D'}
        </button>
      )}
      {mode === 'unavailable' && <span className="vivi3d__launch" role="status">3D indisponível</span>}

      {ready && hint && <span className="vivi3d__hint" aria-hidden="true">Arraste para girar</span>}

      {ready && items.length > 1 && (
        <div className="vivi3d__picker" role="tablist" aria-label="Escolher produto do mostruário">
          {items.map((it, i) => (
            <button
              key={it.slug}
              type="button"
              role="tab"
              aria-selected={i === index}
              className={`vivi3d__chip${i === index ? ' is-active' : ''}`}
              onClick={() => sceneRef.current?.show(i, i > index ? 1 : -1)}
            >
              {it.short || it.name}
            </button>
          ))}
        </div>
      )}

      <Link href={href} className="vivi3d__card" key={item.slug}>
        <strong>{item.name}</strong>
        {price && <span>{price}</span>}
        <em>Ver produto</em>
      </Link>
    </div>
  );
}
