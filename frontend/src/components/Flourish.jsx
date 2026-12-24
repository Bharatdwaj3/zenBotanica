import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import vine from '../assets/ornaments/flourish/vine.svg';
import corner from '../assets/ornaments/flourish/corner.svg';
import curve from '../assets/ornaments/flourish/curve.svg';
import garland from '../assets/ornaments/flourish/garland.svg';

// Traced ornaments (see assets/ornaments/flourish/README.txt) drawn as a recolourable mask:
// the colour is the text colour, e.g. className="text-indochine". Give it a width (w-*); height follows the artwork.
// These are hanging vines: they swing from the top. flipX / flipY mirror it, so one file serves left, right and all four corners.
// Fades in when scrolled to; `sway` adds a slow drift. Reduced-motion users get it still.
const SRC = { vine, corner, curve, garland };
const RATIO = { vine: '1200 / 1784', corner: '640 / 852', curve: '660 / 1012', garland: '1012 / 470' };

export default function Flourish({ name = 'vine', className = '', opacity = 0.3, flipX = false, flipY = false, sway = false, delay = 0 }) {
  const still = useReducedMotion();
  const src = SRC[name];
  if (!src) return null;
  const mask = `url("${src}") center / contain no-repeat`;

  return (
    <motion.div
      aria-hidden="true"
      className={className}
      style={{
        WebkitMask: mask,
        mask,
        backgroundColor: 'currentColor',
        aspectRatio: RATIO[name],
        scaleX: flipX ? -1 : 1,
        scaleY: flipY ? -1 : 1,
        transformOrigin: '50% 0%',
      }}
      initial={still ? false : { opacity: 0 }}
      whileInView={still ? undefined : { opacity }}
      animate={still ? { opacity } : sway ? { rotate: [-1.2, 1.2, -1.2] } : undefined}
      viewport={{ once: true, margin: '-5% 0px' }}
      transition={still ? undefined : sway ? { duration: 10, repeat: Infinity, ease: 'easeInOut' } : { duration: 1.4, delay, ease: 'easeOut' }}
    />
  );
}
