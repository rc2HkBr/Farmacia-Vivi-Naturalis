import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const EXTENSION_BY_MIME = { 'image/webp': '.webp', 'image/jpeg': '.jpg', 'image/png': '.png' };
const ALLOWED_MIME_TYPES = new Set(Object.keys(EXTENSION_BY_MIME));
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

export const UPLOADS_ROUTE = '/uploads';

/** Pasta persistente (volume) para imagens em VPS/Coolify; null se não usada. */
export function getUploadsDir() {
  const dir = process.env.UPLOADS_DIR?.trim();
  return dir ? path.resolve(dir) : null;
}

export function validateMediaUpload({ mimeType, byteLength, filename = 'media' }) {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Formato de imagem inválido. Envie WebP, JPG ou PNG.');
  }
  if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('Tamanho da imagem inválido (máximo de 4 MB por arquivo).');
  }
  const safeBase = String(filename)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'upload';
  return safeBase;
}

/**
 * Serviço abstrato de upload de mídia: Vercel Blob (BLOB_READ_WRITE_TOKEN) ou
 * disco persistente do servidor próprio (UPLOADS_DIR, servido em /uploads).
 */
export async function uploadMediaBuffer({
  buffer,
  mimeType,
  filename = 'upload.webp',
  folder = 'products',
}) {
  const safeName = validateMediaUpload({
    mimeType,
    byteLength: buffer?.length || 0,
    filename,
  });

  const uniqueKey = `${folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (blobToken) {
    const res = await fetch(`https://blob.vercel-storage.com/${uniqueKey}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${blobToken}`,
        'content-type': mimeType,
        'x-api-version': '7',
      },
      body: buffer,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      throw new Error(data.error?.message || 'Falha no upload para o Vercel Blob.');
    }
    return { url: data.url, provider: 'vercel_blob', key: uniqueKey };
  }

  const uploadsDir = getUploadsDir();
  if (uploadsDir) {
    // Pasta e extensão são normalizadas: nada sai do volume nem é servido como HTML.
    const safeFolder = String(folder).toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'products';
    const baseName = path.basename(uniqueKey).replace(/\.[^.]*$/, '');
    const key = `${safeFolder}/${baseName}${EXTENSION_BY_MIME[mimeType]}`;
    await fs.mkdir(path.join(uploadsDir, safeFolder), { recursive: true });
    await fs.writeFile(path.join(uploadsDir, key), buffer);
    return { url: `${UPLOADS_ROUTE}/${key}`, provider: 'local_disk', key };
  }

  // Fallback seguro para ambiente local / testes quando nenhum provedor de storage externo está configurado
  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error('Storage de imagens (BLOB_READ_WRITE_TOKEN ou UPLOADS_DIR) não configurado em produção.');
  }

  const base64 = Buffer.from(buffer).toString('base64');
  return {
    url: `data:${mimeType};base64,${base64}`,
    provider: 'dev_inline_preview',
    key: uniqueKey,
  };
}
