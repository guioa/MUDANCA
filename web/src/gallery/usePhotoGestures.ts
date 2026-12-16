import { useLayoutEffect, useRef, type PointerEvent, type RefObject, type WheelEvent } from 'react';
import { flushSync } from 'react-dom';
import { animate, useMotionValue, type Transition } from 'motion/react';
import { springs } from '../motion/tokens';
import {
  clampPan,
  distance,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_SCALE,
  DOUBLE_TAP_SLOP,
  midpoint,
  swipeResult,
  TAP_SLOP,
  zoomAround,
  type Point,
  type View,
} from './gestures';

/** Espaço entre uma foto e a seguinte na faixa (px). */
export const SLIDE_GAP = 24;
/** Quanto a roda do mouse amplia por unidade de rolagem. */
const WHEEL_ZOOM_SPEED = 0.002;
/** Resistência ao arrastar quando não há outra foto (ou para cima). */
const EDGE_RESISTANCE = 0.3;
/** Toque mais longo que isto não conta como toque (ms). */
const TAP_MS = 250;
/** Abaixo deste zoom a foto volta ao tamanho normal ao soltar. */
const SNAP_BACK_SCALE = 1.05;
const RESET_VIEW: View = { scale: 1, x: 0, y: 0 };
/** Folga para o fim da mola (1,0001 ainda conta como sem zoom). */
const ZOOM_EPSILON = 0.01;
const isZoomed = (scale: number): boolean => scale > 1 + ZOOM_EPSILON;

type Drag = {
  kind: 'drag';
  start: Point;
  startTime: number;
  startView: View;
  last: Point;
  lastTime: number;
  velocity: Point;
  axis?: 'x' | 'y';
};
type Pinch = { kind: 'pinch'; startDist: number; startMid: Point; startView: View };
type Gesture = { kind: 'idle' } | Drag | Pinch;

type Options = {
  index: number;
  count: number;
  areaRef: RefObject<HTMLDivElement | null>;
  imgRef: RefObject<HTMLImageElement | null>;
  isReducedMotion: boolean;
  onStep: (direction: 1 | -1) => void;
  onClose: () => void;
};

const pointOf = (e: { clientX: number; clientY: number }): Point => ({ x: e.clientX, y: e.clientY });

/**
 * Gestos da galeria: deslizar para os lados troca de foto, pinça e roda do mouse
 * ampliam, toque/clique duplo alterna o zoom, arrastar para baixo fecha.
 */
