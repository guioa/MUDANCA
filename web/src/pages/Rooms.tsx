import { useState } from 'react';
import { Check, DoorOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api, type Room } from '../api';
import { EmptyState, ErrorBox, PageHeader, Pill, useLoad } from '../components/ui';

/** Lista de cômodos: adicionar, renomear (atualiza itens e caixas) e excluir. */
export function Rooms() {
  const { data: rooms, error, reload } = useLoad(() => api.rooms(), []);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number>();
  const [editName, setEditName] = useState('');
  const [actionError, setActionError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  const act = async (fn: () => Promise<unknown>): Promise<boolean> => {
    setIsBusy(true);
    setActionError(undefined);
    try {
      await fn();
      reload();
      return true;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Erro');
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (await act(() => api.createRoom(newName.trim()))) setNewName('');
  };

  const startEdit = (room: Room) => {
    setEditingId(room.id);
    setEditName(room.name);
  };

  const saveEdit = async (room: Room) => {
    const name = editName.trim();
    if (!name || name === room.name) {
      setEditingId(undefined);
      return;
    }
    if (await act(() => api.updateRoom(room.id, name))) setEditingId(undefined);
  };

  const remove = (room: Room) => {
    const usage = room.item_count
      ? `\n\n${room.item_count} ${room.item_count === 1 ? 'item usa' : 'itens usam'} este cômodo e ${room.item_count === 1 ? 'ficará' : 'ficarão'} "sem cômodo".`
      : '';
    if (window.confirm(`Excluir o cômodo "${room.name}"?${usage}`)) act(() => api.deleteRoom(room.id));
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Cômodos" subtitle="Os cômodos aparecem como origem (casa atual) e destino (casa nova). Ao renomear, os itens e caixas são atualizados." />

      <form onSubmit={add} className="card mb-4 flex gap-2 p-3">
        <input
          className="field"
          placeholder="Novo cômodo (ex.: Quarto de hóspedes)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          aria-label="Nome do novo cômodo"
        />
        <button type="submit" disabled={isBusy || !newName.trim()} className="btn-dark shrink-0 px-5">
          <Plus size={16} /> Adicionar
        </button>
      </form>

      <ErrorBox message={error ?? actionError} />

      <section className="card mt-4 p-2">
        {rooms?.length === 0 && <EmptyState icon={DoorOpen} title="Nenhum cômodo" text="Adicione os cômodos da casa acima." />}
        <ul>
          {rooms?.map((room) => (
            <li key={room.id} className="flex items-center gap-2 border-b border-line px-2 py-2 last:border-b-0">
              {editingId === room.id ? (
                <form
                  className="flex flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveEdit(room);
                  }}
                >
                  <input
                    autoFocus
                    className="field py-2"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && setEditingId(undefined)}
                    aria-label={`Novo nome para ${room.name}`}
                  />
                  <button type="submit" disabled={isBusy} className="btn-dark px-3" aria-label="Salvar nome">
                    <Check size={16} />
                  </button>
                  <button type="button" onClick={() => setEditingId(undefined)} className="btn-ghost px-3" aria-label="Cancelar">
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft text-neutral-600">
                    <DoorOpen size={17} />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{room.name}</span>
                  <Pill>
                    {room.item_count} {room.item_count === 1 ? 'item' : 'itens'}
                  </Pill>
                  <button type="button" onClick={() => startEdit(room)} className="btn-ghost px-2.5" aria-label={`Renomear ${room.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button type="button" onClick={() => remove(room)} disabled={isBusy} className="btn-ghost px-2.5 text-red-600" aria-label={`Excluir ${room.name}`}>
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
