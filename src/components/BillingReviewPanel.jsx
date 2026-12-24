import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { brand } from '../config/brand.js';
import { formatBRL, showToast } from '../utils/format.js';
import { apiClient } from '../api/client.js';

const TABS = ['Remédios', 'Avisos', 'Perfil'];

const DEMO_MEDS = [
  {
    id: 'demo-minoxidil',
    name: 'Minoxidil 5% loção',
    detail: '60 ml · 1x ao dia',
    status: 'Entregue',
    tone: 'green',
  },
  {
    id: 'demo-hialuronico',
    name: 'Ácido hialurônico sérum',
    detail: '30 ml · à noite',
    status: 'Em preparo',
    tone: 'orange',
  },
  {
    id: 'demo-melatonina',
    name: 'Melatonina 3 mg',
    detail: '60 cápsulas',
    status: 'Receita nova',
    tone: 'purple',
  },
];

const DEMO_CHARGE = {
  id: 'exemplo-1042',
  label: 'Receita #1042',
  subtitle: 'Dra. Helena Prado',
  items: [
    { name: 'Melatonina 3 mg', cents: 4800 },
    { name: 'Sérum hialurônico', cents: 7250 },
    { name: 'Taxa de manipulação', cents: 1500 },
  ],
  totalCents: 13550,
};

function IconFlask() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M9.75 3.104v5.714a2.25 2.25 0 0 1-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 0 1 4.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0 1 12 15a9.065 9.065 0 0 0-6.23-.693L5 14.5m14.8.8 1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0 1 12 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
    </svg>
  );
}

function IconReceipt() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
    </svg>
  );
}

function IconFile() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      <path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
    </svg>
  );
}

function IconMail() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg
      className="br-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg
      className="br-chev"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M4.46967 6.46967C4.76256 6.17678 5.23744 6.17678 5.53033 6.46967L8 8.93934L10.4697 6.46967C10.7626 6.17678 11.2374 6.17678 11.5303 6.46967C11.8232 6.76256 11.8232 7.23744 11.5303 7.53033L8.53033 10.5303C8.23744 10.8232 7.76256 10.8232 7.46967 10.5303L4.46967 7.53033C4.17678 7.23744 4.17678 6.76256 4.46967 6.46967Z"
        transform="rotate(-90 8 8)"
        style={{ fill: 'currentColor', stroke: 'none' }}
      />
    </svg>
  );
}

function IconClose() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.25"
      aria-hidden="true"
    >
      <path d="M6 18 18 6M6 6l12 12" />
    </svg>
  );
}

