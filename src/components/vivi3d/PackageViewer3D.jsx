import React, { useEffect, useRef, useState } from 'react';

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Uma embalagem 3D girável (arrastar / tocar). Mostra `fallback` (imagem)
 * até o Three.js carregar ou se não houver WebGL.
 */
export function PackageViewer3D({ config, fallback, className = '', open = false }) {
  const hostRef = useRef(null);
  const viewerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [nearViewport, setNearViewport] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (nearViewport || !hostRef.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: '180px' });
    observer.observe(hostRef.current);
    return () => observer.disconnect();
  }, [nearViewport]);

  const shouldLoad = nearViewport || open;
  useEffect(() => {
    if (!shouldLoad || !config || !hostRef.current) return undefined;
    let disposed = false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (viewerRef.current) {
      viewerRef.current.setConfig(config);
      return undefined;
    }
    if (!supportsWebGL()) return undefined;
    import('./showcaseScene.js')
      .then(({ createViewer }) => createViewer(hostRef.current, config, { reducedMotion }))
      .then((viewer) => {
        if (disposed) {
          viewer.dispose();
          return;
        }
        viewerRef.current = viewer;
        setReady(true);
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [config, shouldLoad]);

  useEffect(() => {
    viewerRef.current?.setOpen?.(open);
  }, [open, ready]);

  useEffect(
    () => () => {
      viewerRef.current?.dispose();
      viewerRef.current = null;
    },
    [],
  );

  return (
    <div
      className={`pkg3d${ready ? ' is-ready' : ''} ${className}`.trim()}
      style={
        config?.backdrop
          ? { '--pkg3d-bg': config.backdrop, '--pkg3d-glow': config.glow || '#fffaf2' }
          : undefined
      }
    >
      {config?.backdrop && <span className="pkg3d__orb" aria-hidden="true" />}
      {fallback && typeof fallback === 'string' && <img className="pkg3d__fallback" src={fallback} alt="" aria-hidden="true" />}
      {fallback && typeof fallback !== 'string' && <div className="pkg3d__fallback">{fallback}</div>}
      <div ref={hostRef} className="pkg3d__host" />
      {ready && <span className="pkg3d__hint" aria-hidden="true">↔ arraste</span>}
    </div>
  );
}
