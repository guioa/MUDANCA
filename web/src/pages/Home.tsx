import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, CheckCircle2, Download, HelpCircle, Package, PackageOpen, Tag, Truck, Wallet } from 'lucide-react';
import { api } from '../api';
import { ItemList } from '../components/ItemList';
import { EmptyState, ErrorBox, Pill, StatCard, Thumb, useLoad } from '../components/ui';
import { SALE_STATUS_LABEL, money, shortDate } from '../format';
import { useThemeColors } from '../theme';
import { countdownLabel, daysUntil, formatMoveDate, packProgress } from '../progress';
import { CountUp, ProgressBar, Reveal } from '../motion/Motion';
import type { Summary } from '../api';

export function Home() {
  const navigate = useNavigate();
  const colors = useThemeColors();
  const { data: summary, error } = useLoad(() => api.summary(), []);
  const { data: settings } = useLoad(() => api.settings(), []);
  const { data: recent } = useLoad(() => api.items(), []);
  const { data: reserved } = useLoad(() => api.items({ destination: 'venda', sale_status: 'reservado' }), []);
  const { data: undecided } = useLoad(() => api.items({ destination: 'indefinido' }), []);

  const pending = [...(reserved ?? []), ...(undecided ?? [])].slice(0, 5);
  const chartData = (summary?.by_room ?? []).slice(0, 10).map((r) => ({ room: r.room, Mudança: r.mudanca, Venda: r.venda }));

  return (
    <div className="flex flex-col gap-5">
      <ErrorBox message={error} />

      {settings && (
        <Reveal>
          <MoveCountdown moveDate={settings.move_date} summary={summary} />
        </Reveal>
      )}

      {/* Quick stats */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <div className="flex shrink-0 flex-col justify-center lg:w-44">
          <h1 className="text-2xl font-bold tracking-tight">Resumo</h1>
          <p className="mt-1 text-sm text-muted">Tudo o que vai para a casa nova e o que está à venda.</p>
        </div>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:flex-1">
          <Reveal index={0} className="flex min-w-[132px] flex-1">
            <StatCard icon={Truck} value={summary?.move.total ?? '–'} label="Itens para a mudança" onClick={() => navigate('/mudanca')} />
          </Reveal>
          <Reveal index={1} className="flex min-w-[132px] flex-1">
            <StatCard icon={Package} value={summary?.move.boxes ?? '–'} label="Caixas" onClick={() => navigate('/caixas')} />
          </Reveal>
          <Reveal index={2} className="flex min-w-[132px] flex-1">
            <StatCard
            icon={Wallet}
            isHighlighted
            value={money(summary?.sale.sold_cents ?? 0)}
            label={`vendido de ${money(summary?.sale.expected_cents ?? 0)}`}
            onClick={() => navigate('/vendas')}
          />
          </Reveal>
          <Reveal index={3} className="flex min-w-[132px] flex-1">
            <StatCard icon={Tag} value={summary?.sale.by_status.a_venda ?? 0} label="À venda" onClick={() => navigate('/vendas')} />
          </Reveal>
          <Reveal index={4} className="flex min-w-[132px] flex-1">
            <StatCard icon={CheckCircle2} value={summary?.sale.by_status.vendido ?? 0} label="Vendidos" onClick={() => navigate('/vendas')} />
          </Reveal>
          <Reveal index={5} className="flex min-w-[132px] flex-1">
            <StatCard icon={HelpCircle} value={summary?.undecided ?? '–'} label="A decidir" onClick={() => navigate('/decidir')} />
          </Reveal>
        </div>
      </section>

      <Reveal as="section" index={3} className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* Gráfico */}
        <div className="card p-5 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Itens por cômodo</h2>
            <div className="flex items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-accent" /> Mudança</span>
              <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-neutral-300" /> Venda</span>
            </div>
          </div>
          {chartData.length ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={4} margin={{ left: -24, right: 4 }}>
                  <CartesianGrid vertical={false} stroke={colors.line} />
                  <XAxis dataKey="room" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: colors.muted }} interval={0} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: colors.muted }} />
                  <Tooltip
                    cursor={{ fill: colors.soft }}
                    contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.08)', fontSize: 12, background: colors.surface, color: colors.text }}
                  />
                  <Bar dataKey="Mudança" fill={colors.accent} radius={[6, 6, 6, 6]} maxBarSize={14} />
                  <Bar dataKey="Venda" fill={colors.subtle} radius={[6, 6, 6, 6]} maxBarSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={PackageOpen} title="Nenhum item ainda" text="Cadastre o primeiro item tirando uma foto." />
          )}
        </div>

        {/* Pendências */}
        <div className="card p-5 md:p-6">
          <h2 className="mb-3 text-lg font-bold">Pendências</h2>
          {pending.length ? (
            <ul className="flex flex-col">
              {pending.map((item) => (
                <li key={item.id}>
                  <Link to={`/item/${item.id}`} className="flex items-center gap-3 rounded-2xl px-1 py-2.5 hover:bg-soft">
                    <Thumb file={item.cover_thumb} size={40} rounded="rounded-full" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{item.name}</p>
                      <p className="truncate text-xs text-muted">
                        {item.destination === 'venda' ? item.buyer_name || 'Reservado' : 'Sem destino'} · {shortDate(item.updated_at)}
                      </p>
                    </div>
                    <Pill>{item.destination === 'venda' ? SALE_STATUS_LABEL[item.sale_status] : 'Decidir'}</Pill>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted">Nada pendente: nenhum item reservado ou a decidir.</p>
          )}
        </div>
      </Reveal>

      {/* Itens recentes */}
      <Reveal as="section" index={5} className="card p-4 md:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-bold">Itens recentes</h2>
          <div className="flex gap-2">
            <a href="/api/export/backup.zip" className="btn-dark">
              Backup <Download size={15} />
            </a>
          </div>
        </div>
        {recent?.length ? (
          <ItemList items={recent.slice(0, 8)} />
        ) : (
          <EmptyState icon={PackageOpen} title="Nenhum item cadastrado" action={<Link to="/novo" className="btn-dark">Cadastrar item</Link>} />
        )}
      </Reveal>
    </div>
  );
}

/** Contagem para o dia da mudança + barra de quanto já está embalado. */
function MoveCountdown({ moveDate, summary }: { moveDate: string | null; summary: Summary | undefined }) {
  if (!moveDate) {
    return (
      <Link to="/ajustes" className="card card-hover flex items-center gap-3 p-4 text-sm">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft">
          <CalendarDays size={18} />
        </span>
        <span>
          <strong>Quando é a mudança?</strong> <span className="text-muted">Defina a data para ver a contagem e o andamento.</span>
        </span>
      </Link>
    );
  }
  const days = daysUntil(moveDate);
  const progress = packProgress(summary?.move.by_status ?? {});
  return (
    <section className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:gap-8 md:p-6">
      <div className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
          <span className="text-center leading-none">
            <span className="block text-2xl font-bold tabular-nums">
              <CountUp value={Math.abs(days)} />
            </span>
            <span className="text-[10px] font-semibold uppercase">{Math.abs(days) === 1 ? 'dia' : 'dias'}</span>
          </span>
        </span>
        <div>
          <p className="text-xl font-bold tracking-tight">{countdownLabel(days)}</p>
          <p className="text-sm text-muted first-letter:uppercase">{formatMoveDate(moveDate)}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold tabular-nums">
            <CountUp value={progress.percent} />% embalado
          </span>
          <span className="text-xs text-muted">
            {progress.packed} de {progress.total} itens · {progress.moved} já na casa nova
          </span>
        </div>
        <ProgressBar percent={progress.percent} label="Itens da mudança já embalados" />
      </div>
    </section>
  );
}
