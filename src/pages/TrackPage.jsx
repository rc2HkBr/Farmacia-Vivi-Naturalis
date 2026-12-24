import React, { useState } from 'react';
import { Alert, Button, Card, Chip, Input, TextArea } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { formatBRL, showToast, swapTextState } from '../utils/format.js';
import { MatrixLoader, TrackingResultSkeleton } from '../components/PageLoaders.jsx';

export function TrackPage() {
  const params = new URLSearchParams(window.location.search);
  const [pedido, setPedido] = useState(params.get('pedido') || '');
  const [verificacao, setVerificacao] = useState('');
  const [trackingData, setTrackingData] = useState(null);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState({ text: '', ok: true });

  const handleTrackSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSearching(true);
    try {
      const res = await apiClient.trackOrder(pedido, verificacao);
      setTrackingData({ ...res.tracking, _verification: verificacao });
    } catch (err) {
      setTrackingData(null);
      setErrorMsg(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleCopyTrack = async (e) => {
    if (!trackingData?.tracking_code) return;
    try {
      await navigator.clipboard.writeText(trackingData.tracking_code);
      const label = e.currentTarget.querySelector('.t-text-swap');
      swapTextState(label, 'Copiado!');
      setTimeout(() => swapTextState(label, 'Copiar código'), 2200);
      showToast('Código de rastreio copiado!', { variant: 'success' });
    } catch {
      // ignore
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await apiClient.submitVerifiedReview({
        order_number: trackingData.order_number,
        verification: trackingData._verification,
        product_id: Number(fd.get('product_id')),
        rating: Number(fd.get('rating')),
        title: fd.get('title'),
        comment: fd.get('comment'),
      });
      setReviewFeedback({ text: res.message, ok: true });
      e.target.reset();
    } catch (err) {
      setReviewFeedback({ text: err.message, ok: false });
    }
  };

  return (
    <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '780px' }}>
      <h1 className="display-heading" style={{ fontSize: '2.2rem' }}>
        Rastrear Pedido
      </h1>
      <p style={{ color: 'var(--text-secondary)', margin: '0.35rem 0 1.5rem' }}>
        Informe o número do pedido e o CPF ou e-mail utilizado na compra para acompanhar cada etapa da manipulação e entrega.
      </p>

      <Card className="p-5 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
        <form
          id="track-form"
          onSubmit={handleTrackSubmit}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))',
            gap: '0.75rem',
            alignItems: 'end',
          }}
        >
          <div>
            <label htmlFor="tr-order" className="field-label">
              Número do pedido *
            </label>
            <Input
              id="tr-order"
              name="pedido"
              required
              className="field-control"
              placeholder="CS-XXXXXXXX"
              value={pedido}
              onChange={(e) => setPedido(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="tr-verify" className="field-label">
              CPF ou E-mail da compra *
            </label>
            <Input
              id="tr-verify"
              name="verificacao"
              required
              className="field-control"
              placeholder="000.000.000-00 ou seu@email.com"
              value={verificacao}
              onChange={(e) => setVerificacao(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" isDisabled={searching} className="rounded-sm font-semibold">
            {searching ? <MatrixLoader variant="pulse" label="Consultando…" /> : 'Consultar Pedido'}
          </Button>
        </form>
      </Card>

      {errorMsg ? (
        <Alert status="danger" className="mt-4">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{errorMsg}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {searching ? (
        <TrackingResultSkeleton />
      ) : trackingData ? (
        <Card className="page-reveal mt-6 p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '0.75rem',
              borderBottom: '1px solid var(--border-subtle)',
              paddingBottom: '1rem',
            }}
          >
            <div>
              <h2 className="display-heading" style={{ fontSize: '1.6rem' }}>
                Pedido {trackingData.order_number}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {trackingData.shipping_carrier} • {trackingData.shipping_city}/{trackingData.shipping_state}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <Chip
                color={trackingData.payment_status === 'approved' ? 'success' : 'accent'}
                variant="soft"
                size="sm"
              >
                {trackingData.order_status.toUpperCase()}
              </Chip>
              <div className="tabular-nums" style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                {formatBRL(trackingData.total_cents)}
              </div>
            </div>
          </div>

          {trackingData.tracking_code ? (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.9rem',
                background: 'var(--bg-surface)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Código de Rastreio Correios
                </div>
                <strong className="tabular-nums" style={{ fontSize: '1.1rem' }}>
                  {trackingData.tracking_code}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button type="button" variant="outline" id="copy-track-code" onPress={handleCopyTrack}>
                  <span className="t-text-swap">Copiar código</span>
                </Button>
                <a
                  href={trackingData.tracking_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-dark"
                >
                  Acompanhar nos Correios
                </a>
              </div>
            </div>
          ) : null}

          <ol style={{ listStyle: 'none', padding: 0, margin: '1.5rem 0', display: 'grid', gap: '0.75rem' }}>
            {trackingData.timeline.map((step, idx) => (
              <li
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  border: `1px solid ${step.completed ? 'var(--color-success)' : 'var(--border-subtle)'}`,
                  background: step.completed ? 'var(--color-success-soft)' : 'var(--bg-primary)',
                }}
              >
                <span style={{ fontWeight: 700, color: step.completed ? 'var(--color-success)' : 'var(--text-secondary)' }}>
                  {step.completed ? '✓' : '○'}
                </span>
                <span style={{ fontWeight: step.current ? 700 : 500 }}>{step.label}</span>
              </li>
            ))}
          </ol>

          {trackingData.nfe_number ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              NF-e emitida: <strong>{trackingData.nfe_number}</strong>
            </div>
          ) : null}

          {trackingData.can_review ? (
            <div
              style={{
                marginTop: '1.5rem',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '1.25rem',
              }}
            >
              <h3 className="display-heading" style={{ fontSize: '1.3rem' }}>
                Avaliar fórmula / produto comprado
              </h3>
              <form
                id="verified-review-form"
                onSubmit={handleReviewSubmit}
                style={{ display: 'grid', gap: '0.65rem', marginTop: '0.65rem' }}
              >
                <select name="product_id" className="field-control">
                  {trackingData.items.map((i) => (
                    <option key={`${i.product_id}-${i.size}`} value={i.product_id}>
                      {i.product_name} ({i.color_name}/{i.size})
                    </option>
                  ))}
                </select>
                <select name="rating" className="field-control" defaultValue="5">
                  <option value="5">5 estrelas — Excelente</option>
                  <option value="4">4 estrelas — Muito bom</option>
                  <option value="3">3 estrelas — Bom</option>
                  <option value="2">2 estrelas — Regular</option>
                  <option value="1">1 estrela — Ruim</option>
                </select>
                <Input name="title" className="field-control" placeholder="Título curto da avaliação" />
                <TextArea
                  name="comment"
                  required
                  rows={2}
                  className="field-control"
                  style={{ height: 'auto' }}
                  placeholder="Conte como foi sua experiência com a fórmula, embalagem e prazo..."
                />
                <Button type="submit" variant="primary" className="justify-self-start rounded-sm font-semibold">
                  Publicar Avaliação Verificada
                </Button>
                {reviewFeedback.text ? (
                  <div
                    id="review-feedback"
                    style={{
                      fontSize: '0.84rem',
                      color: reviewFeedback.ok ? 'var(--color-success)' : 'var(--color-danger)',
                    }}
                  >
                    {reviewFeedback.text}
                  </div>
                ) : null}
              </form>
            </div>
          ) : null}
        </Card>
      ) : null}
    </section>
  );
}
