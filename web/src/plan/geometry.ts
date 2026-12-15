/**
 * Geometria da planta. Tudo em metros, vista de cima: x para a direita, y para baixo.
 * Na vista 3D, x continua x e y vira z.
 */

export type Rotation = 0 | 90 | 180 | 270;

export interface Rect {
  x: number; // canto superior esquerdo
  y: number;
  w: number;
  d: number;
}

export interface PlanRoom {
  id: number;
  name: string;
  plan_x: number | null;
  plan_y: number | null;
  plan_w: number | null;
  plan_d: number | null;
}

export interface PlanFurniture {
  id: number;
  name: string;
  width_cm: number | null;
  depth_cm: number | null;
  height_cm: number | null;
  plan_x: number | null; // centro
  plan_y: number | null;
  plan_rot: number | null;
  dest_room: string | null;
}

export const DEFAULT_FURNITURE_CM = { w: 60, d: 60, h: 75 };
export const DEFAULT_ROOM = { w: 4, d: 3 };
export const WALL_HEIGHT = 2.6;

/** Arredonda para a grade (padrão 10 cm). */
export const snap = (v: number, step = 0.1): number => Math.round(v / step) * step;

/** Arredonda para evitar 2.3000000000000003 ao salvar. */
export const round2 = (v: number): number => Math.round(v * 100) / 100;

export const isPlacedRoom = (r: PlanRoom): r is PlanRoom & { plan_x: number; plan_y: number; plan_w: number; plan_d: number } =>
  r.plan_x != null && r.plan_y != null && r.plan_w != null && r.plan_d != null;

export const isPlacedFurniture = (f: PlanFurniture): f is PlanFurniture & { plan_x: number; plan_y: number } =>
  f.plan_x != null && f.plan_y != null;

export function roomRect(r: PlanRoom): Rect | null {
  return isPlacedRoom(r) ? { x: r.plan_x, y: r.plan_y, w: r.plan_w, d: r.plan_d } : null;
}

/** Medidas do móvel em metros (usa um padrão quando não informadas). */
export function furnitureSize(f: Pick<PlanFurniture, 'width_cm' | 'depth_cm' | 'height_cm'>): { w: number; d: number; h: number } {
  return {
    w: (f.width_cm ?? DEFAULT_FURNITURE_CM.w) / 100,
    d: (f.depth_cm ?? DEFAULT_FURNITURE_CM.d) / 100,
    h: (f.height_cm ?? DEFAULT_FURNITURE_CM.h) / 100,
  };
}

export const normalizeRotation = (deg: number | null | undefined): Rotation => ((((Math.round((deg ?? 0) / 90) * 90) % 360) + 360) % 360) as Rotation;

/** Ocupação no chão já considerando a rotação. */
export function footprint(f: PlanFurniture): { w: number; d: number } {
  const { w, d } = furnitureSize(f);
  const rot = normalizeRotation(f.plan_rot);
  return rot === 90 || rot === 270 ? { w: d, d: w } : { w, d };
}

export function furnitureRect(f: PlanFurniture): Rect | null {
  if (!isPlacedFurniture(f)) return null;
  const { w, d } = footprint(f);
  return { x: f.plan_x - w / 2, y: f.plan_y - d / 2, w, d };
}

export const contains = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.d;

/** Cômodo (já na planta) que contém o ponto. */
export function roomAt(rooms: PlanRoom[], x: number, y: number): PlanRoom | undefined {
  return rooms.find((r) => {
    const rect = roomRect(r);
    return rect ? contains(rect, x, y) : false;
  });
}

/** Retângulo que envolve tudo o que está na planta (ou uma área padrão vazia). */
export function bounds(rects: Rect[], pad = 0): Rect {
  if (!rects.length) return { x: -pad, y: -pad, w: 10 + 2 * pad, d: 8 + 2 * pad };
  const minX = Math.min(...rects.map((r) => r.x));
  const minY = Math.min(...rects.map((r) => r.y));
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const maxY = Math.max(...rects.map((r) => r.y + r.d));
  return { x: minX - pad, y: minY - pad, w: maxX - minX + 2 * pad, d: maxY - minY + 2 * pad };
}

/** Onde colocar um cômodo novo: à direita do que já existe, alinhado em cima. */
export function freeSpot(rooms: PlanRoom[], size = DEFAULT_ROOM): Rect {
  const rects = rooms.map(roomRect).filter((r): r is Rect => !!r);
  if (!rects.length) return { x: 0, y: 0, ...size };
  const b = bounds(rects);
  return { x: round2(b.x + b.w), y: round2(b.y), ...size };
}

/** Posição inicial de um móvel: centro do cômodo de destino, ou centro da planta. */
export function initialFurniturePosition(f: PlanFurniture, rooms: PlanRoom[]): { x: number; y: number } {
  const dest = rooms.find((r) => r.name === f.dest_room);
  const rect = dest ? roomRect(dest) : null;
  const area = rect ?? bounds(rooms.map(roomRect).filter((r): r is Rect => !!r));
  return { x: round2(snap(area.x + area.w / 2)), y: round2(snap(area.y + area.d / 2)) };
}

/** As 4 paredes de um cômodo como blocos finos (para o 3D), por fora do piso. */
export function walls(rect: Rect, thickness = 0.08): Rect[] {
  const t = thickness;
  return [
    { x: rect.x - t, y: rect.y - t, w: rect.w + 2 * t, d: t }, // cima
    { x: rect.x - t, y: rect.y + rect.d, w: rect.w + 2 * t, d: t }, // baixo
    { x: rect.x - t, y: rect.y, w: t, d: rect.d }, // esquerda
    { x: rect.x + rect.w, y: rect.y, w: t, d: rect.d }, // direita
  ];
}

/** "4,0 × 3,2 m" */
export const formatSize = (w: number, d: number): string =>
  `${w.toFixed(1).replace('.', ',')} × ${d.toFixed(1).replace('.', ',')} m`;
