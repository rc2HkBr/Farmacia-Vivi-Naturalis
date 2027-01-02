import React from 'react';
import { brand, brandHelpers } from '../config/brand.js';
import { getDutyMessage } from '../utils/duty.js';

const FOOTER_CATEGORIES = [
  { slug: 'suplementos', name: 'Suplementos' },
  { slug: 'dermocosmeticos', name: 'Dermocosméticos' },
  { slug: 'imunidade-vitaminas', name: 'Vitaminas' },
  { slug: 'protocolos', name: 'Protocolos' },
];

export function StoreFooter({ settings = {}, catalogCategories = [] }) {
  const footerCategories = brand.slug === 'vivinaturalis'
    ? catalogCategories.filter(({ slug }) => FOOTER_CATEGORIES.some((category) => category.slug === slug))
    : FOOTER_CATEGORIES;
  const storeName = settings.store_name || brand.name;
  const legalName = settings.legal_name || brand.legalName;
  const cnpj = settings.cnpj || brand.cnpj;
  const address = settings.address || brand.copy.footerAddress || brandHelpers.fullAddress;
  const email = settings.email || brand.email;
  const whatsappRaw = String(settings.whatsapp || brand.whatsapp).replace(/\D+/g, '');
  const instagram = settings.instagram || brand.instagram;
  const hours = settings.support_hours || brand.hours.short;
  const phonePrimary = settings.phone_primary || brand.phones[0];
  const phoneSecondary = settings.phone_secondary || brand.phones[1];
  const pharmacist = settings.pharmacist_name || brand.pharmacist.name;
  const crf = settings.pharmacist_crf || brand.pharmacist.crf;
  const presentation = settings.storefront_presentation || {};
  const isPlaceholder = (value, marker) => {
    const text = String(value || '').trim();
    if (!text) return true;
    if (/a confirmar/i.test(text)) return true;
    return marker ? text.includes(marker) : false;
  };
  const showPharmacist = !isPlaceholder(pharmacist) && !isPlaceholder(crf);
  const showLegalName = !isPlaceholder(legalName);
  const showCnpj = !isPlaceholder(cnpj, '00.000.000/0000-00');
  const showEmail =
    Boolean(settings.email) &&
    (settings.email !== brand.email || brand.emailConfirmed !== false);
  const dutyMessage = getDutyMessage(settings?.duty);
  const anvisaNotice =
    settings.anvisa_notice ||
    'Venda sob prescrição de profissional habilitado, podendo este ser o nosso farmacêutico. A automedicação pode representar risco à saúde.';

  return (
    <footer id="footer-slot">
      <div className="site-footer">
        <div className="container">
          <div className="footer-grid footer-grid--compact">
            <div className="footer-col footer-col--brand">
              <div className="footer-brand">
                {brand.shortName === brand.name && brand.name.trim().includes(' ') ? (
                  <span className="footer-brand-signature" aria-label={brand.name}>
                    <span className="footer-brand-signature-first">
                      {brand.name.trim().split(' ')[0]}
                    </span>{' '}
                    <span className="footer-brand-signature-last">
                      {brand.name.trim().split(' ').slice(1).join(' ')}
                    </span>
                  </span>
                ) : (
                  <span className="footer-brand-text t-shimmer" data-text={brand.name}>
                    {brand.name.replace(brand.shortName, '').trim()} <span>{brand.shortName}</span>
                  </span>
                )}
              </div>
              <p>{brand.copy.footerBlurb || `Fórmulas manipuladas, dermocosméticos e cuidado farmacêutico em ${brandHelpers.cityUfDash}.`}</p>
              {showPharmacist && brand.slug !== 'vivinaturalis' ? (
                <p style={{ marginTop: '0.5rem' }}>
                  <strong>{pharmacist}</strong> · {crf}
                </p>
              ) : null}
              <p style={{ marginTop: '0.4rem' }}>Instagram: <strong>{instagram}</strong></p>
            </div>

            <div className="footer-col">
              <h3>Catálogo</h3>
              <ul>
                <li><a href="/catalogo?modalidade=pronta_entrega_unai">Pronta entrega {brand.address.city}</a></li>
                {footerCategories.map(({ slug, name }) => (
                  <li key={slug}><a href={`/categoria/${encodeURIComponent(slug)}`}>{name}</a></li>
                ))}
              </ul>
            </div>

            <div className="footer-col">
              <h3>Receita & Ajuda</h3>
              <ul>
                <li><a href="/sobre">Sobre nós</a></li>
                <li><a href="/enviar-receita">Enviar receita</a></li>
                <li><a href="/rastrear">Acompanhar orçamento</a></li>
                <li><a href="/perfil">Minha conta e pedidos</a></li>
                <li><a href="/trocas">Trocas e devoluções</a></li>
                <li><a href="/privacidade">Privacidade & LGPD</a></li>
                <li><a href="/termos">Termos de uso</a></li>
              </ul>
            </div>

            <div className="footer-col">
              <h3>Contato</h3>
              <ul>
                <li>
                  <a href={`https://wa.me/${whatsappRaw}`} target="_blank" rel="noopener noreferrer">
                    WhatsApp {brandHelpers.whatsappDisplay}
                  </a>
                </li>
                {[phonePrimary, phoneSecondary]
                  // o número que já aparece como WhatsApp não se repete
                  .filter((phone) => phone && !whatsappRaw.endsWith(phone.replace(/\D+/g, '')))
                  .map((phone) => (
                  <li key={phone}><a href={`tel:+55${phone.replace(/\D+/g, '')}`}>{phone}</a></li>
                ))}
                {dutyMessage && <li className="footer-duty">{dutyMessage.text}</li>}
                {showEmail ? <li><a href={`mailto:${email}`}>{email}</a></li> : null}
                <li>{hours}</li>
                {brand.slug === 'vivinaturalis' && <li><a href="/contato">Endereço e localização</a></li>}
              </ul>
            </div>
          </div>

          <p className="footer-anvisa">{anvisaNotice}</p>
          {brand.slug === 'vivinaturalis' ? (
            <div className="footer-sanitary">
              <strong>Identificação sanitária</strong>
              {showPharmacist ? <span>{pharmacist} · {crf}</span> : null}
              {presentation.anvisa_afe ? <span>AFE {presentation.anvisa_afe}</span> : null}
              {presentation.anvisa_ae ? <span>AE {presentation.anvisa_ae}</span> : null}
              {presentation.sanitary_license ? <span>Licença sanitária {presentation.sanitary_license}</span> : null}
              <a href="https://consultas.anvisa.gov.br/#/empresas/empresas/" target="_blank" rel="noopener noreferrer">
                Consultar empresas na Anvisa
              </a>
            </div>
          ) : null}

          <div className="footer-bottom">
            <div className="studio-credit">
              <a
                href="https://rc2kakui.app/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Desenvolvido por RC2. Conheça nosso trabalho, abre em nova aba"
              >
                <span className="t-shimmer" data-text="Desenvolvido por RC2">Desenvolvido por RC2</span>
                <span className="studio-logo-shimmer">
                  <img src="/brand/rc2-logo.png" alt="RC2" width="150" height="84" loading="lazy" />
                </span>
                <small className="t-shimmer" data-text="Conheça nosso trabalho">Conheça nosso trabalho</small>
              </a>
            </div>
            <div className="footer-legal">
              <div>
                © {new Date().getFullYear()} {storeName}
                {showLegalName ? ` · ${legalName}` : ''}
                {showCnpj ? ` · CNPJ ${cnpj}` : ''}
              </div>
              <div>{address}</div>
              <div>Fórmulas manipuladas sob prescrição. Retirada na farmácia ou entrega em {brand.address.city}.</div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
