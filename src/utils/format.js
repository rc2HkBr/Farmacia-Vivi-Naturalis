import { brand } from '../config/brand.js';

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(cents) {
  const n = Number.isFinite(Number(cents)) ? Math.round(Number(cents)) : 0;
  return brl.format(n / 100);
}

export function calcPixCents(priceCents, pixDiscountBps = 500) {
  const base = Math.max(0, Math.round(Number(priceCents) || 0));
  const discount = Math.round((base * Number(pixDiscountBps || 0)) / 10000);
  return Math.max(0, base - discount);
}

export function parseReaisToCents(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 0 ? Math.round(value) : 0;
  }
  const raw = String(value ?? '').replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!raw) return 0;

  let normalized = raw;
  if (raw.includes(',') && raw.includes('.')) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
  } else if (raw.includes(',')) {
    normalized = raw.replace(',', '.');
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

/** Lê um tempo do CSS em milissegundos. O build encurta "3000ms" para "3s". */
export function cssTimeToMs(raw, fallback) {
  const text = String(raw ?? '').trim();
  const value = parseFloat(text);
  if (!Number.isFinite(value)) return fallback;
  return /\ds$/.test(text) ? value * 1000 : value;
}

export function formatCashLine(cash) {
  if (!cash) return '';
  if (!cash.need_change) return 'Sem necessidade de troco';
  return `Troco para ${formatBRL(cash.change_for_cents)} (troco: ${formatBRL(cash.change_cents)})`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Three-phase text states swap (transitions.dev):
 * 1. .is-exit -> old text slides up with blur
 * 2. After --text-swap-dur, swap textContent + .is-enter-start + reflow
 * 3. Remove .is-enter-start -> new text animates back to rest
 */
export function swapTextState(el, nextText) {
  if (!el) return;
  if (el._swapTimer) {
    clearTimeout(el._swapTimer);
    el._swapTimer = null;
  }
  const dur =
    cssTimeToMs(getComputedStyle(document.documentElement).getPropertyValue('--text-swap-dur'), 150);

  el.classList.add('is-exit');
  el._swapTimer = setTimeout(() => {
    el.textContent = nextText;
    el.classList.remove('is-exit');
    el.classList.add('is-enter-start');
    void el.offsetHeight;
    el.classList.remove('is-enter-start');
    el._swapTimer = null;
  }, dur);
}

/**
 * Markup e disparo da animação Success check (transitions.dev),
 * calibrando stroke-dasharray dinamicamente via getTotalLength().
 */
export function renderSuccessCheckMarkup(size = 52) {
  return `
    <span class="t-success-check" data-state="out" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none">
        <circle cx="24" cy="24" r="22" fill="var(--color-success-soft)" stroke="var(--color-success)" stroke-width="2" />
        <path d="M13 25 L21 33 L36 16" stroke="var(--color-success)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </span>
  `;
}

export function triggerSuccessCheck(rootEl = document) {
  const checks = rootEl.querySelectorAll('.t-success-check');
  checks.forEach((check) => {
    const path = check.querySelector('svg path');
    if (path && typeof path.getTotalLength === 'function') {
      const len = Math.ceil(path.getTotalLength()) + 1;
      path.style.strokeDasharray = String(len);
      path.style.strokeDashoffset = String(len);
    }
    check.setAttribute('data-state', 'out');
    void check.offsetWidth;
    check.setAttribute('data-state', 'in');
  });
}

/**
 * Error state shake (transitions.dev):
 * Aciona .is-error + .is-shaking com auto-reversão após --revert-hold
 * e cancelamento imediato ao digitar no campo.
 */
export function bindErrorClearOnInput(wrap) {
  if (!wrap || wrap._errorClearBound) return;
  wrap._errorClearBound = true;
  const input = wrap.querySelector('.t-input');
  const inputEl = wrap.querySelector('input, textarea') || input;
  inputEl?.addEventListener('input', () => {
    if (wrap._revertTimer) {
      clearTimeout(wrap._revertTimer);
      wrap._revertTimer = null;
    }
    wrap.classList.remove('is-error');
    input?.classList.remove('is-error');
  });
}

export function triggerErrorShake(wrap, message = '') {
  if (!wrap) return;
  const input = wrap.querySelector('.t-input');
  const msgEl = wrap.querySelector('.t-error-msg');
  if (!input) return;

  bindErrorClearOnInput(wrap);
  if (msgEl && message) msgEl.textContent = message;

  const cs = getComputedStyle(document.documentElement);
  const ms = (name, fb) => cssTimeToMs(cs.getPropertyValue(name), fb);

  wrap.classList.add('is-error');
  input.classList.add('is-error');

  input.classList.remove('is-shaking');
  void input.offsetWidth;
  input.classList.add('is-shaking');

  const shakeMs = ms('--shake-dur-a', 80) * 2 + ms('--shake-dur-b', 60) * 2;
  setTimeout(() => input.classList.remove('is-shaking'), shakeMs + 20);

  if (wrap._revertTimer) clearTimeout(wrap._revertTimer);
  const hold = ms('--revert-hold', 3000);
  wrap._revertTimer = setTimeout(() => {
    wrap._revertTimer = null;
    wrap.classList.remove('is-error');
    input.classList.remove('is-error');
  }, shakeMs + hold);
}

/**
 * Tabs sliding (transitions.dev):
 * Escreve offsetLeft / offsetWidth na pill sem transição no paint inicial / resize,
 * e anima suavemente nas trocas de aba.
 */
export function initSlidingTabs(bar, onChange) {
  if (!bar) return;
  const pill = bar.querySelector('.t-tabs-pill');
  const tabs = [...bar.querySelectorAll('.t-tab')];
  if (!pill || !tabs.length) return;

  function moveTo(tab, animate) {
    if (!tab) return;
    if (!animate) {
      const prev = pill.style.transition;
      pill.style.transition = 'none';
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
      void pill.offsetWidth;
      pill.style.transition = prev;
    } else {
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
    }
  }

  const active = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (tab.getAttribute('aria-selected') === 'true') return;
      tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
      moveTo(tab, true);
      if (typeof onChange === 'function') onChange(tab.dataset.tabValue ?? '', tab);
    });
  });

  requestAnimationFrame(() => moveTo(active(), false));
  const onResize = () => moveTo(active(), false);
  window.addEventListener('resize', onResize);
}

