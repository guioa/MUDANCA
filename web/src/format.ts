import type { Destination, MoveStatus, SaleStatus } from './api';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const money = (cents: number | null | undefined): string => (cents == null ? '—' : brl.format(cents / 100));

/** "1.234,50" / "1234.5" / "1234" → centavos */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[^\d,.-]/g, '');
  if (!clean) return null;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export const centsToInput = (cents: number | null | undefined): string =>
  cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',');

export const shortDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const DESTINATION_LABEL: Record<Destination, string> = {
  mudanca: 'Mudança',
  venda: 'Venda',
  indefinido: 'A decidir',
};

export const MOVE_STATUS_LABEL: Record<MoveStatus, string> = {
  a_embalar: 'A embalar',
  embalado: 'Embalado',
  transportado: 'Transportado',
  desembalado: 'Desembalado',
};

export const SALE_STATUS_LABEL: Record<SaleStatus, string> = {
  a_venda: 'À venda',
  reservado: 'Reservado',
  vendido: 'Vendido',
};

export const MOVE_STATUSES = Object.keys(MOVE_STATUS_LABEL) as MoveStatus[];
export const SALE_STATUSES = Object.keys(SALE_STATUS_LABEL) as SaleStatus[];
