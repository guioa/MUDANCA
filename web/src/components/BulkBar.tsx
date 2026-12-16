import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { motionTokens, springs } from '../motion/tokens';
import { api, type BulkPatch, type Destination } from '../api';
import { DESTINATION_LABEL, MOVE_STATUSES, MOVE_STATUS_LABEL, SALE_STATUSES, SALE_STATUS_LABEL } from '../format';
import { useLoad } from './ui';

type Props = {
  destination: Destination;
  ids: number[];
  onDone: (message: string) => void;
  onCancel: () => void;
};

type Option = { value: string; label: string };

/** Menu compacto: um <select> nativo com cara de pílula (no celular abre a roleta do sistema). */
function ActionSelect({ label, options, onPick, disabled }: { label: string; options: Option[]; onPick: (v: string) => void; disabled: boolean }) {
  return (
    <select
      value=""
      disabled={disabled}
      aria-label={label}
      onChange={(e) => e.target.value && onPick(e.target.value)}
      className="h-9 max-w-[9.5rem] shrink-0 cursor-pointer appearance-none rounded-full border border-on-accent/25 bg-transparent px-3 text-xs font-semibold text-on-accent outline-none disabled:opacity-50 [&>option]:bg-surface [&>option]:text-neutral-900"
    >
      <option value="">{label} ▾</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const plural = (n: number): string => (n === 1 ? '1 item' : `${n} itens`);

/** Barra flutuante para mudar vários itens de uma vez. */
export function BulkBar({ destination, ids, onDone, onCancel }: Props) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();
  const { data: rooms } = useLoad(() => api.rooms(), []);
  const { data: boxes } = useLoad(() => (destination === 'mudanca' ? api.boxes() : Promise.resolve([])), [destination]);
  const count = ids.length;

  const run = async (action: () => Promise<unknown>, message: string) => {
    setIsBusy(true);
    setError(undefined);
    try {
      await action();
      onDone(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não deu para alterar os itens');
    } finally {
      setIsBusy(false);
    }
  };

  const update = (patch: BulkPatch, what: string) => run(() => api.bulkUpdateItems(ids, patch), `${plural(count)} ${what}`);

  const remove = () => {
    if (!window.confirm(`Excluir ${plural(count)} e as fotos? Não dá para desfazer.`)) return;
    run(() => api.bulkDeleteItems(ids), `${plural(count)} excluído${count === 1 ? '' : 's'}`);
  };

  const roomOptions = (rooms ?? []).map((r) => ({ value: r.name, label: r.name }));
  const moveTargets = (['mudanca', 'venda', 'indefinido'] as Destination[])
    .filter((d) => d !== destination)
    .map((d) => ({ value: d, label: DESTINATION_LABEL[d] }));
  const isEmpty = count === 0 || isBusy;

  return (
    <motion.div
      initial={{ opacity: 0, y: motionTokens.distance.xl }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: motionTokens.distance.xl }}
      transition={springs.snappy}
      className="no-print fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 md:bottom-6 md:left-[calc(50%+7.5rem)] md:w-max md:max-w-[calc(100vw-20rem)] md:-translate-x-1/2">
      {error && <p className="mb-2 rounded-2xl bg-red-600 px-4 py-2 text-sm text-white shadow-lg">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 rounded-3xl bg-accent p-2 pl-4 text-on-accent shadow-2xl md:flex-nowrap md:rounded-full">
        <span className="order-1 flex-1 text-sm font-semibold whitespace-nowrap md:flex-none">{count ? `${count} selecionado${count === 1 ? '' : 's'}` : 'Toque nos itens'}</span>
        <div className="order-3 flex w-full min-w-0 flex-wrap gap-1.5 md:order-2 md:w-auto md:flex-1 md:flex-nowrap">
          {destination === 'mudanca' && (
            <>
              <ActionSelect
                label="Status"
                disabled={isEmpty}
                options={MOVE_STATUSES.map((s) => ({ value: s, label: MOVE_STATUS_LABEL[s] }))}
                onPick={(v) => update({ move_status: v as BulkPatch['move_status'] }, `marcados como "${MOVE_STATUS_LABEL[v as keyof typeof MOVE_STATUS_LABEL]}"`)}
              />
              <ActionSelect
                label="Caixa"
                disabled={isEmpty}
                options={[{ value: '0', label: 'Sem caixa' }, ...(boxes ?? []).map((b) => ({ value: String(b.id), label: `Caixa ${b.number}${b.label ? ` · ${b.label}` : ''}` }))]}
                onPick={(v) => update({ box_id: Number(v) || null }, Number(v) ? 'colocados na caixa' : 'tirados da caixa')}
              />
              <ActionSelect label="Vai para" disabled={isEmpty} options={roomOptions} onPick={(v) => update({ dest_room: v }, `indo para ${v}`)} />
            </>
          )}
          {destination === 'venda' && (
            <ActionSelect
              label="Status"
              disabled={isEmpty}
              options={SALE_STATUSES.map((s) => ({ value: s, label: SALE_STATUS_LABEL[s] }))}
              onPick={(v) => update({ sale_status: v as BulkPatch['sale_status'] }, `marcados como "${SALE_STATUS_LABEL[v as keyof typeof SALE_STATUS_LABEL]}"`)}
            />
          )}
          {destination === 'indefinido' && (
            <ActionSelect label="Cômodo" disabled={isEmpty} options={roomOptions} onPick={(v) => update({ origin_room: v }, `no cômodo ${v}`)} />
          )}
          <ActionSelect
            label="Mover"
            disabled={isEmpty}
            options={moveTargets}
            onPick={(v) => update({ destination: v as Destination }, `movidos para ${DESTINATION_LABEL[v as Destination]}`)}
          />
          <button
            type="button"
            onClick={remove}
            disabled={isEmpty}
            aria-label="Excluir selecionados"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-on-accent/25 disabled:opacity-50"
          >
            <Trash2 size={15} />
          </button>
        </div>
        <button type="button" onClick={onCancel} aria-label="Sair da seleção" className="order-2 grid size-9 shrink-0 place-items-center rounded-full bg-on-accent text-accent md:order-3">
          <X size={17} />
        </button>
      </div>
    </motion.div>
  );
}