/**
 * Menu dropdown (transitions.dev):
 * Abre com .is-open e fecha via .is-closing aguardando --dropdown-close-dur.
 */
export function openDropdownMenu(dropdown) {
  if (!dropdown) return;
  if (dropdown._closeTimer) {
    clearTimeout(dropdown._closeTimer);
    dropdown._closeTimer = null;
  }
  dropdown.setAttribute('aria-hidden', 'false');
  dropdown.classList.remove('is-closing');
  void dropdown.offsetWidth;
  dropdown.classList.add('is-open');
}

export function closeDropdownMenu(dropdown) {
  if (!dropdown || !dropdown.classList.contains('is-open')) return;
  const closeMs =
    cssTimeToMs(getComputedStyle(document.documentElement).getPropertyValue('--dropdown-close-dur'), 150);
  dropdown.classList.remove('is-open');
  dropdown.classList.add('is-closing');
  dropdown.setAttribute('aria-hidden', 'true');
  if (dropdown._closeTimer) clearTimeout(dropdown._closeTimer);
  dropdown._closeTimer = setTimeout(() => {
    dropdown.classList.remove('is-closing');
    dropdown._closeTimer = null;
  }, closeMs);
}

export function showToast(message, { variant = 'default', durationMs = 2800 } = {}) {
  if (typeof document === 'undefined' || !message) return null;

  let viewport = document.getElementById('toast-viewport');
  if (!viewport) {
    viewport = document.createElement('div');
    viewport.id = 'toast-viewport';
    viewport.className = 'toast-viewport';
    viewport.setAttribute('aria-live', 'polite');
    viewport.setAttribute('aria-atomic', 'false');
    document.body.appendChild(viewport);
  }

  while (viewport.children.length >= 3) {
    const oldest = viewport.firstElementChild;
    if (oldest?._dismiss) {
      oldest._dismiss();
    } else {
      oldest?.remove();
    }
  }

  const toast = document.createElement('div');
  const variantClass = variant === 'success' ? ' is-success' : variant === 'error' ? ' is-error' : '';
  toast.className = `toast-card t-toast${variantClass}`;
  toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.textContent = String(message);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Fechar notificação');
  closeBtn.textContent = '×';

  toast.append(text, closeBtn);
  viewport.appendChild(toast);

  // Commit initial .t-toast hidden styles before entering .is-open
  void toast.offsetWidth;
  toast.classList.add('is-open');

  let dismissed = false;
  let autoTimer = null;
  let removeTimer = null;

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    if (autoTimer) clearTimeout(autoTimer);
    const rawClose = getComputedStyle(document.documentElement).getPropertyValue('--toast-close').trim();
    const closeMs = rawClose.endsWith('ms')
      ? parseFloat(rawClose)
      : rawClose.endsWith('s')
        ? parseFloat(rawClose) * 1000
        : parseFloat(rawClose) || 250;
    toast.classList.remove('is-open');
    removeTimer = setTimeout(() => {
      toast.remove();
      removeTimer = null;
    }, closeMs + 30);
  };

  toast._dismiss = dismiss;
  closeBtn.addEventListener('click', dismiss);

  if (durationMs > 0) {
    autoTimer = setTimeout(dismiss, durationMs);
  }

  return { dismiss, element: toast };
}

