import { Link } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { motionTokens, springs, staggerDelay } from '../motion/tokens';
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

/** Caixa de seleção redonda usada no modo "selecionar vários". */
function SelectMark({ isChecked }: { isChecked: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${
        isChecked ? 'border-accent bg-accent text-on-accent' : 'border-neutral-300 bg-surface'
      }`}
    >
      {isChecked && <Check size={14} strokeWidth={3} />}
    </span>
  );
}

type Props = {
  items: Item[];
  /** Quando presente, a lista entra no modo de seleção: tocar marca/desmarca em vez de abrir o item. */
  selection?: { ids: Set<number>; onToggle: (id: number) => void; onToggleAll: (ids: number[]) => void };
};

/** Tabela no PC (como "Manage jobs" da referência) e lista de cartões no celular. */
export function ItemList({ items, selection }: Props) {
  const isAllSelected = !!selection && items.length > 0 && items.every((i) => selection.ids.has(i.id));
  const showMove = items.some((i) => i.destination === 'mudanca');
  const showSale = items.some((i) => i.destination === 'venda');
  return (
    <>
      <table className="hidden w-full text-left text-sm md:table">
        <thead>
          <tr className="text-xs text-muted">
            {selection && (
              <th className="w-10 pl-4">
                <button type="button" onClick={() => selection.onToggleAll(items.map((i) => i.id))} aria-label={isAllSelected ? 'Desmarcar todos' : 'Marcar todos'}>
                  <SelectMark isChecked={isAllSelected} />
                </button>
              </th>
            )}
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
          {items.map((item, index) => {
            const status = statusOf(item);
            return (
              <motion.tr
                key={item.id}
                initial={{ opacity: 0, y: motionTokens.distance.sm }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.snappy, delay: staggerDelay(index) }}
                className={`group border-t border-line transition hover:bg-soft/70 ${selection ? 'cursor-pointer' : ''} ${selection?.ids.has(item.id) ? 'bg-soft' : ''}`}
                onClick={selection ? () => selection.onToggle(item.id) : undefined}
              >
                {selection && (
                  <td className="pl-4">
                    <SelectMark isChecked={selection.ids.has(item.id)} />
                  </td>
                )}
                <td className="py-2.5 pl-4">
                  {selection ? (
                    <span className="flex items-center gap-3 font-medium">
                      <Thumb file={item.cover_thumb} size={40} />
                      <span className="line-clamp-1">{item.name}</span>
                    </span>
                  ) : (
                    <Link to={`/item/${item.id}`} className="flex items-center gap-3 font-medium">
                      <Thumb file={item.cover_thumb} size={40} />
                      <span className="line-clamp-1">{item.name}</span>
                    </Link>
                  )}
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
                  <Link to={`/item/${item.id}`} aria-label={`Abrir ${item.name}`} className="grid size-8 place-items-center rounded-full text-neutral-400 group-hover:bg-surface group-hover:text-neutral-900">
                    <ChevronRight size={16} />
                  </Link>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>

      <ul className="flex flex-col gap-2 md:hidden">
        {items.map((item, index) => {
          const status = statusOf(item);
          const isChecked = !!selection?.ids.has(item.id);
          const body = (
            <>
              <Thumb file={item.cover_thumb} size={60} rounded="rounded-2xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{item.name}</p>
                <p className="truncate text-xs text-muted">{detailOf(item)}</p>
                <div className="mt-1.5">
                  <Pill tone={status.tone}>{status.text}</Pill>
                </div>
              </div>
              {selection ? <SelectMark isChecked={isChecked} /> : <ChevronRight size={18} className="text-neutral-300" />}
            </>
          );
          return (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, y: motionTokens.distance.md }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springs.snappy, delay: staggerDelay(index) }}
            >
              {selection ? (
                <button
                  type="button"
                  aria-pressed={isChecked}
                  onClick={() => selection.onToggle(item.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left ring-2 transition active:scale-[0.98] ${isChecked ? 'bg-soft ring-accent' : 'bg-surface ring-transparent'}`}
                >
                  {body}
                </button>
              ) : (
                <Link to={`/item/${item.id}`} className="flex items-center gap-3 rounded-2xl bg-surface p-2.5 transition active:scale-[0.98] active:bg-soft">
                  {body}
                </Link>
              )}
            </motion.li>
          );
        })}
      </ul>
    </>
  );
}
