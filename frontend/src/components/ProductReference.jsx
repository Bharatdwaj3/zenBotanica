import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import Plate from './Plate';
import { getProductReference } from '../util/groveApi';

// A short Wikipedia description of what the product is (e.g. a watering can). Hidden when nothing is found.
const ProductReference = ({ name, onAvailable }) => {
  const [ref, setRef] = useState(null);

  useEffect(() => {
    let alive = true;
    setRef(null);
    if (!name) return undefined;
    getProductReference(name)
      .then((res) => {
        if (!alive) return;
        setRef(res.data);
        if (onAvailable) onAvailable(Boolean(res.data && res.data.available));
      })
      .catch(() => {
        if (!alive) return;
        setRef(null);
        if (onAvailable) onAvailable(false);
      });
    return () => { alive = false; };
  }, [name]);

  if (!ref || !ref.available) return null;

  return (
    <Plate className="h-full min-w-0 p-6 md:p-8">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-foreground/60 mb-3">
        <Info size={16} /> About: {ref.title}
      </h2>
      <div className="mb-3 flex gap-4">
        {ref.thumbnail && (
          <img
            src={ref.thumbnail}
            alt={ref.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-24 w-24 shrink-0 rounded-md bg-peach/60 object-cover"
          />
        )}
        <p className="text-foreground/70 leading-relaxed">{ref.description}</p>
      </div>
      {ref.sources && ref.sources.length > 0 && (
        <p className="text-xs text-foreground/50">
          Sources:{' '}
          {ref.sources.map((source) => (
            <span key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">{source.name}</a>
              {source.note ? ` (${source.note})` : ''}
            </span>
          ))}
        </p>
      )}
    </Plate>
  );
};

export default ProductReference;
