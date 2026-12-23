import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { VINES } from '../assets/ornaments/vines';

// An Art Nouveau vine drawn from generated path data (frontend/tools/gen_vines.py).
// The stem draws itself in when scrolled into view, tendrils follow, leaves unfurl as the stem passes them.
// Colour comes from the text colour (currentColor), e.g. className="text-indochine".
// names: 'side' (tall margin vine), 'column' (wide, for wiki float), 'break' (horizontal divider with bud)
// Respects "reduce motion": it then renders the finished drawing with no animation.
export default function Vine({ name = 'side', className = '', duration = 2.4, strokeWidth = 1.6, sway = false }) {
  const v = VINES[name];
  const still = useReducedMotion();
  if (!v) return null;

  const inView = { whileInView: 'on', viewport: { once: true, margin: '-8% 0px' }, initial: 'off' };
  const line = (at) => ({
    off: { pathLength: 0, opacity: 0 },
    on: { pathLength: 1, opacity: 1, transition: { duration: duration * 0.6, delay: duration * at, ease: 'easeInOut' } },
  });
  const leaf = (at) => ({
    off: { scale: 0, opacity: 0 },
    on: { scale: 1, opacity: 1, transition: { duration: 0.7, delay: duration * at + 0.15, ease: 'easeOut' } },
  });

  return (
    <motion.svg
      viewBox={v.viewBox}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      {...(still ? {} : inView)}
      animate={sway && !still ? { rotate: [-1.2, 1.2, -1.2] } : undefined}
      transition={sway && !still ? { duration: 9, repeat: Infinity, ease: 'easeInOut' } : undefined}
      style={{ transformOrigin: '50% 100%', overflow: 'visible' }}
    >
      <motion.path d={v.stem} variants={still ? undefined : { off: { pathLength: 0, opacity: 0 }, on: { pathLength: 1, opacity: 1, transition: { duration, ease: 'easeInOut' } } }} />
      {v.tendrils.map((t, i) => (
        <motion.path key={'t' + i} d={t.d} variants={still ? undefined : line(t.at)} />
      ))}
      {v.leaves.map((l, i) => (
        <motion.path
          key={'l' + i}
          d={l.d}
          fill="currentColor"
          stroke="none"
          style={{ originX: l.ox, originY: l.oy }}
          variants={still ? undefined : leaf(l.at)}
        />
      ))}
    </motion.svg>
  );
}
