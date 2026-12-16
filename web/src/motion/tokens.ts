/**
 * Valores de animação do app (skill motion-foundations).
 * Componentes não usam números soltos: sempre estes tokens.
 */
import type { Transition } from 'motion/react';

export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.35,
    slow: 0.6,
    crawl: 1.0,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as const,
    sharp: [0.4, 0, 0.2, 1] as const,
  },
  distance: { xs: 4, sm: 8, md: 16, lg: 24, xl: 48 },
  scale: { subtle: 0.98, press: 0.95, pop: 1.04 },
  /** Intervalo entre itens que entram em sequência (regra: 0,05–0,10 s). */
  stagger: 0.05,
  /** A partir deste item a lista aparece junta (listas longas não ficam esperando). */
  staggerCap: 10,
};

export const springs = {
  snappy: { type: 'spring', stiffness: 300, damping: 30 },
  gentle: { type: 'spring', stiffness: 120, damping: 14 },
  bouncy: { type: 'spring', stiffness: 400, damping: 10 },
  instant: { type: 'spring', stiffness: 600, damping: 35 },
  release: { type: 'spring', stiffness: 200, damping: 20, restDelta: 0.001 },
} satisfies Record<string, Transition>;

/** Atraso de entrada do item `index` de uma lista. */
export const staggerDelay = (index: number): number => Math.min(index, motionTokens.staggerCap) * motionTokens.stagger;
