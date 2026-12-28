// obsolete for nam-bonsai lane: Explore now uses util/exploreTabs.js and its own tab bar (kept, not deleted)
import React from 'react';

const KINDS = [
  { id: 'all', label: 'All Plants' },
  { id: 'FLORA', label: 'Flora' },
  { id: 'HERB', label: 'Herbs' },
  { id: 'SEED', label: 'Seeds' },
];

export default function CategoryFilter({ selected, onChange }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {KINDS.map((kind) => (
        <button
          key={kind.id}
          onClick={() => onChange(kind.id)}
          className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all whitespace-nowrap border ${
            selected === kind.id
              ? 'bg-accent border-accent text-primary'
              : 'bg-card border-border text-foreground/70 hover:border-foreground hover:text-primary'
          }`}
        >
          {kind.label}
        </button>
      ))}
    </div>
  );
}
