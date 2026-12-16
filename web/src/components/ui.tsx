import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { springs } from '../motion/tokens';
import { ImageOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { photoUrl } from '../api';

/** Carrega dados assíncronos e expõe reload. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]): {
  data: T | undefined;
  error: string | undefined;
  reload: () => void;
} {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);
  useEffect(() => {
    let alive = true;
    load()
      .then((d) => alive && (setData(d), setError(undefined)))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Erro ao carregar'));
    return () => {
      alive = false;
    };
  }, [load, tick]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}

type StatCardProps = {
  icon: LucideIcon;
  value: ReactNode;
  label: string;
  isHighlighted?: boolean;
  onClick?: () => void;
};

export function StatCard({ icon: Icon, value, label, isHighlighted, onClick }: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card card-hover flex w-full min-w-[132px] flex-1 flex-col items-center gap-2 px-3 py-5 text-center"
    >
      <span
        className={`grid size-10 place-items-center rounded-full ${isHighlighted ? 'bg-accent text-on-accent' : 'bg-soft text-neutral-700'}`}
      >
        <Icon size={18} strokeWidth={2} />
      </span>
      <span className="text-[22px] leading-tight font-bold tracking-tight">{value}</span>
      <span className="text-xs leading-snug text-muted">{label}</span>
    </button>
  );
}

export function Pill({ children, tone = 'soft' }: { children: ReactNode; tone?: 'soft' | 'dark' | 'outline' }) {
  const toneClass =
    tone === 'dark' ? 'bg-accent text-on-accent' : tone === 'outline' ? 'bg-surface border border-neutral-300 text-neutral-700' : '';
  return <span className={`pill ${toneClass}`}>{children}</span>;
}

export function Thumb({ file, size = 44, rounded = 'rounded-xl' }: { file: string | null | undefined; size?: number; rounded?: string }) {
  const src = photoUrl(file);
  return src ? (
    <img src={src} alt="" loading="lazy" className={`${rounded} shrink-0 bg-soft object-cover`} style={{ width: size, height: size }} />
  ) : (
    <span className={`${rounded} grid shrink-0 place-items-center bg-soft text-neutral-400`} style={{ width: size, height: size }}>
      <ImageOff size={size * 0.4} />
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const pillId = useId();
  return (
    <div className="flex gap-1 overflow-x-auto rounded-full bg-soft p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`relative rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
            value === o.value ? 'text-on-accent' : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          {value === o.value && <motion.span layoutId={pillId} className="absolute inset-0 rounded-full bg-accent" transition={springs.snappy} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-soft text-neutral-500">
        <Icon size={24} />
      </span>
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div>;
}

/** Linhas cinzas pulsando enquanto a lista carrega (mantém o lugar e evita pulo de layout). */
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="flex flex-col gap-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-2xl p-2.5">
          <span className="skeleton size-12 shrink-0 rounded-2xl" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="skeleton h-3.5 w-2/5 rounded-full" />
            <span className="skeleton h-3 w-1/4 rounded-full" />
          </span>
        </li>
      ))}
    </ul>
  );
}
