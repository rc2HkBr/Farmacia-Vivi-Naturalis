import { apiClient } from '../api/client.js';

const STORAGE_KEY = 'store_cart_v1';
const CEP_KEY = 'store_cep_v1';
const COUPON_KEY = 'store_coupon_v1';

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage indisponível (modo privado restrito)
  }
}

function emitCartChanged() {
  window.dispatchEvent(new CustomEvent('store:cartchange'));
}

export const cartStore = {
  getItems() {
    const data = readStorage(STORAGE_KEY, []);
    return Array.isArray(data) ? data : [];
  },

  getTotalQuantity() {
    return this.getItems().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  },

  getSubtotalCents() {
    return this.getItems().reduce(
      (sum, item) => sum + Number(item.price_cents || 0) * Number(item.quantity || 1),
      0
    );
  },

  getSavedCep() {
    return readStorage(CEP_KEY, '');
  },

  saveCep(cep) {
    writeStorage(CEP_KEY, String(cep || ''));
  },

  getSavedCoupon() {
    return readStorage(COUPON_KEY, '');
  },

  saveCoupon(code) {
    writeStorage(COUPON_KEY, String(code || '').trim().toUpperCase());
  },

  addItem(item, quantity = 1) {
    const items = this.getItems();
    const qty = Math.max(1, Math.round(Number(quantity) || 1));
    const idx = items.findIndex((i) => Number(i.variant_id) === Number(item.variant_id));

    if (idx >= 0) {
      const maxStock = Math.min(99, Number(item.stock_qty || items[idx].stock_qty || 10));
      items[idx].quantity = Math.min(maxStock, Number(items[idx].quantity) + qty);
      items[idx].price_cents = Number(item.price_cents || items[idx].price_cents);
      items[idx].stock_qty = maxStock;
    } else {
      const maxStock = Math.min(99, Number(item.stock_qty || 1));
      items.push({
        variant_id: Number(item.variant_id),
        product_id: Number(item.product_id),
        category_id: Number(item.category_id || 0),
        category_slug: item.category_slug || '',
        slug: item.slug,
        sku: item.sku,
        name: item.name,
        color_name: item.color_name,
        color_hex: item.color_hex,
        size: item.size,
        stock_mode: item.stock_mode,
        stock_qty: Number(item.stock_qty || 1),
        quantity: Math.min(maxStock, qty),
        price_cents: Number(item.price_cents),
        lead_time_min_days: Number(item.lead_time_min_days || 0),
        lead_time_max_days: Number(item.lead_time_max_days || 1),
        thumb_url: item.thumb_url || '',
      });
    }

    writeStorage(STORAGE_KEY, items);
    emitCartChanged();
    return items;
  },

  updateQuantity(variantId, nextQty) {
    let items = this.getItems();
    const qty = Math.round(Number(nextQty) || 0);
    if (qty <= 0) {
      items = items.filter((i) => Number(i.variant_id) !== Number(variantId));
    } else {
      items = items.map((i) => {
        if (Number(i.variant_id) !== Number(variantId)) return i;
        return { ...i, quantity: Math.min(99, Number(i.stock_qty || 20), qty) };
      });
    }
    writeStorage(STORAGE_KEY, items);
    emitCartChanged();
    return items;
  },

  removeItem(variantId) {
    const items = this.getItems().filter((i) => Number(i.variant_id) !== Number(variantId));
    writeStorage(STORAGE_KEY, items);
    emitCartChanged();
    return items;
  },

  clear() {
    writeStorage(STORAGE_KEY, []);
    writeStorage(COUPON_KEY, '');
    emitCartChanged();
  },

  async syncWithServer() {
    const current = this.getItems();
    if (!current.length) return { items: [], issues: [], subtotal_cents: 0, valid: true };
    const result = await apiClient.validateCart(current);
    // Uma resposta antiga não pode desfazer uma edição feita durante a validação.
    if (JSON.stringify(this.getItems()) !== JSON.stringify(current)) {
      return this.syncWithServer();
    }
    writeStorage(STORAGE_KEY, result.items);
    emitCartChanged();
    return result;
  },
};
