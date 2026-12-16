import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Ruler } from 'lucide-react';
import { api, type Box, type Destination, type ItemInput, type Room } from '../api';
import { MOVE_STATUSES, MOVE_STATUS_LABEL, SALE_STATUSES, SALE_STATUS_LABEL, centsToInput, parseMoney } from '../format';
import { Segmented } from './ui';
import { PriceSuggestion } from './PriceSuggestion';
import { parseMeasure, toCm } from '../measure';

export type Draft = ItemInput & { priceAskedText?: string; priceSoldText?: string };

export function draftToInput({ priceAskedText, priceSoldText, ...rest }: Draft): ItemInput {
  return {
    ...rest,
    ...(priceAskedText !== undefined && { price_asked: parseMoney(priceAskedText) }),
    ...(priceSoldText !== undefined && { price_sold: parseMoney(priceSoldText) }),
  };
}

export function initialDraft(item?: ItemInput): Draft {
  return { ...item, priceAskedText: centsToInput(item?.price_asked), priceSoldText: centsToInput(item?.price_sold) };
}

type Props = {
  draft: Draft;
  onChange: (d: Draft) => void;
  rooms: Room[];
  boxes: Box[];
  onRoomsChanged: () => void;
  onBoxesChanged: () => void;
  isFull?: boolean;
};

export const DESTINATION_OPTIONS: { value: Destination; label: string }[] = [
  { value: 'mudanca', label: 'Mudança' },
  { value: 'venda', label: 'Venda' },
  { value: 'indefinido', label: 'Decidir depois' },
];

