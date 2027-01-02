import React, { useState } from 'react';
import { previewProductPhotoBatch } from '../../server/utils/productPhotoNames.js';

const ACCEPT = 'image/webp,image/jpeg,image/png';
const MAX_BYTES = 4 * 1024 * 1024;

const STATUS_LABEL = {
  vinculada: 'Vinculada',
  substituida: 'Substituiu a foto anterior',
  sem_sku: 'SKU não cadastrado',
  erro: 'Erro',
};

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

async function optimizeProductPhoto(file) {
  if (!globalThis.createImageBitmap) return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (encoded?.type !== 'image/webp' || encoded.size >= file.size) return file;
    return new File([encoded], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

/**
 * Envio de fotos em lote. Cada arquivo leva o SKU no nome: <SKU>_<vista>.webp
 * (vista: frente, costas ou detalhe). O sistema sobe a foto e vincula ao produto.
 */
export function PhotoBulkUpload({ products }) {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const preview = previewProductPhotoBatch(files, products, MAX_BYTES);
  const ready = preview.filter((row) => !row.problem);

  const handleFiles = (e) => {
    const list = Array.from(e.target.files || []);
    setReport(null);
    setError('');
    setFiles(list);
  };

  const handleSend = async () => {
    setBusy(true);
    setError('');
    setReport(null);
    const items = [];
    const localErrors = [];
    setProgress({ done: 0, total: ready.length });

    for (const { file } of ready) {
      try {
        const optimized = await optimizeProductPhoto(file);
        const dataUrl = await readAsDataUrl(optimized);
        const up = await postJson('/api/admin/upload', {
          data_base64: dataUrl,
          filename: optimized.name,
          mime_type: optimized.type,
          folder: 'products',
        });
        items.push({ filename: file.name, url: up.url });
      } catch (err) {
        localErrors.push({ filename: file.name, status: 'erro', message: err.message });
      }
      setProgress((p) => ({ ...p, done: p.done + 1 }));
    }

    try {
      let linkReport = [];
      let linked = 0;
      if (items.length) {
        const res = await postJson('/api/admin/product-photos', { items });
        linkReport = res.report || [];
        linked = res.linked || 0;
      }
      setReport({ linked, rows: [...linkReport, ...localErrors] });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setFiles([]);
    }
  };

  return (
    <section className="admin-panel" aria-labelledby="photo-bulk-title" style={{ marginBottom: '1.25rem' }}>
      <h2 id="photo-bulk-title" className="display-heading" style={{ fontSize: '1.3rem', marginBottom: '0.35rem' }}>
        Fotos em lote por SKU
      </h2>
      <p style={{ margin: '0 0 0.9rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
        Nomeie cada arquivo com o SKU e a vista: <code>CS-CAM-BOX-TER-P_frente.webp</code>,{' '}
        <code>CS-CAM-BOX-TER-P_costas.webp</code> ou <code>_detalhe</code>. Sem vista, vira “frente”.
        O painel usa WebP quando a conversão reduz o tamanho do arquivo. Todos os tamanhos da mesma cor usam a mesma foto.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          onChange={handleFiles}
          disabled={busy}
          aria-label="Selecionar fotos para envio em lote"
        />
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || ready.length === 0 || ready.length > 200}
          onClick={handleSend}
        >
          {busy ? `Enviando ${progress.done}/${progress.total}…` : `Enviar e vincular (${ready.length})`}
        </button>
      </div>

      {preview.length && !busy && !report ? (
        <div className="admin-table-wrap">
          {ready.length > 200 ? <p role="alert">Selecione até 200 fotos válidas por envio.</p> : null}
          <table className="admin-table">
            <caption>Prévia do vínculo por SKU</caption>
            <thead><tr><th>Arquivo</th><th>Produto</th><th>Conferência</th></tr></thead>
            <tbody>
              {preview.map(({ file, parsed, product, problem }, index) => (
                <tr key={`${file.name}-${index}`}>
                  <td>{file.name}</td>
                  <td>{product?.name || '—'}</td>
                  <td>{problem || `${parsed.view}${product.description?.trim() ? '' : ' · Descrição pendente'}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {error ? (
        <p role="alert" style={{ color: 'var(--color-danger, #b4152b)', marginTop: '0.75rem' }}>
          {error}
        </p>
      ) : null}

      {report ? (
        <div style={{ marginTop: '1rem' }}>
          <p style={{ fontSize: '0.88rem', fontWeight: 600 }}>
            {report.linked} de {report.rows.length} foto(s) vinculada(s).
          </p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Arquivo</th>
                  <th>Produto</th>
                  <th>Vista</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, i) => (
                  <tr key={`${row.filename}-${i}`}>
                    <td>{row.filename}</td>
                    <td>{row.product || row.sku || '—'}</td>
                    <td>{row.view || '—'}</td>
                    <td>
                      {STATUS_LABEL[row.status] || row.status}
                      {row.message ? <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{row.message}</div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
