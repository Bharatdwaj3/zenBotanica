import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Package, Search } from 'lucide-react';
import { getProducts } from '../util/shopApi';
import { getSpecimens } from '../util/groveApi';
import { isPlant } from '../util/kinds';
import ProductCard from '../components/ProductCard';
import SpecimenCard from '../components/SpecimenCard';
import {
  TABS, DEFAULT_TAB, isTab, AVAILABILITY, PRICE_BRACKETS, SORTS,
  normalize, passesFilters, countActiveFilters, sortItems,
} from '../util/shopTabs';

// One small text control: hairline underline when chosen, no pill.
const Choice = ({ active, onClick, children }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`border-b-2 py-1 text-sm transition-colors ${
      active ? 'border-temptress font-semibold text-foreground' : 'border-transparent text-foreground/55 hover:text-foreground'
    }`}
  >
    {children}
  </button>
);

const Shop = () => {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab = isTab(rawTab) ? rawTab : DEFAULT_TAB;
  const tabLabel = TABS.find((t) => t.slug === tab).label;

  // ?tab=foo (unknown) falls back to Tools and the bad value is dropped from the address
  useEffect(() => {
    if (rawTab !== null && !isTab(rawTab)) setParams({}, { replace: true, preventScrollReset: true });
  }, [rawTab, setParams]);
  const goTab = (slug) => setParams({ tab: slug }, { preventScrollReset: true });

  const [products, setProducts] = useState([]);
  const [curios, setCurios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // filters live here, not per tab, so they stay put while you move between tabs
  const [searchText, setSearchText] = useState('');
  const [q, setQ] = useState('');
  const [availability, setAvailability] = useState('all');
  const [price, setPrice] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [prod, spec] = await Promise.allSettled([getProducts({}), getSpecimens()]);
        if (!alive) return;
        if (prod.status === 'fulfilled') {
          setProducts(Array.isArray(prod.value.data) ? prod.value.data : []);
          setError('');
        } else {
          const err = prod.reason;
          setError(err?.response ? 'Something went wrong on our end.' : 'Cannot reach the server - check your network.');
        }
        if (spec.status === 'fulfilled') {
          setCurios((Array.isArray(spec.value.data) ? spec.value.data : []).filter((s) => !isPlant(s)));
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, []);

  // small pause while typing so the grid does not rebuild on every key
  useEffect(() => {
    const id = setTimeout(() => setQ(searchText.trim()), 120);
    return () => clearTimeout(id);
  }, [searchText]);

  const items = useMemo(() => normalize(products, curios), [products, curios]);
  const passing = useMemo(() => items.filter((i) => passesFilters(i, { q, availability, price })), [items, q, availability, price]);
  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.slug, passing.filter((i) => i.tab === t.slug).length])),
    [passing],
  );
  const visible = useMemo(() => sortItems(passing.filter((i) => i.tab === tab), sortBy), [passing, tab, sortBy]);
  const activeFilters = countActiveFilters({ q, availability, price });

  const reset = () => {
    setSearchText('');
    setQ('');
    setAvailability('all');
    setPrice('all');
  };

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="font-display text-3xl tracking-wide mb-2 flex items-center gap-3">
          <Package size={28} /> Garden shop
        </h1>
        <p className="text-foreground/60 mb-8">Seeds, soil, tools and everything else to grow it yourself.</p>

        {/* tab bar: hairline-ruled, one underline that slides to the chosen tab */}
        <div className="relative border-t border-border">
          <div
            role="tablist"
            aria-label="Shop sections"
            className="flex gap-8 overflow-x-auto whitespace-nowrap border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((t) => {
              const active = t.slug === tab;
              return (
                <button
                  key={t.slug}
                  type="button"
                  role="tab"
                  id={`shop-tab-${t.slug}`}
                  aria-selected={active}
                  aria-controls="shop-panel"
                  onClick={() => goTab(t.slug)}
                  className={`relative shrink-0 py-3 font-display text-sm uppercase tracking-[0.18em] transition-colors ${
                    active ? 'text-foreground' : 'text-foreground/55 hover:text-foreground'
                  }`}
                >
                  {t.label}
                  <span className="tabular-nums text-foreground/50"> · {counts[t.slug]}</span>
                  {active && <motion.span layoutId="shop-tab-underline" className="absolute inset-x-0 -bottom-px h-0.5 bg-temptress" />}
                </button>
              );
            })}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent md:hidden" />
        </div>

        {/* universal filter strip: the same four controls on every tab */}
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4 border-b border-border py-4">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 border-b border-foreground/30 focus-within:border-temptress sm:max-w-xs">
            <Search size={14} className="shrink-0 text-foreground/50" aria-hidden="true" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={`Search within ${tabLabel}...`}
              aria-label={`Search within ${tabLabel}`}
              className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-foreground/40"
            />
          </label>
          <div role="group" aria-label="Availability" className="flex gap-4">
            {AVAILABILITY.map((a) => (
              <Choice key={a.id} active={availability === a.id} onClick={() => setAvailability(a.id)}>{a.label}</Choice>
            ))}
          </div>
          <div role="group" aria-label="Price" className="flex flex-wrap gap-x-4">
            {PRICE_BRACKETS.map((b) => (
              <Choice key={b.id} active={price === b.id} onClick={() => setPrice(b.id)}>{b.label}</Choice>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-4">
            {activeFilters > 0 && (
              <button type="button" onClick={reset} className="text-sm font-semibold text-temptress underline">
                Reset filters <span className="tabular-nums">({activeFilters})</span>
              </button>
            )}
            <label className="flex items-center gap-2 text-sm text-foreground/60">
              Sort
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="border-b border-foreground/30 bg-transparent py-1 text-sm text-foreground outline-none focus:border-temptress"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {error && <p className="mt-6 text-sm text-red-500">{error}</p>}

        <div role="tabpanel" id="shop-panel" aria-labelledby={`shop-tab-${tab}`} className="mt-8 min-h-[32rem]">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : visible.length === 0 ? (
            <div className="border border-border bg-card/60 p-12 text-center">
              <Package size={32} className="mx-auto mb-3 text-foreground/20" />
              <p className="font-display text-xl tracking-wide">No specimens found in {tabLabel}</p>
              {activeFilters > 0 ? (
                <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-temptress underline">
                  Reset filters <span className="tabular-nums">({activeFilters})</span>
                </button>
              ) : (
                <p className="mt-2 text-sm text-foreground/60">This shelf is still being stocked. Check back soon.</p>
              )}
            </div>
          ) : (
            <motion.div
              key={tab}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16 }}
              className="grid grid-cols-1 gap-5 tabular-nums sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 [&_.content-card]:rounded-[4px] [&_.content-card]:border [&_.content-card]:border-border [&_.content-card]:shadow-none"
            >
              {visible.map((item) =>
                item.type === 'product' ? (
                  <ProductCard key={`p${item.id}`} product={item.raw} index={0} />
                ) : (
                  <SpecimenCard key={`c${item.id}`} specimen={item.raw} index={0} />
                ),
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Shop;
