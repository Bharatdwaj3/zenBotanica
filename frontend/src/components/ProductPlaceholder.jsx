import React from 'react';
import { Droplets, Flower2, Layers, Package, ShieldCheck, Sprout, Wrench } from 'lucide-react';

// A photo-less product still gets its own look: a tint and an icon for its category, and a big monogram of its own name.
const LOOK = {
  seeds: { Icon: Sprout, tint: 'var(--color-willow)' },
  'soil-feed': { Icon: Layers, tint: 'var(--color-indochine)' },
  tools: { Icon: Wrench, tint: 'var(--color-lavender)' },
  irrigation: { Icon: Droplets, tint: 'var(--color-cello)' },
  planters: { Icon: Flower2, tint: 'var(--color-grenadier)' },
  protection: { Icon: ShieldCheck, tint: 'var(--color-rainforest)' },
};

const monogram = (name = '') => {
  const words = name.replace(/[^A-Za-z ]/g, ' ').split(' ').filter(Boolean);
  return ((words[0] || '?')[0] + (words[1] ? words[1][0] : (words[0] || '')[1] || '')).toUpperCase();
};

export default function ProductPlaceholder({ product, large = false }) {
  const { Icon, tint } = LOOK[product.category] || { Icon: Package, tint: 'var(--color-coriander)' };
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{ background: `color-mix(in srgb, ${tint} 30%, var(--color-peach))` }}
    >
      <span
        aria-hidden="true"
        className={`select-none font-display font-bold leading-none ${large ? 'text-9xl' : 'text-7xl'}`}
        style={{ color: `color-mix(in srgb, ${tint} 38%, transparent)` }}
      >
        {monogram(product.name)}
      </span>
      <Icon
        size={large ? 40 : 26}
        strokeWidth={1.5}
        className="absolute bottom-4 right-4"
        style={{ color: `color-mix(in srgb, ${tint} 75%, var(--color-temptress))` }}
      />
    </div>
  );
}
