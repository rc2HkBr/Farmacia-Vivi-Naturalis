/**
 * Marca ativa no servidor (API, e-mails, seed, SEO). Selecionada por
 * process.env.CLIENT (padrão: vivinaturalis). Ver clients/registry.js.
 */
import { getClient } from '../../clients/registry.js';
import { createBrandHelpers } from '../../clients/brandHelpers.js';

export const brand = getClient().brand;
export const brandHelpers = createBrandHelpers(brand);
export { formatPhoneBR, digits } from '../../clients/brandHelpers.js';
export default brand;
