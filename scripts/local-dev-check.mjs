import { generateTotpCode } from '../server/services/adminAuth.js';
import { createInitialLocalState } from '../server/db/localSeedData.js';

if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // .env opcional
  }
}

const seed = createInitialLocalState();
const secret = process.env.ADMIN_INITIAL_TOTP_SECRET || 'JBSWY3DPEHPK3PXP';
const code = generateTotpCode(secret);

console.log('=== Farmácia Vivi Naturalis — Verificação de Ambiente Local ===');
console.log(`Produtos carregados: ${seed.products.length}`);
console.log(`Bairros de Unaí-MG: ${seed.unai_neighborhoods.length}`);
console.log(`Admin inicial: ${process.env.ADMIN_INITIAL_EMAIL || '(padrão do brand.domain)'}`);
console.log(`Código 2FA (TOTP) atual para teste local: ${code}`);
