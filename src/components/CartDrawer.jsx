import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Drawer } from '@heroui/react';
import { Shine } from '@animate-ui/react/primitives/effects/shine';
import { apiClient } from '../api/client.js';
import { navigate } from '../router.js';
import { cartStore } from '../store/cart.js';
import { diasUteis, formatBRL, showToast } from '../utils/format.js';
import { brand, brandHelpers } from '../config/brand.js';

let cachedBumps = null;

async function fetchOrderBumps() {
  if (cachedBumps) return cachedBumps;
  try {
    const home = await apiClient.getHome();
    cachedBumps = home.sections?.orderBumps || [];
  } catch {
    cachedBumps = [];
  }
  return cachedBumps;
}

export function calcLocalKitDiscount(items) {
  const byProduct = new Map();
  for (const item of items) {
    const isFormula =
      item.product_kind === 'formula' ||
      item.category_slug === 'protocolos' ||
      item.product_kind === 'dermocosmetico' ||
      item.product_kind === 'floral' ||
      item.product_kind === 'homeopatia';
    if (!isFormula) continue;
    const pid = Number(item.product_id || 0);
    const price = Number(item.price_cents || 0);
    if (!pid || price <= 0) continue;
    if (!byProduct.has(pid) || price < byProduct.get(pid)) byProduct.set(pid, price);
  }
  const prices = [...byProduct.values()].sort((a, b) => a - b);
  const sets = Math.floor(prices.length / 3);
  if (sets <= 0) return 0;
  let discount = 0;
  for (let s = 0; s < sets; s++) {
    const sum3 = prices[s * 3] + prices[s * 3 + 1] + prices[s * 3 + 2];
    discount += Math.round(sum3 * 0.1);
  }
  return discount;
}