export function renderThinkingStatesMarkup(states = [], { id = '', className = '' } = {}) {
  const longest = states.reduce((a, b) => (b.length > a.length ? b : a), '') || states[0] || '';
  const initial = states[0] || '';
  const idAttr = id ? ` id="${escapeHtml(id)}"` : '';
  const extraClass = className ? ` ${escapeHtml(className)}` : '';
  return `<span${idAttr} class="t-think${extraClass}" role="status" aria-live="polite"><span class="t-think-sizer" aria-hidden="true">${escapeHtml(longest)}</span><span class="t-think-text" data-text="${escapeHtml(initial)}">${escapeHtml(initial)}</span></span>`;
}

export function startThinkingStates(box, states = []) {
  if (!box || !Array.isArray(states) || states.length === 0) {
    return { stop() {} };
  }

  let live = box.querySelector('.t-think-text');
  if (!live) return { stop() {} };

  let idx = 0;
  let stopped = false;
  let holdTimer = null;
  let gapTimer = null;
  let endTimer = null;

  const ms = (name, fb) => {
    const raw = getComputedStyle(box).getPropertyValue(name).trim();
    const v = raw.endsWith('ms')
      ? parseFloat(raw)
      : raw.endsWith('s')
        ? parseFloat(raw) * 1000
        : parseFloat(raw);
    return Number.isFinite(v) ? v : fb;
  };

  const setText = (el, value) => {
    el.textContent = value;
    el.setAttribute('data-text', value);
  };

  setText(live, states[0]);
  if (states.length === 1) {
    return { stop() { stopped = true; } };
  }

  const cycle = () => {
    if (stopped || !box.isConnected) return;
    holdTimer = setTimeout(() => {
      if (stopped || !box.isConnected) return;
      const swap = ms('--think-swap', 150);
      const gap = ms('--think-gap', 50);
      const leaving = live;
      idx = (idx + 1) % states.length;

      leaving.classList.add('is-exit');

      const next = document.createElement('span');
      next.className = 't-think-text is-enter-start';
      setText(next, states[idx]);
      box.appendChild(next);
      live = next;

      const release = () => {
        if (stopped || !next.isConnected) return;
        void next.offsetWidth; // flush the enter-start rest state
        next.classList.remove('is-enter-start');
      };
      if (gap > 0) gapTimer = setTimeout(release, gap);
      else release();

      endTimer = setTimeout(() => {
        leaving.remove();
        cycle();
      }, swap + gap);
    }, ms('--think-hold', 2000));
  };

  cycle();

  return {
    stop() {
      stopped = true;
      clearTimeout(holdTimer);
      clearTimeout(gapTimer);
      clearTimeout(endTimer);
    },
  };
}

