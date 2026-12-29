import { useEffect, useState } from 'react';
import { Gem, BookOpen } from 'lucide-react';
import Plate from './Plate';
import { getSpecimenContext } from '../util/groveApi';

// Minerals: chemistry and geology. Plants, fauna, fungi, artifacts and unknown specimens: word origin, history, cultural use.
// Always renders: when the free sources have nothing to say the panel says so; onAvailable (optional) still tells the page,
// so the page can give the room to its neighbour. On desktop the panel is height-bound and scrolls inside.
const SpecimenContext = ({ specimenId, onAvailable }) => {
  const [ctx, setCtx] = useState(null);

  useEffect(() => {
    let alive = true;
    setCtx(null);
    getSpecimenContext(specimenId)
      .then((res) => {
        if (!alive) return;
        setCtx(res.data);
        if (onAvailable) onAvailable(Boolean(res.data && res.data.available));
      })
      .catch(() => {
        if (!alive) return;
        setCtx(null);
        if (onAvailable) onAvailable(false);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specimenId]);

  const empty = !ctx || !ctx.available;
  if (empty) {
    return (
      <Plate className="min-w-0 p-6 md:p-8 lg:h-full lg:overflow-y-auto">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground/60 mb-3">
          <BookOpen size={16} /> Word, history &amp; culture
        </h2>
        <p className="leading-relaxed text-foreground/60">{ctx ? 'The free sources have nothing written on this one yet.' : 'Reading the sources…'}</p>
      </Plate>
    );
  }
  const Icon = ctx.type === 'mineral' ? Gem : BookOpen;

  return (
    <Plate className="min-w-0 p-6 md:p-8 lg:h-full lg:overflow-y-auto">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground/60 mb-3">
        <Icon size={16} /> {ctx.heading}
      </h2>
      {ctx.facts && ctx.facts.length > 0 && (
        <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          {ctx.facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="font-display text-[0.65rem] font-bold uppercase tracking-[0.18em] text-foreground/50">{f.label}</dt>
              <dd className="font-accent text-lg italic">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {(ctx.sections || []).map((s) => (
        <div key={s.label} className="mb-3">
          <h3 className="font-display text-[0.65rem] font-bold uppercase tracking-[0.18em] text-foreground/50 mb-1">{s.label}</h3>
          <p className="text-foreground/70 leading-relaxed">{s.text}</p>
        </div>
      ))}
      {ctx.related && ctx.related.length > 0 && (
        <div className="mb-3 space-y-2">
          {ctx.related.map((r) => (
            <div key={r.label} className="flex flex-wrap items-center gap-2">
              <span className="font-display text-[0.65rem] font-bold uppercase tracking-[0.18em] text-foreground/50">{r.label}</span>
              {r.values.map((v) => (
                <span key={v} className="rounded-full border border-border px-3 py-0.5 text-sm capitalize">{v}</span>
              ))}
            </div>
          ))}
        </div>
      )}
      {ctx.sources && ctx.sources.length > 0 && (
        <p className="text-xs text-foreground/50">
          Sources:{' '}
          {ctx.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && ' · '}
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">{source.name}</a>
              {source.note ? ` (${source.note})` : ''}
            </span>
          ))}
        </p>
      )}
    </Plate>
  );
};

export default SpecimenContext;
