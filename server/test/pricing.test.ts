import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPricingCache, searchLinks, suggestPrice, summarize } from '../src/pricing.js';

const env = { ML_CLIENT_ID: 'id', ML_CLIENT_SECRET: 'secret' } as NodeJS.ProcessEnv;

function mockMl(searches: number[][], status = 200) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: string | URL) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith('/oauth/token')) return Response.json({ access_token: 'tok', expires_in: 21600 });
    if (status !== 200) return new Response('{}', { status });
    const prices = searches.shift() ?? [];
    return Response.json({
      results: prices.map((p, i) => ({ title: `Item ${i}`, price: p, currency_id: 'BRL', permalink: `https://x/${i}`, thumbnail: null })),
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetPricingCache();
});

describe('summarize', () => {
  it('ignora extremos e arredonda a sugestão', () => {
    // 10 preços: corta 1 de cada ponta (15%)
    const s = summarize([10, 900, 950, 1000, 1000, 1010, 1050, 1100, 1200, 99999].map((r) => r * 100));
    expect(s?.min_cents).toBe(90000);
    expect(s?.max_cents).toBe(120000);
    expect(s?.median_cents).toBe(100500);
    expect(s?.suggested_cents).toBe(100500); // múltiplo de R$ 5
    expect(s?.quick_cents).toBe(80500);
  });

  it('retorna null sem preços', () => {
    expect(summarize([])).toBeNull();
  });
});

describe('suggestPrice', () => {
  it('sem chave: devolve só os links', async () => {
    const r = await suggestPrice('bicicleta aro 29', {});
    expect(r.available).toBe(false);
    expect(r.reason).toBe('sem_credenciais');
    expect(r.links.enjoei).toBe('https://www.enjoei.com.br/s?q=bicicleta%20aro%2029');
    expect(r.links.mercadolivre).toBe('https://lista.mercadolivre.com.br/bicicleta-aro-29');
  });

  it('usa anúncios usados do Mercado Livre', async () => {
    const calls = mockMl([[400, 450, 500, 550, 600]]);
    const r = await suggestPrice('bicicleta', env);
    expect(r.available).toBe(true);
    expect(r.used_only).toBe(true);
    expect(r.median_cents).toBe(50000);
    expect(r.samples).toHaveLength(5);
    expect(calls.some((c) => c.includes('ITEM_CONDITION=2230581'))).toBe(true);
  });

  it('com poucos usados, usa todos os anúncios', async () => {
    mockMl([[100], [200, 210, 220]]);
    const r = await suggestPrice('geladeira', env);
    expect(r.used_only).toBe(false);
    expect(r.median_cents).toBe(21000);
  });

  it('explica quando o Mercado Livre bloqueia a busca', async () => {
    mockMl([], 403);
    const r = await suggestPrice('sofá', env);
    expect(r.available).toBe(false);
    expect(r.reason).toBe('erro');
    expect(r.message).toContain('403');
  });
});

it('links tratam espaços extras', () => {
  expect(searchLinks('  mesa  jantar ').mercadolivre).toBe('https://lista.mercadolivre.com.br/mesa-jantar');
});
