import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { springs } from '../motion/tokens';
import { CalendarDays, Check, DatabaseBackup, Download, Monitor, Moon, Palette, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, type BackupInfo } from '../api';
import { ErrorBox, PageHeader, useLoad } from '../components/ui';
import { countdownLabel, daysUntil, formatMoveDate } from '../progress';
import { ACCENTS, setThemePrefs, useThemePrefs, type ThemeMode } from '../theme';

const MODES: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'auto', label: 'Automático', icon: Monitor },
];

export function Settings() {
  return (
    <div>
      <PageHeader title="Ajustes" subtitle="Aparência deste aparelho, dia da mudança e cópias de segurança." />
      <div className="grid gap-4 lg:grid-cols-2">
        <AppearanceCard />
        <div className="flex flex-col gap-4">
          <MoveDateCard />
          <BackupsCard />
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon size={18} /> {title}
      </h2>
      <p className="mt-0.5 text-sm text-muted">{text}</p>
    </div>
  );
}

function AppearanceCard() {
  const { mode, accent } = useThemePrefs();
  return (
    <section className="card p-5 md:p-6">
      <SectionTitle icon={Palette} title="Aparência" text="Vale só para este aparelho: o celular e o PC podem ter temas diferentes." />

      <span className="label">Tema</span>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
        {MODES.map(({ value, label, icon: Icon }) => {
          const isActive = mode === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={label}
              onClick={() => setThemePrefs({ mode: value })}
              className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-sm font-semibold transition ${
                isActive ? 'border-accent bg-soft' : 'border-line hover:bg-soft'
              }`}
            >
              <ThemePreview mode={value} />
              <span className="flex items-center gap-1.5">
                <Icon size={15} /> {label}
              </span>
            </button>
          );
        })}
      </div>
      {mode === 'auto' && <p className="mt-2 text-xs text-muted">Segue o claro/escuro do sistema do aparelho.</p>}

      <span className="label mt-6">Cor de destaque</span>
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Cor de destaque">
        {ACCENTS.map((a) => {
          const isActive = accent === a.value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={a.label}
              title={a.label}
              onClick={() => setThemePrefs({ accent: a.value })}
              className="flex flex-col items-center gap-1.5 text-xs font-medium text-neutral-600"
            >
              <span
                className={`grid size-11 place-items-center rounded-full border border-line text-white transition ${isActive ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'hover:scale-105'}`}
                style={{ background: a.swatch }}
              >
                {isActive && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={springs.bouncy}>
                    <Check size={18} strokeWidth={3} />
                  </motion.span>
                )}
              </span>
              {a.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl bg-soft p-4">
        <p className="label">Prévia</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-dark">Botão principal</button>
          <button type="button" className="btn-outline">Secundário</button>
          <span className="pill">Selo</span>
        </div>
      </div>
    </section>
  );
}

/** Miniatura de uma tela no tema (claro, escuro ou metade de cada no automático). */
function ThemePreview({ mode }: { mode: ThemeMode }) {
  const light = (
    <div className="flex h-full flex-col gap-1 bg-[#f2f2f2] p-1.5">
      <div className="h-1.5 w-2/3 rounded-full bg-[#d4d4d4]" />
      <div className="flex-1 rounded-md bg-white" />
    </div>
  );
  const dark = (
    <div className="flex h-full flex-col gap-1 bg-[#0d0d0f] p-1.5">
      <div className="h-1.5 w-2/3 rounded-full bg-[#3d3d45]" />
      <div className="flex-1 rounded-md bg-[#1b1b1f]" />
    </div>
  );
  return (
    <div className="h-14 w-full overflow-hidden rounded-xl border border-line">
      {mode === 'light' && light}
      {mode === 'dark' && dark}
      {mode === 'auto' && (
        <div className="grid h-full grid-cols-2">
          {light}
          {dark}
        </div>
      )}
    </div>
  );
}

function MoveDateCard() {
  const { data, error: loadError } = useLoad(() => api.settings(), []);
  const [date, setDate] = useState('');
  const [error, setError] = useState<string>();
  const [savedAt, setSavedAt] = useState<string>();

  useEffect(() => {
    if (data) setDate(data.move_date ?? '');
  }, [data]);

  const save = async (value: string | null) => {
    setError(undefined);
    try {
      const saved = await api.updateSettings({ move_date: value });
      setDate(saved.move_date ?? '');
      setSavedAt(saved.move_date ? 'Data salva' : 'Data removida');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    }
  };

  const days = date ? daysUntil(date) : null;

  return (
    <section className="card p-5 md:p-6">
      <SectionTitle icon={CalendarDays} title="Dia da mudança" text="Aparece no Painel com a contagem e quanto já está embalado." />
      <ErrorBox message={loadError ?? error} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="label">Data</span>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="button" className="btn-dark py-3" disabled={!date || date === data?.move_date} onClick={() => save(date)}>
          Salvar
        </button>
        {data?.move_date && (
          <button type="button" className="btn-ghost py-3" onClick={() => save(null)}>
            Limpar
          </button>
        )}
      </div>
      {date && days !== null && (
        <p className="mt-3 text-sm">
          <strong>{countdownLabel(days)}</strong> <span className="text-muted">· {formatMoveDate(date)}</span>
        </p>
      )}
      {savedAt && <p className="mt-1 text-xs text-muted">{savedAt}.</p>}
    </section>
  );
}

const formatSize = (bytes: number): string =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function BackupsCard() {
  const { data, error: loadError } = useLoad(() => api.backups(), []);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (data) setBackups(data);
  }, [data]);

  const runNow = async () => {
    setIsRunning(true);
    setError(undefined);
    try {
      setBackups((await api.runBackup()).backups);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao fazer o backup');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <section className="card p-5 md:p-6">
      <SectionTitle
        icon={DatabaseBackup}
        title="Cópias de segurança"
        text="O banco é copiado sozinho todo dia (guarda os últimos 7). As fotos ficam na pasta data/uploads do PC."
      />
      <ErrorBox message={loadError ?? error} />
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className="btn-dark" onClick={runNow} disabled={isRunning}>
          {isRunning ? 'Copiando…' : 'Fazer backup agora'}
        </button>
        <a href="/api/export/backup.zip" className="btn-outline">
          <Download size={15} /> Baixar tudo com fotos (.zip)
        </a>
      </div>
      {backups.length ? (
        <ul className="flex flex-col divide-y divide-line">
          {backups.map((b) => (
            <li key={b.name} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{new Date(b.created_at).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                <p className="text-xs text-muted">{formatSize(b.size)}</p>
              </div>
              <a href={`/api/backups/${b.name}`} className="btn-ghost px-3" aria-label={`Baixar backup de ${b.name}`}>
                <Download size={16} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nenhuma cópia ainda: a primeira é feita quando o app liga.</p>
      )}
    </section>
  );
}
