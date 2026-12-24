/**
 * Onda de toque: nasce no ponto em que a pessoa encosta e some sozinha.
 * Um único ouvinte no documento atende <Button>, <ToggleButton> e links .btn,
 * inclusive os que aparecem depois. Quem pede menos movimento não vê a onda.
 */
const TARGETS = '.button, .btn, .toggle-button, .header-rx-link';

export function initRipple(root = document) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const onPointerDown = (event) => {
    if (reduced.matches || event.button > 0) return;
    const target = event.target instanceof Element ? event.target.closest(TARGETS) : null;
    if (!target || target.matches(':disabled, [data-disabled="true"], [aria-disabled="true"]')) return;

    const box = target.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    // raio até o canto mais distante: a onda cobre o botão inteiro
    const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));

    const layer = document.createElement('span');
    layer.className = 'ripple-layer';
    layer.setAttribute('aria-hidden', 'true');
    const wave = document.createElement('span');
    wave.className = 'ripple-wave';
    wave.style.cssText = `left:${x - radius}px;top:${y - radius}px;width:${radius * 2}px;height:${radius * 2}px`;
    layer.append(wave);
    target.append(layer);

    const clear = () => layer.remove();
    wave.addEventListener('animationend', clear, { once: true });
    window.setTimeout(clear, 1000);
  };

  // na captura: o React Aria interrompe o evento antes de ele subir até aqui
  root.addEventListener('pointerdown', onPointerDown, true);
  return () => root.removeEventListener('pointerdown', onPointerDown, true);
}
