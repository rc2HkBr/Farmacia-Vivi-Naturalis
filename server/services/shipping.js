import { getPublicSettings } from '../db/catalogRepo.js';
import { hasDatabaseUrl, query, getLocalStore } from '../db/client.js';
import { onlyDigits, formatCep } from '../utils/formatters.js';
import { brand, brandHelpers, digits } from '../config/brand.js';

const STATE_ZONE_RATES = {
  // Tabela de contingência quando provedor externo (Melhor Envio / SuperFrete / Correios) estiver indisponível
  MG: { pacBase: 2290, sedexBase: 3690, pacMin: 3, pacMax: 6, sedexMin: 1, sedexMax: 3 },
  DF: { pacBase: 1990, sedexBase: 3190, pacMin: 2, pacMax: 4, sedexMin: 1, sedexMax: 2 },
  GO: { pacBase: 2190, sedexBase: 3490, pacMin: 3, pacMax: 5, sedexMin: 1, sedexMax: 3 },
  SP: { pacBase: 2490, sedexBase: 4190, pacMin: 4, pacMax: 7, sedexMin: 2, sedexMax: 4 },
  RJ: { pacBase: 2690, sedexBase: 4490, pacMin: 4, pacMax: 8, sedexMin: 2, sedexMax: 4 },
  ES: { pacBase: 2690, sedexBase: 4490, pacMin: 4, pacMax: 8, sedexMin: 2, sedexMax: 4 },
  PR: { pacBase: 2890, sedexBase: 4790, pacMin: 5, pacMax: 9, sedexMin: 2, sedexMax: 5 },
  SC: { pacBase: 2990, sedexBase: 4990, pacMin: 5, pacMax: 9, sedexMin: 2, sedexMax: 5 },
  RS: { pacBase: 3190, sedexBase: 5290, pacMin: 6, pacMax: 10, sedexMin: 3, sedexMax: 5 },
  BA: { pacBase: 2990, sedexBase: 4890, pacMin: 5, pacMax: 9, sedexMin: 2, sedexMax: 5 },
};

const DEFAULT_REMOTE_RATE = {
  pacBase: 3590,
  sedexBase: 5990,
  pacMin: 7,
  pacMax: 14,
  sedexMin: 3,
  sedexMax: 6,
};

export function inferStateFromCep(cepDigits) {
  const d = onlyDigits(cepDigits);
  if (d.length !== 8) return 'MG';
  const prefix1 = Number(d.slice(0, 1));
  const prefix2 = Number(d.slice(0, 2));
  if (prefix1 === 0 || prefix1 === 1) return 'SP';
  if (prefix2 >= 20 && prefix2 <= 28) return 'RJ';
  if (prefix2 === 29) return 'ES';
  if (prefix1 === 3) return 'MG';
  if (prefix2 >= 40 && prefix2 <= 48) return 'BA';
  if (prefix2 === 49) return 'SE';
  if (prefix2 >= 50 && prefix2 <= 56) return 'PE';
  if (prefix2 === 57) return 'AL';
  if (prefix2 === 58) return 'PB';
  if (prefix2 === 59) return 'RN';
  if (prefix2 >= 60 && prefix2 <= 63) return 'CE';
  if (prefix2 === 64) return 'PI';
  if (prefix2 === 65) return 'MA';
  if (prefix2 >= 66 && prefix2 <= 68) return 'PA';
  if (prefix2 === 69) return 'AM';
  if (prefix2 >= 70 && prefix2 <= 73) return 'DF';
  if (prefix2 >= 74 && prefix2 <= 76) return 'GO';
  if (prefix2 === 77) return 'TO';
  if (prefix2 === 78) return 'MT';
  if (prefix2 === 79) return 'MS';
  if (prefix2 >= 80 && prefix2 <= 87) return 'PR';
  if (prefix2 >= 88 && prefix2 <= 89) return 'SC';
  if (prefix1 === 9) return 'RS';
  return 'MG';
}

export function isUnaiCep(cepDigits, settings = {}) {
  const clean = onlyDigits(cepDigits);
  if (clean.length !== 8) return false;
  const num = Number(clean);
  const start = Number(onlyDigits(settings.unai_cep_start || brand.localDelivery.cepStart));
  const end = Number(onlyDigits(settings.unai_cep_end || brand.localDelivery.cepEnd));
  return num >= start && num <= end;
}

