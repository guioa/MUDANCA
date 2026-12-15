import { useEffect, useState, useSyncExternalStore } from 'react';

/** Aparência escolhida em cada aparelho (fica no navegador, não no servidor). */
export type ThemeMode = 'light' | 'dark' | 'auto';
export type Accent = 'grafite' | 'azul' | 'verde' | 'roxo' | 'laranja' | 'rosa' | 'terracota';
export interface ThemePrefs {
  mode: ThemeMode;
  accent: Accent;
}

export const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'grafite', label: 'Grafite', swatch: '#111111' },
  { value: 'azul', label: 'Azul', swatch: '#2563eb' },
  { value: 'verde', label: 'Verde', swatch: '#047857' },
  { value: 'roxo', label: 'Roxo', swatch: '#7c3aed' },
  { value: 'laranja', label: 'Laranja', swatch: '#c2410c' },
  { value: 'rosa', label: 'Rosa', swatch: '#be185d' },
  { value: 'terracota', label: 'Terracota', swatch: '#9a4a32' },
];

const STORAGE_KEY = 'mudanca-tema';
const DEFAULT_PREFS: ThemePrefs = { mode: 'light', accent: 'grafite' };
const darkQuery = (): MediaQueryList | null => (typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null);

function readPrefs(): ThemePrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<ThemePrefs> | null;
    const mode = saved?.mode && ['light', 'dark', 'auto'].includes(saved.mode) ? saved.mode : DEFAULT_PREFS.mode;
    const accent = ACCENTS.some((a) => a.value === saved?.accent) ? (saved!.accent as Accent) : DEFAULT_PREFS.accent;
    return { mode, accent };
  } catch {
    return DEFAULT_PREFS;
  }
}

let prefs = readPrefs();
let version = 0; // muda a cada aplicação (inclui troca automática claro/escuro do sistema)
const listeners = new Set<() => void>();

export const isDarkMode = (mode: ThemeMode): boolean => mode === 'dark' || (mode === 'auto' && !!darkQuery()?.matches);

/** Aplica o tema no <html> (o CSS troca as cores pelos atributos data-theme / data-accent). */
export function applyTheme(p: ThemePrefs = prefs): void {
  const root = document.documentElement;
  const isDark = isDarkMode(p.mode);
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.dataset.accent = p.accent;
  // cor da barra do navegador / status bar do iPhone
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0d0d0f' : '#f2f2f2');
  version += 1;
  listeners.forEach((l) => l());
}

export function setThemePrefs(patch: Partial<ThemePrefs>): void {
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // modo privado do Safari pode recusar: o tema vale só até fechar
  }
  applyTheme(prefs);
}

/** Liga o tema ao abrir o app e acompanha o claro/escuro do sistema no modo automático. */
export function initTheme(): void {
  applyTheme(prefs);
  darkQuery()?.addEventListener('change', () => prefs.mode === 'auto' && applyTheme(prefs));
}

const subscribe = (cb: () => void): (() => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useThemePrefs(): ThemePrefs {
  return useSyncExternalStore(subscribe, () => prefs);
}

export interface ThemeColors {
  accent: string;
  onAccent: string;
  surface: string;
  soft: string;
  line: string;
  muted: string;
  text: string;
  subtle: string; // neutral-300 (barras secundárias, bordas)
  canvas: string;
  isDark: boolean;
}

function readColors(): ThemeColors {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string): string => css.getPropertyValue(name).trim();
  return {
    accent: v('--color-accent'),
    onAccent: v('--color-on-accent'),
    surface: v('--color-surface'),
    soft: v('--color-soft'),
    line: v('--color-line'),
    muted: v('--color-muted'),
    text: v('--color-neutral-900'),
    subtle: v('--color-neutral-300'),
    canvas: v('--color-canvas'),
    isDark: document.documentElement.dataset.theme === 'dark',
  };
}

/** Cores atuais do tema em hex/oklch, para gráficos, SVG e 3D (que não leem classes CSS). */
export function useThemeColors(): ThemeColors {
  const applied = useSyncExternalStore(subscribe, () => version);
  const [colors, setColors] = useState(readColors);
  useEffect(() => setColors(readColors()), [applied]);
  return colors;
}
