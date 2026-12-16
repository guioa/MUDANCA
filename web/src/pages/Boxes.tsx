import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { motionTokens, springs, staggerDelay } from '../motion/tokens';
import { Package, Pencil, Plus, Printer, QrCode, Trash2 } from 'lucide-react';
import { api, type Box, type MoveStatus } from '../api';
import { ItemList } from '../components/ItemList';
import { EmptyState, ErrorBox, PageHeader, Pill, Thumb, useLoad } from '../components/ui';
import { MOVE_STATUSES, MOVE_STATUS_LABEL } from '../format';

export function Boxes() {
  const { data: boxes, error, reload } = useLoad(() => api.boxes(), []);
  const [openId, setOpenId] = useState<number>();
  const { data: contents } = useLoad(() => (openId ? api.items({ box_id: openId }) : Promise.resolve([])), [openId]);
  const [actionError, setActionError] = useState<string>();

  const act = async (fn: () => Promise<unknown>) => {
    setActionError(undefined);
    try {
      await fn();
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Erro');
    }
  };

  const create = () => act(async () => {
    const label = window.prompt('Rótulo da caixa (ex.: Cozinha — panelas)') ?? '';
    const box = await api.createBox({ label: label.trim() });
    setOpenId(box.id);
  });

  const rename = (box: Box) => {
    const label = window.prompt('Rótulo da caixa', box.label);
    if (label !== null) act(() => api.updateBox(box.id, { label: label.trim() }));
  };

  const remove = (box: Box) => {
    if (!window.confirm(`Excluir a Caixa ${box.number}? Os itens dentro dela continuam cadastrados, só ficam sem caixa.`)) return;
    act(() => api.deleteBox(box.id));
    if (openId === box.id) setOpenId(undefined);
  };

  return (
    <div>
      <PageHeader
        title="Caixas"
        subtitle="Agrupe os itens da mudança em caixas numeradas. Mudar o status da caixa muda o de todos os itens dela."
        actions={
          <>
            {!!boxes?.length && (
              <Link to="/caixas/etiquetas" className="btn-outline">
                <Printer size={15} /> Etiquetas
              </Link>
            )}
            <button type="button" onClick={create} className="btn-dark">
              <Plus size={16} /> Nova caixa
            </button>
          </>
        }
      />
      <ErrorBox message={error ?? actionError} />
      {boxes?.length === 0 && (
        <div className="card">
          <EmptyState icon={Package} title="Nenhuma caixa ainda" text="Crie a primeira caixa e escreva o número dela na caixa de verdade." />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {boxes?.map((box, index) => {
          const isOpen = openId === box.id;
          return (
            <motion.article
              key={box.id}
              initial={{ opacity: 0, y: motionTokens.distance.md }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springs.snappy, delay: staggerDelay(index) }}
              className={`card flex flex-col gap-4 p-5 transition-shadow ${isOpen ? 'ring-2 ring-accent' : ''}`}
            >
              <header className="flex items-start justify-between gap-3">
                <button type="button" className="flex items-center gap-3 text-left" onClick={() => setOpenId(isOpen ? undefined : box.id)}>
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent text-lg font-bold text-on-accent">{box.number}</span>
                  <span>
                    <span className="block font-bold">{box.label || `Caixa ${box.number}`}</span>
                    <span className="text-xs text-muted">
                      {box.item_count} {box.item_count === 1 ? 'item' : 'itens'}
                      {box.dest_room ? ` · vai para ${box.dest_room}` : ''}
                    </span>
                  </span>
                </button>
                <div className="flex">
                  <Link to={`/caixa/${box.id}`} className="btn-ghost px-2" aria-label="Abrir página da caixa">
                    <QrCode size={15} />
                  </Link>
                  <button type="button" onClick={() => rename(box)} className="btn-ghost px-2" aria-label="Renomear caixa">
                    <Pencil size={15} />
                  </button>
                  <button type="button" onClick={() => remove(box)} className="btn-ghost px-2 text-red-600" aria-label="Excluir caixa">
                    <Trash2 size={15} />
                  </button>
                </div>
              </header>
              <div className="flex gap-2">
                {box.thumbs.length ? box.thumbs.map((t) => <Thumb key={t} file={t} size={52} />) : <Pill>Vazia</Pill>}
              </div>
              <select
                aria-label="Status da caixa"
                value={box.status}
                onChange={(e) => act(() => api.updateBox(box.id, { status: e.target.value as MoveStatus }))}
                className="field py-2 text-sm"
              >
                {MOVE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {MOVE_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key="conteudo"
                    className="-mx-2 overflow-hidden"
                    initial={{ opacity: 0, y: -motionTokens.distance.sm }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -motionTokens.distance.sm, transition: { duration: motionTokens.duration.fast } }}
                    transition={springs.snappy}
                  >
                    {contents?.length ? (
                      <ItemList items={contents} />
                    ) : (
                      <p className="px-2 text-sm text-muted">Nenhum item. Ao cadastrar um item de mudança, escolha esta caixa.</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
