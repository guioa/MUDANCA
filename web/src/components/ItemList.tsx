import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Item } from '../api';
import { DESTINATION_LABEL, MOVE_STATUS_LABEL, SALE_STATUS_LABEL, money, shortDate } from '../format';
import { Pill, Thumb } from './ui';

function statusOf(item: Item): { text: string; tone: 'soft' | 'dark' | 'outline' } {
  if (item.destination === 'venda') {
    return { text: SALE_STATUS_LABEL[item.sale_status], tone: item.sale_status === 'vendido' ? 'dark' : item.sale_status === 'reservado' ? 'outline' : 'soft' };
  }
  if (item.destination === 'mudanca') {
    return { text: MOVE_STATUS_LABEL[item.move_status], tone: item.move_status === 'desembalado' ? 'dark' : 'soft' };
  }
  return { text: DESTINATION_LABEL.indefinido, tone: 'outline' };
}

function detailOf(item: Item): string {
  if (item.destination === 'venda') {
    if (item.sale_status === 'vendido') return `Vendido por ${money(item.price_sold ?? item.price_asked)}`;
    return item.price_asked != null ? money(item.price_asked) : 'Sem preço';
  }
  if (item.destination === 'mudanca') {
    const route = [item.origin_room, item.dest_room].filter(Boolean).join(' → ');
    return [route, item.box_number ? `Caixa ${item.box_number}` : ''].filter(Boolean).join(' · ') || 'Sem cômodo';
  }
  return item.origin_room ?? 'Sem cômodo';
}

/** Tabela no PC (como "Manage jobs" da referência) e lista de cartões no celular. */
export function ItemList({ items }: { items: Item[] }) {
  const showMove = items.some((i) => i.destination === 'mudanca');
  const showSale = items.some((i) => i.destination === 'venda');
  return (
    <>
      <table className="hidden w-full text-left text-sm md:table">
        <thead>
          <tr className="text-xs text-muted">
            <th className="py-3 pl-4 font-medium">Item</th>
            <th className="py-3 font-medium">Cômodo</th>
            {showMove && <th className="py-3 font-medium">Destino / caixa</th>}
            {showSale && <th className="py-3 font-medium">Preço</th>}
            <th className="py-3 font-medium">Status</th>
            <th className="py-3 font-medium">Atualizado</th>
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const status = statusOf(item);
            return (
              <tr key={item.id} className="group border-t border-line transition hover:bg-soft/70">
                <td className="py-2.5 pl-4">
                  <Link to={`/item/${item.id}`} className="flex items-center gap-3 font-medium">
                    <Thumb file={item.cover_thumb} size={40} />
                    <span className="line-clamp-1">{item.name}</span>
                  </Link>
                </td>
                <td className="text-neutral-600">{item.origin_room ?? '—'}</td>
                {showMove && (
                  <td className="text-neutral-600">
                    {item.destination === 'mudanca'
                      ? [item.dest_room, item.box_number ? `Caixa ${item.box_number}` : ''].filter(Boolean).join(' · ') || '—'
                      : '—'}
                  </td>
                )}
                {showSale && (
                  <td className="font-medium">
                    {item.destination === 'venda' ? money(item.sale_status === 'vendido' ? (item.price_sold ?? item.price_asked) : item.price_asked) : '—'}
                  </td>
                )}
                <td>
                  <Pill tone={status.tone}>{status.text}</Pill>
                </td>
                <td className="text-neutral-600">{shortDate(item.updated_at)}</td>
                <td className="pr-3">
                  <Link to={`/item/${item.id}`} aria-label={`Abrir ${item.name}`} className="grid size-8 place-items-center rounded-full text-neutral-400 group-hover:bg-white group-hover:text-neutral-900">
                    <ChevronRight size={16} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="flex flex-col gap-2 md:hidden">
        {items.map((item) => {
          const status = statusOf(item);
          return (
            <li key={item.id}>
              <Link to={`/item/${item.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 active:bg-soft">
                <Thumb file={item.cover_thumb} size={60} rounded="rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.name}</p>
                  <p className="truncate text-xs text-muted">{detailOf(item)}</p>
                  <div className="mt-1.5">
                    <Pill tone={status.tone}>{status.text}</Pill>
                  </div>
                </div>
                <ChevronRight size={18} className="text-neutral-300" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
