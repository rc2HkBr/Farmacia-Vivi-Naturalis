/**
 * Marca ativa no front. `#brand` aponta para
 * clients/<CLIENT>/brand.js: no Vite via alias (clients/vitePlugin.js); no
 * Node (testes) via "imports" do package.json, que usa a marca padrão, então o bundle contém
 * apenas os dados do cliente deste deploy.
 *
 * Uso: import { brand, brandHelpers } from '../config/brand.js';
 *   brand.name, brand.shortName, brand.address.city, brand.whatsapp...
 *   brandHelpers.whatsappLink('Olá'), brandHelpers.fullAddress...
 */
import activeBrand from '#brand';
import { createBrandHelpers } from '../../clients/brandHelpers.js';

export const brand = activeBrand;
export const brandHelpers = createBrandHelpers(activeBrand);
export { formatPhoneBR, digits } from '../../clients/brandHelpers.js';
export default brand;