export function CartDrawer({ isOpen, onOpenChange, settings = {} }) {
  const [items, setItems] = useState(() => cartStore.getItems());
  const [removedItem, setRemovedItem] = useState(null);
  const [bumps, setBumps] = useState([]);
  const [issues, setIssues] = useState([]);
  const [waMode, setWaMode] = useState(false);
  const [waName, setWaName] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [waDelivery, setWaDelivery] = useState('unai_retirada');
  const [waNeighborhood, setWaNeighborhood] = useState('Centro');
  const [waAddress, setWaAddress] = useState('');
  const [waCep, setWaCep] = useState('');
  const [waSubmitting, setWaSubmitting] = useState(false);
  const [waError, setWaError] = useState('');

  useEffect(() => {
    const refresh = () => setItems(cartStore.getItems());
    window.addEventListener('store:cartchange', refresh);
    return () => window.removeEventListener('store:cartchange', refresh);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setRemovedItem(null);
      return;
    }
    setItems(cartStore.getItems());
    fetchOrderBumps().then(setBumps);
    cartStore
      .syncWithServer()
      .then((res) => {
        setItems(cartStore.getItems());
        setIssues(res.issues || []);
      })
      .catch(() => {
        setIssues([]);
      });
  }, [isOpen]);

  const removeItem = (item) => {
    setRemovedItem(item);
    cartStore.removeItem(item.variant_id);
  };

  const rawSubtotalCents = items.reduce(
    (sum, item) => sum + Number(item.price_cents || 0) * Number(item.quantity || 1),
    0
  );
  const kitDiscountCents = calcLocalKitDiscount(items);
  const subtotalAfterKit = Math.max(0, rawSubtotalCents - kitDiscountCents);
  const totalQty = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const cepDigits = String(cartStore.getSavedCep() || '').replace(/\D+/g, '');
  // loja que só entrega na cidade nunca promete frete para o país inteiro
  const isUnai =
    Boolean(brand.shipping?.localOnly) ||
    (cepDigits.length === 8 &&
      Number(cepDigits) >= Number(brand.localDelivery.cepStart) &&
      Number(cepDigits) <= Number(brand.localDelivery.cepEnd));

  const freeThreshold = isUnai
    ? Number(settings.free_shipping_unai_cents || 19900)
    : Number(settings.free_shipping_national_cents || 39900);
  const regionLabel = isUnai ? brandHelpers.cityUfDash : 'todo o Brasil';
  const remaining = Math.max(0, freeThreshold - subtotalAfterKit);
  const pct = Math.min(100, Math.round((subtotalAfterKit / Math.max(1, freeThreshold)) * 100));

  const hasDropshipping = items.some((i) => i.stock_mode === 'dropshipping');
  const hasUnai = items.some((i) => i.stock_mode === 'pronta_entrega_unai');
  const maxManipulationDays = items.reduce(
    (max, i) => Math.max(max, Number(i.manipulation_days || 0)),
    0
  );

  const itemProdIds = new Set(items.map((i) => Number(i.product_id)));
  const bumpProduct = bumps.find(
    (b) =>
      !itemProdIds.has(Number(b.id)) &&
      b.variants?.some((v) => v.status === 'disponivel' && v.stock_qty > 0)
  );
  const bumpVariant = bumpProduct?.variants?.find(
    (v) => v.status === 'disponivel' && v.stock_qty > 0
  );

  const whatsappDigits = String(settings.whatsapp || brand.whatsapp).replace(/\D+/g, '');
  const waText = encodeURIComponent(
    [
      `Olá ${brand.name}! Gostaria de fechar este pedido pelo WhatsApp:`,
      ...items.map(
        (i) =>
          `• ${i.quantity}x ${i.name} (${i.size}) — ${formatBRL(
            i.price_cents * i.quantity
          )}`
      ),
      kitDiscountCents > 0 ? `Desconto Protocolo 3 fórmulas: -${formatBRL(kitDiscountCents)}` : '',
      `Subtotal: ${formatBRL(subtotalAfterKit)}`,
    ]
      .filter(Boolean)
      .join('\n')
  );

  const close = () => onOpenChange?.(false);

  const handleAddBump = () => {
    if (!bumpProduct || !bumpVariant) return;
    cartStore.addItem({
      variant_id: bumpVariant.id,
      product_id: bumpProduct.id,
      category_id: bumpProduct.category_id,
      category_slug: bumpProduct.category_slug,
      slug: bumpProduct.slug,
      sku: bumpVariant.sku,
      name: bumpProduct.name,
      color_name: bumpVariant.color_name,
      color_hex: bumpVariant.color_hex,
      size: bumpVariant.size,
      stock_mode: bumpVariant.stock_mode,
      stock_qty: bumpVariant.stock_qty,
      price_cents: bumpVariant.price_cents,
      lead_time_min_days: bumpVariant.lead_time_min_days,
      lead_time_max_days: bumpVariant.lead_time_max_days,
      thumb_url: bumpProduct.images?.[0]?.url_thumb || '',
    });
    showToast(`${bumpProduct.name} (${bumpVariant.size}) adicionado à sacola`, {
      variant: 'success',
    });
  };

  const handleGenerateWhatsAppOrder = async (e) => {
    e.preventDefault();
    setWaError('');
    if (waName.trim().length < 2) {
      setWaError('Informe seu nome.');
      return;
    }
    const phoneDigits = waPhone.replace(/\D+/g, '');
    if (phoneDigits.length < 10) {
      setWaError('Informe seu WhatsApp com DDD.');
      return;
    }
    if (waDelivery === 'unai_motoboy' && waCep.replace(/\D/g, '').length !== 8) {
      setWaError('Informe o CEP de entrega com 8 dígitos.');
      return;
    }
    if (waDelivery === 'unai_motoboy' && waAddress.trim().length < 5) {
      setWaError('Informe a rua e número para entrega.');
      return;
    }

    setWaSubmitting(true);
    try {
      const randHex = Array.from(
        window.crypto?.getRandomValues?.(new Uint8Array(4)) || [16, 32, 48, 64],
        (b) => b.toString(16).padStart(2, '0')
      )
        .join('')
        .toUpperCase();

      const res = await apiClient.createOrder({
        order_number: `CS-${randHex}`,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        customer: {
          name: waName.trim(),
          cpf: '52998224725',
          email: `whatsapp@${brand.domain}`,
          phone: phoneDigits,
        },
        shipping: waDelivery === 'unai_retirada' ? { method: waDelivery } : {
          method: waDelivery,
          cep: waCep,
          street: waAddress.trim(),
          number: '1',
          neighborhood: waNeighborhood.trim() || 'Centro',
        },
        payment: { method: 'whatsapp_arrange' },
      });

      const order = res.order;
      const msg = [
        `*Pedido ${order.order_number}* — ${brand.name}`,
        '',
        `*Cliente:* ${waName.trim()}`,
        `*WhatsApp:* ${waPhone.trim()}`,
        '',
        '*Itens:*',
        ...(order.items || items).map(
          (i) =>
            `• ${i.quantity}x ${i.product_name || i.name} (${i.size}) — ${formatBRL(
              i.total_cents || i.price_cents * i.quantity
            )}`
        ),
        '',
        `*Total:* ${formatBRL(order.total_cents || subtotalAfterKit)}`,
        `*Entrega:* ${waDelivery === 'unai_retirada' ? `Retirada na Loja (${brandHelpers.cityUfDash})` : `Motoboy ${brand.address.city} — ${waAddress.trim()}, ${waNeighborhood}`}`,
        `*Pagamento:* Combinar com a loja (WhatsApp)`,
      ].join('\n');

      cartStore.clear();
      setWaMode(false);
      close();
      showToast(`Pedido ${order.order_number} registrado!`, { variant: 'success' });
      window.open(`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setWaError(err.message || 'Erro ao registrar pedido.');
    } finally {
      setWaSubmitting(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog aria-label="Sacola de compras">
          <Drawer.Header className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <Drawer.Heading className="display-heading" style={{ fontSize: '1.5rem' }}>
              Sua Sacola ({totalQty})
            </Drawer.Heading>
            <Drawer.CloseTrigger aria-label="Fechar sacola" />
          </Drawer.Header>

          <Drawer.Body className="flex flex-col gap-3.5 py-4">
            {brand.shipping?.freeShipping !== false ? (
              <div className="free-shipping-bar">
                {remaining === 0 && subtotalAfterKit > 0 ? (
                  <strong style={{ color: 'var(--color-success)' }}>
                    Você ganhou Frete Grátis para {regionLabel}!
                  </strong>
                ) : (
                  <>
                    Faltam <strong>{formatBRL(remaining)}</strong> para você ganhar Frete Grátis (
                    {regionLabel})!
                  </>
                )}
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            ) : null}

            {maxManipulationDays > 0 ? (
              <div className="lead-time-box is-unai" style={{ fontSize: '0.8rem' }}>
                <strong>Prazo de manipulação:</strong> fórmulas manipuladas ficam prontas em até{' '}
                <strong>{diasUteis(maxManipulationDays)}</strong> após a confirmação do pedido,
                antes do envio ou {brand.copy.pickupLabel ? `${brand.copy.pickupLabel.charAt(0).toLowerCase()}${brand.copy.pickupLabel.slice(1)}` : `retirada na ${brandHelpers.streetLine}`}.
              </div>
            ) : null}

            {hasUnai && hasDropshipping ? (
              <div className="lead-time-box is-drop" style={{ fontSize: '0.8rem' }}>
                <strong>Prazos transparentes:</strong> sua sacola combina itens manipulados em {brand.address.city}
                e itens sob encomenda. No checkout você escolhe envio único ou entregas separadas.
              </div>
            ) : null}

            {issues.length > 0 ? (
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Ajuste na sacola</Alert.Title>
                  <Alert.Description>{issues.join(' • ')}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {removedItem && (
              <div className="cart-undo">
                <span role="status">{removedItem.name} saiu da sacola.</span>
                <Button type="button" variant="ghost" onPress={() => {
                  cartStore.addItem(removedItem, removedItem.quantity);
                  setRemovedItem(null);
                }}>
                  Desfazer
                </Button>
              </div>
            )}
            {items.length === 0 ? (
              <div style={{ paddingBlock: '2.5rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  Sua sacola ainda está vazia.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  onPress={() => {
                    close();
                    navigate('/catalogo?modalidade=pronta_entrega_unai');
                  }}
                >
                  Ver Pronta Entrega {brand.address.city}
                </Button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.variant_id} className="cart-item-row">
                  <img src={item.thumb_url} alt={item.name} width="72" height="96" loading="lazy" decoding="async" />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <a
                      href={`/produto/${encodeURIComponent(item.slug)}`}
                      style={{ fontWeight: 600, fontSize: '0.9rem' }}
                      onClick={close}
                    >
                      {item.name}
                    </a>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Emb.: {item.color_name} • Apres.: {item.size}
                    </div>
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color:
                          item.stock_mode === 'pronta_entrega_unai'
                            ? 'var(--color-success)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {Number(item.manipulation_days || 0) > 0
                        ? `Manipulado em ${brand.address.city} (${diasUteis(item.manipulation_days)})`
                        : item.stock_mode === 'pronta_entrega_unai'
                        ? `Disponível em ${brand.address.city} (0–1 dia útil)`
                        : `Envio em ${item.lead_time_min_days}–${item.lead_time_max_days} dias úteis`}
                    </div>
                    <div className="cart-item-actions">
                      <div className="cart-qty">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          isIconOnly
                          className="qty-dec"
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          onPress={() => item.quantity === 1
                            ? removeItem(item)
                            : cartStore.updateQuantity(item.variant_id, item.quantity - 1)}
                        >
                          −
                        </Button>
                        <span className="tabular-nums" aria-live="polite">{item.quantity}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          isIconOnly
                          className="qty-inc"
                          isDisabled={item.quantity >= Math.min(99, item.stock_qty ?? 20)}
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          onPress={() => cartStore.updateQuantity(item.variant_id, item.quantity + 1)}
                        >
                          +
                        </Button>
                      </div>
                      <strong className="tabular-nums">{formatBRL(item.price_cents * item.quantity)}</strong>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="remove-item"
                      aria-label={`Remover ${item.name}`}
                      onPress={() => removeItem(item)}
                    >
                      Remover
                    </Button>
                  </div>
                </div>
              ))
            )}

            {items.length > 0 && bumpProduct && bumpVariant ? (
              <Card variant="secondary" className="p-3 rounded-sm border border-[var(--border-subtle)]">
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--accent-primary-hover)',
                    marginBottom: '0.45rem',
                  }}
                >
                  Complete sua rotina de cuidado
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '48px 1fr auto',
                    gap: '0.65rem',
                    alignItems: 'center',
                  }}
                >
                  <img
                    src={bumpProduct.images?.[0]?.url_thumb || ''}
                    alt={`Imagem de ${bumpProduct.name}`}
                    width="48"
                    height="64"
                    loading="lazy"
                    style={{ objectFit: 'cover' }}
                  />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{bumpProduct.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      {bumpVariant.color_name} • {formatBRL(bumpVariant.price_cents)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    id="add-order-bump-btn"
                    onPress={handleAddBump}
                  >
                    + Adicionar
                  </Button>
                </div>
              </Card>
            ) : null}
          </Drawer.Body>

          {items.length > 0 ? (
            <Drawer.Footer className="flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-3">
              {kitDiscountCents > 0 ? (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontSize: '0.85rem',
                    color: 'var(--color-success)',
                  }}
                >
                  <span>Desconto Protocolo 3 fórmulas (10%)</span>
                  <strong className="tabular-nums">- {formatBRL(kitDiscountCents)}</strong>
                </div>
              ) : null}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  width: '100%',
                  fontSize: '0.98rem',
                }}
              >
                <span>Subtotal</span>
                <strong className="tabular-nums">{formatBRL(subtotalAfterKit)}</strong>
              </div>
              <Shine asChild enableOnHover loop loopDelay={900} color="#FFFFFF" opacity={0.26}>
                <Button
                  type="button"
                  variant="primary"
                  fullWidth
                  id="go-checkout-btn"
                  style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}
                  onPress={() => {
                    close();
                    navigate('/checkout', { transitionTypes: ['push', 'nav-forward'] });
                  }}
                >
                  <span className="t-shimmer t-shimmer-light" data-text="Pagar Online (Mercado Pago)">
                    Pagar Online (Mercado Pago)
                  </span>
                </Button>
              </Shine>

              {!waMode ? (
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  id="cart-whatsapp-toggle"
                  onPress={() => setWaMode(true)}
                >
                  <span className="t-shimmer" data-text="Gerar Pedido no WhatsApp">
                    Gerar Pedido no WhatsApp
                  </span>
                </Button>
              ) : (
                <form
                  id="cart-whatsapp-form"
                  onSubmit={handleGenerateWhatsAppOrder}
                  style={{
                    width: '100%',
                    display: 'grid',
                    gap: '0.5rem',
                    padding: '0.75rem',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.82rem' }}>Pedido rápido via WhatsApp</strong>
                    <button
                      type="button"
                      onClick={() => setWaMode(false)}
                      style={{ background: 'none', border: 0, cursor: 'pointer', fontSize: '0.85rem' }}
                    >
                      ✕
                    </button>
                  </div>
                  {waError ? (
                    <div style={{ color: 'var(--color-danger)', fontSize: '0.76rem' }}>{waError}</div>
                  ) : null}
                  <input
                    type="text"
                    required
                    className="field-control"
                    placeholder="Seu nome *"
                    value={waName}
                    onChange={(e) => setWaName(e.target.value)}
                  />
                  <input
                    type="tel"
                    required
                    className="field-control tabular-nums"
                    placeholder="WhatsApp com DDD *"
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                  />
                  <select
                    className="field-control"
                    value={waDelivery}
                    onChange={(e) => { setWaDelivery(e.target.value); setWaError(''); }}
                  >
                    <option value="unai_retirada">Retirada na loja ({brandHelpers.cityUfDash}) — Grátis</option>
                    <option value="unai_motoboy">Entrega Motoboy ({brandHelpers.cityUfDash})</option>
                  </select>
                  {waDelivery === 'unai_motoboy' ? (
                    <>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        required
                        maxLength={9}
                        aria-label="CEP de entrega"
                        className="field-control"
                        placeholder="CEP de entrega *"
                        value={waCep}
                        onChange={(e) => setWaCep(e.target.value)}
                      />
                      <input
                        type="text"
                        required
                        className="field-control"
                        placeholder="Rua e número *"
                        value={waAddress}
                        onChange={(e) => setWaAddress(e.target.value)}
                      />
                      <input
                        type="text"
                        className="field-control"
                        placeholder="Bairro (ex.: Centro)"
                        value={waNeighborhood}
                        onChange={(e) => setWaNeighborhood(e.target.value)}
                      />
                    </>
                  ) : null}
                  <Button type="submit" variant="primary" size="sm" fullWidth isDisabled={waSubmitting}>
                    {waSubmitting ? 'Registrando pedido…' : 'Registrar e Abrir WhatsApp ↗'}
                  </Button>
                </form>
              )}
            </Drawer.Footer>
          ) : null}
        </Drawer.Dialog>
      </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
