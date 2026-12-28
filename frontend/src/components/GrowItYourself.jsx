import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../util/shopApi';
import { getKit } from '../util/groveApi';
import ProductCard from './ProductCard';

const SIX = 6;
const hasImage = (p) => Boolean(p.imageUrl); // no monogram blocks in the mosaic: only products with a photo

// Exactly six products: the ones linked to this plant first, then the rest of the shop, one category at a time,
// starting at a different category (and a different product inside it) for each plant.
const pickSix = (linkedList, all, seed) => {
  const n = Number(seed) || 0;
  const chosen = linkedList.slice(0, SIX);
  const have = new Set(chosen.map((p) => p.id));
  const byCategory = {};
  all.filter((p) => !have.has(p.id)).forEach((p) => {
    (byCategory[p.category] = byCategory[p.category] || []).push(p);
  });
  const categories = Object.keys(byCategory).sort();
  categories.forEach((c) => {
    const r = n % byCategory[c].length;
    byCategory[c] = byCategory[c].slice(r).concat(byCategory[c].slice(0, r));
  });
  let i = n;
  while (chosen.length < SIX && categories.some((c) => byCategory[c].length > 0)) {
    const next = byCategory[categories[i % categories.length]].shift();
    i += 1;
    if (next) chosen.push(next);
  }
  return chosen;
};

// Shows shop products linked to this plant; if none are linked yet, a few from the shop instead.
const GrowItYourself = ({ specimenId, refreshKey = 0 }) => {
  const [products, setProducts] = useState([]);
  const [linked, setLinked] = useState(false);
  const [hasKit, setHasKit] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await getProducts({ plantId: specimenId });
        let list = Array.isArray(res.data) ? res.data : [];
        const isLinked = list.length > 0;
        const all = await getProducts();
        const everything = Array.isArray(all.data) ? all.data : [];
        // the approved kit for this plant goes first, whatever the photos look like
        const kitRes = await getKit(specimenId).catch(() => ({ data: [] }));
        const kitIds = new Set((Array.isArray(kitRes.data) ? kitRes.data : []).map((k) => k.productId));
        const kit = everything.filter((p) => kitIds.has(p.id));
        const rest = list.filter((p) => hasImage(p) && !kitIds.has(p.id));
        if (alive) {
          setProducts(pickSix([...kit, ...rest], everything.filter(hasImage), specimenId));
          setLinked(isLinked);
          setHasKit(kit.length > 0);
        }
      } catch (err) {
        if (alive) setProducts([]);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [specimenId, refreshKey]);

  if (products.length === 0) return null;

  return (
    <section className="min-w-0">
      <div className="ornament-rule mb-6" aria-hidden="true" />
      <div className="flex items-end justify-between mb-4">
        <h2 className="font-display text-2xl tracking-wide">{hasKit ? 'Kit for this plant' : linked ? 'Grow it yourself' : 'From the shop'}</h2>
        <Link to="/shop" className="text-sm text-primary font-semibold">Visit the shop</Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </section>
  );
};

export default GrowItYourself;
