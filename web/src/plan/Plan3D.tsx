import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import {
  WALL_HEIGHT,
  bounds,
  furnitureRect,
  furnitureSize,
  isPlacedFurniture,
  roomRect,
  walls,
  type PlanFurniture,
  type PlanRoom,
  type Rect,
} from './geometry';
import { useThemeColors } from '../theme';

type Props = {
  rooms: PlanRoom[];
  furniture: PlanFurniture[];
  onOpenItem: (id: number) => void;
};

const CUT_HEIGHT = 1.1; // paredes "cortadas" para ver dentro dos cômodos

/** Bloco alinhado ao chão: rect em metros na planta (y da planta vira z). */
function Block({ rect, height, y = 0, color, opacity = 1 }: { rect: Rect; height: number; y?: number; color: string; opacity?: number }) {
  return (
    <mesh position={[rect.x + rect.w / 2, y + height / 2, rect.y + rect.d / 2]} castShadow receiveShadow>
      <boxGeometry args={[rect.w, height, rect.d]} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} roughness={0.85} />
    </mesh>
  );
}

/** Casa nova em 3D: piso, paredes baixas e móveis com a altura real. Gira com o dedo/mouse. */
export default function Plan3D({ rooms, furniture, onOpenItem }: Props) {
  const colors = useThemeColors();
  const [isFullWalls, setIsFullWalls] = useState(false);
  const roomRects = useMemo(() => rooms.map((r) => ({ room: r, rect: roomRect(r) })).filter((r): r is { room: PlanRoom; rect: Rect } => !!r.rect), [rooms]);
  const placed = furniture.filter(isPlacedFurniture);
  const b = bounds(roomRects.map((r) => r.rect));
  const center: [number, number, number] = [b.x + b.w / 2, 0, b.y + b.d / 2];
  const size = Math.max(b.w, b.d, 4);
  // em tela estreita (celular em pé) a câmera precisa ficar mais longe para caber a casa toda
  const distance = typeof window !== 'undefined' && window.innerWidth < 640 ? 1.3 : 1;
  const wallHeight = isFullWalls ? WALL_HEIGHT : CUT_HEIGHT;

  return (
    <div className="relative size-full">
      <Canvas shadows camera={{ position: [center[0] + size * 0.55 * distance, size * 0.95 * distance, center[2] + size * 1.05 * distance], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={[colors.canvas]} />
        <fog attach="fog" args={[colors.canvas, size * 2.5, size * 6]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[center[0] + 6, 12, center[2] + 4]} intensity={1.1} castShadow shadow-mapSize={[2048, 2048]} />

        {/* chão externo */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center[0], -0.01, center[2]]} receiveShadow>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color={colors.isDark ? '#24242a' : '#cfcfcf'} />
        </mesh>

        {roomRects.map(({ room, rect }) => (
          <group key={room.id}>
            <Block rect={rect} height={0.02} color={colors.isDark ? '#3b3b44' : '#fbfbfb'} />
            {walls(rect).map((w, i) => (
              <Block key={i} rect={w} height={wallHeight} color={colors.isDark ? '#5a5a64' : '#d6d6d6'} opacity={isFullWalls ? 0.55 : 1} />
            ))}
            <Html position={[rect.x + rect.w / 2, 0.05, rect.y + 0.35]} center distanceFactor={size * 1.4} zIndexRange={[10, 0]}>
              <span className="pointer-events-none rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-neutral-800 shadow">
                {room.name}
              </span>
            </Html>
          </group>
        ))}

        {placed.map((f) => {
          const rect = furnitureRect(f)!;
          const { h } = furnitureSize(f);
          return (
            <group key={f.id} onClick={(e) => (e.stopPropagation(), onOpenItem(f.id))}>
              <Block rect={rect} height={h} y={0.02} color={colors.accent} />
              <Html position={[rect.x + rect.w / 2, h + 0.15, rect.y + rect.d / 2]} center distanceFactor={size * 1.4} zIndexRange={[20, 10]}>
                <span className="pointer-events-none rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white">
                  {f.name}
                </span>
              </Html>
            </group>
          );
        })}

        <OrbitControls target={center} maxPolarAngle={Math.PI / 2.1} minDistance={2} maxDistance={size * 5} enableDamping />
      </Canvas>

      <button
        type="button"
        onClick={() => setIsFullWalls((v) => !v)}
        className="absolute right-3 bottom-3 rounded-full bg-surface px-3 py-2 text-xs font-semibold shadow"
      >
        {isFullWalls ? 'Paredes baixas' : 'Paredes inteiras'}
      </button>
      <p className="pointer-events-none absolute top-3 left-3 rounded-full bg-surface/90 px-3 py-1 text-[11px] text-muted shadow">
        Arraste para girar · pinça para zoom · toque num móvel para abrir
      </p>
    </div>
  );
}
