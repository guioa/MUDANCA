import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box as BoxIcon, DoorOpen, MapPin, RotateCw, Sofa, X } from 'lucide-react';
import { parseMeasure } from '../measure';
import { api, type Item, type Room } from '../api';
import { ErrorBox, PageHeader, Segmented, Thumb, useLoad } from '../components/ui';
import {
  DEFAULT_FURNITURE_CM,
  formatSize,
  freeSpot,
  initialFurniturePosition,
  isPlacedFurniture,
  isPlacedRoom,
  normalizeRotation,
  type Rect,
} from '../plan/geometry';
import { PlanEditor, type PlanMode, type Selection } from '../plan/PlanEditor';

// o 3D (three.js) só é baixado quando a pessoa abre a vista 3D
const Plan3D = lazy(() => import('../plan/Plan3D'));

type ViewMode = '2d' | '3d';

export function Plan() {
  const navigate = useNavigate();
  const { data: loadedRooms, error: roomsError, reload: reloadRooms } = useLoad(() => api.rooms(), []);
  const { data: loadedItems, error: itemsError, reload: reloadItems } = useLoad(() => api.items({ destination: 'mudanca' }), []);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('2d');
  const [mode, setMode] = useState<PlanMode>('rooms');
  const [selected, setSelected] = useState<Selection>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (loadedRooms) setRooms(loadedRooms);
  }, [loadedRooms]);
  useEffect(() => {
    if (loadedItems) setItems(loadedItems);
  }, [loadedItems]);

  /** Salva no servidor; se falhar, mostra o erro e recarrega o que está salvo. */
  const save = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
      reloadRooms();
      reloadItems();
    }
  };

  const patchRoom = (id: number, patch: Partial<Room>) => setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const patchItem = (id: number, patch: Partial<Item>) => setItems((is) => is.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const handleRoomChange = (id: number, rect: Rect, commit: boolean) => {
    patchRoom(id, { plan_x: rect.x, plan_y: rect.y, plan_w: rect.w, plan_d: rect.d });
    if (commit) save(() => api.setRoomPlan(id, rect));
  };

  const handleFurnitureMove = (id: number, x: number, y: number, commit: boolean) => {
    patchItem(id, { plan_x: x, plan_y: y });
    if (commit) save(() => api.updateItem(id, { plan_x: x, plan_y: y }));
  };

  const placeRoom = (room: Room) => {
    const spot = freeSpot(rooms);
    handleRoomChange(room.id, spot, true);
    setMode('rooms');
    setSelected({ kind: 'room', id: room.id });
  };

  const placeItem = (item: Item) => {
    const pos = initialFurniturePosition(item, rooms);
    const patch = { plan_x: pos.x, plan_y: pos.y, plan_rot: normalizeRotation(item.plan_rot) };
    patchItem(item.id, patch);
    save(() => api.updateItem(item.id, patch));
    setMode('furniture');
    setSelected({ kind: 'furniture', id: item.id });
  };

  const placedRooms = rooms.filter(isPlacedRoom);
  const unplacedRooms = rooms.filter((r) => !isPlacedRoom(r));
  const unplacedItems = items.filter((i) => !isPlacedFurniture(i));
  const selRoom = selected?.kind === 'room' ? rooms.find((r) => r.id === selected.id) : undefined;
  const selItem = selected?.kind === 'furniture' ? items.find((i) => i.id === selected.id) : undefined;

  return (
    <div>
      <PageHeader
        title="Planta da casa nova"
        subtitle="Desenhe os cômodos e posicione os móveis da mudança. Tudo em metros."
        actions={
          <Segmented
            value={viewMode}
            options={[
              { value: '2d', label: '2D editar' },
              { value: '3d', label: '3D ver' },
            ]}
            onChange={setViewMode}
          />
        }
      />
      <ErrorBox message={roomsError ?? itemsError ?? error} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card flex flex-col overflow-hidden">
          {viewMode === '2d' && (
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <Segmented
                value={mode}
                options={[
                  { value: 'rooms', label: 'Cômodos' },
                  { value: 'furniture', label: 'Móveis' },
                ]}
                onChange={(m) => {
                  setMode(m);
                  setSelected(null);
                }}
              />
              <span className="hidden text-xs text-muted sm:block">
                {mode === 'rooms' ? 'Arraste para mover · alça preta no canto redimensiona' : 'Arraste os móveis · selecione para girar'}
              </span>
            </div>
          )}
          <div className="h-[62vh] min-h-[380px] flex-1 bg-surface">
            {viewMode === '2d' ? (
              <PlanEditor
                rooms={rooms}
                furniture={items}
                mode={mode}
                selected={selected}
                onSelect={setSelected}
                onRoomChange={handleRoomChange}
                onFurnitureMove={handleFurnitureMove}
              />
            ) : (
              <Suspense fallback={<p className="grid h-full place-items-center text-sm text-muted">Carregando 3D…</p>}>
                <Plan3D rooms={rooms} furniture={items} onOpenItem={(id) => navigate(`/item/${id}`)} />
              </Suspense>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          {selRoom && isPlacedRoom(selRoom) && (
            <RoomPanel
              room={selRoom}
              onClose={() => setSelected(null)}
              onResize={(w, d) => handleRoomChange(selRoom.id, { x: selRoom.plan_x, y: selRoom.plan_y, w, d }, true)}
              onRemove={() => {
                patchRoom(selRoom.id, { plan_x: null, plan_y: null, plan_w: null, plan_d: null });
                setSelected(null);
                save(() => api.removeRoomFromPlan(selRoom.id));
              }}
            />
          )}
          {selItem && isPlacedFurniture(selItem) && (
            <FurniturePanel
              item={selItem}
              onClose={() => setSelected(null)}
              onChange={(patch) => {
                patchItem(selItem.id, patch);
                save(() => api.updateItem(selItem.id, patch));
              }}
              onRemove={() => {
                patchItem(selItem.id, { plan_x: null, plan_y: null });
                setSelected(null);
                save(() => api.updateItem(selItem.id, { plan_x: null, plan_y: null }));
              }}
            />
          )}

          <section className="card p-4">
            <h2 className="mb-1 flex items-center gap-2 font-bold">
              <DoorOpen size={17} /> Cômodos fora da planta
            </h2>
            <p className="mb-3 text-xs text-muted">
              {placedRooms.length} na planta. <Link to="/comodos" className="underline">Editar lista de cômodos</Link>
            </p>
            {unplacedRooms.length ? (
              <ul className="flex flex-col gap-1.5">
                {unplacedRooms.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 rounded-2xl bg-soft px-3 py-2">
                    <span className="truncate text-sm font-medium">{r.name}</span>
                    <button type="button" onClick={() => placeRoom(r)} className="btn-dark shrink-0 px-3 py-1.5 text-xs">
                      <MapPin size={13} /> Colocar
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Todos os cômodos já estão na planta.</p>
            )}
          </section>

          <section className="card p-4">
            <h2 className="mb-1 flex items-center gap-2 font-bold">
              <Sofa size={17} /> Móveis para posicionar
            </h2>
            <p className="mb-3 text-xs text-muted">Itens da Mudança. Vão para o centro do cômodo de destino.</p>
            {unplacedItems.length ? (
              <ul className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto">
                {unplacedItems.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 rounded-2xl bg-soft p-1.5 pr-2">
                    <Thumb file={i.cover_thumb} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{i.name}</p>
                      <p className="truncate text-[11px] text-muted">
                        {i.dest_room ?? 'Sem cômodo de destino'}
                        {i.width_cm ? ` · ${i.width_cm}×${i.depth_cm ?? '?'} cm` : ' · sem medidas'}
                      </p>
                    </div>
                    <button type="button" onClick={() => placeItem(i)} disabled={!placedRooms.length} className="btn-dark shrink-0 px-3 py-1.5 text-xs">
                      <MapPin size={13} /> Posicionar
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{items.length ? 'Todos os móveis já estão na planta.' : 'Nenhum item marcado para Mudança.'}</p>
            )}
            {!placedRooms.length && unplacedItems.length > 0 && (
              <p className="mt-2 text-xs text-muted">Coloque pelo menos um cômodo na planta primeiro.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function NumberField({ label, value, suffix, step, onCommit }: { label: string; value: number; suffix: string; step: number; onCommit: (v: number) => void }) {
  const [text, setText] = useState(String(value).replace('.', ','));
  useEffect(() => setText(String(value).replace('.', ',')), [value]);
  const commit = () => {
    const v = Number(text.replace(',', '.'));
    if (Number.isFinite(v) && v > 0 && v !== value) onCommit(v);
    else setText(String(value).replace('.', ','));
  };
  return (
    <label className="flex-1">
      <span className="label">{label}</span>
      <div className="relative">
        <input
          inputMode="decimal"
          step={step}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const meters = parseMeasure(e.clipboardData.getData('text'), 'm');
            if (meters === null) return;
            e.preventDefault();
            const rounded = Math.round(meters * 100) / 100;
            setText(String(rounded).replace('.', ','));
            onCommit(rounded);
          }}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          className="field py-2 pr-9"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted">{suffix}</span>
      </div>
    </label>
  );
}

function PanelHeader({ icon, title, onClose }: { icon: React.ReactNode; title: string; onClose: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="flex min-w-0 items-center gap-2 font-bold">
        {icon} <span className="truncate">{title}</span>
      </h2>
      <button type="button" onClick={onClose} aria-label="Fechar" className="btn-ghost px-2 py-1">
        <X size={16} />
      </button>
    </div>
  );
}

function RoomPanel({ room, onResize, onRemove, onClose }: { room: Room & { plan_w: number; plan_d: number }; onResize: (w: number, d: number) => void; onRemove: () => void; onClose: () => void }) {
  return (
    <section className="card p-4 ring-2 ring-accent">
      <PanelHeader icon={<DoorOpen size={17} />} title={room.name} onClose={onClose} />
      <div className="flex gap-2">
        <NumberField label="Largura" value={room.plan_w} suffix="m" step={0.1} onCommit={(w) => onResize(Math.min(30, Math.max(0.5, w)), room.plan_d)} />
        <NumberField label="Comprimento" value={room.plan_d} suffix="m" step={0.1} onCommit={(d) => onResize(room.plan_w, Math.min(30, Math.max(0.5, d)))} />
      </div>
      <p className="mt-2 text-xs text-muted">Área: {(room.plan_w * room.plan_d).toFixed(1).replace('.', ',')} m² · {formatSize(room.plan_w, room.plan_d)}</p>
      <button type="button" onClick={onRemove} className="btn-outline mt-3 w-full text-red-600">
        Tirar da planta
      </button>
    </section>
  );
}

function FurniturePanel({ item, onChange, onRemove, onClose }: { item: Item; onChange: (patch: Partial<Item>) => void; onRemove: () => void; onClose: () => void }) {
  const w = item.width_cm ?? DEFAULT_FURNITURE_CM.w;
  const d = item.depth_cm ?? DEFAULT_FURNITURE_CM.d;
  const h = item.height_cm ?? DEFAULT_FURNITURE_CM.h;
  const hasSize = item.width_cm != null && item.depth_cm != null;
  return (
    <section className="card p-4 ring-2 ring-accent">
      <PanelHeader icon={<BoxIcon size={17} />} title={item.name} onClose={onClose} />
      <div className="flex gap-2">
        <NumberField label="Larg." value={w} suffix="cm" step={1} onCommit={(v) => onChange({ width_cm: Math.round(v) })} />
        <NumberField label="Prof." value={d} suffix="cm" step={1} onCommit={(v) => onChange({ depth_cm: Math.round(v) })} />
        <NumberField label="Alt." value={h} suffix="cm" step={1} onCommit={(v) => onChange({ height_cm: Math.round(v) })} />
      </div>
      {!hasSize && <p className="mt-2 text-xs text-muted">Medidas padrão (60 × 60 cm): ajuste para o tamanho real.</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => onChange({ plan_rot: normalizeRotation((item.plan_rot ?? 0) + 90) })} className="btn-dark flex-1">
          <RotateCw size={15} /> Girar 90°
        </button>
        <Link to={`/item/${item.id}`} className="btn-outline">
          Abrir item
        </Link>
      </div>
      <button type="button" onClick={onRemove} className="btn-outline mt-2 w-full text-red-600">
        Tirar da planta
      </button>
    </section>
  );
}
