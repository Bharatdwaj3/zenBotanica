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

  // taxonomic descent, widest to narrowest; the last step is the plant's own name (its rank decides the label)
  const rank = facts.rank ? facts.rank.toLowerCase() : 'name';
  const steps = [
    ['Kingdom', facts.kingdom],
    ['Phylum', facts.phylum],
    ['Class', facts.class],
    ['Order', facts.order],
    ['Family', facts.family],
    ['Genus', facts.genus],
    [rank, facts.scientificName],
  ].filter(([, value], i, all) => value && (i === 0 || value !== all[i - 1][1]));

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground/60 mb-3">
        <Leaf size={16} /> {facts.subject === 'specimen' ? 'Field notes' : facts.kingdom && facts.kingdom !== 'Plantae' ? 'Taxonomy' : 'Botanical facts'}
      </h2>
      {steps.length > 0 && (
        <ol className="mb-4 flex flex-wrap items-end gap-y-4">
          {steps.map(([label, value], i) => (
            <li key={label} className="flex items-end">
              <span>
                <span className="block font-display text-[0.65rem] font-bold uppercase tracking-[0.18em] text-foreground/50">{label}</span>
                <span className={i === steps.length - 1 ? 'block font-accent text-lg italic' : 'block font-medium capitalize'}>{value}</span>
              </span>
              {i < steps.length - 1 && <span aria-hidden="true" className="mx-3 pb-0.5 text-indochine/70">&rsaquo;</span>}
            </li>
          ))}
        </ol>
      )}
      {facts.description && (
        <div className="mb-3 flex gap-4">
          {facts.thumbnail && (
            <img
              src={facts.thumbnail}
              alt={facts.wikiTitle || ''}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-28 w-28 shrink-0 rounded-b-md rounded-t-[3rem] bg-peach/60 object-cover mix-blend-multiply"
            />
          )}
          <p className="text-foreground/70 leading-relaxed">{facts.description}</p>
        </div>
      )}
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