/** Campos do item; mostra os de Mudança ou de Venda conforme o destino. */
export function ItemFields({ draft, onChange, rooms, boxes, onRoomsChanged, onBoxesChanged, isFull }: Props) {
  const set = (patch: Draft) => onChange({ ...draft, ...patch });
  const [isAddingRoom, setIsAddingRoom] = useState(false);

  const addRoom = async () => {
    const name = window.prompt('Nome do novo cômodo');
    if (!name?.trim()) return;
    setIsAddingRoom(true);
    try {
      await api.createRoom(name.trim());
      onRoomsChanged();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Erro');
    } finally {
      setIsAddingRoom(false);
    }
  };

  const addBox = async () => {
    const box = await api.createBox({ dest_room: draft.dest_room ?? null });
    onBoxesChanged();
    set({ box_id: box.id });
  };

  const roomSelect = (value: string | null | undefined, onPick: (v: string | null) => void, label: string) => (
    <div>
      <span className="label flex items-center justify-between">
        {label}
        <Link to="/comodos" className="font-medium tracking-normal normal-case underline-offset-2 hover:underline">
          Editar cômodos
        </Link>
      </span>
      <div className="flex gap-2">
        <select value={value ?? ''} onChange={(e) => onPick(e.target.value || null)} className="field">
          <option value="">—</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={addRoom} disabled={isAddingRoom} className="btn-outline shrink-0 px-3" aria-label="Novo cômodo">
          <Plus size={16} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="label">Nome do item</span>
        <input
          className="field text-base font-semibold"
          value={draft.name ?? ''}
          placeholder="Ex.: Sofá 3 lugares"
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>

      <div>
        <span className="label">Destino</span>
        <Segmented value={draft.destination ?? 'indefinido'} options={DESTINATION_OPTIONS} onChange={(v) => set({ destination: v })} />
      </div>

      {roomSelect(draft.origin_room, (v) => set({ origin_room: v }), 'Cômodo atual')}

      {draft.destination === 'mudanca' && (
        <div className="grid gap-4 rounded-3xl bg-soft p-4 sm:grid-cols-2">
          {roomSelect(draft.dest_room, (v) => set({ dest_room: v }), 'Cômodo na casa nova')}
          <div>
            <span className="label">Caixa</span>
            <div className="flex gap-2">
              <select
                value={draft.box_id ?? ''}
                onChange={(e) => set({ box_id: e.target.value ? Number(e.target.value) : null })}
                className="field bg-surface"
              >
                <option value="">Sem caixa (item solto)</option>
                {boxes.map((b) => (
                  <option key={b.id} value={b.id}>
                    Caixa {b.number}
                    {b.label ? ` — ${b.label}` : ''}
                  </option>
                ))}
              </select>
              <button type="button" onClick={addBox} className="btn-outline shrink-0 px-3" aria-label="Nova caixa">
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-end justify-between gap-2">
              <span className="label">Medidas do móvel (cm) — para a planta 3D</span>
              <PasteMeasureButton onMeasure={(cm) => set({ [nextEmptySize(draft)]: cm })} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['width_cm', 'Largura'],
                  ['depth_cm', 'Profund.'],
                  ['height_cm', 'Altura'],
                ] as const
              ).map(([key, ph]) => (
                <input
                  key={key}
                  inputMode="numeric"
                  className="field bg-surface"
                  placeholder={ph}
                  aria-label={`${ph} em centímetros`}
                  value={draft[key] ?? ''}
                  onPaste={(e) => {
                    const meters = parseMeasure(e.clipboardData.getData('text'), 'cm');
                    if (meters === null) return;
                    e.preventDefault();
                    set({ [key]: clampCm(toCm(meters)) });
                  }}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                    set({ [key]: Number.isFinite(n) && n > 0 ? clampCm(n) : null });
                  }}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              No iPhone: meça no app Medidas, toque na medida e em Copiar, e cole aqui (aceita m, cm e polegadas).
            </p>
          </div>
          {isFull && (
            <div className="sm:col-span-2">
              <span className="label">Status da mudança</span>
              <Segmented
                value={draft.move_status ?? 'a_embalar'}
                options={MOVE_STATUSES.map((s) => ({ value: s, label: MOVE_STATUS_LABEL[s] }))}
                onChange={(v) => set({ move_status: v })}
              />
            </div>
          )}
        </div>
      )}

      {draft.destination === 'venda' && (
        <div className="grid gap-4 rounded-3xl bg-soft p-4 sm:grid-cols-2">
          <div>
            <span className="label">Preço pedido (R$)</span>
            <input
              inputMode="decimal"
              className="field bg-surface"
              placeholder="0,00"
              value={draft.priceAskedText ?? ''}
              onChange={(e) => set({ priceAskedText: e.target.value })}
            />
          </div>
          {draft.sale_status !== 'vendido' && (
            <PriceSuggestion name={draft.name ?? ''} onUse={(cents) => set({ priceAskedText: centsToInput(cents) })} />
          )}
          {isFull && (
            <>
              <div>
                <span className="label">Status</span>
                <Segmented
                  value={draft.sale_status ?? 'a_venda'}
                  options={SALE_STATUSES.map((s) => ({ value: s, label: SALE_STATUS_LABEL[s] }))}
                  onChange={(v) => set({ sale_status: v })}
                />
              </div>
              {draft.sale_status === 'vendido' && (
                <div>
                  <span className="label">Vendido por (R$)</span>
                  <input
                    inputMode="decimal"
                    className="field bg-surface"
                    placeholder={draft.priceAskedText || '0,00'}
                    value={draft.priceSoldText ?? ''}
                    onChange={(e) => set({ priceSoldText: e.target.value })}
                  />
                </div>
              )}
              {draft.sale_status !== 'a_venda' && (
                <>
                  <div>
                    <span className="label">Comprador</span>
                    <input className="field bg-surface" value={draft.buyer_name ?? ''} onChange={(e) => set({ buyer_name: e.target.value })} />
                  </div>
                  <div>
                    <span className="label">Contato (telefone / WhatsApp)</span>
                    <input
                      inputMode="tel"
                      className="field bg-surface"
                      value={draft.buyer_contact ?? ''}
                      onChange={(e) => set({ buyer_contact: e.target.value })}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {isFull && (
        <div>
          <span className="label">Descrição / observações</span>
          <textarea
            rows={3}
            className="field resize-y"
            value={draft.description ?? ''}
            placeholder="Marca, estado, medidas, defeitos…"
            onChange={(e) => set({ description: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}

const SIZE_KEYS = ['width_cm', 'depth_cm', 'height_cm'] as const;
const MAX_CM = 1000;
const clampCm = (cm: number): number => Math.max(1, Math.min(cm, MAX_CM));

/** Próximo campo de medida vazio (largura → profundidade → altura); se todos têm valor, a largura. */
function nextEmptySize(draft: Draft): (typeof SIZE_KEYS)[number] {
  return SIZE_KEYS.find((k) => !draft[k]) ?? SIZE_KEYS[0];
}

/** Lê a medida copiada no app Medidas e manda em centímetros. */
function PasteMeasureButton({ onMeasure }: { onMeasure: (cm: number) => void }) {
  const [hint, setHint] = useState<string>();
  if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) return null;

  const handleClick = async () => {
    try {
      const meters = parseMeasure(await navigator.clipboard.readText(), 'cm');
      if (meters === null) {
        setHint('Nada de medida copiado');
        return;
      }
      setHint(undefined);
      onMeasure(clampCm(toCm(meters)));
    } catch {
      setHint('Sem acesso à área de transferência');
    }
  };

  return (
    <span className="mb-1.5 flex items-center gap-2">
      {hint && <span className="text-xs text-muted">{hint}</span>}
      <button type="button" onClick={handleClick} className="btn-outline px-2.5 py-1 text-xs">
        <Ruler size={14} /> Colar medida
      </button>
    </span>
  );
}
