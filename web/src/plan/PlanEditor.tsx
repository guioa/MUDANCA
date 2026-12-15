import { useEffect, useRef, useState } from 'react';
import {
  bounds,
  formatSize,
  furnitureRect,
  isPlacedRoom,
  roomRect,
  round2,
  snap,
  type PlanFurniture,
  type PlanRoom,
  type Rect,
} from './geometry';
import { useThemeColors } from '../theme';

export type PlanMode = 'rooms' | 'furniture';
export type Selection = { kind: 'room' | 'furniture'; id: number } | null;

type Props = {
  rooms: PlanRoom[];
  furniture: PlanFurniture[];
  mode: PlanMode;
  selected: Selection;
  onSelect: (s: Selection) => void;
  /** commit=false enquanto arrasta (só tela); true ao soltar (salvar). */
  onRoomChange: (id: number, rect: Rect, commit: boolean) => void;
  onFurnitureMove: (id: number, x: number, y: number, commit: boolean) => void;
};

type View = { x: number; y: number; w: number; h: number };

type Drag =
  | { type: 'room-move' | 'room-resize'; id: number; start: { x: number; y: number }; rect: Rect; moved: boolean }
  | { type: 'furniture'; id: number; start: { x: number; y: number }; pos: { x: number; y: number }; moved: boolean }
  | { type: 'pan'; startClient: { x: number; y: number }; view: View; moved: boolean };

const MIN_ROOM = 0.5;

/** Captura o ponteiro para seguir o dedo fora do elemento; se o navegador recusar, segue sem captura. */
function capture(el: Element | null, pointerId: number): void {
  try {
    el?.setPointerCapture(pointerId);
  } catch {
    // ponteiro já liberado (ex.: toque muito rápido) — o arrasto continua pelos eventos do SVG
  }
}

function fitView(rooms: PlanRoom[], furniture: PlanFurniture[], aspect: number): View {
  const rects = [...rooms.map(roomRect), ...furniture.map(furnitureRect)].filter((r): r is Rect => !!r);
  const b = bounds(rects, 1);
  // mantém a proporção da tela
  if (b.w / b.d > aspect) {
    const h = b.w / aspect;
    return { x: b.x, y: b.y - (h - b.d) / 2, w: b.w, h };
  }
  const w = b.d * aspect;
  return { x: b.x - (w - b.w) / 2, y: b.y, w, h: b.d };
}