function cssMs(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

function initialsOf(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function isCancelled(order) {
  return (
    order.order_status === 'cancelado' ||
    ['cancelled', 'expired', 'refunded'].includes(order.payment_status)
  );
}

function medStatus(order) {
  if (isCancelled(order)) return { status: 'Cancelado', tone: 'purple' };
  if (order.order_status === 'entregue' || order.order_status === 'pronto_para_retirada') {
    return { status: 'Entregue', tone: 'green' };
  }
  if (
    ['em_manipulacao', 'em_conferencia_farmaceutica', 'controle_de_qualidade'].includes(
      order.order_status
    )
  ) {
    return { status: 'Em preparo', tone: 'orange' };
  }
  if (order.payment_status === 'pending' || order.order_status === 'recebido') {
    return { status: 'Receita nova', tone: 'purple' };
  }
  return { status: 'Em andamento', tone: 'orange' };
}

function useToDoReorder(listRef, onReorder) {
  const callbackRef = useRef(onReorder);
  callbackRef.current = onReorder;

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;

    let drag = null;
    let pending = null;

    const slot = () => {
      const first = list.children[0];
      if (!first) return 0;
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      return first.getBoundingClientRect().height + gap;
    };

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
      if (!drag || !drag.step) return;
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
      const current = drag;
      drag = null;
      current.item.classList.remove('is-dragging');
      current.item.style.setProperty(
        '--rest',
        `${(current.to - current.from) * current.step}px`
      );
      current.item.classList.add('is-settling');

      const run = () => {
        if (!pending) return;
        pending = null;
        const reference =
          current.rows[current.to > current.from ? current.to + 1 : current.to];
        list.insertBefore(current.item, reference || null);
        current.rows.forEach((row) => {
          row.style.transition = 'none';
          row.style.transform = '';
          row.style.removeProperty('--dy');
          row.style.removeProperty('--rest');
        });
        current.item.classList.remove('is-settling');
        void list.offsetHeight;
        current.rows.forEach((row) => {
          row.style.transition = '';
        });
        const order = Array.from(list.children)
          .map((row) => row.dataset.id)
          .filter(Boolean);
        callbackRef.current?.(order);
      };

      pending = {
        run,
        timer: setTimeout(run, cssMs('--reorder-drop', 260)),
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
  }, [listRef]);
}

export function BillingReviewPanel({ profile = null }) {
  const [tabIndex, setTabIndex] = useState(0);
  const [orders, setOrders] = useState([]);
  const [ordersReady, setOrdersReady] = useState(!profile);
  const [meds, setMeds] = useState(DEMO_MEDS);
  const [modalState, setModalState] = useState('closed');
  const [paying, setPaying] = useState(false);
  const [payLabel, setPayLabel] = useState('Revisar e pagar');
  const [payPhase, setPayPhase] = useState('idle');

  const listRef = useRef(null);
  const pillRef = useRef(null);
  const tabRefs = useRef([]);
  const mounted = useRef(false);
  const closeTimer = useRef(null);
  const autoTimer = useRef(null);
  const payTimer = useRef(null);

  useEffect(() => {
    if (!profile) return undefined;
    let active = true;
    setOrdersReady(false);
    apiClient
      .getCustomerOrders()
      .then((res) => {
        if (active) setOrders(res.orders || []);
      })
      .catch(() => {
        if (active) setOrders([]);
      })
      .finally(() => {
        if (active) setOrdersReady(true);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const pendingOrder = orders.find(
    (order) => order.payment_status === 'pending' && !isCancelled(order)
  );

  const realMeds = orders
    .flatMap((order) => {
      const status = medStatus(order);
      return (order.items || []).slice(0, 1).map((item) => ({
        id: `${order.order_number}-${item.sku}`,
        name: item.product_name,
        detail:
          [item.size, item.quantity ? `${item.quantity}×` : ''].filter(Boolean).join(' · ') ||
          'Fórmula manipulada',
        ...status,
      }));
    })
    .slice(0, 4);

  useEffect(() => {
    if (!ordersReady) return;
    if (realMeds.length) {
      setMeds(realMeds);
    } else {
      setMeds(DEMO_MEDS);
    }
    // The med list is rebuilt when the orders request settles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordersReady, orders]);

  const usingDemoMeds = !realMeds.length;
  const charge = pendingOrder
    ? {
        id: pendingOrder.order_number,
        label: `Pedido ${pendingOrder.order_number}`,
        subtitle: pendingOrder.prescription_protocol
          ? `Receita ${pendingOrder.prescription_protocol}`
          : 'Cobrança pendente',
        items: (pendingOrder.items || []).map((item) => ({
          name: `${item.quantity}× ${item.product_name}`,
          cents: item.total_cents || item.unit_price_cents * item.quantity,
        })),
        totalCents: pendingOrder.total_cents,
      }
    : DEMO_CHARGE;

  const chargeIsDemo = !pendingOrder;

  useEffect(() => {
    // a cobrança de exemplo só abre se a pessoa pedir; a de verdade abre sozinha
    if (!ordersReady || chargeIsDemo) return undefined;
    const key = `vivi-billing-review-${charge.id}`;
    try {
      if (sessionStorage.getItem(key) === '1') return undefined;
    } catch {
      // sessionStorage can be unavailable in private contexts
    }
    autoTimer.current = setTimeout(() => {
      setModalState('open');
      try {
        sessionStorage.setItem(key, '1');
      } catch {
        // ignore storage failures
      }
    }, 900);
    return () => clearTimeout(autoTimer.current);
  }, [charge.id, ordersReady]);

  useEffect(() => {
    const tab = tabRefs.current[tabIndex];
    const pill = pillRef.current;
    if (!tab || !pill) return undefined;

    const place = (animate) => {
      if (!animate) pill.style.transition = 'none';
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
      if (!animate) {
        void pill.offsetWidth;
        pill.style.transition = '';
      }
    };

    if (!mounted.current) {
      place(false);
      mounted.current = true;
    } else {
      place(true);
    }

    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    if (document.fonts?.ready) document.fonts.ready.then(onResize);

    return () => window.removeEventListener('resize', onResize);
  }, [tabIndex]);

  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(autoTimer.current);
      clearTimeout(payTimer.current);
    },
    []
  );

  const openModal = useCallback(() => {
    clearTimeout(closeTimer.current);
    clearTimeout(payTimer.current);
    setPaying(false);
    setPayLabel('Revisar e pagar');
    setPayPhase('idle');
    setModalState('open');
  }, []);

  const closeModal = useCallback(() => {
    setModalState('closing');
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(
      () => setModalState('closed'),
      cssMs('--modal-close-dur', 150)
    );
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && modalState === 'open') closeModal();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalState, closeModal]);

  const handlePay = () => {
    if (paying) return;
    setPaying(true);
    setPayPhase('exit');
    payTimer.current = setTimeout(() => {
      setPayLabel('Pagamento enviado');
      setPayPhase('enter');
      requestAnimationFrame(() => setPayPhase('idle'));
      payTimer.current = setTimeout(() => {
        closeModal();
        if (chargeIsDemo) {
          showToast('Pagamento de demonstração. Nenhuma cobrança real foi feita.', {
            variant: 'success',
          });
        }
      }, 1100);
    }, cssMs('--text-swap-dur', 150));
  };

  const handleReorder = useCallback((order) => {
    setMeds((current) => {
      const byId = new Map(current.map((med) => [med.id, med]));
      const next = order.map((id) => byId.get(id)).filter(Boolean);
      return next.length === current.length ? next : current;
    });
  }, []);

  useToDoReorder(listRef, handleReorder);

  const displayName = profile?.name || 'Marina Souza';
  const firstName = displayName.split(/\s+/)[0];
  const initials = initialsOf(displayName) || 'VN';
  const email = profile?.email || 'marina@exemplo.com';
  const phone = profile?.phone || '(38) 99999-0000';
  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('pt-BR', { year: 'numeric' })
    : null;

  const pageClass = (index) => {
    if (tabIndex === index) return 'br-page is-active';
    return `br-page ${tabIndex > index ? 'is-left' : 'is-right'}`;
  };

  const totalLabel = formatBRL(charge.totalCents);
  const [totalReais, totalCentsPart] = totalLabel.split(',');

  return (
    <div className="billing-review">
      <div className="br-app">
        <header className="br-top">
          <div className="br-who">
            <span
              className="t-av"
              style={{
                '--av-bg': 'var(--accent-soft)',
                '--av-fg': 'var(--vivi-green)',
                '--av-size': '32px',
              }}
              role="img"
              aria-label={displayName}
            >
              {initials}
            </span>
            <div>
              <div className="br-title">{brand.name}</div>
              <div className="br-cap">Manipulados de {firstName}</div>
            </div>
          </div>
          {chargeIsDemo || usingDemoMeds ? <span className="br-demo">Prévia</span> : null}
        </header>

        <div className="t-tabs br-tabs" role="tablist" aria-label="Painel do cliente">
          <span className="t-tabs-pill" ref={pillRef} aria-hidden="true" />
          {TABS.map((label, index) => (
            <button
              key={label}
              type="button"
              className="t-tab"
              id={`br-tab-${index}`}
              role="tab"
              aria-controls={`br-page-${index}`}
              aria-selected={tabIndex === index}
              tabIndex={tabIndex === index ? 0 : -1}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              onClick={() => setTabIndex(index)}
            >
              {label}
              {index === 1 ? <span className="br-count">2</span> : null}
            </button>
          ))}
        </div>

        <div className="br-pages">
          <section
            id="br-page-0"
            role="tabpanel"
            aria-labelledby="br-tab-0"
            className={pageClass(0)}
            aria-hidden={tabIndex !== 0}
            inert={tabIndex !== 0 ? true : undefined}
          >
            <p className="br-hint">Arraste para ordenar a sua rotina</p>
            <ul className="t-reorder br-meds" ref={listRef}>
              {meds.map((med) => (
                <li key={med.id} data-id={med.id} className="t-reorder-item br-med">
                  <IconFlask />
                  <div className="br-txt">
                    <div className="br-nm">{med.name}</div>
                    <div className="br-cap">{med.detail}</div>
                  </div>
                  <span className={`br-badge br-badge--${med.tone}`}>{med.status}</span>
                </li>
              ))}
            </ul>
          </section>

          <section
            id="br-page-1"
            role="tabpanel"
            aria-labelledby="br-tab-1"
            className={pageClass(1)}
            aria-hidden={tabIndex !== 1}
            inert={tabIndex !== 1 ? true : undefined}
          >
            <button type="button" className="br-row br-row--btn" onClick={openModal}>
              <IconReceipt />
              <div className="br-txt">
                <div className="br-nm">
                  Cobrança pendente{' '}
                  {chargeIsDemo ? <span className="br-tag">exemplo</span> : null}
                </div>
                <div className="br-cap">
                  {chargeIsDemo ? 'Toque para ver a revisão' : `Pedido ${charge.id}`}
                </div>
              </div>
              <IconChevron />
            </button>

            <div className="br-row">
              <IconFile />
              <div className="br-txt">
                <div className="br-nm">
                  {pendingOrder?.prescription_protocol
                    ? `Receita ${pendingOrder.prescription_protocol} recebida`
                    : 'Receita recebida'}
                </div>
                <div className="br-cap">Acompanhe a análise farmacêutica</div>
              </div>
            </div>

            <div className="br-row">
              <IconBell />
              <div className="br-txt">
                <div className="br-nm">{brand.hours?.short || 'Atendimento pelo WhatsApp'}</div>
                <div className="br-cap">Resposta em até 1 dia útil</div>
              </div>
            </div>
          </section>

          <section
            id="br-page-2"
            role="tabpanel"
            aria-labelledby="br-tab-2"
            className={pageClass(2)}
            aria-hidden={tabIndex !== 2}
            inert={tabIndex !== 2 ? true : undefined}
          >
            <div className="br-prof">
              <div className="br-nm br-nm--big">{displayName}</div>
              <div className="br-cap">
                {memberSince ? `Cliente desde ${memberSince}` : 'Cliente Vivi Naturalis'}
              </div>
            </div>

            <div className="br-row">
              <IconPhone />
              <div className="br-txt">
                <div className="br-nm">WhatsApp</div>
                <div className="br-cap">{phone}</div>
              </div>
            </div>

            <div className="br-row">
              <IconMail />
              <div className="br-txt">
                <div className="br-nm">E-mail</div>
                <div className="br-cap">{email}</div>
              </div>
            </div>

            <div className="br-row">
              <IconPin />
              <div className="br-txt">
                <div className="br-nm">Atendimento</div>
                <div className="br-cap">Unaí-MG · retirada ou entrega local</div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {createPortal(
        <div className="billing-review billing-review--portal">
      <div
        className={`br-scrim${modalState === 'open' ? ' is-open' : ''}${
          modalState === 'closing' ? ' is-closing' : ''
        }`}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeModal();
        }}
        aria-hidden={modalState === 'closed'}
      >
        <div
          className={`t-modal br-dialog${modalState === 'open' ? ' is-open' : ''}${
            modalState === 'closing' ? ' is-closing' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Revisar cobrança"
          inert={modalState === 'closed' ? true : undefined}
        >
          <div className="br-dh">
            <div>
              <div className="br-title">Revisar cobrança</div>
              <div className="br-cap">
                {charge.label} · {charge.subtitle}
              </div>
            </div>
            <button type="button" className="br-x" aria-label="Fechar" onClick={closeModal}>
              <IconClose />
            </button>
          </div>

          <div className="br-items">
            {charge.items.length ? (
              charge.items.map((item, index) => (
                <div className="br-it" key={`${item.name}-${index}`}>
                  <span>{item.name}</span>
                  <span>{formatBRL(item.cents)}</span>
                </div>
              ))
            ) : (
              <div className="br-it">
                <span>Pedido {charge.id}</span>
                <span>{formatBRL(charge.totalCents)}</span>
              </div>
            )}
          </div>

          <div className="br-total">
            <span className="br-cap">Total</span>
            <span className="br-total-value">
              {totalReais}
              <span className="br-unit">,{totalCentsPart}</span>
            </span>
          </div>

          <div className="br-acts">
            <button type="button" className="br-btn br-btn--sec" onClick={closeModal}>
              Depois
            </button>
            <button type="button" className="br-btn br-btn--pri" onClick={handlePay}>
              <span
                className={`t-text-swap${payPhase === 'exit' ? ' is-exit' : ''}${
                  payPhase === 'enter' ? ' is-enter-start' : ''
                }`}
                aria-live="polite"
              >
                {payLabel}
              </span>
            </button>
          </div>
        </div>
      </div>
        </div>,
        document.body
      )}
    </div>
  );
}
