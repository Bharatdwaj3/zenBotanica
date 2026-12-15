import { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';
import { getBotanyFacts } from '../util/groveApi';

// Taxonomy (GBIF) and a short description (Wikipedia) for one plant. Renders nothing when
// the plant has no scientific name or neither service knows it.
const BotanicalFacts = ({ specimenId }) => {
  const [facts, setFacts] = useState(null);

  useEffect(() => {
    let alive = true;
    setFacts(null);
    getBotanyFacts(specimenId)
      .then((res) => { if (alive) setFacts(res.data); })
      .catch(() => { if (alive) setFacts(null); });
    return () => { alive = false; };
  }, [specimenId]);

  if (!facts || !facts.available) return null;

  const rows = [
    ['Family', facts.family],
    ['Genus', facts.genus],
    ['Order', facts.order],
    ['Rank', facts.rank && facts.rank.toLowerCase()],
  ].filter(([, value]) => value);

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground/60 mb-3">
        <Leaf size={16} /> Botanical facts
      </h2>
      {facts.scientificName && <p className="italic text-lg mb-3">{facts.scientificName}</p>}
      {rows.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-foreground/70 mb-3">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-foreground/50">{label}</dt>
              <dd className="font-medium capitalize">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {facts.description && <p className="text-foreground/70 leading-relaxed mb-3">{facts.description}</p>}
      {facts.sources && facts.sources.length > 0 && (
        <p className="text-xs text-foreground/50">
          Sources:{' '}
          {facts.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && ' · '}
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">{source.name}</a>
              {source.note ? ` (${source.note})` : ''}
            </span>
          ))}
        </p>
      )}
    </section>
  );
};

export default BotanicalFacts;
