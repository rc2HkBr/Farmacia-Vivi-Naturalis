/**
 * Registro de clientes (lado servidor / build). O front NÃO importa este
 * arquivo: ele recebe só a marca ativa via alias `#brand` (vite.config.js).
 *
 * Este repositório é só da Vivi Naturalis. A base multi-cliente fica no
 * repositório white label.
 */
import vivinaturalis from './vivinaturalis/brand.js';
import { createCatalog as vivinaturalisCatalog } from './vivinaturalis/seed.js';

export const clients = {
  vivinaturalis: { brand: vivinaturalis, createCatalog: vivinaturalisCatalog },
};

export const DEFAULT_CLIENT = 'vivinaturalis';

export function resolveClientSlug(env = process.env) {
  const slug = String(env.CLIENT || env.VITE_CLIENT || DEFAULT_CLIENT).trim().toLowerCase();
  if (!clients[slug]) {
    throw new Error(
      `CLIENT="${slug}" não existe. Clientes disponíveis: ${Object.keys(clients).join(', ')}`,
    );
  }
  return slug;
}

export function getClient(env = process.env) {
  return clients[resolveClientSlug(env)];
}