export async function lookupViaCep(cepDigits) {
  const clean = onlyDigits(cepDigits);
  if (clean.length !== 8) return null;

  // Em testes sem rede externa, respeita flag para não atrasar suíte
  if (process.env.DISABLE_EXTERNAL_VIACEP === 'true') {
    return {
      cep: formatCep(clean),
      uf: inferStateFromCep(clean),
      localidade: isUnaiCep(clean) ? brand.address.city : '',
      bairro: '',
      logradouro: '',
      source: 'offline_fallback',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      cep: formatCep(clean),
      uf: data.uf || inferStateFromCep(clean),
      localidade: data.localidade || '',
      bairro: data.bairro || '',
      logradouro: data.logradouro || '',
      source: 'viacep',
    };
  } catch {
    return {
      cep: formatCep(clean),
      uf: inferStateFromCep(clean),
      localidade: isUnaiCep(clean) ? brand.address.city : '',
      bairro: '',
      logradouro: '',
      source: 'fallback',
    };
  }
}

export async function getUnaiNeighborhoods() {
  if (!hasDatabaseUrl()) {
    return getLocalStore().unai_neighborhoods.filter((n) => n.active !== false);
  }
  return query('SELECT * FROM unai_neighborhoods WHERE active = TRUE ORDER BY id ASC');
}

function consolidatePackage(items = []) {
  let totalWeightGrams = 0;
  let maxLength = 16;
  let maxWidth = 11;
  let totalHeight = 0;
  let subtotalCents = 0;
  let hasUnaiReady = false;
  let hasDropshipping = false;
  let dropMinDays = 0;
  let dropMaxDays = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.round(Number(item.quantity || 1)));
    totalWeightGrams += (Number(item.weight_grams || 300)) * qty;
    maxLength = Math.max(maxLength, Number(item.length_cm || 28));
    maxWidth = Math.max(maxWidth, Number(item.width_cm || 22));
    totalHeight += Math.max(2, Number(item.height_cm || 4)) * qty;
    subtotalCents += Number(item.price_cents || 0) * qty;

    if (item.stock_mode === 'dropshipping') {
      hasDropshipping = true;
      dropMinDays = Math.max(dropMinDays, Number(item.lead_time_min_days || 2));
      dropMaxDays = Math.max(dropMaxDays, Number(item.lead_time_max_days || 5));
    } else {
      hasUnaiReady = true;
    }
  }

  return {
    totalWeightGrams: Math.max(150, totalWeightGrams),
    dimensionsCm: {
      height: Math.min(90, Math.max(2, totalHeight)),
      width: Math.min(90, maxWidth),
      length: Math.min(90, maxLength),
    },
    subtotalCents,
    hasUnaiReady,
    hasDropshipping,
    isMixedCart: hasUnaiReady && hasDropshipping,
    dropMinDays,
    dropMaxDays,
  };
}

async function queryExternalCorreiosProvider({ originCep, destCep, pkg }) {
  const token = process.env.MELHOR_ENVIO_TOKEN || process.env.SUPERFRETE_TOKEN;
  if (!token) return null;

  const isSuperFrete = Boolean(process.env.SUPERFRETE_TOKEN && !process.env.MELHOR_ENVIO_TOKEN);
  const endpoint = isSuperFrete
    ? 'https://api.superfrete.com/api/v0/calculator'
    : 'https://melhorenvio.com.br/api/v2/me/shipment/calculate';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const body = isSuperFrete
      ? {
          from: { postal_code: originCep },
          to: { postal_code: destCep },
          services: '1,2,17',
          package: {
            height: pkg.dimensionsCm.height,
            width: pkg.dimensionsCm.width,
            length: pkg.dimensionsCm.length,
            weight: Number((pkg.totalWeightGrams / 1000).toFixed(2)),
          },
        }
      : {
          from: { postal_code: originCep },
          to: { postal_code: destCep },
          products: [
            {
              id: `${brand.slug}-pkg`,
              width: pkg.dimensionsCm.width,
              height: pkg.dimensionsCm.height,
              length: pkg.dimensionsCm.length,
              weight: Number((pkg.totalWeightGrams / 1000).toFixed(2)),
              insurance_value: Number((pkg.subtotalCents / 100).toFixed(2)),
              quantity: 1,
            },
          ],
          services: '1,2,17',
        };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': `${brand.name.replace(/\s+/g, '')}/1.0 (${brand.email})`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;

    const mapped = [];
    for (const row of rows) {
      if (row.error || !row.price) continue;
      const nameLower = String(row.name || '').toLowerCase();
      let code = 'correios_pac';
      if (nameLower.includes('sedex')) code = 'correios_sedex';
      else if (nameLower.includes('mini')) code = 'correios_mini';
      const priceCents = Math.round(Number(row.custom_price || row.price) * 100);
      const minDays = Number(row.custom_delivery_range?.min || row.delivery_range?.min || row.delivery_time || 3);
      const maxDays = Number(row.custom_delivery_range?.max || row.delivery_range?.max || minDays + 2);
      mapped.push({
        code,
        carrier: 'Correios',
        label: `Correios ${row.name}`,
        price_cents: priceCents,
        transit_min_days: minDays,
        transit_max_days: maxDays,
        source: isSuperFrete ? 'superfrete' : 'melhor_envio',
      });
    }
    return mapped.length ? mapped : null;
  } catch {
    return null;
  }
}

