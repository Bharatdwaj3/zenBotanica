import React from 'react';
import Flourish from './Flourish';

// A soft feather that straddles the boundary between two bands (colours are palette token names, e.g. "cello", "background").
// The garland mark sits on the join. Purely decorative.
const Seam = ({ from, to, mark = true, className = '' }) => (
  <div
    aria-hidden="true"
    className={`seam pointer-events-none relative z-10 -my-10 h-20 ${className}`}
    style={{ '--seam-a': `var(--color-${from})`, '--seam-b': `var(--color-${to})` }}
  >
    {mark && (
      <Flourish
        name="garland"
        className="absolute left-1/2 top-1/2 w-40 -translate-x-1/2 -translate-y-1/2 text-indochine"
        opacity={0.9}
      />
    )}
  </div>
);

export default Seam;
