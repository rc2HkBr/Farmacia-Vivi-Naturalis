import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Input, TextArea } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { renderSuccessCheckMarkup, triggerSuccessCheck } from '../utils/format.js';
import { MatrixLoader } from '../components/PageLoaders.jsx';
import { brand } from '../config/brand.js';

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ filename: file.name, mime_type: file.type, data_base64: reader.result });
    reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
    reader.readAsDataURL(file);
  });
}

export function ReturnsPage() {
  const [feedback, setFeedback] = useState({ message: '', ok: false });
  const [submitting, setSubmitting] = useState(false);
  const feedbackRef = useRef(null);
  const photosRef = useRef(null);

  useEffect(() => {
    if (feedback.ok && feedback.message && feedbackRef.current) {
      triggerSuccessCheck(feedbackRef.current);
    }
  }, [feedback]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    const files = Array.from(photosRef.current?.files || []).slice(0, 3);
    setSubmitting(true);
    try {
      const photos = await Promise.all(files.map(readFileAsBase64));
      const res = await apiClient.createReturnRequest({
        order_number: fd.get('order_number'),
        cpf: fd.get('cpf'),
        request_type: fd.get('request_type'),
        reason: fd.get('reason'),
        photos,
      });
      setFeedback({ message: res.message, ok: true });
      formEl.reset();
    } catch (err) {
      setFeedback({ message: err.message, ok: false });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '740px' }}>
      <h1 className="display-heading" style={{ fontSize: '2.2rem' }}>
        Troca, Devolução &amp; Ocorrências — {brand.name}
      </h1>
      <p style={{ color: 'var(--text-secondary)', margin: '0.4rem 0 0.85rem' }}>
        Conforme a legislação sanitária (<strong>ANVISA RDC 67/2007</strong>) e o{' '}
        <strong>Código de Defesa do Consumidor</strong>, medicamentos e fórmulas manipuladas
        personalizadas não podem ser revendidos ou reutilizados por terceiros. Realizamos reposição ou
        reembolso integral nos casos de <strong>erro de manipulação</strong>,{' '}
        <strong>avaria no transporte</strong> ou <strong>lacre violado</strong>.
      </p>
      <p style={{ color: 'var(--text-secondary)', margin: '0 0 1.25rem', fontSize: '0.88rem' }}>
        Para dermocosméticos e suplementos padronizados com embalagem lacrada e sem uso, aplica-se o
        direito de arrependimento em até <strong>7 dias corridos</strong> após o recebimento.
      </p>

      <Card className="p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
        <form id="returns-form" onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
          <div className="field-grid cols-2">
            <div>
              <label htmlFor="ret-order" className="field-label">
                Número do pedido *
              </label>
              <Input
                id="ret-order"
                name="order_number"
                required
                className="field-control"
                placeholder="CS-XXXXXXXX"
              />
            </div>
            <div>
              <label htmlFor="ret-cpf" className="field-label">
                CPF do comprador *
              </label>
              <Input
                id="ret-cpf"
                name="cpf"
                required
                className="field-control tabular-nums"
                placeholder="000.000.000-00"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ret-type" className="field-label">
              Motivo principal *
            </label>
            <select id="ret-type" name="request_type" className="field-control">
              <option value="avaria_transporte">Avaria no transporte / frasco quebrado</option>
              <option value="lacre_violado">Lacre violado ou embalagem aberta</option>
              <option value="erro_manipulacao">Erro de manipulação / divergência na fórmula</option>
              <option value="arrependimento_7d">Arrependimento (até 7 dias — item padronizado lacrado)</option>
            </select>
          </div>

          <div>
            <label htmlFor="ret-reason" className="field-label">
              Descreva os itens e a ocorrência *
            </label>
            <TextArea
              id="ret-reason"
              name="reason"
              required
              rows={3}
              className="field-control"
              style={{ height: 'auto' }}
              placeholder="Informe qual fórmula ou produto apresentou problema, número do lote no rótulo (se visível) e detalhes da ocorrência..."
            />
          </div>

          <div>
            <label htmlFor="ret-photos" className="field-label">
              Anexar fotos do frasco / lacre / rótulo (até 3 fotos JPG/PNG/WebP, máx 4 MB cada)
            </label>
            <input
              ref={photosRef}
              id="ret-photos"
              type="file"
              accept="image/webp,image/jpeg,image/png"
              multiple
              className="field-control"
            />
          </div>

          <Button type="submit" variant="primary" isDisabled={submitting} className="justify-self-start rounded-sm font-semibold">
            {submitting ? <MatrixLoader variant="pulse" label="Enviando solicitação…" /> : 'Enviar Solicitação'}
          </Button>

          {feedback.message ? (
            <div
              ref={feedbackRef}
              id="returns-feedback"
              style={{
                fontSize: '0.88rem',
                color: feedback.ok ? 'var(--color-success)' : 'var(--color-danger)',
              }}
            >
              {feedback.ok ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span dangerouslySetInnerHTML={{ __html: renderSuccessCheckMarkup(32) }} />
                  <span>{feedback.message}</span>
                </div>
              ) : (
                feedback.message
              )}
            </div>
          ) : null}
        </form>
      </Card>
    </section>
  );
}