function buildCorreiosFallbackQuotes(uf, pkg) {
  const rate = STATE_ZONE_RATES[uf] || DEFAULT_REMOTE_RATE;
  const extraKgSteps = Math.max(0, Math.ceil((pkg.totalWeightGrams - 500) / 500));
  const options = [];

  // Mini Envios válido para pacotes até 300g e dimensões compactas (até 24x16x4 cm)
  const miniAllowed =
    pkg.totalWeightGrams <= 300 &&
    pkg.dimensionsCm.height <= 4 &&
    pkg.dimensionsCm.width <= 24 &&
    pkg.dimensionsCm.length <= 32;

  if (miniAllowed) {
    options.push({
      code: 'correios_mini',
      carrier: 'Correios',
      label: 'Correios Mini Envios',
      price_cents: Math.max(1290, rate.pacBase - 700),
      transit_min_days: rate.pacMin + 1,
      transit_max_days: rate.pacMax + 2,
      source: 'contingency_table',
    });
  }

  options.push({
    code: 'correios_pac',
    carrier: 'Correios',
    label: 'Correios PAC',
    price_cents: rate.pacBase + extraKgSteps * 350,
    transit_min_days: rate.pacMin,
    transit_max_days: rate.pacMax,
    source: 'contingency_table',
  });

  options.push({
    code: 'correios_sedex',
    carrier: 'Correios',
    label: 'Correios SEDEX',
    price_cents: rate.sedexBase + extraKgSteps * 550,
    transit_min_days: rate.sedexMin,
    transit_max_days: rate.sedexMax,
    source: 'contingency_table',
  });

  return options;
}

