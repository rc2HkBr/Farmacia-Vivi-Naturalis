import React, { useEffect, useRef, useState } from 'react';
import { NumberPopIn } from './NumberPopIn.jsx';
import { cssTimeToMs, formatBRL } from '../utils/format.js';

function DemoButton({ children, ...props }) {
  return (
    <button type="button" className="demo-btn" {...props}>
      {children}
    </button>
  );
}

function NumberDemo() {
  const [value, setValue] = useState(1299);
  return (
    <div className="demo-card">
      <h3>Number pop-in</h3>
      <p>Dígitos alterados sobem em um tambor 3D, com mola e blur.</p>
      <div className="demo-number">
        <NumberPopIn value={formatBRL(value)} />
      </div>
      <DemoButton onClick={() => setValue((current) => current + 137)}>
        Atualizar número
      </DemoButton>
    </div>
  );
}

function ModalDemo() {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const openModal = () => {
    clearTimeout(timer.current);
    setClosing(false);
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setClosing(true);
    timer.current = setTimeout(() => setClosing(false), 150);
  };

  return (
    <div className="demo-card">
      <h3>Modal open / close</h3>
      <p>O painel cresce do centro com uma saída mais rápida ao fechar.</p>
      <div className="demo-stage">
        <DemoButton onClick={openModal}>Abrir modal</DemoButton>
        <div
          className={`demo-backdrop${open ? ' is-open' : ''}`}
          onClick={closeModal}
          aria-hidden="true"
        />
        <div
          className={`t-modal demo-modal${open ? ' is-open' : ''}${closing ? ' is-closing' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Exemplo de modal"
        >
          <strong>Seu orçamento está pronto</strong>
          <p>Este é um exemplo do modal com a transição do transitions.dev.</p>
          <DemoButton onClick={closeModal}>Fechar</DemoButton>
        </div>
      </div>
    </div>
  );
}

function DropdownDemo() {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const openMenu = () => {
    clearTimeout(timer.current);
    setClosing(false);
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    setClosing(true);
    timer.current = setTimeout(() => setClosing(false), 150);
  };

  return (
    <div className="demo-card">
      <h3>Menu dropdown</h3>
      <p>O menu cresce a partir do canto do botão e recolhe ao fechar.</p>
      <div className="demo-dropdown-wrap">
        <DemoButton
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => (open ? closeMenu() : openMenu())}
        >
          Abrir menu
        </DemoButton>
        <div
          className={`t-dropdown demo-dropdown${open ? ' is-open' : ''}${closing ? ' is-closing' : ''}`}
          data-origin="top-left"
          role="menu"
        >
          <button type="button" role="menuitem" onClick={closeMenu}>
            Enviar receita
          </button>
          <button type="button" role="menuitem" onClick={closeMenu}>
            Ver catálogo
          </button>
          <button type="button" role="menuitem" onClick={closeMenu}>
            Falar no WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

const TODO_ITEMS = [
  'Conferir receita',
  'Separar ativos',
  'Conferir qualidade',
  'Embalar e entregar',
];

function TodoDemo() {
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;

    let drag = null;
    let pending = null;

    const slot = () => {
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      return list.children[0].getBoundingClientRect().height + gap;
    };

    const duration = (name, fallback) =>
      cssTimeToMs(getComputedStyle(document.documentElement).getPropertyValue(name), fallback);

    const onDown = (event) => {
      const item = event.target.closest('.t-reorder-item');
      if (!item || event.button !== 0) return;
      if (pending) {
        clearTimeout(pending.timer);
        pending.run();
      }
      const rows = Array.from(list.children);
      drag = {
        item,
        rows,
        from: rows.indexOf(item),
        to: rows.indexOf(item),
        startY: event.clientY,
        step: slot(),
      };
      try {
        item.setPointerCapture(event.pointerId);
      } catch {
        // pointer capture is optional
      }
      item.classList.add('is-dragging');
      item.style.setProperty('--dy', '0px');
    };

    const onMove = (event) => {
      if (!drag) return;
      const dy = event.clientY - drag.startY;
      drag.item.style.setProperty('--dy', `${dy}px`);
      const to = Math.max(
        0,
        Math.min(drag.rows.length - 1, drag.from + Math.round(dy / drag.step))
      );
      if (to === drag.to) return;
      drag.to = to;
      drag.rows.forEach((row, index) => {
        if (row === drag.item) return;
        let shift = 0;
        if (drag.from < to && index > drag.from && index <= to) shift = -drag.step;
        if (drag.from > to && index >= to && index < drag.from) shift = drag.step;
        row.style.transform = `translateY(${shift}px)`;
      });
    };

    const end = () => {
      if (!drag) return;
      const currentDrag = drag;
      drag = null;
      currentDrag.item.classList.remove('is-dragging');
      currentDrag.item.style.setProperty(
        '--rest',
        `${(currentDrag.to - currentDrag.from) * currentDrag.step}px`
      );
      currentDrag.item.classList.add('is-settling');

      const run = () => {
        if (!pending) return;
        pending = null;
        const ref =
          currentDrag.rows[currentDrag.to > currentDrag.from ? currentDrag.to + 1 : currentDrag.to];
        list.insertBefore(currentDrag.item, ref || null);
        currentDrag.rows.forEach((row) => {
          row.style.transition = 'none';
          row.style.transform = '';
          row.style.removeProperty('--dy');
          row.style.removeProperty('--rest');
        });
        currentDrag.item.classList.remove('is-settling');
        void list.offsetHeight;
        currentDrag.rows.forEach((row) => {
          row.style.transition = '';
        });
      };

      pending = {
        run,
        timer: setTimeout(run, duration('--reorder-drop', 260)),
      };
    };

    list.addEventListener('pointerdown', onDown);
    list.addEventListener('pointermove', onMove);
    list.addEventListener('pointerup', end);
    list.addEventListener('pointercancel', end);

    return () => {
      list.removeEventListener('pointerdown', onDown);
      list.removeEventListener('pointermove', onMove);
      list.removeEventListener('pointerup', end);
      list.removeEventListener('pointercancel', end);
      if (pending) clearTimeout(pending.timer);
    };
  }, []);

  return (
    <div className="demo-card demo-card--wide">
      <h3>To-do reorder</h3>
      <p>Arraste uma etapa. As outras abrem espaço e a linha pousa no lugar.</p>
      <ul className="t-reorder demo-reorder" ref={listRef}>
        {TODO_ITEMS.map((item, index) => (
          <li key={item} className="t-reorder-item demo-reorder-item">
            <span className="demo-reorder-dot">{String(index + 1).padStart(2, '0')}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TransitionsShowcase() {
  return (
    <section className="demo-transitions" aria-labelledby="demo-transitions-title">
      <div className="demo-transitions__head">
        <span className="eyebrow">transitions.dev</span>
        <h2 id="demo-transitions-title" className="section-title" style={{ fontSize: '2rem' }}>
          Movimento que guia
        </h2>
        <p>Transições instaladas no projeto, com os tokens de movimento da marca.</p>
      </div>
      <div className="demo-transitions__grid">
        <NumberDemo />
        <ModalDemo />
        <DropdownDemo />
        <TodoDemo />
      </div>
    </section>
  );
}
