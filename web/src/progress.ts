/** Contagem para o dia da mudança e andamento da embalagem (funções puras, testadas). */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Dias entre hoje e a data (AAAA-MM-DD), contando dias de calendário no fuso local. */
export function daysUntil(isoDate: string, today: Date = new Date()): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - start.getTime()) / DAY_MS);
}

export function countdownLabel(days: number): string {
  if (days > 1) return `Faltam ${days} dias`;
  if (days === 1) return 'É amanhã!';
  if (days === 0) return 'É hoje!';
  return days === -1 ? 'Foi ontem' : `Foi há ${-days} dias`;
}

export interface PackProgress {
  total: number;
  packed: number; // embalado, transportado ou desembalado
  moved: number; // transportado ou desembalado
  percent: number; // 0–100, arredondado
}

/** Quanto da mudança já está embalado, a partir da contagem por status. */
export function packProgress(byStatus: Partial<Record<string, number>>): PackProgress {
  const n = (k: string): number => byStatus[k] ?? 0;
  const total = n('a_embalar') + n('embalado') + n('transportado') + n('desembalado');
  const packed = total - n('a_embalar');
  const moved = n('transportado') + n('desembalado');
  return { total, packed, moved, percent: total ? Math.round((packed / total) * 100) : 0 };
}

/** "15 de jan. de 2027" */
export function formatMoveDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', weekday: 'long' });
}
