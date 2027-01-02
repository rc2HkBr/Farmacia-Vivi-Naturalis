import React, { useEffect, useState } from 'react';
import { Modal } from '@heroui/react';
import { brand } from '../config/brand.js';

function toReais(cents) {
  return (Number(cents || 0) / 100).toFixed(2);
}

function toCents(value) {
  const normalized = String(value ?? '').replace(',', '.');
  return Math.max(0, Math.round(Number(normalized) * 100) || 0);
}

const EMPTY_NEW_VARIANT = {
  sku: '',
  color_name: 'Frasco',
  size: '60 cápsulas',
  stock_qty: '5',
  cost: '0.00',
  price: '0.00',
};

export function ProductEditModal({ product, onClose, onSave, onAddVariant, onToggleVariant }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState(() => product?.description ?? '');
  const [mode, setMode] = useState('pronta_entrega_unai');
  const [variants, setVariants] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showAddVariant, setShowAddVariant] = useState(false);
  const [newVariant, setNewVariant] = useState(EMPTY_NEW_VARIANT);
  const [variantBusyId, setVariantBusyId] = useState(null);

  useEffect(() => {
    if (!product) return;
    setName(product.name || '');
    setMode(product.default_stock_mode || 'pronta_entrega_unai');
    setVariants(
      (product.variants || []).map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        color_name: variant.color_name,
        active: variant.active !== false,
        stock_qty: String(variant.stock_qty ?? 0),
        cost: toReais(variant.cost_cents),
        price: toReais(variant.price_cents),
      }))
    );
    setError('');
    setShowAddVariant(false);
    setNewVariant(EMPTY_NEW_VARIANT);
  }, [product]);

  const updateVariant = (id, field, value) => {
    setVariants((current) =>
      current.map((variant) => (variant.id === id ? { ...variant, [field]: value } : variant))
    );
  };

  const handleAddVariant = async () => {
    if (!product) return;
    setVariantBusyId('new');
    setError('');
    try {
      await onAddVariant({
        product_id: Number(product.id),
        sku: newVariant.sku.trim().toUpperCase(),
        color_name: newVariant.color_name,
        size: newVariant.size,
        stock_qty: Math.max(0, Math.round(Number(newVariant.stock_qty) || 0)),
        cost_cents: toCents(newVariant.cost),
        price_cents: Math.max(100, toCents(newVariant.price)),
        stock_mode: mode,
      });
      setNewVariant(EMPTY_NEW_VARIANT);
      setShowAddVariant(false);
    } catch (err) {
      setError(err.message || 'Não foi possível adicionar a variação.');
    } finally {
      setVariantBusyId(null);
    }
  };

  const handleToggleVariant = async (variant) => {
    if (!product) return;
    setVariantBusyId(variant.id);
    setError('');
    try {
      await onToggleVariant(variant, product.id);
    } catch (err) {
      setError(err.message || 'Não foi possível alterar a variação.');
    } finally {
      setVariantBusyId(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!product) return;
    setSaving(true);
    setError('');
    try {
      const nextDescription = description.trim();
      const descriptionChanged = nextDescription !== (product.description ?? '').trim();
      await onSave({
        id: Number(product.id),
        name: name.trim(),
        ...(descriptionChanged ? { description: nextDescription } : {}),
        hide_packaging_art: event.currentTarget.elements.namedItem('hide_packaging_art').checked,
        default_stock_mode: mode,
        variants: variants.map((variant) => ({
          id: Number(variant.id),
          stock_qty: Math.max(0, Math.round(Number(variant.stock_qty) || 0)),
          cost_cents: toCents(variant.cost),
          price_cents: Math.max(100, toCents(variant.price)),
          stock_mode: mode,
        })),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Não foi possível salvar as alterações.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(product)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Backdrop>
        <Modal.Container size="lg" placement="center">
          <Modal.Dialog className="admin-product-modal">
            <form onSubmit={handleSubmit} className="admin-product-form">
              <Modal.Header className="admin-product-modal__head">
                <div>
                  <span className="admin-product-modal__eyebrow">Editar produto</span>
                  <Modal.Heading className="admin-product-modal__title">
                    {product?.name || 'Editar produto'}
                  </Modal.Heading>
                </div>
                <Modal.CloseTrigger aria-label="Fechar edição do produto" />
              </Modal.Header>

              <Modal.Body className="admin-product-modal__body">
                {error ? (
                  <p className="admin-form-error" role="alert">
                    {error}
                  </p>
                ) : null}

                <div className="admin-product-fields">
                  <label className="admin-field">
                    <span>Nome do produto</span>
                    <input
                      className="admin-input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                  </label>

                  <label className="admin-field">
                    <span>Modalidade</span>
                    <select
                      className="admin-select"
                      value={mode}
                      onChange={(event) => setMode(event.target.value)}
                    >
                      <option value="pronta_entrega_unai">Pronta entrega {brand.address.city}</option>
                      <option value="dropshipping">Dropshipping fornecedor</option>
                    </select>
                  </label>

                  <label className="admin-field admin-product-description">
                    <span>Descrição do produto</span>
                    <textarea
                      className="admin-textarea"
                      name="description"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      rows={4}
                      required={Boolean(product?.description?.trim())}
                    />
                  </label>
                  <label>
                    <input type="checkbox" name="hide_packaging_art" defaultChecked={Boolean(product?.hide_packaging_art)} />
                    {' '}Ocultar arte da embalagem neste produto
                  </label>
                </div>

                <div className="admin-variant-editor-wrap">
                  <table className="admin-table admin-variant-editor">
                    <thead>
                      <tr>
                        <th>SKU / apresentação</th>
                        <th>Estoque</th>
                        <th>Custo (R$)</th>
                        <th>Preço (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {variants.length ? (
                        variants.map((variant) => (
                          <tr key={variant.id} className={variant.active ? '' : 'is-inactive'}>
                            <td data-label="Variação">
                              <strong>{variant.sku}</strong>
                              <span>
                                {variant.color_name} · {variant.size}
                              </span>
                              <button
                                type="button"
                                className={`admin-variant-toggle ${variant.active ? '' : 'is-inactive'}`}
                                onClick={() => handleToggleVariant(variant)}
                                disabled={variantBusyId === variant.id}
                              >
                                {variantBusyId === variant.id
                                  ? 'Salvando…'
                                  : variant.active
                                    ? 'Desativar'
                                    : 'Reativar'}
                              </button>
                            </td>
                            <td data-label="Estoque">
                              <input
                                type="number"
                                min="0"
                                step="1"
                                className="admin-input admin-input--compact"
                                value={variant.stock_qty}
                                onChange={(event) =>
                                  updateVariant(variant.id, 'stock_qty', event.target.value)
                                }
                                aria-label={`Estoque de ${variant.sku}`}
                              />
                            </td>
                            <td data-label="Custo (R$)">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="admin-input admin-input--compact"
                                value={variant.cost}
                                onChange={(event) =>
                                  updateVariant(variant.id, 'cost', event.target.value)
                                }
                                aria-label={`Custo de ${variant.sku}`}
                              />
                            </td>
                            <td data-label="Preço (R$)">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="admin-input admin-input--compact"
                                value={variant.price}
                                onChange={(event) =>
                                  updateVariant(variant.id, 'price', event.target.value)
                                }
                                aria-label={`Preço de ${variant.sku}`}
                              />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4}>Este produto ainda não tem variações cadastradas.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="admin-add-variant">
                  <button
                    type="button"
                    className="admin-add-variant__toggle"
                    onClick={() => setShowAddVariant((open) => !open)}
                  >
                    {showAddVariant ? '− Fechar nova variação' : '+ Adicionar variação'}
                  </button>

                  {showAddVariant ? (
                    <div className="admin-add-variant__form">
                      <input
                        className="admin-input"
                        placeholder="SKU (ex.: VN-NOVO-60)"
                        value={newVariant.sku}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, sku: event.target.value }))
                        }
                      />
                      <input
                        className="admin-input"
                        placeholder="Embalagem (ex.: Frasco)"
                        value={newVariant.color_name}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, color_name: event.target.value }))
                        }
                      />
                      <input
                        className="admin-input"
                        placeholder="Apresentação (ex.: 60 cápsulas)"
                        value={newVariant.size}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, size: event.target.value }))
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        className="admin-input"
                        placeholder="Estoque"
                        value={newVariant.stock_qty}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, stock_qty: event.target.value }))
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="admin-input"
                        placeholder="Custo (R$)"
                        value={newVariant.cost}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, cost: event.target.value }))
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="admin-input"
                        placeholder="Preço (R$)"
                        value={newVariant.price}
                        onChange={(event) =>
                          setNewVariant((current) => ({ ...current, price: event.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="admin-modal-btn admin-modal-btn--primary"
                        onClick={handleAddVariant}
                        disabled={variantBusyId === 'new' || !newVariant.sku.trim()}
                      >
                        {variantBusyId === 'new' ? 'Adicionando…' : 'Adicionar variação'}
                      </button>
                    </div>
                  ) : null}
                </div>

                <p className="admin-product-modal__hint">
                  Estoque zerado marca a variação como esgotada automaticamente na loja.
                </p>
              </Modal.Body>

              <Modal.Footer className="admin-product-modal__footer">
                <button type="button" className="admin-modal-btn" onClick={onClose} disabled={saving}>
                  Cancelar
                </button>
                <button type="submit" className="admin-modal-btn admin-modal-btn--primary" disabled={saving}>
                  {saving ? 'Salvando…' : 'Salvar alterações'}
                </button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
