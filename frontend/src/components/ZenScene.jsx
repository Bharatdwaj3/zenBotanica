// obsolete for nam-bonsai lane: the hero now uses HeroCollage; this file is kept, not deleted
import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const ink = (v, o = 1) => ({ stroke: `var(${v})`, strokeOpacity: o, fill: 'none' });

// A quiet garden scene drawn in code: enso circle over a moon, raked sand rippling out from a
// balanced stone cairn, and a small bonsai. Uses the theme colours so it follows the site.
export const ZenScene = ({ dimmed = false }) => {
  const still = useReducedMotion();
  const draw = (delay) =>
    still
      ? {}
      : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: 2.4, delay, ease: 'easeInOut' } };

  return (
    <div className={`absolute inset-0 flex items-center justify-center pointer-events-none select-none ${dimmed ? 'opacity-25' : 'opacity-100'}`}>
      <svg
        viewBox="0 0 600 600"
        role="img"
        aria-label="Zen garden illustration"
        className="w-[min(36rem,86%)] h-auto"
      >
        {/* moon */}
        <circle cx="300" cy="215" r="118" style={{ fill: 'var(--color-ember)', fillOpacity: 0.4 }} />
        {/* enso: an open brush circle */}
        <motion.path
          d="M 300 85 A 130 130 0 1 1 214 322"
          strokeWidth="9"
          strokeLinecap="round"
          style={ink('--color-foreground', 0.55)}
          {...draw(0.2)}
        />
        {/* mist lines */}
        <path d="M 70 330 H 250 M 360 330 H 530 M 120 352 H 290 M 330 352 H 480" strokeWidth="1.5" strokeLinecap="round" style={ink('--color-accent', 0.25)} />

        {/* raked sand ripples around the cairn */}
        {[44, 74, 108, 146, 188, 232, 280].map((r, i) => (
          <ellipse key={r} cx="300" cy="470" rx={r * 1.08} ry={r * 0.26} strokeWidth="1.4" style={ink('--color-accent', 0.34 - i * 0.03)} />
        ))}
        <path d="M 40 560 Q 300 520 560 560" strokeWidth="1.4" style={ink('--color-accent', 0.18)} />
        <path d="M 60 585 Q 300 548 540 585" strokeWidth="1.4" style={ink('--color-accent', 0.12)} />

        {/* stone cairn */}
        <g style={{ fill: 'var(--color-card)', stroke: 'var(--color-accent)', strokeOpacity: 0.7 }} strokeWidth="2">
          <ellipse cx="300" cy="462" rx="58" ry="17" />
          <ellipse cx="302" cy="438" rx="40" ry="13" />
          <ellipse cx="299" cy="418" rx="25" ry="9" />
          <ellipse cx="301" cy="403" rx="13" ry="6" />
        </g>

        {/* bonsai on the right */}
        <g transform="translate(455 405)">
          <path d="M 0 60 C 6 40 -8 24 4 4 C 10 -8 22 -14 34 -12" strokeWidth="7" strokeLinecap="round" style={ink('--color-accent', 0.8)} />
          <path d="M 4 22 C -12 16 -26 18 -36 10" strokeWidth="4" strokeLinecap="round" style={ink('--color-accent', 0.7)} />
          <g style={{ fill: 'var(--color-primary)', fillOpacity: 0.55 }}>
            <ellipse cx="36" cy="-16" rx="30" ry="12" />
            <ellipse cx="-38" cy="6" rx="24" ry="9" />
            <ellipse cx="12" cy="-2" rx="18" ry="7" />
          </g>
          <path d="M -18 62 H 22 L 16 74 H -12 Z" style={{ fill: 'var(--color-card)', stroke: 'var(--color-border)' }} strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
};
