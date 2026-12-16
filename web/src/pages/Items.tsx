import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Download, PackageOpen, Plus, Search } from 'lucide-react';
import { api, type Destination } from '../api';
import { ItemList } from '../components/ItemList';
import { EmptyState, ErrorBox, PageHeader, Segmented, SkeletonList, StatCard, useLoad } from '../components/ui';
import { AnimatePresence } from 'motion/react';
import { Notice, Reveal } from '../motion/Motion';
import { MOVE_STATUSES, MOVE_STATUS_LABEL, SALE_STATUSES, SALE_STATUS_LABEL, money } from '../format';
import { CheckCircle2, CheckSquare, Clock, DoorOpen, Map as MapIcon, Package, Tag, Wallet } from 'lucide-react';
import { BulkBar } from '../components/BulkBar';

const TITLES: Record<Destination, { title: string; subtitle: string }> = {
  mudanca: { title: 'Mudança', subtitle: 'Itens que vão para a casa nova.' },
  venda: { title: 'Vendas', subtitle: 'Itens à venda, reservados e vendidos.' },
  indefinido: { title: 'A decidir', subtitle: 'Itens que ainda não têm destino. Abra um item para enviá-lo para Mudança ou Venda.' },
};

export function Items({ destination }: { destination: Destination }) {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const room = params.get('room') ?? '';
  const q = params.get('q') ?? '';

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<string>();

  const { data: items, error, reload } = useLoad(
    () =>
      api.items({
        destination,
        room,
        q,
        move_status: destination === 'mudanca' ? status || undefined : undefined,
        sale_status: destination === 'venda' ? status || undefined : undefined,
      }),
    [destination, status, room, q],
  );
  const { data: rooms } = useLoad(() => api.rooms(), []);
  const { data: summary, reload: reloadSummary } = useLoad(() => api.summary(), [destination]);

  // some a mensagem de "itens atualizados" depois de alguns segundos
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(undefined), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const toggle = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = (ids: number[]) =>
    setSelectedIds((prev) => (ids.every((id) => prev.has(id)) ? new Set() : new Set(ids)));
  const stopSelecting = () => {
    setIsSelecting(false);
    setSelectedIds(new Set());
  };
  const handleBulkDone = (message: string) => {
    stopSelecting();
    setNotice(message);
    reload();
    reloadSummary();
  };

  const statusOptions =
    destination === 'mudanca'
      ? MOVE_STATUSES.map((s) => ({ value: s as string, label: MOVE_STATUS_LABEL[s] }))
      : destination === 'venda'
        ? SALE_STATUSES.map((s) => ({ value: s as string, label: SALE_STATUS_LABEL[s] }))
        : [];

  const { title, subtitle } = TITLES[destination];
  const csv = destination === 'mudanca' ? '/api/export/mudanca.csv' : destination === 'venda' ? '/api/export/vendas.csv' : null;

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {destination === 'mudanca' && (
              <Link to="/planta" className="btn-outline">
                <MapIcon size={15} /> Planta 3D
              </Link>
            )}
            {destination === 'mudanca' && (
              <Link to="/comodos" className="btn-outline">
                <DoorOpen size={15} /> Cômodos
              </Link>
            )}
            {destination === 'mudanca' && (
              <Link to="/caixas" className="btn-outline">
                <Package size={15} /> Caixas
              </Link>
            )}
            {csv && (
              <a href={csv} className="btn-outline">
                Exportar <Download size={15} />
              </a>
            )}
            {!!items?.length && (
              <button type="button" onClick={() => (isSelecting ? stopSelecting() : setIsSelecting(true))} className={isSelecting ? 'btn-dark' : 'btn-outline'}>
                <CheckSquare size={15} /> {isSelecting ? 'Selecionando' : 'Selecionar'}
              </button>
            )}
            <Link to={`/novo?destino=${destination}`} className="btn-dark">
              <Plus size={16} /> Novo
            </Link>
          </>
        }
      />

      {destination === 'venda' && summary && (
        <section className="-mx-4 mb-5 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          <Reveal index={0} className="flex min-w-[132px] flex-1">
            <StatCard icon={Wallet} isHighlighted value={money(summary.sale.sold_cents)} label="Total vendido" />
          </Reveal>
          <Reveal index={1} className="flex min-w-[132px] flex-1">
            <StatCard icon={Tag} value={money(summary.sale.expected_cents)} label="Total previsto" />
          </Reveal>
          <Reveal index={2} className="flex min-w-[132px] flex-1">
            <StatCard icon={Clock} value={money(summary.sale.reserved_cents)} label="Reservado" />
          </Reveal>
          <Reveal index={3} className="flex min-w-[132px] flex-1">
            <StatCard icon={CheckCircle2} value={money(summary.sale.remaining_cents)} label="Falta vender" />
          </Reveal>
        </section>
      )}

      <section className="card p-4 md:p-6">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {statusOptions.length > 0 && (
            <Segmented value={status} options={[{ value: '', label: 'Todos' }, ...statusOptions]} onChange={(v) => setParam('status', v)} />
          )}
          <div className="flex gap-2">
            <label className="relative flex-1 lg:w-60">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                defaultValue={q}
                placeholder="Buscar"
                onChange={(e) => setParam('q', e.target.value)}
                className="field py-2 pl-10 text-sm"
              />
            </label>
            <select value={room} onChange={(e) => setParam('room', e.target.value)} className="field w-auto py-2 text-sm" aria-label="Filtrar por cômodo">
              <option value="">Cômodo</option>
              {rooms?.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <ErrorBox message={error} />
        <Notice message={notice} />
        {!items && !error && <SkeletonList />}
        {items && items.length === 0 ? (
          <EmptyState
            icon={PackageOpen}
            title="Nenhum item aqui"
            text={q || room || status ? 'Nenhum item com esses filtros.' : 'Cadastre itens tirando fotos pelo celular.'}
          />
        ) : (
          items && (
            <ItemList items={items} selection={isSelecting ? { ids: selectedIds, onToggle: toggle, onToggleAll: toggleAll } : undefined} />
          )
        )}
      </section>
      <AnimatePresence>
        {isSelecting && <BulkBar key="bulk" destination={destination} ids={[...selectedIds]} onDone={handleBulkDone} onCancel={stopSelecting} />}
      </AnimatePresence>
      {isSelecting && <div className="h-28" aria-hidden />}
    </div>
  );
}
