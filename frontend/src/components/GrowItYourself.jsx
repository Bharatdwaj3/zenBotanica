import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../util/shopApi';
import ProductCard from './ProductCard';

// Shows shop products linked to this plant; if none are linked yet, a few from the shop instead.
const GrowItYourself = ({ specimenId }) => {
  const [products, setProducts] = useState([]);
  const [linked, setLinked] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await getProducts({ plantId: specimenId });
        let list = Array.isArray(res.data) ? res.data : [];
        const isLinked = list.length > 0;
        if (!isLinked) {
          const all = await getProducts();
          list = Array.isArray(all.data) ? all.data : [];
        }
        if (alive) {
          setProducts(list.slice(0, 4));
          setLinked(isLinked);
        }
      } catch (err) {
        if (alive) setProducts([]);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [specimenId]);

  if (products.length === 0) return null;

  return (
    <section className="mt-12">
      <div className="ornament-rule mb-6" aria-hidden="true" />
      <div className="flex items-end justify-between mb-4">
        <h2 className="font-display text-2xl tracking-wide">{linked ? 'Grow it yourself' : 'From the shop'}</h2>
        <Link to="/shop" className="text-sm text-primary font-semibold">Visit the shop</Link>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4">
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </section>
  );
};

export default GrowItYourself;
