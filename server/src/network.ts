import os from 'node:os';

export function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((n): n is os.NetworkInterfaceInfo => !!n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address);
}

/** 100.64.0.0/10 — faixa usada pelo Tailscale (funciona de qualquer internet). */
const isTailscale = (ip: string): boolean => {
  const [a, b] = ip.split('.').map(Number);
  return a === 100 && b >= 64 && b <= 127;
};
const isPrivateLan = (ip: string): boolean => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

/**
 * Endereço que vai nas etiquetas QR: PUBLIC_URL do .env, senão o IP do Tailscale,
 * senão o IP da rede de casa.
 */
export function publicBaseUrl(port: number, addresses: string[] = lanAddresses(), env = process.env): string {
  if (env.PUBLIC_URL) return env.PUBLIC_URL.replace(/\/+$/, '');
  const ip = addresses.find(isTailscale) ?? addresses.find(isPrivateLan) ?? 'localhost';
  return `http://${ip}:${port}`;
}