export function renderReasoningStreamMarkup(lines = [], { id = '', className = '' } = {}) {
  const idAttr = id ? ` id="${escapeHtml(id)}"` : '';
  const extraClass = className ? ` ${escapeHtml(className)}` : '';
  const items = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  return `
    <div${idAttr} class="t-reason reason-stream-card${extraClass}">
      <div class="t-reason-viewport">
        <div class="t-reason-scroll">
          <div class="t-reason-text">${items}</div>
        </div>
      </div>
    </div>
  `.trim();
}

export function startReasoningStream(box) {
  if (!box || typeof window === 'undefined') return { stop() {} };
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return { stop() {} };
  }

  const scroll = box.querySelector('.t-reason-scroll');
  const text = scroll?.querySelector('.t-reason-text');
  if (!scroll || !text) return { stop() {} };

  if (scroll.children.length < 2) {
    const clone = text.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    scroll.appendChild(clone);
  }

  const num = (name, fb) => {
    const raw = getComputedStyle(box).getPropertyValue(name).trim();
    const v = raw.endsWith('ms')
      ? parseFloat(raw)
      : raw.endsWith('s')
        ? parseFloat(raw) * 1000
        : parseFloat(raw);
    return Number.isFinite(v) ? v : fb;
  };

  let offset = 0;
  let stopped = false;
  let holdTimer = null;
  let stepTimer = null;

  const step = () => {
    if (stopped || !scroll.isConnected) return;
    holdTimer = setTimeout(() => {
      if (stopped || !scroll.isConnected) return;
      const lineH = parseFloat(getComputedStyle(text).lineHeight) || 22;
      const stepPx = lineH * num('--reason-lines', 2);
      const dur = num('--reason-step', 500);
      const ease = getComputedStyle(box).getPropertyValue('--reason-ease').trim() || 'ease-out';
      offset += stepPx;
      scroll.style.transition = `transform ${dur}ms ${ease}`;
      scroll.style.transform = `translateY(${-offset}px)`;
      stepTimer = setTimeout(() => {
        if (stopped || !scroll.isConnected) return;
        const copyH = text.offsetHeight;
        if (copyH > 0 && offset >= copyH) {
          offset -= copyH;
          scroll.style.transition = 'none';
          scroll.style.transform = `translateY(${-offset}px)`;
          void scroll.offsetWidth; // flush before the next tween
        }
        step();
      }, dur + 30);
    }, num('--reason-hold', 840));
  };

  step();

  return {
    stop() {
      stopped = true;
      clearTimeout(holdTimer);
      clearTimeout(stepTimer);
    },
  };
}