export function usePhotoGestures({ index, count, areaRef, imgRef, isReducedMotion, onStep, onClose }: Options) {
  const slide = useMotionValue(0);
  const dragY = useMotionValue(0);
  const scale = useMotionValue(1);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>({ kind: 'idle' });
  const lastTap = useRef<{ time: number; point: Point } | null>(null);

  const transition: Transition = isReducedMotion ? { duration: 0 } : springs.snappy;

  // Foto nova começa sem zoom. (A faixa `slide` não entra aqui: `go` cuida dela.)
  useLayoutEffect(() => {
    [dragY, panX, panY].forEach((value) => value.jump(0));
    scale.jump(1);
  }, [index, dragY, scale, panX, panY]);

  const box = () => areaRef.current?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  const shown = () => ({ width: imgRef.current?.offsetWidth ?? 0, height: imgRef.current?.offsetHeight ?? 0 });
  const toLocal = (p: Point): Point => {
    const b = box();
    return { x: p.x - (b.left + b.width / 2), y: p.y - (b.top + b.height / 2) };
  };
  const currentView = (): View => ({ scale: scale.get(), x: panX.get(), y: panY.get() });
  const setView = (v: View) => {
    scale.set(v.scale);
    panX.set(v.x);
    panY.set(v.y);
  };
  const animateView = (v: View) => {
    animate(scale, v.scale, transition);
    animate(panX, v.x, transition);
    animate(panY, v.y, transition);
  };
  const settleView = () => {
    const v = currentView();
    animateView(v.scale < SNAP_BACK_SCALE ? RESET_VIEW : clampPan(v, shown(), box()));
  };
  const settleSlide = () => {
    animate(slide, 0, transition);
    animate(dragY, 0, transition);
  };

  /**
   * Troca já a foto e compensa a faixa pela largura de um slide, então anima até 0:
   * na tela a foto continua de onde o dedo largou e termina centralizada.
   * (Animar até ±largura e zerar depois falha: o motion grava o valor final por último.)
   */
  const go = (direction: 1 | -1) => {
    if (count < 2) return;
    const from = slide.get() + direction * (box().width + SLIDE_GAP);
    flushSync(() => onStep(direction));
    slide.jump(from);
    animate(slide, 0, transition);
  };

  const zoomTo = (target: number, focus: Point) => {
    const next = zoomAround(currentView(), target, focus);
    animateView(next.scale < SNAP_BACK_SCALE ? RESET_VIEW : clampPan(next, shown(), box()));
  };
  const zoomBy = (factor: number) => zoomTo(scale.get() * factor, { x: 0, y: 0 });

  const startDrag = (p: Point) => {
    const now = performance.now();
    gesture.current = { kind: 'drag', start: p, startTime: now, startView: currentView(), last: p, lastTime: now, velocity: { x: 0, y: 0 } };
  };
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    gesture.current = { kind: 'pinch', startDist: distance(a, b) || 1, startMid: toLocal(midpoint(a, b)), startView: currentView() };
  };

  const handleTap = (p: Point) => {
    const now = performance.now();
    const previous = lastTap.current;
    if (previous && now - previous.time < DOUBLE_TAP_MS && distance(p, previous.point) < DOUBLE_TAP_SLOP) {
      lastTap.current = null;
      zoomTo(isZoomed(scale.get()) ? 1 : DOUBLE_TAP_SCALE, toLocal(p));
      return;
    }
    lastTap.current = { time: now, point: p };
    // Toque no fundo escuro (fora da foto, sem zoom) fecha.
    const rect = imgRef.current?.getBoundingClientRect();
    const isOutside = rect && (p.x < rect.left || p.x > rect.right || p.y < rect.top || p.y > rect.bottom);
    if (isOutside && !isZoomed(scale.get())) onClose();
  };

  const moveDrag = (g: Drag, p: Point) => {
    const now = performance.now();
    const dt = now - g.lastTime;
    const velocity = dt > 0 ? { x: (p.x - g.last.x) / dt, y: (p.y - g.last.y) / dt } : g.velocity;
    const dx = p.x - g.start.x;
    const dy = p.y - g.start.y;
    const hasMoved = g.axis !== undefined || distance(p, g.start) > TAP_SLOP;
    const axis = g.axis ?? (hasMoved ? (Math.abs(dx) > Math.abs(dy) ? 'x' : 'y') : undefined);
    gesture.current = { ...g, last: p, lastTime: now, velocity, axis };

    if (isZoomed(g.startView.scale)) {
      setView(clampPan({ ...g.startView, x: g.startView.x + dx, y: g.startView.y + dy }, shown(), box()));
    } else if (axis === 'x') {
      slide.set(count > 1 ? dx : dx * EDGE_RESISTANCE);
    } else if (axis === 'y') {
      dragY.set(dy > 0 ? dy : dy * EDGE_RESISTANCE);
    }
  };

  const movePinch = (g: Pinch) => {
    const [a, b] = [...pointers.current.values()];
    const mid = toLocal(midpoint(a, b));
    const zoomed = zoomAround(g.startView, (g.startView.scale * distance(a, b)) / g.startDist, g.startMid);
    setView({ scale: zoomed.scale, x: zoomed.x + mid.x - g.startMid.x, y: zoomed.y + mid.y - g.startMid.y });
  };

  const endDrag = (g: Drag, p: Point) => {
    gesture.current = { kind: 'idle' };
    if (g.axis === undefined) {
      if (performance.now() - g.startTime < TAP_MS) handleTap(p);
      return;
    }
    if (isZoomed(g.startView.scale)) return settleView();
    const delta = g.axis === 'x' ? { x: p.x - g.start.x, y: 0 } : { x: 0, y: p.y - g.start.y };
    const result = swipeResult(delta, g.velocity, box().width, count > 1);
    if (result === 'next') go(1);
    else if (result === 'prev') go(-1);
    else if (result === 'close') onClose();
    else settleSlide();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return; // botões cuidam de si
    e.currentTarget.setPointerCapture(e.pointerId);
    // Primeiro dedo de um gesto novo: descarta toques antigos que se perderam.
    if (e.isPrimary) pointers.current.clear();
    pointers.current.set(e.pointerId, pointOf(e));
    [slide, dragY, scale, panX, panY].forEach((value) => value.stop());
    if (pointers.current.size === 2) startPinch();
    else if (pointers.current.size === 1) startDrag(pointOf(e));
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, pointOf(e));
    const g = gesture.current;
    if (g.kind === 'pinch' && pointers.current.size >= 2) movePinch(g);
    else if (g.kind === 'drag') moveDrag(g, pointOf(e));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g.kind === 'pinch') {
      // Sobrou um dedo: continua arrastando a foto ampliada.
      const [remaining] = [...pointers.current.values()];
      if (remaining) startDrag(remaining);
      else gesture.current = { kind: 'idle' };
      settleView();
    } else if (g.kind === 'drag' && pointers.current.size === 0) {
      endDrag(g, pointOf(e));
    }
  };

  const onPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    gesture.current = { kind: 'idle' };
    settleView();
    settleSlide();
  };

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    const next = zoomAround(currentView(), scale.get() * Math.exp(-e.deltaY * WHEEL_ZOOM_SPEED), toLocal(pointOf(e)));
    setView(!isZoomed(next.scale) ? RESET_VIEW : clampPan(next, shown(), box()));
  };

  return {
    values: { slide, dragY, scale, panX, panY },
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onWheel },
    go,
    zoomBy,
    resetZoom: () => animateView(RESET_VIEW),
  };
}
