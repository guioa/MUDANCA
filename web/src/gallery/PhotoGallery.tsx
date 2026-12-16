import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { photoUrl, type Photo } from '../api';
import { motionTokens, springs } from '../motion/tokens';
import { wrapIndex } from './gestures';
import { SLIDE_GAP, usePhotoGestures } from './usePhotoGestures';

/** Zoom de cada toque em +/- no teclado. */
const KEY_ZOOM_STEP = 1.5;
/** Arrastar a foto para baixo até aqui (px) apaga o fundo quase todo. */
const CLOSE_FADE_DISTANCE = 300;

type Props = {
  photos: Photo[];
  startIndex: number;
  alt: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

/**
 * Galeria em tela cheia. Celular: deslizar troca de foto, pinça amplia, toque duplo
 * alterna o zoom, arrastar para baixo fecha. Computador: setas, roda do mouse, clique duplo, Esc.
 */
export function PhotoGallery({ photos, startIndex, alt, onIndexChange, onClose }: Props) {
  const [index, setIndex] = useState(() => wrapIndex(startIndex, photos.length));
  const areaRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const isReducedMotion = useReducedMotion() ?? false;
  const count = photos.length;

  const changeIndex = (next: number) => {
    const wrapped = wrapIndex(next, count);
    setIndex(wrapped);
    onIndexChange(wrapped);
  };

  const { values, handlers, go, zoomBy, resetZoom } = usePhotoGestures({
    index,
    count,
    areaRef,
    imgRef,
    isReducedMotion,
    onStep: (direction) => changeIndex(index + direction),
    onClose,
  });
  const backdrop = useTransform(values.dragY, [0, CLOSE_FADE_DISTANCE], [1, 0.2]);
  const shrink = useTransform(values.dragY, [0, CLOSE_FADE_DISTANCE], [1, 0.85]);

  // Teclado e rolagem da página: a galeria toma conta enquanto aberta.
  const keyActions: Record<string, () => void> = {
    Escape: onClose,
    ArrowRight: () => go(1),
    ArrowLeft: () => go(-1),
    '+': () => zoomBy(KEY_ZOOM_STEP),
    '=': () => zoomBy(KEY_ZOOM_STEP),
    '-': () => zoomBy(1 / KEY_ZOOM_STEP),
    '0': resetZoom,
  };
  const keyActionsRef = useRef(keyActions);
  // layout: fica em dia logo após cada troca (go usa flushSync), antes da próxima tecla
  useLayoutEffect(() => {
    keyActionsRef.current = keyActions;
  });
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const action = keyActionsRef.current[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const slots = count > 1 ? [-1, 0, 1] : [0];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Fotos de ${alt}`}
      className="fixed inset-0 z-50 flex flex-col text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
      transition={{ duration: motionTokens.duration.fast }}
    >
      <motion.div aria-hidden className="absolute inset-0 bg-black/95" style={{ opacity: backdrop }} />

      <header className="relative z-10 flex items-center justify-between p-4">
        <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold tabular-nums" aria-live="polite">
          {index + 1} / {count}
        </span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Fechar" className="grid size-10 place-items-center rounded-full bg-white/15 hover:bg-white/25">
          <X size={20} />
        </button>
      </header>

      <div ref={areaRef} className="relative min-h-0 flex-1 touch-none overflow-hidden select-none" {...handlers}>
        <motion.div className="absolute inset-0" initial={{ scale: motionTokens.scale.press }} animate={{ scale: 1 }} transition={springs.snappy}>
        <motion.div className="absolute inset-0" style={{ x: values.slide, y: values.dragY, scale: shrink }}>
          {slots.map((offset) => {
            const photo = photos[wrapIndex(index + offset, count)];
            const isCurrent = offset === 0;
            return (
              <div
                key={`${offset}-${photo.id}`}
                className="absolute inset-0 flex items-center justify-center px-2 md:px-16"
                style={{ transform: `translateX(calc(${offset} * (100% + ${SLIDE_GAP}px)))` }}
              >
                <motion.img
                  ref={isCurrent ? imgRef : undefined}
                  src={photoUrl(photo.file)}
                  alt={isCurrent ? alt : ''}
                  draggable={false}
                  className="max-h-full max-w-full rounded-xl object-contain"
                  style={isCurrent ? { x: values.panX, y: values.panY, scale: values.scale } : undefined}
                />
              </div>
            );
          })}
        </motion.div>
        </motion.div>

        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Foto anterior" className="absolute top-1/2 left-3 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25 md:grid">
              <ChevronLeft size={22} />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Próxima foto" className="absolute top-1/2 right-3 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25 md:grid">
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>

      <footer className="relative z-10 flex flex-col items-center gap-3 p-4">
        {count > 1 && (
          <div className="flex max-w-full gap-2 overflow-x-auto px-1 py-1">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => changeIndex(i)}
                aria-label={`Foto ${i + 1}`}
                aria-current={i === index}
                className={`shrink-0 rounded-lg ring-2 transition ${i === index ? 'opacity-100 ring-white' : 'opacity-50 ring-transparent hover:opacity-80'}`}
              >
                <img src={photoUrl(p.thumb)} alt="" className="size-12 rounded-lg object-cover" />
              </button>
            ))}
          </div>
        )}
        <p className="text-xs text-white/60">
          <span className="md:hidden">Deslize para trocar · pinça ou toque duplo para ampliar · arraste para baixo para fechar</span>
          <span className="hidden md:inline">Setas trocam a foto · roda do mouse ou clique duplo amplia · Esc fecha</span>
        </p>
      </footer>
    </motion.div>
  );
}
