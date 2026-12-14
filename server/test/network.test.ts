import { describe, expect, it } from 'vitest';
import { publicBaseUrl } from '../src/network.js';

describe('publicBaseUrl', () => {
  it('prefere o IP do Tailscale', () => {
    expect(publicBaseUrl(3000, ['26.75.3.102', '192.168.0.101', '100.78.106.11'], {})).toBe('http://100.78.106.11:3000');
  });
  it('sem Tailscale usa a rede de casa e ignora outras VPNs', () => {
    expect(publicBaseUrl(3000, ['26.75.3.102', '192.168.0.101'], {})).toBe('http://192.168.0.101:3000');
  });
  it('PUBLIC_URL do .env tem prioridade', () => {
    expect(publicBaseUrl(3000, ['100.78.106.11'], { PUBLIC_URL: 'https://casa.exemplo/' })).toBe('https://casa.exemplo');
  });
});
