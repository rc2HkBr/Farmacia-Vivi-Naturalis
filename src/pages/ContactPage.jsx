import React from 'react';
import { ShieldPlus } from 'lucide-react';
import { brand, brandHelpers } from '../config/brand.js';

export function ContactPage({ settings = {} }) {
  const address = settings.address || brand.copy.footerAddress || brandHelpers.fullAddress;
  const destination = encodeURIComponent(`${brand.name}, ${address}`);
  const whatsapp = String(settings.whatsapp || brand.whatsapp).replace(/\D+/g, '');
  const whatsappUrl = `https://wa.me/${whatsapp}?text=${encodeURIComponent(
    `Olá! Vim pelo site da ${brand.name} e queria falar com a equipe.`,
  )}`;
  const cnpj = settings.cnpj || brand.cnpj;

  return (
    <section className="container vivi-contact" aria-labelledby="vivi-contact-title">
      <div className="section-head">
        <h1 className="section-title" id="vivi-contact-title">Contato</h1>
      </div>
      <div className="vivi-contact__layout">
        <div className="vivi-contact__details">
          <h2 className="display-heading">Onde estamos</h2>
          <address>{address}</address>
          <dl className="vivi-contact__facts">
            <div>
              <dt>Atendimento</dt>
              <dd>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  WhatsApp {brandHelpers.whatsappDisplay}
                </a>
              </dd>
              {settings.support_hours && <dd>{settings.support_hours}</dd>}
            </div>
            <div>
              <dt>CNPJ</dt>
              <dd>{cnpj}</dd>
            </div>
          </dl>
          <div className="vivi-contact__actions">
            <a className="btn btn-primary" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              Falar no WhatsApp
            </a>
            <a className="btn btn-outline" href={`https://www.google.com/maps/dir/?api=1&destination=${destination}`} target="_blank" rel="noopener noreferrer">
              Traçar rota
            </a>
          </div>
        </div>
        <iframe
          className="vivi-contact__map"
          title="Localização da Vivi Naturalis no Google Maps"
          src={`https://www.google.com/maps?q=${destination}&output=embed`}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <section className="vivi-contact__care vivi-contact__details" aria-labelledby="contact-care-title">
        <h2 className="section-title" id="contact-care-title">Quem responde pela sua fórmula</h2>
        <div className="vivi-care__professional">
          <ShieldPlus size={22} aria-hidden="true" />
          <div>
            <span>Farmacêutica responsável</span>
            <strong>{brand.pharmacist.name}</strong>
            <span>{brand.pharmacist.crf}</span>
          </div>
        </div>
        <p>
          Antes do preparo, a equipe confere a dose, os ativos e a compatibilidade da receita.
          Sua fórmula sai identificada com lote e validade.
        </p>
        <div>
          <a className="btn btn-outline" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            Falar com a farmácia
          </a>
        </div>
      </section>
    </section>
  );
}
