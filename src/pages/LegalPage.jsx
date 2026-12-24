import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Input, TextArea } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { navigate } from '../router.js';
import { renderSuccessCheckMarkup, triggerSuccessCheck } from '../utils/format.js';
import { brand, brandHelpers } from '../config/brand.js';

export function LegalPage({ pageType = 'privacidade', settings = {} }) {
  const storeName = settings.store_name || brand.name;
  const email = settings.email || brand.email;
  const legalName = settings.legal_name || brand.legalName;
  const cnpj = settings.cnpj || brand.cnpj;
  const address = settings.address || brandHelpers.fullAddress;
  const pharmacist = settings.pharmacist_name || brand.pharmacist.name;
  const crf = settings.pharmacist_crf || brand.pharmacist.crf;
  const isPlaceholder = (value, marker) => {
    const text = String(value || '').trim();
    if (!text) return true;
    if (/a confirmar/i.test(text)) return true;
    return marker ? text.includes(marker) : false;
  };
  const identityParts = [
    isPlaceholder(legalName) ? '' : legalName,
    isPlaceholder(cnpj, '00.000.000/0000-00') ? '' : `CNPJ ${cnpj}`,
  ].filter(Boolean);
  const identity = identityParts.length ? ` (${identityParts.join(', ')})` : '';
  const pharmacistLine =
    !isPlaceholder(pharmacist) && !isPlaceholder(crf)
      ? `, Responsável Técnico: ${pharmacist} — ${crf}`
      : '';
  const showEmail =
    Boolean(settings.email) &&
    (settings.email !== brand.email || brand.emailConfirmed !== false);

  const [feedback, setFeedback] = useState({ message: '', ok: false });
  const feedbackRef = useRef(null);

  useEffect(() => {
    if (feedback.ok && feedback.message && feedbackRef.current) {
      triggerSuccessCheck(feedbackRef.current);
    }
  }, [feedback]);

  if (pageType === 'politica-de-trocas') {
    return (
      <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '780px' }}>
        <h1 className="display-heading" style={{ fontSize: '2.2rem' }}>
          Política de Trocas, Devoluções e Prazos — {storeName}
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Atualizada conforme o Código de Defesa do Consumidor (Lei 8.078/1990) e normas sanitárias da ANVISA (RDC 67/2007).
        </p>

        <h2>1. Fórmulas Manipuladas Personalizadas</h2>
        <p>
          Por exigência sanitária da ANVISA, medicamentos e fórmulas manipuladas sob medida não podem ser revendidos ou reutilizados por terceiros. Por isso, não há devolução por simples desistência após o início da manipulação, exceto nos casos abaixo em que garantimos <strong>nova manipulação sem custo ou reembolso integral</strong>:
        </p>
        <ul>
          <li>Erro na manipulação, dosagem, rotulagem ou item divergente do pedido/receita;</li>
          <li>Avaria no transporte, frasco danificado ou extravasamento;</li>
          <li>Lacre de segurança violado no recebimento.</li>
        </ul>

        <h2>2. Dermocosméticos e Suplementos Padronizados (7 dias corridos)</h2>
        <p>
          Para itens padronizados adquiridos online sem personalização, você tem até <strong>7 dias corridos</strong> após o recebimento para solicitar devolução por arrependimento, desde que a embalagem e o lacre original estejam intactos e sem sinais de uso.
        </p>

        <h2>3. Prazos de Manipulação e Entrega</h2>
        <ul>
          <li>
            <strong>Manipulação:</strong> conforme o prazo informado em cada produto ou orçamento (em média 1 a 2 dias úteis após confirmação do pagamento e conferência farmacêutica).
          </li>
          <li>
            <strong>{brandHelpers.cityUfDash}:</strong> retirada gratuita na {address} ou entrega via motoboy após a fórmula ficar pronta.
          </li>
          {brand.shipping?.localOnly ? (
            <li>
              <strong>Outras cidades:</strong> não fazemos envio pelos Correios. Fale com a equipe pelo WhatsApp para verificar a possibilidade de entrega.
            </li>
          ) : (
            <li>
              <strong>Demais cidades do Brasil:</strong> postagem nos Correios após a conclusão da manipulação, somando o prazo de transporte da modalidade escolhida.
            </li>
          )}
        </ul>

        <h2>4. Prazos de Reembolso</h2>
        <ul>
          <li><strong>Pix:</strong> estorno em até 2 dias úteis após conferência da ocorrência.</li>
          <li><strong>Cartão de Crédito:</strong> estorno enviado ao Mercado Pago em até 2 dias úteis, refletindo em até 2 faturas conforme a operadora.</li>
        </ul>

        <Button
          type="button"
          variant="primary"
          className="mt-4 rounded-sm font-semibold"
          onPress={() => navigate('/trocas')}
        >
          Abrir solicitação de troca ou ocorrência
        </Button>
      </section>
    );
  }

  if (pageType === 'termos') {
    return (
      <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '780px' }}>
        <h1 className="display-heading" style={{ fontSize: '2.2rem' }}>
          Termos de Uso — {storeName}
        </h1>
        <p>
          Estes Termos regulam a navegação, o envio de receitas para orçamento e a aquisição de produtos na loja online <strong>{storeName}</strong>{identity}, sediada em {address}{pharmacistLine}.
        </p>
        <h2>1. Prescrições, Medicamentos Controlados e Antimicrobianos</h2>
        <p>
          Fórmulas sujeitas à prescrição exigem conferência farmacêutica prévia. No caso de medicamentos controlados (Portaria 344/98) e antimicrobianos (RDC 471/2021), a receita física original ou receita digital com assinatura ICP-Brasil e QR Code válido deverá ser apresentada/retida na retirada ou conferida antes da liberação.
        </p>
        <h2>2. Orçamentos, Estoque e Pagamentos</h2>
        <p>
          O envio de receita pelo site gera um protocolo de orçamento sem cobrança automática. O pagamento só ocorre após aprovação do cliente. Pagamentos online são processados pelo Mercado Pago com criptografia e verificação antifraude.
        </p>
        <h2>3. Atendimento ao Cliente</h2>
        <p>
          Dúvidas ou orientações farmacêuticas podem ser encaminhadas pelos telefones{' '}
          {brand.phones.join(' / ')} ou pelo WhatsApp {brandHelpers.whatsappDisplay}
          {showEmail ? (
            <>
              {' '}ou pelo e-mail{' '}
              <a href={`mailto:${email}`} style={{ textDecoration: 'underline' }}>
                {email}
              </a>
            </>
          ) : null}
          .
        </p>
      </section>
    );
  }

  const handleLgpdSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    try {
      const res = await apiClient.submitLgpdRequest({
        email: fd.get('email'),
        cpf: fd.get('cpf'),
        request_type: fd.get('request_type'),
        details: fd.get('details'),
      });
      setFeedback({ message: res.message, ok: true });
      formEl.reset();
    } catch (err) {
      setFeedback({ message: err.message, ok: false });
    }
  };

  return (
    <section className="container" style={{ paddingBlock: '2.5rem 4rem', maxWidth: '780px' }}>
      <h1 className="display-heading" style={{ fontSize: '2.2rem' }}>
        Política de Privacidade, Sigilo de Saúde &amp; LGPD — {storeName}
      </h1>
      <p>
        A <strong>{storeName}</strong>{identity} trata seus dados pessoais e <strong>dados sensíveis de saúde</strong> em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, Art. 11) e com o sigilo profissional farmacêutico.
      </p>
      <ul>
        <li>
          <strong>Dados coletados:</strong> nome, CPF (armazenado criptografado no banco para emissão fiscal, rastreabilidade de receita, antifraude e postagem), e-mail, WhatsApp, endereço e arquivos de receita médica.
        </li>
        <li>
          <strong>Sigilo de receitas e histórico de saúde:</strong> receitas enviadas são acessadas exclusivamente pela equipe farmacêutica autorizada (com registro em trilha de auditoria) para conferência técnica, manipulação e atendimento ao paciente.
        </li>
        <li>
          <strong>Comunicações:</strong> atualizações de orçamento e pedido são enviadas apenas para acompanhamento do atendimento; comunicações promocionais dependem de consentimento explícito (opt-in) e podem ser revogadas abaixo.
        </li>
        <li>
          <strong>Segurança:</strong> tráfego HTTPS, cabeçalhos CSP/HSTS e criptografia AES-256-GCM para dados sensíveis.
        </li>
      </ul>

      <Card className="mt-8 p-6 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-none">
        <h2 className="display-heading" style={{ fontSize: '1.45rem', marginTop: 0 }}>
          Exercício de Direitos LGPD
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          Solicite acesso, exclusão/anonimização dos seus dados (respeitados os prazos legais de guarda sanitária/fiscal) ou cancelamento de comunicações promocionais:
        </p>
        <form id="lgpd-form" onSubmit={handleLgpdSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
          <Input name="email" type="email" required className="field-control" placeholder="Seu e-mail de cadastro" />
          <Input name="cpf" className="field-control" placeholder="CPF (opcional)" />
          <select name="request_type" className="field-control">
            <option value="revogacao_marketing">Cancelar e-mail marketing (imediato)</option>
            <option value="acesso">Solicitar cópia dos meus dados</option>
            <option value="exclusao">Solicitar exclusão / anonimização de dados</option>
          </select>
          <TextArea
            name="details"
            rows={2}
            className="field-control"
            style={{ height: 'auto' }}
            placeholder="Observações (opcional — informe protocolo RX ou pedido, se aplicável)"
          />
          <Button type="submit" variant="secondary" className="btn-dark justify-self-start rounded-sm font-semibold">
            Enviar Solicitação LGPD
          </Button>
          {feedback.message ? (
            <div
              ref={feedbackRef}
              id="lgpd-feedback"
              style={{
                fontSize: '0.86rem',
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
