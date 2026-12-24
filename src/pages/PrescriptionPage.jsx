import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../api/client.js';
import { diasUteis, formatBRL, showToast } from '../utils/format.js';
import { Button, Input, TextArea } from '@heroui/react';
import { brand, brandHelpers } from '../config/brand.js';

const MAX_FILES = 3;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TARGET_IMAGE_BYTES = 2.8 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const STATUS_ORDER = [
  'recebida',
  'em_analise',
  'orcamento_enviado',
  'aprovada',
  'em_manipulacao',
  'pronta',
  'entregue',
];

const RX_STEPS = [
  { num: 1, label: 'Seus dados' },
  { num: 2, label: 'Entrega' },
  { num: 3, label: 'Receita' },
  { num: 4, label: 'Enviar' },
];

const IconCheck = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 4 4 10-10" />
  </svg>
);
const IconUpload = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M5 16v3h14v-3" />
  </svg>
);
const IconShield = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);
const IconClock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const IconTruck = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z" />
    <circle cx="7" cy="18" r="1.6" />
    <circle cx="17.5" cy="18" r="1.6" />
  </svg>
);

function maskPhone(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function maskCPF(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function maskCEP(v) {
  const d = String(v || '').replace(/\D+/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageIfNeeded(file) {
  const dataUrl = await readFileAsBase64(file);
  if (file.type === 'application/pdf' || file.size <= TARGET_IMAGE_BYTES) {
    return { dataUrl, byteSize: file.size, mimeType: file.type };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.84);
      const approxBytes = Math.round((compressed.length * 3) / 4);
      resolve({ dataUrl: compressed, byteSize: approxBytes, mimeType: 'image/jpeg' });
    };
    img.onerror = () => resolve({ dataUrl, byteSize: file.size, mimeType: file.type });
    img.src = dataUrl;
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PrescriptionPage({ defaultView = 'submit' }) {
  const [view, setView] = useState(defaultView);
  const [files, setFiles] = useState([]);
  const [preparingFiles, setPreparingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackValues, setTrackValues] = useState({ protocolo: '', contato: '' });
  const [consent, setConsent] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [deliveryPreference, setDeliveryPreference] = useState('whatsapp');
  const [phoneVal, setPhoneVal] = useState('');
  const [cpfVal, setCpfVal] = useState('');
  const [cepVal, setCepVal] = useState('');
  const [isControlled, setIsControlled] = useState('');
  const [rxStep, setRxStep] = useState(1);
  const formRef = useRef(null);
  const previousStepRef = useRef(rxStep);

  useEffect(() => {
    if (previousStepRef.current === rxStep) return;
    previousStepRef.current = rxStep;
    formRef.current?.querySelector('.rx-step-panel:not([hidden]) .rx-step-title')?.focus();
  }, [rxStep]);

  const productHint = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('produto') || '';
    } catch {
      return '';
    }
  }, []);

  useEffect(() => {
    setView(defaultView);
    try {
      const params = new URLSearchParams(window.location.search);
      const proto = params.get('protocolo') || '';
      const token = params.get('token') || '';
      if (proto) {
        setView('track');
        setTrackValues((prev) => ({ ...prev, protocolo: proto.toUpperCase() }));
        if (token) {
          setTrackLoading(true);
          apiClient
            .trackPrescription(proto.toUpperCase(), '', token)
            .then((res) => setTracking(res.tracking))
            .catch((err) => setTrackError(err.message))
            .finally(() => setTrackLoading(false));
        }
      }
    } catch {
      // ignore
    }
  }, [defaultView]);

  const handleFiles = async (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length || preparingFiles) return;

    setPreparingFiles(true);
    setError('');
    const added = [];
    for (const file of selected) {
      if (files.length + added.length >= MAX_FILES) {
        showToast(`Envie no máximo ${MAX_FILES} arquivos.`, { variant: 'danger' });
        break;
      }
      if (!ALLOWED_TYPES.includes(file.type)) {
        showToast('Formato inválido. Use JPG, PNG, WebP ou PDF.', { variant: 'danger' });
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        showToast(`"${file.name}" passa de 10 MB.`, { variant: 'danger' });
        continue;
      }
      try {
        const prepared = await compressImageIfNeeded(file);
        added.push({
          filename: file.name,
          mime_type: prepared.mimeType,
          byte_size: prepared.byteSize,
          data_base64: prepared.dataUrl,
        });
      } catch (err) {
        showToast(err.message, { variant: 'danger' });
      }
    }
    setFiles((current) => [...current, ...added].slice(0, MAX_FILES));
    setPreparingFiles(false);
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (isControlled !== 'sim' && isControlled !== 'nao') {
      setError('Informe se a receita contém medicamento controlado (Tarja Preta / Antimicrobiano / Portaria 344/98).');
      return;
    }
    if (!consent) {
      setError('É necessário autorizar o tratamento dos dados para enviar a receita.');
      return;
    }
    if (!files.length) {
      const notes = String(new FormData(event.target).get('notes') || '').trim();
      if (notes.length < 15) {
        setError('Anexe a foto/PDF da receita ou descreva a prescrição com pelo menos 15 caracteres.');
        return;
      }
    }

    const fd = new FormData(event.target);
    setSubmitting(true);
    try {
      const res = await apiClient.submitPrescription({
        is_controlled: isControlled === 'sim',
        customer: {
          name: fd.get('name'),
          phone: phoneVal,
          email: fd.get('email'),
          cpf: cpfVal,
          cep: cepVal,
          patient_name: fd.get('patient_name'),
          city: fd.get('city'),
          neighborhood: fd.get('neighborhood'),
          delivery_preference: fd.get('delivery_preference'),
          is_controlled: isControlled === 'sim',
        },
        files: files.map(({ filename, mime_type, data_base64 }) => ({ filename, mime_type, data_base64 })),
        notes: fd.get('notes'),
      });
      setResult(res.prescription);
      setFiles([]);
      setConsent(false);
      setCustomerName('');
      setDeliveryPreference('whatsapp');
      setPhoneVal('');
      setCpfVal('');
      setCepVal('');
      setIsControlled('');
      formRef.current?.reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (event) => {
    event?.preventDefault();
    setTrackError('');
    setTracking(null);
    if (!trackValues.protocolo.trim() || !trackValues.contato.trim()) {
      setTrackError('Informe o protocolo e o WhatsApp ou CPF usado no envio.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await apiClient.trackPrescription(trackValues.protocolo.trim(), trackValues.contato.trim());
      setTracking(res.tracking);
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  const trackedStatusIndex = tracking
    ? STATUS_ORDER.indexOf(tracking.status)
    : -1;

  const goNext = () => {
    if (rxStep === 1) {
      const form = formRef.current;
      const name = form?.querySelector('#rx-name');
      const phone = form?.querySelector('#rx-phone');
      const nameOk = name ? name.reportValidity() : true;
      if (!nameOk || (phone && !phone.reportValidity())) return;
      if (form?.querySelector('#rx-email')?.reportValidity() === false) return;
    }
    if (rxStep === 3) {
      if (preparingFiles) return;
      if (!isControlled) {
        setError('Informe se a receita contém medicamento controlado ou antimicrobiano.');
        return;
      }
      if (!files.length) {
        setError('Anexe pelo menos uma foto ou PDF da receita para continuar.');
        return;
      }
      if (!consent) {
        setError('Autorize o tratamento dos dados de saúde para continuar.');
        return;
      }
    }
    setError('');
    setRxStep((current) => Math.min(4, current + 1));
  };

  const goBack = () => {
    setError('');
    setRxStep((current) => Math.max(1, current - 1));
  };

  const reviewDeliveryLabel =
    deliveryPreference === 'retirada'
      ? brand.copy.pickupLabel || `Retirada na ${brandHelpers.streetLine}`
      : deliveryPreference === 'entrega'
        ? `Entrega por motoboy em ${brand.address.city}`
        : 'Orçamento pelo WhatsApp';

  return (
    <div className="container rx-page">
      <div className="rx-page-head">
        <p className="colatto-kicker">Receita & orçamento</p>
        <h1>Envie sua receita. A gente cuida do resto.</h1>
        <p>
          Fotografe a receita ou envie o PDF. Nossa farmacêutica confere a prescrição, monta o
          orçamento e responde pelo WhatsApp em até 1 dia útil. Você só paga se aprovar.
        </p>
        {productHint ? (
          <p className="rx-warning" style={{ marginTop: '0.6rem' }}>
            Você está enviando uma receita relacionada a <strong>{productHint}</strong>. Se tiver o
            produto exato em mãos, mencione nas observações.
          </p>
        ) : null}
      </div>

      <div className="colatto-actions" style={{ marginTop: 0, marginBottom: '1.4rem' }}>
        <Button
          type="button"
          variant={view === 'submit' ? 'primary' : 'outline'}
          onPress={() => setView('submit')}
        >
          Enviar receita
        </Button>
        <Button
          type="button"
          variant={view === 'track' ? 'primary' : 'outline'}
          onPress={() => setView('track')}
        >
          Acompanhar orçamento
        </Button>
      </div>

      {view === 'submit' ? (
        <div className="rx-layout">
          <div className="rx-card">
            {result ? (
              <div className="rx-success">
                <span className="rx-success-icon">
                  <IconCheck />
                </span>
                <h2>Receita recebida!</h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  Guarde seu protocolo. A farmacêutica vai analisar a prescrição e responder no
                  WhatsApp informado.
                </p>
                <div className="rx-protocol">{result.protocol}</div>
                {result.is_controlled ? (
                  <div className="rx-warning" style={{ textAlign: 'left', marginTop: '0.4rem' }}>
                    <strong>Receita controlada / antimicrobiano:</strong> a receita física original
                    (ou receita digital ICP-Brasil com QR Code válido) será exigida na entrega ou
                    retirada antes da liberação da fórmula.
                  </div>
                ) : null}
                <div className="rx-success-actions">
                  <Button
                    type="button"
                    variant="primary"
                    onPress={() => {
                      setTrackValues({ protocolo: result.protocol, contato: '' });
                      setView('track');
                    }}
                  >
                    Acompanhar protocolo
                  </Button>
                  <a
                    className="btn btn-outline"
                    href={`https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(
                      `Olá ${brand.name}! Enviei a receita pelo site. Protocolo ${result.protocol}${
                        result.is_controlled ? ' (possui medicamento controlado/antimicrobiano)' : ''
                      }.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Enviar resumo no WhatsApp
                  </a>
                </div>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  O orçamento não gera cobrança automática. Nada é manipulado sem sua aprovação.
                </p>
              </div>
            ) : (
              <>
                <ol className="co-steps rx-steps" aria-label="Etapas do envio de receita">
                  {RX_STEPS.map((stepItem) => (
                    <li
                      key={stepItem.num}
                      data-state={
                        rxStep === stepItem.num ? 'current' : rxStep > stepItem.num ? 'done' : 'todo'
                      }
                    >
                      <button
                        type="button"
                        className="co-step-btn"
                        aria-current={rxStep === stepItem.num ? 'step' : undefined}
                        disabled={stepItem.num > rxStep}
                        onClick={() => setRxStep(stepItem.num)}
                      >
                        <span aria-hidden="true">{stepItem.num}</span>
                        {stepItem.label}
                      </button>
                    </li>
                  ))}
                </ol>

                <h2>Sua receita em 4 passos</h2>
                <p>
                  Preencha um passo por vez. Você pode voltar e alterar qualquer informação antes de
                  enviar para a farmacêutica.
                </p>

                <form
                  ref={formRef}
                  onSubmit={(event) => {
                    if (rxStep < 4) {
                      event.preventDefault();
                      goNext();
                      return;
                    }
                    handleSubmit(event);
                  }}
                >
                  <div className="rx-step-panel" hidden={rxStep !== 1}>
                    <h3 className="rx-step-title" tabIndex={-1}>Seus dados</h3>
                    <p className="rx-step-hint">
                      Como a farmacêutica fala com você sobre a receita e o orçamento.
                    </p>
                    <div className="rx-form-grid">
                      <div className="rx-field">
                        <label htmlFor="rx-name">Nome do responsável <span>*</span></label>
                        <Input
                          id="rx-name"
                          name="name"
                          required
                          autoComplete="name"
                          placeholder="Seu nome completo"
                          value={customerName}
                          onChange={(event) => setCustomerName(event.target.value)}
                        />
                      </div>
                      <div className="rx-field">
                        <label htmlFor="rx-phone">WhatsApp com DDD <span>*</span></label>
                        <Input
                          id="rx-phone"
                          name="phone"
                          required
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder={brandHelpers.phonePlaceholder}
                          value={phoneVal}
                          onChange={(e) => setPhoneVal(maskPhone(e.target.value))}
                        />
                      </div>
                      <div className="rx-field">
                        <label htmlFor="rx-email">E-mail</label>
                        <Input id="rx-email" name="email" type="email" autoComplete="email" placeholder="opcional@email.com" />
                      </div>
                      <div className="rx-field">
                        <label htmlFor="rx-cpf">CPF (rastreio e NF-e)</label>
                        <Input
                          id="rx-cpf"
                          name="cpf"
                          inputMode="numeric"
                          placeholder="000.000.000-00"
                          value={cpfVal}
                          onChange={(e) => setCpfVal(maskCPF(e.target.value))}
                        />
                      </div>
                      <div className="rx-field rx-span-2">
                        <label htmlFor="rx-patient">Nome do paciente</label>
                        <Input id="rx-patient" name="patient_name" placeholder="Se for diferente do responsável" />
                      </div>
                    </div>
                    <div className="rx-step-actions rx-step-actions--end">
                      <Button type="button" variant="primary" onPress={goNext}>
                        Continuar para entrega →
                      </Button>
                    </div>
                  </div>

                  <div className="rx-step-panel" hidden={rxStep !== 2}>
                    <h3 className="rx-step-title" tabIndex={-1}>Entrega</h3>
                    <p className="rx-step-hint">
                      Onde você quer receber? Em Unaí, a entrega é feita por motoboy.
                    </p>
                    <div className="rx-form-grid">
                      <div className="rx-field">
                        <label htmlFor="rx-cep">CEP</label>
                        <Input
                          id="rx-cep"
                          name="cep"
                          inputMode="numeric"
                          placeholder={brand.address.cep}
                          value={cepVal}
                          onChange={(e) => setCepVal(maskCEP(e.target.value))}
                        />
                      </div>
                      <div className="rx-field">
                        <label htmlFor="rx-neighborhood">Bairro</label>
                        <Input id="rx-neighborhood" name="neighborhood" placeholder="Ex.: Centro" />
                      </div>
                      <div className="rx-field">
                        <label htmlFor="rx-city">Cidade</label>
                        <Input id="rx-city" name="city" defaultValue={brand.address.city} />
                      </div>
                      <div className="rx-field rx-span-2">
                        <label htmlFor="rx-delivery">Como prefere receber?</label>
                        <select
                          id="rx-delivery"
                          name="delivery_preference"
                          value={deliveryPreference}
                          onChange={(event) => setDeliveryPreference(event.target.value)}
                        >
                          <option value="whatsapp">Orçamento pelo WhatsApp</option>
                          <option value="retirada">Retirar na {brand.name} ({brandHelpers.streetLine})</option>
                          <option value="entrega">Entrega por motoboy em {brand.address.city}</option>
                        </select>
                      </div>
                    </div>
                    <div className="rx-step-actions">
                      <Button type="button" variant="outline" onPress={goBack}>
                        ← Voltar
                      </Button>
                      <Button type="button" variant="primary" onPress={goNext}>
                        Continuar para receita →
                      </Button>
                    </div>
                  </div>

                  <div className="rx-step-panel" hidden={rxStep !== 3}>
                    <h3 className="rx-step-title" tabIndex={-1}>Receita</h3>
                    <p className="rx-step-hint">
                      Anexe uma foto nítida ou o PDF. A farmacêutica confere a prescrição antes de
                      montar o orçamento.
                    </p>

                    <div className="rx-field">
                      <label>
                        A receita contém medicamento controlado (Tarja Preta / Antimicrobiano / Portaria 344/98)? <span>*</span>
                      </label>
                      <div className="rx-radio-cards">
                        <label className={`rx-radio-card${isControlled === 'nao' ? ' is-selected' : ''}`}>
                          <input
                            type="radio"
                            name="is_controlled"
                            value="nao"
                            checked={isControlled === 'nao'}
                            onChange={() => setIsControlled('nao')}
                          />
                          <span>
                            <strong>Não</strong>
                            <small>Fórmula isenta de retenção de receita.</small>
                          </span>
                        </label>
                        <label className={`rx-radio-card${isControlled === 'sim' ? ' is-selected' : ''}`}>
                          <input
                            type="radio"
                            name="is_controlled"
                            value="sim"
                            checked={isControlled === 'sim'}
                            onChange={() => setIsControlled('sim')}
                          />
                          <span>
                            <strong>Sim</strong>
                            <small>Contém controlado ou antimicrobiano.</small>
                          </span>
                        </label>
                      </div>
                      {isControlled === 'sim' ? (
                        <div className="rx-warning" style={{ marginTop: '0.55rem' }}>
                          <strong>Exigência ANVISA (Portaria 344/98 / RDC 471/2021):</strong> para
                          medicamentos controlados e antimicrobianos, a <strong>receita física original</strong>{' '}
                          (ou receita digital com assinatura <strong>ICP-Brasil e QR Code válido</strong>)
                          será exigida na retirada na farmácia ou conferida antes da liberação/entrega.
                        </div>
                      ) : null}
                    </div>

                    <label className="rx-upload" htmlFor="rx-files">
                      <IconUpload />
                      <strong>{preparingFiles ? 'Preparando anexos…' : 'Anexar foto ou PDF'}</strong>
                      <span>Foto nítida ou PDF, até 10 MB por arquivo (3 arquivos no total).</span>
                      <input
                        id="rx-files"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={preparingFiles}
                        multiple
                        onChange={handleFiles}
                      />
                    </label>

                    {files.map((file, index) => (
                      <div className="rx-file-chip" key={`${file.filename}-${index}`}>
                        <span>
                          <strong>{file.filename}</strong> · {formatBytes(file.byte_size)}
                        </span>
                        <button type="button" onClick={() => removeFile(index)} aria-label={`Remover ${file.filename}`}>
                          Remover
                        </button>
                      </div>
                    ))}

                    <div className="rx-field" style={{ marginTop: '0.8rem' }}>
                      <label htmlFor="rx-notes">Observações para a farmacêutica</label>
                      <TextArea
                        id="rx-notes"
                        name="notes"
                        rows={3}
                        placeholder="Informe alergias, preferência por cápsula vegetal, sem lactose/corante, medicamentos em uso ou detalhes da receita."
                      />
                    </div>

                    <label className="rx-check">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />
                      <span>
                        <strong>Autorizo o tratamento dos meus dados de saúde</strong> para análise da
                        receita e envio do orçamento, conforme a LGPD (Lei 13.709/2018). Os arquivos são
                        armazenados com sigilo farmacêutico e não são compartilhados com terceiros.
                      </span>
                    </label>

                    {error ? <div role="alert" className="rx-warning" style={{ marginTop: '0.8rem' }}>{error}</div> : null}

                    <div className="rx-step-actions">
                      <Button type="button" variant="outline" onPress={goBack}>
                        ← Voltar
                      </Button>
                      <Button type="button" variant="primary" onPress={goNext} isDisabled={preparingFiles}>
                        Revisar e enviar →
                      </Button>
                    </div>
                  </div>

                  <div className="rx-step-panel" hidden={rxStep !== 4}>
                    <h3 className="rx-step-title" tabIndex={-1}>Confira antes de enviar</h3>
                    <p className="rx-step-hint">
                      Tudo certo? Depois de enviar, você recebe um protocolo e a farmacêutica responde
                      pelo WhatsApp.
                    </p>

                    <div className="rx-review-list">
                      <div className="rx-review-item">
                        <div>
                          <strong>Seus dados</strong>
                          <span>{customerName.trim() || '—'} · {phoneVal || '—'}</span>
                        </div>
                        <Button type="button" variant="ghost" size="sm" className="rx-review-edit" onPress={() => setRxStep(1)}>
                          Alterar
                        </Button>
                      </div>
                      <div className="rx-review-item">
                        <div>
                          <strong>Como receber</strong>
                          <span>{reviewDeliveryLabel}</span>
                        </div>
                        <Button type="button" variant="ghost" size="sm" className="rx-review-edit" onPress={() => setRxStep(2)}>
                          Alterar
                        </Button>
                      </div>
                      <div className="rx-review-item">
                        <div>
                          <strong>Receita</strong>
                          <span>
                            {files.length} arquivo{files.length === 1 ? '' : 's'} anexado
                            {files.length === 1 ? '' : 's'}
                            {isControlled === 'sim' ? ' · controlado/antimicrobiano' : ''}
                          </span>
                        </div>
                        <Button type="button" variant="ghost" size="sm" className="rx-review-edit" onPress={() => setRxStep(3)}>
                          Alterar
                        </Button>
                      </div>
                    </div>

                    {error ? <div role="alert" className="rx-warning" style={{ marginTop: '0.8rem' }}>{error}</div> : null}

                    <Button
                      type="submit"
                      variant="primary"
                      className="rx-submit"
                      fullWidth
                      isDisabled={submitting}
                    >
                      {submitting ? 'Enviando receita…' : 'Enviar receita para orçamento'}
                    </Button>
                    <div className="rx-step-actions">
                      <Button type="button" variant="outline" onPress={goBack}>
                        ← Voltar
                      </Button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>

          <aside className="rx-side">
            <div className="rx-card">
              <h2>Como funciona</h2>
              <ol className="colatto-steps" style={{ marginTop: '0.8rem' }}>
                <li className="colatto-step">
                  <span className="colatto-step-number">1</span>
                  <div>
                    <strong>Envie a receita</strong>
                    <span>Foto ou PDF, com seu nome e WhatsApp.</span>
                  </div>
                </li>
                <li className="colatto-step">
                  <span className="colatto-step-number">2</span>
                  <div>
                    <strong>Análise farmacêutica</strong>
                    <span>Conferimos dose, ativos e compatibilidade.</span>
                  </div>
                </li>
                <li className="colatto-step">
                  <span className="colatto-step-number">3</span>
                  <div>
                    <strong>Orçamento & link de pagamento</strong>
                    <span>Aprove pelo WhatsApp e pague via Pix ou cartão.</span>
                  </div>
                </li>
              </ol>
            </div>
            <div className="rx-card">
              <h2>Privacidade e segurança</h2>
              <ul className="rx-side-list">
                <li><IconShield /> Receita e dados pessoais tratados conforme a LGPD.</li>
                <li><IconClock /> Resposta em até 1 dia útil, de segunda a sábado.</li>
                <li><IconTruck /> {brand.copy.pickupLabel || `Retirada na ${brandHelpers.streetLine}`}, ou entrega por motoboy em {brand.address.city}.</li>
              </ul>
            </div>
          </aside>
        </div>
      ) : (
        <div className="rx-layout">
          <div className="rx-card">
            <h2>Acompanhar receita</h2>
            <p>Informe o protocolo recebido no envio e o WhatsApp ou CPF cadastrado.</p>
            <form className="rx-track" onSubmit={handleTrack}>
              <div className="rx-form-grid">
                <div className="rx-field">
                  <label htmlFor="track-protocol">Protocolo <span>*</span></label>
                  <Input
                    id="track-protocol"
                    value={trackValues.protocolo}
                    onChange={(e) => setTrackValues((prev) => ({ ...prev, protocolo: e.target.value.toUpperCase() }))}
                    placeholder="RX-XXXXXXXX"
                  />
                </div>
                <div className="rx-field">
                  <label htmlFor="track-contact">WhatsApp ou CPF <span>*</span></label>
                  <Input
                    id="track-contact"
                    value={trackValues.contato}
                    onChange={(e) => setTrackValues((prev) => ({ ...prev, contato: e.target.value }))}
                    placeholder={brandHelpers.phonePlaceholder}
                  />
                </div>
              </div>
              <Button type="submit" variant="primary" fullWidth className="rx-submit" isDisabled={trackLoading}>
                {trackLoading ? 'Consultando…' : 'Consultar protocolo'}
              </Button>
            </form>

            {trackError ? <div role="alert" className="rx-warning" style={{ marginTop: '0.8rem' }}>{trackError}</div> : null}

            {tracking ? (
              <div className="rx-track-result">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <strong>{tracking.protocol}</strong>
                  <span className="rx-badge">{tracking.status_label}</span>
                </div>
                <p style={{ margin: '0.45rem 0 0' }}>
                  Paciente: <strong>{tracking.patient_name || tracking.customer_name}</strong> · enviado em{' '}
                  {new Date(tracking.created_at).toLocaleDateString('pt-BR')}
                </p>
                {tracking.is_controlled ? (
                  <div role="alert" className="rx-warning" style={{ marginTop: '0.65rem' }}>
                    Receita com medicamento controlado/antimicrobiano: apresente a receita original
                    (ou digital ICP-Brasil) na entrega ou retirada.
                  </div>
                ) : null}
                {tracking.quoted_total_cents > 0 ? (
                  <div style={{ marginTop: '0.65rem', padding: '0.75rem', background: 'var(--bg-surface)', borderRadius: '6px' }}>
                    <div>
                      Orçamento: <strong>{tracking.quoted_total_label}</strong>
                      {tracking.manipulation_days ? ` · manipulação em ${diasUteis(tracking.manipulation_days)}` : ''}
                      {tracking.quote_valid_until
                        ? ` · válido até ${new Date(tracking.quote_valid_until).toLocaleDateString('pt-BR')}`
                        : ''}
                    </div>
                    {Array.isArray(tracking.quote_items) && tracking.quote_items.length > 0 ? (
                      <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', fontSize: '0.82rem' }}>
                        {tracking.quote_items.map((item, idx) => (
                          <li key={idx}>
                            {item.quantity}x {item.description}
                            {item.capsule_type ? ` (${item.capsule_type})` : ''} —{' '}
                            {formatBRL(Number(item.quantity || 1) * Number(item.unit_price_cents || 0))}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {tracking.quote_notes ? (
                      <p style={{ margin: '0.45rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <strong>Observação da farmacêutica:</strong> {tracking.quote_notes}
                      </p>
                    ) : null}
                    {tracking.payment_url ? (
                      <div style={{ marginTop: '0.75rem' }}>
                        <a href={tracking.payment_url} className="btn btn-primary">
                          Aprovar e Pagar Orçamento Online
                        </a>
                      </div>
                    ) : null}
                    {tracking.payment_order_number ? (
                      <p style={{ margin: '0.5rem 0 0', fontSize: '0.82rem' }}>
                        Pedido vinculado: <a href={`/rastrear?pedido=${encodeURIComponent(tracking.payment_order_number)}`}>{tracking.payment_order_number}</a>
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="rx-timeline" aria-label="Linha do tempo da receita">
                  {(tracking.timeline || []).map((step, idx) => (
                    <div
                      key={`${step.status}-${idx}`}
                      className={`rx-timeline-step ${STATUS_ORDER.indexOf(step.status) <= trackedStatusIndex ? 'is-done' : ''}`}
                    >
                      <span>
                        {step.label}
                        {step.note ? ` — ${step.note}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <aside className="rx-side">
            <div className="rx-card">
              <h2>Precisa de ajuda?</h2>
              <p>
                Se perdeu o protocolo, fale com a farmácia pelo WhatsApp informando seu nome e a data
                do envio.
              </p>
              <a
                className="btn btn-primary"
                href={`https://wa.me/${brand.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', marginTop: '0.6rem' }}
              >
                Falar com a farmacêutica
              </a>
            </div>
            <div className="rx-card">
              <h2>O que acontece depois</h2>
              <ul className="rx-side-list">
                <li><IconCheck /> A receita entra na fila de análise farmacêutica.</li>
                <li><IconCheck /> O orçamento é enviado pelo WhatsApp com link de pagamento.</li>
                <li><IconCheck /> Após sua aprovação, a fórmula entra em manipulação.</li>
                <li><IconCheck /> Você acompanha o status por este protocolo.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
