/**
 * Endereço do cliente, usado nos limites de tentativa (login, pedido, rastreio).
 *
 * Com a Cloudflare na frente, quem se conecta ao servidor é ela, e o endereço do
 * cliente vem em CF-Connecting-IP. Esse cabeçalho só vale quando a conexão vem
 * mesmo da Cloudflare: num acesso direto ao servidor, qualquer um o escreveria.
 */
import net from 'node:net';

// https://www.cloudflare.com/ips-v4 e /ips-v6, conferidas em 2026-12
const CLOUDFLARE_RANGES = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
  '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
  '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
  '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32',
  '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
];

const cloudflare = new net.BlockList();
for (const range of CLOUDFLARE_RANGES) {
  const [address, prefix] = range.split('/');
  cloudflare.addSubnet(address, Number(prefix), address.includes(':') ? 'ipv6' : 'ipv4');
}

const header = (req, name) => {
  const value = req.headers?.[name];
  return typeof value === 'string' ? value.trim() : '';
};

function isCloudflare(address) {
  const ip = address.replace(/^::ffff:/i, '');
  const family = net.isIP(ip);
  return family !== 0 && cloudflare.check(ip, family === 6 ? 'ipv6' : 'ipv4');
}

export function getClientIp(req) {
  const forwarded = header(req, 'x-forwarded-for').split(',').map((s) => s.trim()).filter(Boolean);
  // o proxy do servidor acrescenta no fim da lista quem se conectou a ele
  const peer = forwarded.at(-1) || header(req, 'x-real-ip') || req.socket?.remoteAddress || '';
  const visitor = header(req, 'cf-connecting-ip');
  if (net.isIP(visitor) && isCloudflare(peer)) return visitor;
  return forwarded[0] || header(req, 'x-real-ip') || req.socket?.remoteAddress || '127.0.0.1';
}
