/**
 * Contas puras da galeria (sem React): zoom ao redor de um ponto, limite do
 * arrasto da foto ampliada e decisão de fim do gesto (trocar foto, fechar ou voltar).
 */

export const MIN_SCALE = 1;
export const MAX_SCALE = 4;
/** Zoom do toque duplo / clique duplo. */
export const DOUBLE_TAP_SCALE = 2.5;
/** Dois toques valem como duplo se vierem em até este tempo (ms) e distância (px). */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_SLOP = 30;
/** Fração da largura que o dedo precisa andar para trocar de foto. */
export const SWIPE_DISTANCE_RATIO = 0.2;
/** Velocidade (px/ms) que troca de foto mesmo com arrasto curto. */
export const SWIPE_VELOCITY = 0.5;
/** Arrasto para baixo (px) que fecha a galeria. */
export const CLOSE_DISTANCE = 120;
/** Abaixo disto o movimento ainda é um toque, não arrasto (px). */
export const TAP_SLOP = 10;

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type View = { scale: number; x: number; y: number };

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Índice seguinte/anterior dando a volta no fim da lista. */
export const wrapIndex = (index: number, length: number): number => (length === 0 ? 0 : ((index % length) + length) % length);

/** Prende o deslocamento para a borda da foto ampliada não entrar na tela. */
export function clampPan(view: View, shown: Size, box: Size): View {
  const maxX = Math.max(0, (shown.width * view.scale - box.width) / 2);
  const maxY = Math.max(0, (shown.height * view.scale - box.height) / 2);
  // `+ 0` troca -0 por 0 (evita "-0" em comparações e no CSS)
  return { scale: view.scale, x: clamp(view.x, -maxX, maxX) + 0, y: clamp(view.y, -maxY, maxY) + 0 };
}

/**
 * Novo zoom mantendo parado o ponto `focus` (medido a partir do centro da área):
 * o que estava sob o dedo continua sob o dedo.
 */
export function zoomAround(view: View, nextScale: number, focus: Point): View {
  const scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
  const ratio = scale / view.scale;
  return { scale, x: focus.x - (focus.x - view.x) * ratio, y: focus.y - (focus.y - view.y) * ratio };
}

export type SwipeResult = 'next' | 'prev' | 'close' | 'stay';

/** O que fazer ao soltar o dedo com a foto sem zoom. */
export function swipeResult(delta: Point, velocity: Point, width: number, canSwipe: boolean): SwipeResult {
  const isHorizontal = Math.abs(delta.x) > Math.abs(delta.y);
  if (isHorizontal && canSwipe) {
    const isFar = Math.abs(delta.x) > width * SWIPE_DISTANCE_RATIO;
    const isFast = Math.abs(velocity.x) > SWIPE_VELOCITY && Math.abs(delta.x) > TAP_SLOP;
    if (isFar || isFast) return delta.x < 0 ? 'next' : 'prev';
    return 'stay';
  }
  if (!isHorizontal && (delta.y > CLOSE_DISTANCE || (velocity.y > SWIPE_VELOCITY && delta.y > TAP_SLOP * 3))) return 'close';
  return 'stay';
}
