import { motion, type Variants } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReducedMotion } from '../lib/hooks';

export type Turn = 'forward' | 'back';

/** Pages rise in over the dimmed globe; going back, they settle down from above. */
const variants: Variants = {
  initial: (turn: Turn) => ({ opacity: 0, y: turn === 'back' ? -24 : 36, scale: 0.985 }),
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: [0.2, 0.8, 0.2, 1] } },
  exit: (turn: Turn) => ({ opacity: 0, y: turn === 'back' ? 36 : -18, scale: 0.99, transition: { duration: 0.24, ease: [0.4, 0, 1, 1] } }),
};
const reducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};

export function PagePanel({ children, turn }: { children: ReactNode; turn: Turn }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="page-panel fixed inset-0 z-20"
      custom={turn}
      variants={reduced ? reducedVariants : variants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {children}
    </motion.div>
  );
}
