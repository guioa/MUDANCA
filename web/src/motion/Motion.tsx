import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { motionTokens, springs, staggerDelay } from './tokens';

/**
 * Troca de tela: a anterior some rápido e a nova sobe suavemente.
 * Com "Reduzir movimento" ligado, o MotionConfig do app tira o deslocamento e fica só o fade.
 */
export function AnimatedOutlet() {
  const location = useLocation();
  const outlet = useOutlet();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: motionTokens.distance.sm }}
        animate={{ opacity: 1, y: 0, transition: { duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth } }}
        exit={{ opacity: 0, transition: { duration: motionTokens.duration.instant } }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  );
}

type RevealProps = {
  children: ReactNode;
  /** Posição na lista, para entrar em sequência. */
  index?: number;
  className?: string;
  as?: 'div' | 'li' | 'section' | 'tr';
};

/** Elemento que entra subindo e aparecendo (cartões, linhas de lista). */
export function Reveal({ children, index = 0, className, as = 'div' }: RevealProps) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: motionTokens.distance.md }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.snappy, delay: staggerDelay(index) }}
    >
      {children}
    </Tag>
  );
}

/** Número que conta até o valor (ex.: dias para a mudança). */
export function CountUp({ value, format = (n: number) => String(n) }: { value: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const controls = animate(from.current, value, {
      duration: motionTokens.duration.slow,
      ease: motionTokens.easing.smooth,
      onUpdate: (v) => setShown(Math.round(v)),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, reduce]);

  return <>{format(shown)}</>;
}

/** Barra de progresso que cresce até a porcentagem (transform scaleX, sem animar largura). */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-3 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.div
        className="h-full origin-left rounded-full bg-accent"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth, delay: motionTokens.duration.fast }}
      />
    </div>
  );
}

/** Aviso curto que desliza para dentro e para fora. */
export function Notice({ message }: { message: string | undefined }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p
          key={message}
          role="status"
          className="mb-3 overflow-hidden rounded-2xl bg-soft px-4 py-2.5 text-sm font-medium"
          initial={{ opacity: 0, y: -motionTokens.distance.sm, scale: motionTokens.scale.subtle }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -motionTokens.distance.sm, scale: motionTokens.scale.subtle }}
          transition={springs.snappy}
        >
          ✓ {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
