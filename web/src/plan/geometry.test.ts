import { describe, expect, it } from 'vitest';
import {
  bounds,
  footprint,
  formatSize,
  freeSpot,
  furnitureRect,
  initialFurniturePosition,
  normalizeRotation,
  roomAt,
  snap,
  walls,
  type PlanFurniture,
  type PlanRoom,
} from './geometry';

const room = (id: number, name: string, x: number | null, y = 0, w = 4, d = 3): PlanRoom => ({
  id,
  name,
  plan_x: x,
  plan_y: x == null ? null : y,
  plan_w: x == null ? null : w,
  plan_d: x == null ? null : d,
});

const sofa: PlanFurniture = {
  id: 1,
  name: 'Sofá',
  width_cm: 200,
  depth_cm: 90,
  height_cm: 80,
  plan_x: 2,
  plan_y: 1.5,
  plan_rot: 0,
  dest_room: 'Sala',
};

describe('geometria da planta', () => {
  it('arredonda para a grade de 10 cm', () => {
    expect(snap(1.234)).toBeCloseTo(1.2);
    expect(snap(1.26)).toBeCloseTo(1.3);
  });

  it('normaliza rotação em múltiplos de 90', () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(null)).toBe(0);
  });

  it('gira a ocupação do móvel no chão', () => {
    expect(footprint(sofa)).toEqual({ w: 2, d: 0.9 });
    expect(footprint({ ...sofa, plan_rot: 90 })).toEqual({ w: 0.9, d: 2 });
    expect(furnitureRect(sofa)).toEqual({ x: 1, y: 1.05, w: 2, d: 0.9 });
    expect(furnitureRect({ ...sofa, plan_x: null })).toBeNull();
  });

  it('usa medidas padrão quando o móvel não tem', () => {
    expect(footprint({ ...sofa, width_cm: null, depth_cm: null })).toEqual({ w: 0.6, d: 0.6 });
  });

  it('acha o cômodo que contém um ponto', () => {
    const rooms = [room(1, 'Sala', 0), room(2, 'Cozinha', 4)];
    expect(roomAt(rooms, 5, 1)?.name).toBe('Cozinha');
    expect(roomAt(rooms, 20, 1)).toBeUndefined();
  });

  it('coloca cômodo novo à direita dos existentes', () => {
    expect(freeSpot([])).toEqual({ x: 0, y: 0, w: 4, d: 3 });
    expect(freeSpot([room(1, 'Sala', 0), room(2, 'Fora', null)])).toEqual({ x: 4, y: 0, w: 4, d: 3 });
  });

  it('posiciona o móvel no centro do cômodo de destino', () => {
    const rooms = [room(1, 'Quarto', 0), room(2, 'Sala', 4, 1, 5, 4)];
    expect(initialFurniturePosition(sofa, rooms)).toEqual({ x: 6.5, y: 3 });
  });

  it('calcula limites e paredes', () => {
    expect(bounds([{ x: 0, y: 0, w: 4, d: 3 }, { x: 4, y: 1, w: 2, d: 3 }], 1)).toEqual({ x: -1, y: -1, w: 8, d: 6 });
    const w = walls({ x: 0, y: 0, w: 4, d: 3 }, 0.1);
    expect(w).toHaveLength(4);
    expect(w[0]).toEqual({ x: -0.1, y: -0.1, w: 4.2, d: 0.1 });
  });

  it('formata medidas em português', () => {
    expect(formatSize(4, 3.25)).toBe('4,0 × 3,3 m');
  });
});
