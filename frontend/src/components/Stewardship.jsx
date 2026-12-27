import React from 'react';
import { isPlant } from '../util/kinds';

// Who looks after this specimen. Plants: their apprentice-botanist and their farmer. Everything else: the merchant who supplies it.
// Shows nothing until a steward has been assigned, so unassigned specimens stay quiet.
const Row = ({ role, name }) => (
  <p className="flex flex-wrap items-baseline gap-x-2">
    <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-foreground/55">{role}</span>
    <span className="font-accent text-lg italic">{name}</span>
  </p>
);

export default function Stewardship({ specimen }) {
  const rows = isPlant(specimen)
    ? [['Overseen by (Apprentice-Botanist)', specimen.botanistName], ['Grown by (Farmer)', specimen.farmerName]]
    : [['Supplied by (Merchant)', specimen.merchantName]];
  const shown = rows.filter(([, name]) => name);
  if (shown.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {shown.map(([role, name]) => <Row key={role} role={role} name={name} />)}
    </div>
  );
}
