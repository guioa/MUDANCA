import { useEffect, useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import { api, type PriceSuggestionResult } from '../api';
import { money } from '../format';

type Props = {
  name: string;
  onUse: (cents: number) => void;
};

/** Sugestão de preço pelo Mercado Livre + atalhos para pesquisar na Enjoei e no ML. */
export function PriceSuggestion({ name, onUse }: Props) {
  const query = name.trim();
  const [result, setResult] = useState<PriceSuggestionResult>();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (query.length < 3) {
      setResult(undefined);
      return;
    }
    let alive = true;
    // espera a pessoa parar de digitar
    const timer = setTimeout(() => {
      setIsLoading(true);
      api
        .priceSuggestion(query)
        .then((r) => alive && setResult(r))
        .catch(() => alive && setResult(undefined))
        .finally(() => alive && setIsLoading(false));
    }, 700);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  if (query.length < 3) {
    return <p className="text-xs text-muted sm:col-span-2">Digite o nome do item para ver uma sugestão de preço.</p>;
  }

  const links = result?.links;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:col-span-2">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles size={16} /> Sugestão de preço
        {isLoading && <span className="text-xs font-normal text-muted">buscando…</span>}
      </div>

      {result?.available && result.suggested_cents != null && (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onUse(result.suggested_cents!)} className="btn-dark">
              Usar {money(result.suggested_cents)}
            </button>
            {result.quick_cents != null && (
              <button type="button" onClick={() => onUse(result.quick_cents!)} className="btn-outline">
                Vender rápido: {money(result.quick_cents)}
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Mediana de {result.count} anúncios {result.used_only ? 'usados' : '(novos e usados)'} no Mercado Livre · faixa {money(result.min_cents)} a{' '}
            {money(result.max_cents)}.
          </p>
          {result.samples && result.samples.length > 0 && (
            <ul className="flex flex-col gap-1">
              {result.samples.slice(0, 3).map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-3 text-xs hover:underline">
                    <span className="truncate text-neutral-600">{s.title}</span>
                    <span className="shrink-0 font-semibold">{money(s.price_cents)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {result && !result.available && (
        <p className="text-xs leading-relaxed text-muted">
          {result.reason === 'sem_credenciais'
            ? 'A sugestão automática fica ativa quando a chave do Mercado Livre for configurada. Enquanto isso, confira os preços nos atalhos abaixo.'
            : result.reason === 'sem_resultados'
              ? 'Nenhum anúncio parecido encontrado. Tente um nome mais simples (ex.: "bicicleta aro 29").'
              : (result.message ?? 'Não foi possível consultar o Mercado Livre agora.')}
        </p>
      )}

      {links && (
        <div className="flex flex-wrap gap-2">
          <a href={links.enjoei} target="_blank" rel="noopener noreferrer" className="btn-outline py-1.5 text-xs">
            Ver na Enjoei <ExternalLink size={13} />
          </a>
          <a href={links.mercadolivre} target="_blank" rel="noopener noreferrer" className="btn-outline py-1.5 text-xs">
            Ver no Mercado Livre <ExternalLink size={13} />
          </a>
        </div>
      )}
    </div>
  );
}
