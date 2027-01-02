import React, { useState } from 'react';
import { Button, Card } from '@heroui/react';
import { readAsDataUrl } from './PhotoBulkUpload.jsx';

export function StorefrontPresentationForm({ presentation, adminFetch, showToast }) {
  const [saved, setSaved] = useState(presentation || {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const file = fields.packaging_file;
    setError('');
    setSaving(true);
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error('Envie uma imagem de até 3 MB.');
      const response = await adminFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({
          ...fields,
          action: 'update_storefront_presentation',
          packaging_enabled: fields.packaging_enabled === 'on',
          packaging_file: file.size ? await readAsDataUrl(file) : undefined,
        }),
      });
      setSaved(response.settings.storefront_presentation);
      form.elements.namedItem('packaging_file').value = '';
      showToast('Apresentação da loja salva.', { variant: 'success' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="admin-panel rounded-none shadow-none">
      <form onSubmit={save} className="grid gap-3">
        <h2 className="display-heading">Embalagem e identificação sanitária</h2>
        <label className="admin-field">
          <span>Arte da embalagem</span>
          <input className="admin-input" name="packaging_file" type="file" accept="image/png,image/jpeg,image/webp" />
        </label>
        {saved.packaging_image_url ? (
          <img src={saved.packaging_image_url} alt={saved.packaging_alt || 'Arte cadastrada'} width="160" loading="lazy" />
        ) : null}
        <label className="admin-field">
          <span>Texto alternativo da arte</span>
          <input className="admin-input" name="packaging_alt" maxLength={300} defaultValue={saved.packaging_alt || ''} />
        </label>
        <label className="admin-field">
          <span>Informações explicadas na arte</span>
          <textarea className="admin-textarea" name="packaging_description" rows={4} maxLength={4000} defaultValue={saved.packaging_description || ''} />
        </label>
        <label><input name="packaging_enabled" type="checkbox" defaultChecked={saved.packaging_enabled === true} /> Publicar arte aprovada nas fórmulas aplicáveis</label>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="admin-field">
            <span>AFE verificada</span>
            <input className="admin-input" name="anvisa_afe" maxLength={100} defaultValue={saved.anvisa_afe || ''} />
          </label>
          <label className="admin-field">
            <span>AE verificada, quando aplicável</span>
            <input className="admin-input" name="anvisa_ae" maxLength={100} defaultValue={saved.anvisa_ae || ''} />
          </label>
          <label className="admin-field">
            <span>Licença ou alvará sanitário verificado</span>
            <input className="admin-input" name="sanitary_license" maxLength={200} defaultValue={saved.sanitary_license || ''} />
          </label>
        </div>
        {error ? <p role="alert" className="admin-form-error">{error}</p> : null}
        <Button type="submit" variant="primary" isPending={saving} className="justify-self-start">
          Salvar apresentação da loja
        </Button>
      </form>
    </Card>
  );
}
