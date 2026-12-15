export type Destination = 'mudanca' | 'venda' | 'indefinido';
export type MoveStatus = 'a_embalar' | 'embalado' | 'transportado' | 'desembalado';
export type SaleStatus = 'a_venda' | 'reservado' | 'vendido';

export interface Photo {
  id: number;
  item_id: number;
  file: string;
  thumb: string;
  position: number;
}

export interface Item {
  id: number;
  name: string;
  description: string;
  category: string;
  destination: Destination;
  origin_room: string | null;
  dest_room: string | null;
  box_id: number | null;
  box_number: number | null;
  move_status: MoveStatus;
  price_asked: number | null;
  sale_status: SaleStatus;
  price_sold: number | null;
  buyer_name: string | null;
  buyer_contact: string | null;
  sold_at: string | null;
  created_at: string;
  updated_at: string;
  width_cm: number | null;
  depth_cm: number | null;
  height_cm: number | null;
  plan_x: number | null;
  plan_y: number | null;
  plan_rot: number | null;
  cover_thumb: string | null;
  photo_count: number;
  photos?: Photo[];
}

export interface Box {
  id: number;
  number: number;
  label: string;
  dest_room: string | null;
  status: MoveStatus;
  item_count: number;
  thumbs: string[];
}

export interface Room {
  id: number;
  name: string;
  item_count: number;
  plan_x: number | null;
  plan_y: number | null;
  plan_w: number | null;
  plan_d: number | null;
}

export interface Summary {
  total_items: number;
  undecided: number;
  move: { total: number; boxes: number; by_status: Partial<Record<MoveStatus, number>> };
  sale: {
    total: number;
    by_status: Partial<Record<SaleStatus, number>>;
    expected_cents: number;
    sold_cents: number;
    reserved_cents: number;
    remaining_cents: number;
  };
  by_room: { room: string; mudanca: number; venda: number }[];
}

export interface PriceSuggestionResult {
  query: string;
  available: boolean;
  reason?: 'sem_credenciais' | 'sem_resultados' | 'erro';
  message?: string;
  count?: number;
  used_only?: boolean;
  min_cents?: number;
  median_cents?: number;
  max_cents?: number;
  suggested_cents?: number;
  quick_cents?: number;
  samples?: { title: string; price_cents: number; url: string; thumbnail: string | null }[];
  links: { mercadolivre: string; enjoei: string };
}

export type ItemInput = Partial<Omit<Item, 'id' | 'photos' | 'cover_thumb' | 'photo_count' | 'box_number' | 'created_at' | 'updated_at' | 'sold_at'>>;

export interface Settings {
  move_date: string | null;
}

export interface BackupInfo {
  name: string;
  size: number;
  created_at: string;
}

/** Campos que dá para mudar em vários itens de uma vez. */
export type BulkPatch = Partial<Pick<Item, 'destination' | 'origin_room' | 'dest_room' | 'box_id' | 'move_status' | 'sale_status'>>;

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Erro ${res.status}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  items: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter((e): e is [string, string | number] => e[1] !== undefined && e[1] !== '').map(([k, v]) => [k, String(v)]),
    );
    return call<Item[]>(`/api/items?${qs}`);
  },
  item: (id: number) => call<Item>(`/api/items/${id}`),
  createItem: (data: ItemInput) => call<Item>('/api/items', json('POST', data)),
  updateItem: (id: number, data: ItemInput) => call<Item>(`/api/items/${id}`, json('PATCH', data)),
  deleteItem: (id: number) => call<void>(`/api/items/${id}`, { method: 'DELETE' }),
  uploadPhotos: (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('photos', f));
    return call<Item>(`/api/items/${id}/photos`, { method: 'POST', body: form });
  },
  orderPhotos: (id: number, ids: number[]) => call<Item>(`/api/items/${id}/photos/order`, json('PUT', { ids })),
  deletePhoto: (id: number, photoId: number) => call<Item>(`/api/items/${id}/photos/${photoId}`, { method: 'DELETE' }),
  boxes: () => call<Box[]>('/api/boxes'),
  box: (id: number) => call<Box>(`/api/boxes/${id}`),
  info: () => call<{ publicUrl: string }>('/api/info'),
  createBox: (data: Partial<Box>) => call<Box>('/api/boxes', json('POST', data)),
  updateBox: (id: number, data: Partial<Box>) => call<Box>(`/api/boxes/${id}`, json('PATCH', data)),
  deleteBox: (id: number) => call<void>(`/api/boxes/${id}`, { method: 'DELETE' }),
  rooms: () => call<Room[]>('/api/rooms'),
  createRoom: (name: string) => call<Room>('/api/rooms', json('POST', { name })),
  updateRoom: (id: number, name: string) => call<Room>(`/api/rooms/${id}`, json('PATCH', { name })),
  setRoomPlan: (id: number, plan: { x: number; y: number; w: number; d: number }) => call<Room>(`/api/rooms/${id}/plan`, json('PUT', plan)),
  removeRoomFromPlan: (id: number) => call<Room>(`/api/rooms/${id}/plan`, { method: 'DELETE' }),
  deleteRoom: (id: number) => call<void>(`/api/rooms/${id}`, { method: 'DELETE' }),
  summary: () => call<Summary>('/api/summary'),
  settings: () => call<Settings>('/api/settings'),
  updateSettings: (patch: Partial<Settings>) => call<Settings>('/api/settings', json('PATCH', patch)),
  backups: () => call<BackupInfo[]>('/api/backups'),
  runBackup: () => call<{ name: string; backups: BackupInfo[] }>('/api/backups', json('POST', {})),
  bulkUpdateItems: (ids: number[], patch: BulkPatch) => call<{ updated: number }>('/api/items/bulk', json('POST', { ids, patch })),
  bulkDeleteItems: (ids: number[]) => call<{ deleted: number }>('/api/items/bulk-delete', json('POST', { ids })),
  priceSuggestion: (q: string) => call<PriceSuggestionResult>(`/api/price-suggestion?q=${encodeURIComponent(q)}`),
};

export const photoUrl = (file: string | null | undefined): string | undefined => (file ? `/uploads/${file}` : undefined);