export async function calculateShippingQuote({
  cep,
  neighborhoodName = '',
  items = [],
  splitMixedShipping = false,
  pickupOnly = false,
} = {}) {
  const cleanCep = onlyDigits(cep);
  if (!pickupOnly && cleanCep.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  const settings = await getPublicSettings();
  const pkg = consolidatePackage(items);
  const address = pickupOnly ? null : await lookupViaCep(cleanCep);
  const uf = pickupOnly ? brand.address.uf : address?.uf || inferStateFromCep(cleanCep);
  const localUnai = pickupOnly || isUnaiCep(cleanCep, settings);

  const freeThresholdUnai = Number(settings.free_shipping_unai_cents || 19900);
  const freeThresholdMgDf = Number(settings.free_shipping_mg_df_cents || 29900);
  const freeThresholdNational = Number(settings.free_shipping_national_cents || 39900);

  const activeFreeThreshold = localUnai
    ? freeThresholdUnai
    : uf === 'MG' || uf === 'DF'
    ? freeThresholdMgDf
    : freeThresholdNational;

  const missingForFreeCents = Math.max(0, activeFreeThreshold - pkg.subtotalCents);
  // loja sem a promoção (brand.shipping.freeShipping === false) cobra a entrega em qualquer valor
  const qualifiesFreeShipping =
    brand.shipping?.freeShipping !== false && pkg.subtotalCents > 0 && missingForFreeCents === 0;

  const options = [];
  const neighborhoods = localUnai ? await getUnaiNeighborhoods() : [];

  if (localUnai) {
    const resolvedNeighborhood =
      neighborhoods.find(
        (n) => n.name.toLowerCase() === String(neighborhoodName || address?.bairro || '').trim().toLowerCase()
      ) || neighborhoods[0];

    const motoboyBaseFee = Number(resolvedNeighborhood?.fee_cents ?? 900);
    const motoboyPrice = qualifiesFreeShipping ? 0 : motoboyBaseFee;

    if (!pkg.hasDropshipping || splitMixedShipping) {
      options.push({
        code: 'unai_motoboy',
        carrier: `Motoboy ${brandHelpers.cityUfDash}`,
        label: `Motoboy ${brand.address.city} (${resolvedNeighborhood?.name || 'Centro'})`,
        description: pkg.isMixedCart
          ? `Entrega imediata apenas dos itens de Pronta Entrega ${brand.address.city}; itens sob encomenda seguem no prazo do fornecedor.`
          : resolvedNeighborhood?.delivery_note || 'Entrega no mesmo dia para pedidos pagos até 16h',
        price_cents: motoboyPrice,
        original_price_cents: motoboyBaseFee,
        free_applied: qualifiesFreeShipping,
        deadline_min_days: 0,
        deadline_max_days: 1,
        deadline_label: 'Hoje ou até 1 dia útil',
        neighborhood: resolvedNeighborhood?.name || 'Centro',
      });

      if (settings.local_pickup_enabled) {
        options.push({
          code: 'unai_retirada',
          carrier: `${brand.name} ${brand.address.city}`,
          label: `Retirada na ${brand.name} (Grátis)`,
          description: `${settings.local_pickup_address} • ${settings.local_pickup_hours}`,
          price_cents: 0,
          original_price_cents: 0,
          free_applied: true,
          deadline_min_days: 0,
          deadline_max_days: 1,
          deadline_label: 'Pronto em até 2h úteis após aprovação',
        });
      }
    } else {
      // Carrinho com dropshipping (ou misto em envio único) em Unaí
      options.push({
        code: 'unai_hub_recebimento',
        carrier: `Entrega Local ${brand.address.city} (após chegada)`,
        label: `Envio único + Motoboy ${brand.address.city} (${resolvedNeighborhood?.name || 'Centro'})`,
        description: `Consolidamos seu pedido após despacho do fornecedor (${pkg.dropMinDays}–${pkg.dropMaxDays} dias úteis) e entregamos via motoboy em ${brand.address.city}.`,
        price_cents: motoboyPrice,
        original_price_cents: motoboyBaseFee,
        free_applied: qualifiesFreeShipping,
        deadline_min_days: pkg.dropMinDays + 2,
        deadline_max_days: pkg.dropMaxDays + 4,
        deadline_label: `${pkg.dropMinDays + 2} a ${pkg.dropMaxDays + 4} dias úteis (preparo + entrega em ${brand.address.city})`,
      });
    }
  }

  if (pickupOnly) {
    return {
      is_unai: true,
      uf,
      city: brand.address.city,
      options: options.filter((option) => option.code === 'unai_retirada'),
    };
  }

  // Cotações Correios (sempre disponíveis para todo Brasil e também opção para dropshipping em Unaí)
  const externalCorreios = await queryExternalCorreiosProvider({
    originCep: settings.origin_cep || digits(brand.address.cep),
    destCep: cleanCep,
    pkg,
  });

  const correiosRaw = externalCorreios || buildCorreiosFallbackQuotes(uf, pkg);
  const prepMin = pkg.hasDropshipping && !splitMixedShipping ? pkg.dropMinDays : 0;
  const prepMax = pkg.hasDropshipping && !splitMixedShipping ? pkg.dropMaxDays : 1;

  for (const c of correiosRaw) {
    const isPacOrMini = c.code === 'correios_pac' || c.code === 'correios_mini';
    const applyFree = qualifiesFreeShipping && isPacOrMini;
    const minTotal = prepMin + c.transit_min_days;
    const maxTotal = prepMax + c.transit_max_days;

    // Se for envio dividido em carrinho misto, adiciona custo do envio local Unaí apenas se explicitado
    const finalPrice = applyFree ? 0 : c.price_cents;

    options.push({
      code: c.code,
      carrier: 'Correios',
      label: c.label,
      description:
        pkg.hasDropshipping
          ? `Inclui ${prepMin}–${prepMax} dias úteis de preparo do fornecedor + transporte Correios.`
          : `Postagem imediata a partir de ${brandHelpers.cityUfDash} com código de rastreio.`,
      price_cents: finalPrice,
      original_price_cents: c.price_cents,
      free_applied: applyFree,
      deadline_min_days: minTotal,
      deadline_max_days: maxTotal,
      deadline_label: `${minTotal} a ${maxTotal} dias úteis`,
      source: c.source,
    });
  }

  return {
    cep: formatCep(cleanCep),
    is_unai: localUnai,
    uf,
    city: address?.localidade || (localUnai ? brand.address.city : ''),
    address,
    neighborhoods,
    is_mixed_cart: pkg.isMixedCart,
    split_mixed_shipping: Boolean(splitMixedShipping),
    mixed_cart_notice: pkg.isMixedCart
      ? `Seu pedido combina itens de Pronta Entrega em ${brand.address.city} e itens sob encomenda (dropshipping). Você pode escolher envio único no prazo maior ou entregas separadas.`
      : null,
    free_shipping: {
      threshold_cents: activeFreeThreshold,
      subtotal_cents: pkg.subtotalCents,
      missing_cents: missingForFreeCents,
      qualified: qualifiesFreeShipping,
      region_label: localUnai ? brandHelpers.cityUfDash : uf === 'MG' || uf === 'DF' ? 'MG e DF' : 'Brasil',
    },
    package: pkg,
    options,
  };
}
