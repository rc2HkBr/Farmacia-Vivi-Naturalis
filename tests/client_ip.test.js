import test from 'node:test';
import assert from 'node:assert/strict';

import { getClientIp } from '../server/services/rateLimit.js';

const req = (headers, remoteAddress = '10.0.0.2') => ({ headers, socket: { remoteAddress } });

test('IP do cliente — pela Cloudflare vale o CF-Connecting-IP', () => {
  for (const edge of ['172.70.1.9', '::ffff:104.16.3.4', '2606:4700::1']) {
    assert.equal(
      getClientIp(req({ 'x-forwarded-for': edge, 'cf-connecting-ip': '189.10.20.30' })),
      '189.10.20.30',
    );
  }
});

test('IP do cliente — acesso direto não consegue forjar o CF-Connecting-IP', () => {
  assert.equal(
    getClientIp(req({ 'x-forwarded-for': '198.51.100.7', 'cf-connecting-ip': '1.2.3.4' })),
    '198.51.100.7',
  );
  // endereço da Cloudflare escrito no começo da lista não libera o cabeçalho forjado
  assert.equal(
    getClientIp(req({ 'x-forwarded-for': '172.70.1.9, 198.51.100.7', 'cf-connecting-ip': '1.2.3.4' })),
    '172.70.1.9',
  );
});

test('IP do cliente — sem proxy continua como antes', () => {
  assert.equal(getClientIp(req({})), '10.0.0.2');
  assert.equal(getClientIp(req({ 'x-real-ip': '203.0.113.5' })), '203.0.113.5');
  assert.equal(getClientIp({}), '127.0.0.1');
});
