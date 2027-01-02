import React from 'react';
import { brand } from '../config/brand.js';

const VIVI_PLACEHOLDER = {
  packaging_image_url: '/assets/media/embalagem-ilustrativa.webp',
  packaging_alt: 'Embalagem ilustrativa com frasco genérico, tampa verde e rótulo de exemplo.',
  packaging_description: 'O formato do frasco, a tampa e o rótulo podem variar conforme a apresentação da fórmula.',
};

export function PackagingInformation({ product, presentation = {} }) {
  if (!product.is_manipulated) return null;

  const artwork = presentation.packaging_enabled && presentation.packaging_image_url
    ? presentation
    : brand.slug === 'vivinaturalis' ? VIVI_PLACEHOLDER : null;
  const showArtwork = artwork && !product.prescription_required && !product.hide_packaging_art;

  return (
    <div className="pdp-packaging-note">
      <strong>Embalagem ilustrativa</strong>
      <p>
        A imagem mostra um exemplo de apresentação. A fórmula é manipulada pela farmácia.
        Nas preparações individualizadas, o rótulo final traz o nome do paciente.
      </p>
      {showArtwork ? (
        <details className="pdp-packaging-details">
          <summary>Como é a embalagem</summary>
          <img
            src={artwork.packaging_image_url}
            alt={artwork.packaging_alt}
            loading="lazy"
            decoding="async"
          />
          {artwork.packaging_description ? (
            <p>{artwork.packaging_description}</p>
          ) : null}
        </details>
      ) : null}
    </div>
  );
}
