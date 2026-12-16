import { describe, expect, it } from 'vitest';
import { clampPan, MAX_SCALE, swipeResult, wrapIndex, zoomAround } from './gestures';

describe('wrapIndex', () => {
  it('dá a volta nas duas pontas', () => {
    expect(wrapIndex(3, 3)).toBe(0);
    expect(wrapIndex(-1, 3)).toBe(2);
    expect(wrapIndex(0, 0)).toBe(0);
  });
});

describe('zoomAround', () => {
  it('mantém parado o ponto sob o dedo', () => {
    const view = zoomAround({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 50 });
    // ponto da foto que estava em (100,50) continua em (100,50)
    expect(view).toEqual({ scale: 2, x: -100, y: -50 });
  });

  it('não passa do zoom máximo', () => {
    expect(zoomAround({ scale: 3, x: 0, y: 0 }, 10, { x: 0, y: 0 }).scale).toBe(MAX_SCALE);
  });
});

describe('clampPan', () => {
  it('sem zoom a foto fica centralizada', () => {
    expect(clampPan({ scale: 1, x: 80, y: -40 }, { width: 400, height: 300 }, { width: 400, height: 800 })).toEqual({ scale: 1, x: 0, y: 0 });
  });

  it('com zoom deixa arrastar só até a borda', () => {
    const view = clampPan({ scale: 2, x: 999, y: 999 }, { width: 400, height: 300 }, { width: 400, height: 800 });
    expect(view.x).toBe(200);
    expect(view.y).toBe(0); // 600 de altura ainda cabe nos 800
  });
});

describe('swipeResult', () => {
  it('arrasto longo para a esquerda vai para a próxima', () => {
    expect(swipeResult({ x: -150, y: 10 }, { x: 0, y: 0 }, 400, true)).toBe('next');
  });

  it('arrasto curto mas rápido também troca', () => {
    expect(swipeResult({ x: 30, y: 0 }, { x: 0.9, y: 0 }, 400, true)).toBe('prev');
  });

  it('arrasto curto e lento volta para o lugar', () => {
    expect(swipeResult({ x: 30, y: 0 }, { x: 0.1, y: 0 }, 400, true)).toBe('stay');
  });

  it('com uma foto só não troca', () => {
    expect(swipeResult({ x: -300, y: 0 }, { x: 0, y: 0 }, 400, false)).toBe('stay');
  });

  it('arrastar para baixo fecha', () => {
    expect(swipeResult({ x: 10, y: 200 }, { x: 0, y: 0 }, 400, true)).toBe('close');
  });

  it('arrastar para cima não fecha', () => {
    expect(swipeResult({ x: 0, y: -200 }, { x: 0, y: 0 }, 400, true)).toBe('stay');
  });
});
