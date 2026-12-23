import React from 'react';
import { Link } from 'react-router-dom';

// Engraved empty state: a monoline pressed leaf, one italic line, one hairline button.
export default function EmptyPlate({ message, cta }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" className="mb-4 text-indochine" aria-hidden="true">
        <path d="M12 52 C12 28 28 12 52 10 C52 36 38 52 12 52Z" />
        <path d="M12 52 L46 16" />
        <path d="M22 42 L21 34 M22 42 L30 44 M29 35 L28 28 M29 35 L37 37 M36 27 L36 21 M36 27 L43 29" />
        <path d="M10 56 L16 50" />
      </svg>
      <p className="max-w-xs font-accent text-lg italic text-foreground/70">{message}</p>
      {cta && (
        <Link
          to={cta.to}
          className="mt-5 inline-block rounded-full border border-indochine px-5 py-2 text-sm font-semibold text-temptress transition-colors hover:bg-temptress hover:text-peach"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
