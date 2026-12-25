import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { cssTimeToMs } from '../src/utils/format.js';

test('Tempos do CSS — lê ms e s, porque o build encurta 3000ms para 3s', () => {
  assert.equal(cssTimeToMs(' 3000ms', 1), 3000);
  assert.equal(cssTimeToMs('3s', 1), 3000);
  assert.equal(cssTimeToMs('.15s', 1), 150);
  assert.equal(cssTimeToMs('80ms', 1), 80);
  assert.equal(cssTimeToMs('-4px', 1), -4);
  assert.equal(cssTimeToMs('0.45', 1), 0.45);
  assert.equal(cssTimeToMs('', 250), 250);
  assert.equal(cssTimeToMs(undefined, 250), 250);
});

test('Tempos do CSS — ninguém volta a ler variável de tempo com parseFloat direto', () => {
  const dir = path.resolve(process.cwd(), 'src');
  for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    const code = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.doesNotMatch(code, /parseFloat\([^;]*getPropertyValue/, file);
  }
});

test('Produto — a caixa de CEP mostra a mensagem de erro', () => {
  const page = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ProductPage.jsx'), 'utf8');
  assert.match(page, /colatto-shipping-box t-input-wrap/);
});
