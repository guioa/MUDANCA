/**
 * Sugestão de preço a partir de anúncios do Mercado Livre (API oficial).
 * Precisa de ML_CLIENT_ID e ML_CLIENT_SECRET no arquivo .env (app grátis em developers.mercadolivre.com.br).
 * A Enjoei não tem API pública e bloqueia robôs na busca, então para ela só geramos o link.
 */

const ML_API = 'https://api.mercadolibre.com';
const USED_CONDITION = '2230581'; // ITEM_CONDITION "Usado" no MLB

export interface PriceSample {
  title: string;
  price_cents: number;
  url: string;
  thumbnail: string | null;
}

export interface PriceSuggestion {
  query: string;
  available: boolean;
  reason?: 'sem_credenciais' | 'sem_resultados' | 'erro';
  message?: string;
  count?: number;
  used_only?: boolean;
  min_cents?: number;
  median_cents?: number;
  max_cents?: number;
  /** preço sugerido para anunciar (mediana dos anúncios) */
  suggested_cents?: number;
  /** preço para vender rápido (~20% abaixo) */
  quick_cents?: number;
  samples?: PriceSample[];
  links: { mercadolivre: string; enjoei: string };
}

export function searchLinks(query: string): PriceSuggestion['links'] {
  const slug = query.trim().toLowerCase().replace(/\s+/g, '-');
  return {
    mercadolivre: `https://lista.mercadolivre.com.br/${encodeURIComponent(slug)}`,
    enjoei: `https://www.enjoei.com.br/s?q=${encodeURIComponent(query.trim())}`,
  };
}

/** Arredonda para múltiplos de R$ 5 (ou R$ 1 abaixo de R$ 50). */
function roundPrice(cents: number): number {
  const step = cents >= 5000 ? 500 : 100;
  return Math.max(step, Math.round(cents / step) * step);
}

/** Estatística robusta: descarta 15% mais baratos e 15% mais caros (acessórios, anúncios errados). */
export function summarize(prices: number[]): Pick<PriceSuggestion, 'min_cents' | 'median_cents' | 'max_cents' | 'suggested_cents' | 'quick_cents'> | null {
  const sorted = prices.filter((p) => p > 0).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const cut = sorted.length >= 7 ? Math.floor(sorted.length * 0.15) : 0;
  const core = sorted.slice(cut, sorted.length - cut);
  const mid = Math.floor(core.length / 2);
  const median = core.length % 2 ? core[mid] : Math.round((core[mid - 1] + core[mid]) / 2);
  return {
    min_cents: core[0],
    median_cents: median,
    max_cents: core[core.length - 1],
    suggested_cents: roundPrice(median),
    quick_cents: roundPrice(median * 0.8),
  };
}

let cachedToken: { value: string; expiresAt: number } | undefined;

async function mlToken(clientId: string, clientSecret: string): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const res = await fetch(`${ML_API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
  });
  if (!res.ok) throw new Error(`Mercado Livre recusou a chave (HTTP ${res.status}). Confira ML_CLIENT_ID e ML_CLIENT_SECRET.`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return body.access_token;
}

interface MlResult {
  title: string;
  price: number;
  currency_id: string;
  permalink: string;
  thumbnail?: string;
}

async function mlSearch(query: string, token: string, usedOnly: boolean): Promise<MlResult[]> {
  const params = new URLSearchParams({ q: query, limit: '50' });
  if (usedOnly) params.set('ITEM_CONDITION', USED_CONDITION);
  const res = await fetch(`${ML_API}/sites/MLB/search?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403) {
    cachedToken = undefined;
    throw new Error('O Mercado Livre não liberou a busca para esta chave (HTTP ' + res.status + ').');
  }
  if (!res.ok) throw new Error(`Busca no Mercado Livre falhou (HTTP ${res.status}).`);
  const body = (await res.json()) as { results?: MlResult[] };
  return (body.results ?? []).filter((r) => r.currency_id === 'BRL' && typeof r.price === 'number');
}

export async function suggestPrice(query: string, env: NodeJS.ProcessEnv = process.env): Promise<PriceSuggestion> {
  const links = searchLinks(query);
  const clientId = env.ML_CLIENT_ID;
  const clientSecret = env.ML_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return { query, available: false, reason: 'sem_credenciais', links };
  }
  try {
    const token = await mlToken(clientId, clientSecret);
    let usedOnly = true;
    let results = await mlSearch(query, token, true);
    if (results.length < 3) {
      // poucos usados: usa todos os anúncios como referência
      usedOnly = false;
      results = await mlSearch(query, token, false);
    }
    const stats = summarize(results.map((r) => Math.round(r.price * 100)));
    if (!stats) return { query, available: false, reason: 'sem_resultados', links };
    const samples = results.slice(0, 5).map((r) => ({
      title: r.title,
      price_cents: Math.round(r.price * 100),
      url: r.permalink,
      thumbnail: r.thumbnail ?? null,
    }));
    return { query, available: true, count: results.length, used_only: usedOnly, ...stats, samples, links };
  } catch (e) {
    return { query, available: false, reason: 'erro', message: e instanceof Error ? e.message : String(e), links };
  }
}

/** Só para testes. */
export function resetPricingCache(): void {
  cachedToken = undefined;
}
