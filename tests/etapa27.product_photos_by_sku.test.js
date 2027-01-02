import test from 'node:test';
import assert from 'node:assert/strict';

import { getLocalStore, resetLocalStore } from '../server/db/client.js';
import { attachPhotosBySku, parsePhotoFilename } from '../server/services/productPhotos.js';
import { previewProductPhotoBatch } from '../server/utils/productPhotoNames.js';

test('Prévia — descarta SKU desconhecido e fotos que disputam a mesma posição', () => {
  const product = {
    id: 1,
    variants: [{ sku: 'P-60', color_name: 'Frasco' }, { sku: 'P-90', color_name: 'Frasco' }],
  };
  const files = ['P-60.webp', 'P-90_frente.png', 'P-90_detalhe.jpg', 'OUTRO.webp']
    .map((name) => ({ name, size: 1024 }));
  const [first, duplicate, detail, unknown] = previewProductPhotoBatch(files, [product], 10240);
  assert.equal(first.problem, '');
  assert.match(duplicate.problem, /Já existe/);
  assert.equal(detail.problem, '');
  assert.match(unknown.problem, /SKU não cadastrado/);
});

test('nome do arquivo vira SKU + vista (padrão <SKU>_<vista>.ext)', () => {
  assert.deepEqual(parsePhotoFilename('PF-MET-60_costas.webp'), { sku: 'PF-MET-60', view: 'costas' });
  assert.deepEqual(parsePhotoFilename('pf-met-60.JPG'), { sku: 'PF-MET-60', view: 'frente' });
  assert.deepEqual(parsePhotoFilename('C:\\fotos\\PF-MET-120_detalhe.png'), { sku: 'PF-MET-120', view: 'detalhe' });
  assert.equal(parsePhotoFilename('.webp'), null);
});

test('vincula foto ao produto pelo SKU e substitui na segunda vez', async () => {
  resetLocalStore();
  const store = getLocalStore();
  const before = store.product_images.length;

  // A seed já tem a vista frente para Pote; a primeira chamada adiciona vista costas.
  const first = await attachPhotosBySku([
    { filename: 'PF-MET-60_costas.webp', url: 'https://blob.example/costas.webp' },
  ]);
  assert.equal(first[0].status, 'vinculada');
  assert.equal(store.product_images.length, before + 1);

  // Outro SKU da mesma embalagem (Pote 120 cápsulas) substitui a mesma vista sem duplicar.
  const second = await attachPhotosBySku([
    { filename: 'PF-MET-120_costas.webp', url: 'https://blob.example/costas-v2.webp' },
  ]);
  assert.equal(second[0].status, 'substituida');
  assert.equal(store.product_images.length, before + 1, 'não duplica a mesma vista da mesma embalagem');
  const replaced = store.product_images.find((i) => i.url_card === 'https://blob.example/costas-v2.webp');
  assert.equal(replaced.view_type, 'costas');
});

test('SKU desconhecido e arquivo sem URL são reportados sem parar o lote', async () => {
  resetLocalStore();
  const report = await attachPhotosBySku([
    { filename: 'NAO-EXISTE-XYZ_frente.webp', url: 'https://blob.example/x.webp' },
    { filename: 'PF-MET-60_frente.webp', url: '' },
    { filename: 'PF-MET-60_frente.webp', url: 'https://blob.example/frente-nova.webp' },
  ]);
  assert.equal(report[0].status, 'sem_sku');
  assert.equal(report[1].status, 'erro');
  assert.equal(report[2].status, 'substituida');
});