/** Planta vista de cima, em metros. Arrastar com dedo/mouse; pinça ou roda para zoom. */
export function PlanEditor({ rooms, furniture, mode, selected, onSelect, onRoomChange, onFurnitureMove }: Props) {
  const colors = useThemeColors();
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>();
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; view: View } | null>(null);

  const placedCount = rooms.filter(isPlacedRoom).length;
  const lastPlacedCount = useRef(placedCount);

  // enquadra a casa na primeira vez e quando o primeiro cômodo entra na planta
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const wasEmpty = lastPlacedCount.current === 0 && placedCount > 0;
    lastPlacedCount.current = placedCount;
    if (view && !wasEmpty) return;
    const { width, height } = svg.getBoundingClientRect();
    if (width && height) setView(fitView(rooms, furniture, width / height));
  }, [rooms, furniture, view, placedCount]);

  // mantém a proporção certa quando a tela muda de tamanho (girar o celular, redimensionar)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      setView((v) => {
        if (!v) return v;
        const h = v.w * (height / width);
        return { ...v, y: v.y + (v.h - h) / 2, h };
      });
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const toPlan = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current!;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: pt.x, y: pt.y };
  };

  const zoomAt = (factor: number, clientX: number, clientY: number, base?: View) => {
    const v = base ?? view;
    if (!v) return;
    const p = toPlan(clientX, clientY);
    const w = Math.min(200, Math.max(2, v.w * factor));
    const h = (v.h / v.w) * w;
    setView({ x: p.x - ((p.x - v.x) / v.w) * w, y: p.y - ((p.y - v.y) / v.h) * h, w, h });
  };

  const handleWheel = (e: React.WheelEvent) => zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);

  const begin = (e: React.PointerEvent, d: Drag) => {
    e.stopPropagation();
    capture(svgRef.current, e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = d;
  };

  const handleBackgroundDown = (e: React.PointerEvent) => {
    if (!view) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    capture(svgRef.current, e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), view };
      drag.current = null;
      return;
    }
    drag.current = { type: 'pan', startClient: { x: e.clientX, y: e.clientY }, view, moved: false };
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt(pinch.current.dist / dist, (a.x + b.x) / 2, (a.y + b.y) / 2, pinch.current.view);
      return;
    }
    const d = drag.current;
    if (!d || !view) return;

    if (d.type === 'pan') {
      const svg = svgRef.current!;
      const scale = d.view.w / svg.getBoundingClientRect().width;
      const dx = (e.clientX - d.startClient.x) * scale;
      const dy = (e.clientY - d.startClient.y) * scale;
      if (Math.abs(dx) + Math.abs(dy) > 0.05) d.moved = true;
      setView({ ...d.view, x: d.view.x - dx, y: d.view.y - dy });
      return;
    }

    const p = toPlan(e.clientX, e.clientY);
    const dx = p.x - d.start.x;
    const dy = p.y - d.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.03) d.moved = true;
    if (!d.moved) return;

    if (d.type === 'room-move') {
      onRoomChange(d.id, { ...d.rect, x: round2(snap(d.rect.x + dx)), y: round2(snap(d.rect.y + dy)) }, false);
    } else if (d.type === 'room-resize') {
      onRoomChange(
        d.id,
        { ...d.rect, w: round2(Math.max(MIN_ROOM, snap(d.rect.w + dx))), d: round2(Math.max(MIN_ROOM, snap(d.rect.d + dy))) },
        false,
      );
    } else if (d.type === 'furniture') {
      onFurnitureMove(d.id, round2(snap(d.pos.x + dx, 0.05)), round2(snap(d.pos.y + dy, 0.05)), false);
    }
  };

  const handleUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pinch.current) {
      if (pointers.current.size < 2) pinch.current = null;
      return;
    }
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.type === 'pan') {
      if (!d.moved) onSelect(null);
      return;
    }
    if (!d.moved) return;
    const p = toPlan(e.clientX, e.clientY);
    const dx = p.x - d.start.x;
    const dy = p.y - d.start.y;
    if (d.type === 'room-move') {
      onRoomChange(d.id, { ...d.rect, x: round2(snap(d.rect.x + dx)), y: round2(snap(d.rect.y + dy)) }, true);
    } else if (d.type === 'room-resize') {
      onRoomChange(
        d.id,
        { ...d.rect, w: round2(Math.max(MIN_ROOM, snap(d.rect.w + dx))), d: round2(Math.max(MIN_ROOM, snap(d.rect.d + dy))) },
        true,
      );
    } else if (d.type === 'furniture') {
      onFurnitureMove(d.id, round2(snap(d.pos.x + dx, 0.05)), round2(snap(d.pos.y + dy, 0.05)), true);
    }
  };

  const fit = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const { width, height } = svg.getBoundingClientRect();
    setView(fitView(rooms, furniture, width / height));
  };

  const placedRooms = rooms.filter(isPlacedRoom);
  const unit = view ? view.w / 60 : 0.15; // tamanho de texto/alças proporcional ao zoom
  const gridLines = view ? buildGrid(view) : [];

  return (
    <div className="relative size-full">
      <svg
        ref={svgRef}
        className="size-full touch-none select-none"
        viewBox={view ? `${view.x} ${view.y} ${view.w} ${view.h}` : '0 0 10 8'}
        onPointerDown={handleBackgroundDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onWheel={handleWheel}
        role="application"
        aria-label="Planta da casa nova"
      >
        {gridLines.map((l) => (
          <line key={l.key} {...l.pos} stroke={l.major ? colors.subtle : colors.line} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}

        {placedRooms.map((r) => {
          const isSel = selected?.kind === 'room' && selected.id === r.id;
          const active = mode === 'rooms';
          return (
            <g key={r.id} style={{ pointerEvents: active ? 'auto' : 'none', cursor: active ? 'move' : 'default' }}>
              <rect
                x={r.plan_x}
                y={r.plan_y}
                width={r.plan_w}
                height={r.plan_d}
                fill={isSel ? colors.soft : colors.surface}
                stroke={colors.text}
                strokeWidth={isSel ? 3 : 2}
                vectorEffect="non-scaling-stroke"
                onPointerDown={(e) => {
                  onSelect({ kind: 'room', id: r.id });
                  begin(e, {
                    type: 'room-move',
                    id: r.id,
                    start: toPlan(e.clientX, e.clientY),
                    rect: { x: r.plan_x, y: r.plan_y, w: r.plan_w, d: r.plan_d },
                    moved: false,
                  });
                }}
              />
              <text
                x={r.plan_x + unit * 0.8}
                y={r.plan_y + unit * 2}
                fontSize={unit * 1.6}
                fontWeight={700}
                fill={colors.text}
                pointerEvents="none"
              >
                {r.name}
              </text>
              <text
                x={r.plan_x + unit * 0.8}
                y={r.plan_y + unit * 3.6}
                fontSize={unit * 1.2}
                fill={colors.muted}
                pointerEvents="none"
              >
                {formatSize(r.plan_w, r.plan_d)}
              </text>
              {isSel && active && (
                <rect
                  x={r.plan_x + r.plan_w - unit * 1.4}
                  y={r.plan_y + r.plan_d - unit * 1.4}
                  width={unit * 2.8}
                  height={unit * 2.8}
                  rx={unit * 0.6}
                  fill={colors.accent}
                  style={{ cursor: 'nwse-resize' }}
                  onPointerDown={(e) =>
                    begin(e, {
                      type: 'room-resize',
                      id: r.id,
                      start: toPlan(e.clientX, e.clientY),
                      rect: { x: r.plan_x, y: r.plan_y, w: r.plan_w, d: r.plan_d },
                      moved: false,
                    })
                  }
                />
              )}
            </g>
          );
        })}

        {furniture.map((f) => {
          const rect = furnitureRect(f);
          if (!rect) return null;
          const isSel = selected?.kind === 'furniture' && selected.id === f.id;
          const active = mode === 'furniture';
          const isVertical = rect.d > rect.w; // texto acompanha o lado maior
          const long = Math.max(rect.w, rect.d);
          const short = Math.min(rect.w, rect.d);
          const cx = rect.x + rect.w / 2;
          const cy = rect.y + rect.d / 2;
          return (
            <g key={f.id} style={{ pointerEvents: active ? 'auto' : 'none', cursor: active ? 'move' : 'default' }} opacity={active ? 1 : 0.55}>
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.w}
                height={rect.d}
                rx={0.04}
                fill={isSel ? colors.accent : colors.isDark ? '#5c5c66' : '#3a3a3a'}
                stroke={isSel ? colors.surface : 'none'}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                onPointerDown={(e) => {
                  onSelect({ kind: 'furniture', id: f.id });
                  begin(e, { type: 'furniture', id: f.id, start: toPlan(e.clientX, e.clientY), pos: { x: f.plan_x!, y: f.plan_y! }, moved: false });
                }}
              />
              <text
                x={cx}
                y={cy}
                transform={isVertical ? `rotate(-90 ${cx} ${cy})` : undefined}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={Math.min(unit * 1.1, short * 0.5, (long / Math.max(f.name.length, 4)) * 1.7)}
                fontWeight={600}
                fill={isSel ? colors.onAccent : '#ffffff'}
                pointerEvents="none"
              >
                {f.name}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="absolute right-3 bottom-3 flex flex-col gap-1.5">
        <button type="button" aria-label="Aproximar" onClick={() => view && setView(zoomedCenter(view, 1 / 1.3))} className="grid size-9 place-items-center rounded-full bg-surface text-lg font-semibold shadow">
          +
        </button>
        <button type="button" aria-label="Afastar" onClick={() => view && setView(zoomedCenter(view, 1.3))} className="grid size-9 place-items-center rounded-full bg-surface text-lg font-semibold shadow">
          −
        </button>
        <button type="button" onClick={fit} className="rounded-full bg-surface px-2 py-1.5 text-[11px] font-semibold shadow">
          Ajustar
        </button>
      </div>
    </div>
  );
}

function zoomedCenter(v: View, factor: number): View {
  const w = Math.min(200, Math.max(2, v.w * factor));
  const h = (v.h / v.w) * w;
  return { x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h };
}

/** Grade de 0,5 m (linhas de 1 m mais fortes); some quando o zoom está longe demais. */
function buildGrid(v: View): { key: string; major: boolean; pos: { x1: number; y1: number; x2: number; y2: number } }[] {
  const step = v.w > 60 ? 5 : v.w > 25 ? 1 : 0.5;
  const lines = [];
  for (let x = Math.floor(v.x / step) * step; x <= v.x + v.w; x += step) {
    lines.push({ key: `x${x.toFixed(2)}`, major: Math.abs(x % 1) < 1e-6, pos: { x1: x, y1: v.y, x2: x, y2: v.y + v.h } });
  }
  for (let y = Math.floor(v.y / step) * step; y <= v.y + v.h; y += step) {
    lines.push({ key: `y${y.toFixed(2)}`, major: Math.abs(y % 1) < 1e-6, pos: { x1: v.x, y1: y, x2: v.x + v.w, y2: y } });
  }
  return lines;
}
