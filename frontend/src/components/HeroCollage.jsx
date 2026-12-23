import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';

// A photo collage of real plants from the grove. Each photo links to its plant page.
// With 8 photos they fill a 4-column, 6-row grid exactly; with fewer, a plain grid is used.
const SPOTS = [
  'col-start-1 col-span-2 row-start-1 row-span-3',
  'col-start-3 row-start-1 row-span-2',
  'col-start-4 row-start-1 row-span-4',
  'col-start-3 row-start-3 row-span-2',
  'col-start-1 row-start-4 row-span-3',
  'col-start-2 row-start-4 row-span-2',
  'col-start-3 col-span-2 row-start-5 row-span-2',
  'col-start-2 row-start-6',
];

export const HeroCollage = ({ specimens = [], dimmed = false }) => {
  const still = useReducedMotion();
  const photos = specimens.filter((s) => s?.coverUrl).slice(0, SPOTS.length);
  if (photos.length === 0) return null;
  const mosaic = photos.length === SPOTS.length;

  return (
    <div className={`absolute inset-0 p-8 xl:p-12 transition-opacity duration-500 ${dimmed ? 'opacity-25' : 'opacity-100'}`}>
      <div className={mosaic ? 'grid h-full grid-cols-4 grid-rows-6 gap-3 rounded-[2rem] border border-accent/50 outline outline-1 -outline-offset-4 outline-cello/35 p-3' : 'grid h-full grid-cols-3 auto-rows-fr gap-3 rounded-[2rem] border border-accent/50 outline outline-1 -outline-offset-4 outline-cello/35 p-3'}>
        {photos.map((s, i) => (
          <motion.div
            key={s.id}
            className={`${mosaic ? SPOTS[i] : ''} min-h-0 min-w-0`}
            initial={still ? false : { opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 + i * 0.08 }}
          >
            <Link
              to={`/content/${s.id}`}
              className={`group relative block h-full w-full overflow-hidden bg-peach/60 ${mosaic && i === 2 ? 'rounded-t-full rounded-b-xl' : 'rounded-2xl'} border border-accent/70 shadow-md`}
            >
              <img
                src={s.coverUrl}
                alt={s.title}
                loading="lazy"
                className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-xs font-semibold text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                {s.title}
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
