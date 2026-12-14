import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PackageCheck, Printer } from 'lucide-react';
import { api, type MoveStatus } from '../api';
import { ItemList } from '../components/ItemList';
import { ErrorBox, Segmented, useLoad } from '../components/ui';
import { MOVE_STATUSES, MOVE_STATUS_LABEL } from '../format';

/** Abre ao escanear o QR da etiqueta: mostra o que tem na caixa e permite mudar o status. */
export function BoxPage() {
  const boxId = Number(useParams().id);
  const { data: box, error, reload } = useLoad(() => api.box(boxId), [boxId]);
  const { data: items, reload: reloadItems } = useLoad(() => api.items({ box_id: boxId }), [boxId]);
  const [actionError, setActionError] = useState<string>();

  const setStatus = async (status: MoveStatus) => {
    setActionError(undefined);
    try {
      await api.updateBox(boxId, { status });
      reload();
      reloadItems();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Erro');
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!box) return <p className="text-sm text-muted">Carregando…</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <Link to="/caixas" className="btn-ghost -ml-2">
          <ArrowLeft size={18} /> Caixas
        </Link>
        <Link to={`/caixas/etiquetas?caixa=${box.id}`} className="btn-outline">
          <Printer size={15} /> Etiqueta
        </Link>
      </div>

      <section className="card mb-4 flex flex-col gap-5 p-5 md:p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-20 shrink-0 place-items-center rounded-3xl bg-neutral-900 text-4xl font-bold text-white">{box.number}</span>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{box.label || `Caixa ${box.number}`}</h1>
            <p className="text-sm text-muted">
              {box.item_count} {box.item_count === 1 ? 'item' : 'itens'}
              {box.dest_room ? ` · vai para ${box.dest_room}` : ''}
            </p>
          </div>
        </div>
        <div>
          <span className="label">Status da caixa</span>
          <Segmented value={box.status} options={MOVE_STATUSES.map((s) => ({ value: s, label: MOVE_STATUS_LABEL[s] }))} onChange={setStatus} />
        </div>
        {box.status !== 'desembalado' && (
          <button type="button" onClick={() => setStatus('desembalado')} className="btn-dark py-3.5">
            <PackageCheck size={18} /> Marcar como desembalada
          </button>
        )}
        <ErrorBox message={actionError} />
      </section>

      <section className="card p-4 md:p-6">
        <h2 className="mb-3 px-1 text-lg font-bold">O que tem dentro</h2>
        {items?.length ? <ItemList items={items} /> : <p className="px-1 text-sm text-muted">Nenhum item nesta caixa.</p>}
      </section>
    </div>
  );
}