export function initAvatarGroupHover(container = document) {
  if (!container || typeof document === 'undefined') return;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const cs = getComputedStyle(document.documentElement);
  const num = (name, fb) => cssTimeToMs(cs.getPropertyValue(name), fb);
  const ease = (name, fb) => cs.getPropertyValue(name).trim() || fb;

  container.querySelectorAll('.t-avatar-group').forEach((root) => {
    if (root.dataset.avatarInit === '1') return;
    root.dataset.avatarInit = '1';

    const avatars = Array.from(root.querySelectorAll('.t-avatar'));
    if (!avatars.length) return;

    const setShifts = (activeIdx, phase) => {
      const lift = num('--avatar-lift', -4);
      const falloff = num('--avatar-falloff', 0.45);
      const scale = num('--avatar-scale', 1.05);
      const tf =
        phase === 'out'
          ? ease('--avatar-ease-out', 'cubic-bezier(0.34, 3.85, 0.64, 1)')
          : ease('--avatar-ease-in', 'cubic-bezier(0.22, 1, 0.36, 1)');

      avatars.forEach((el, i) => {
        el.style.transitionTimingFunction = tf;
        if (activeIdx == null) {
          el.style.setProperty('--shift', '0px');
          el.style.setProperty('--scale-active', '1');
          return;
        }
        const d = Math.abs(i - activeIdx);
        el.style.setProperty('--shift', `${(lift * Math.pow(falloff, d)).toFixed(3)}px`);
        el.style.setProperty('--scale-active', i === activeIdx ? String(scale) : '1');
      });
    };

    avatars.forEach((el, i) => {
      el.addEventListener('mouseenter', () => setShifts(i, 'in'));
      el.addEventListener('focusin', () => setShifts(i, 'in'));
    });
    root.addEventListener('mouseleave', () => setShifts(null, 'out'));
    root.addEventListener('focusout', (e) => {
      if (!root.contains(e.relatedTarget)) {
        setShifts(null, 'out');
      }
    });
  });
}

export function initCardTilt(container = document, maxDeg = 14) {
  if (!container || typeof window === 'undefined') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  container.querySelectorAll('.t-tilt').forEach((tilt) => {
    if (tilt.dataset.tiltInit === '1') return;
    const card = tilt.querySelector('.t-tilt-card');
    if (!card) return;
    tilt.dataset.tiltInit = '1';

    const reset = () => {
      tilt.classList.remove('is-hover');
      card.classList.remove('is-tilting');
      card.style.setProperty('--tilt-rx', '0deg');
      card.style.setProperty('--tilt-ry', '0deg');
    };

    const track = (e) => {
      if (reduce?.matches) return;
      const r = tilt.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      tilt.classList.add('is-hover');
      card.classList.add('is-tilting');
      card.style.setProperty('--tilt-ry', `${((px - 0.5) * maxDeg).toFixed(2)}deg`);
      card.style.setProperty('--tilt-rx', `${((0.5 - py) * maxDeg).toFixed(2)}deg`);
      card.style.setProperty('--tilt-gx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--tilt-gy', `${(py * 100).toFixed(1)}%`);
    };

    tilt.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') {
        try {
          tilt.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    });
    tilt.addEventListener('pointermove', track);
    tilt.addEventListener('pointerup', reset);
    tilt.addEventListener('pointercancel', reset);
    tilt.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') reset();
    });
  });
}

export function buildWhatsAppTriageMessage({
  topicLabel,
  customerName = '',
  location = '',
  productRef = '',
  details = '',
  pagePath = '/',
  answers = [],
  productRefLabel = 'Fórmula / Protocolo',
}) {
  const answered = answers.filter((a) => a?.question && a?.answer);
  const lines = [
    `Olá *${brand.name}*! Vim pelo site e gostaria de atendimento:`,
    '',
    `*Assunto:* ${topicLabel}`,
    ...(customerName.trim() ? [`*Nome:* ${customerName.trim()}`] : []),
    ...(location.trim() ? [`*Cidade / Bairro:* ${location.trim()}`] : []),
    ...(productRef.trim() ? [`*${productRefLabel}:* ${productRef.trim()}`] : []),
    ...answered.map((a) => `*${a.question}* ${a.answer}`),
    `*Página:* ${pagePath}`,
    ...(details.trim() ? ['', `*Resumo:* ${details.trim()}`] : []),
  ];
  return lines.join('\n');
}

/** "1 dia útil", "3 dias úteis" */
export function diasUteis(days) {
  const n = Number(days) || 0;
  return `${n} ${n === 1 ? 'dia útil' : 'dias úteis'}`;
}
