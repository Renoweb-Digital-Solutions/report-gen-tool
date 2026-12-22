'use client';
import { motion } from 'framer-motion';

const DEFAULT_TRANSITION = { type: 'spring', stiffness: 200, damping: 20 };

// ============================================================================
// CRAWLABLE COLLAPSIBLE PANEL
// Children are always rendered, so FAQ answers are present in the server HTML
// for search engines; closed panels are collapsed to zero height, hidden from
// assistive tech and made inert so their links are not focusable.
// initial={false} makes the first paint match the open state with no animation.
// ============================================================================
export function Collapse({ open, children, transition = DEFAULT_TRANSITION, className = '' }) {
  return (
    <motion.div
      initial={false}
      animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
      transition={transition}
      className={["overflow-hidden", className].filter(Boolean).join(" ")}
      aria-hidden={!open}
      inert={!open}
    >
      {children}
    </motion.div>
  );
}
