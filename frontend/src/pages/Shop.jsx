import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { getProducts, SHOP_CATEGORIES } from '../util/shopApi';
import ProductCard from '../components/ProductCard';
import SpecimenGrid from '../components/SpecimenGrid';
import { getSpecimens } from '../util/groveApi';
import { isPlant } from '../util/kinds';

const Shop = () => {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [curios, setCurios] = useState([]);
  const [curiosLoading, setCuriosLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await getProducts(category === 'all' ? {} : { category });
        if (alive) {
          setProducts(Array.isArray(res.data) ? res.data : []);
          setError('');
        }
      } catch (err) {
        if (alive) setError(err.response ? 'Something went wrong on our end.' : 'Cannot reach the server - check your network.');
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [category]);

  // Curios: every grove specimen that is not a plant (Explore shows the plants)
  useEffect(() => {
    let alive = true;
    getSpecimens()
      .then((res) => {
        if (alive) setCurios((Array.isArray(res.data) ? res.data : []).filter((s) => !isPlant(s)));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setCuriosLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const chip = (id, label) => (
    <button
      key={id}
      onClick={() => setCategory(id)}
      className={`px-4 py-2 rounded-full border text-sm font-semibold transition-colors ${
        category === id ? 'bg-primary text-background border-primary' : 'bg-card border-border text-foreground/70 hover:text-foreground'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="font-display text-3xl tracking-wide mb-2 flex items-center gap-3">
          <Package size={28} /> Garden shop
        </h1>
        <p className="text-foreground/60 mb-8">Seeds, soil, tools and everything else to grow it yourself.</p>

        {(curiosLoading || curios.length > 0) && (
          <section className="mb-12">
            <h2 className="font-display text-2xl tracking-wide mb-1">Curios</h2>
            <p className="text-foreground/60 mb-6">Animals, fungi, minerals and artifacts from the grove: to look at and tend, not to buy.</p>
            <SpecimenGrid specimens={curios} loading={curiosLoading} />
          </section>
        )}

        <h2 className="font-display text-2xl tracking-wide mb-4">Supplies</h2>
        <div className="flex flex-wrap gap-2 mb-8">
          {chip('all', 'All')}
          {SHOP_CATEGORIES.map((c) => chip(c.id, c.label))}
        </div>

        {error && <p className="text-sm text-red-500 mb-6">{error}</p>}

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center text-foreground/60">
            <Package size={32} className="mx-auto mb-3 text-foreground/20" />
            The shop is still stocking up. Check back soon.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Shop;
