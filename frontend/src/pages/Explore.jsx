import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Leaf, Search } from 'lucide-react';
import { getSpecimens } from '../util/groveApi';
import SpecimenCard from '../components/SpecimenCard';
import SpecimenGridSkeleton from '../components/SpecimenGridSkeleton';
import {
  TABS, DEFAULT_TAB, isTab, AVAILABILITY, SORTS, DEFAULT_SORT,
  normalize, inTab, passesFilters, countActiveFilters, sortItems,
} from '../util/exploreTabs';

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

export default function Explore() {
  const { user } = useSelector((state) => state.avatar);
  const isAdmin = user?.role === 'curator';

  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab = isTab(rawTab) ? rawTab : DEFAULT_TAB;
  const tabLabel = TABS.find((t) => t.slug === tab).label;

  // ?tab=foo (unknown) falls back to Flora and the bad value is dropped from the address
  useEffect(() => {
    if (rawTab !== null && !isTab(rawTab)) {
      const next = new URLSearchParams(params);
      next.delete('tab');
      setParams(next, { replace: true, preventScrollReset: true });
    }
  }, [rawTab, params, setParams]);
  const goTab = (slug) => {
    const next = new URLSearchParams(params);
    next.set('tab', slug);
    setParams(next, { preventScrollReset: true });
  };

  const [specimens, setSpecimens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // filters live here, not per tab, so they stay put while you move between tabs
  const urlQ = params.get('q') || '';
  const [searchText, setSearchText] = useState(urlQ);
  const [q, setQ] = useState(urlQ.trim());
  const [availability, setAvailability] = useState('all');
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);

  // the navbar search sends people here with ?q=
  useEffect(() => {
    if (urlQ) setSearchText(urlQ);
  }, [urlQ]);

  const load = useCallback(async () => {
    try {
      const res = await getSpecimens();
      setSpecimens(Array.isArray(res.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response ? 'Something went wrong on our end.' : 'Cannot reach the server - check your network.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // small pause while typing so the grid does not rebuild on every key
  useEffect(() => {
    const id = setTimeout(() => setQ(searchText.trim()), 120);
    return () => clearTimeout(id);
  }, [searchText]);

  const items = useMemo(() => normalize(specimens), [specimens]);
  const passing = useMemo(() => items.filter((i) => passesFilters(i, { q, availability })), [items, q, availability]);
  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.slug, passing.filter((i) => inTab(i, t.slug)).length])),
    [passing],
  );
  const visible = useMemo(() => sortItems(passing.filter((i) => inTab(i, tab)), sortBy), [passing, tab, sortBy]);
  const activeFilters = countActiveFilters({ q, availability });

  const reset = () => {
    setSearchText('');
    setQ('');
    setAvailability('all');
    if (urlQ) {
      const next = new URLSearchParams(params);
      next.delete('q');
      setParams(next, { replace: true, preventScrollReset: true });
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="font-display text-3xl tracking-wide mb-2 flex items-center gap-3 md:text-4xl">
          <Leaf size={28} /> Explore Plants
        </h1>
        <p className="text-foreground/60 mb-8">Discover plants from the Frithgarth grove.</p>

        {/* tab bar: hairline-ruled, one underline that slides to the chosen tab */}
        <div className="relative border-t border-border">
          <div
            role="tablist"
            aria-label="Plant sections"
            className="flex gap-8 overflow-x-auto whitespace-nowrap border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((t) => {
              const active = t.slug === tab;
              return (
                <button
                  key={t.slug}
                  type="button"
                  role="tab"
                  id={`explore-tab-${t.slug}`}
                  aria-selected={active}
                  aria-controls="explore-panel"
                  onClick={() => goTab(t.slug)}
                  className={`relative shrink-0 py-3 font-display text-sm uppercase tracking-[0.18em] transition-colors ${
                    active ? 'text-foreground' : 'text-foreground/55 hover:text-foreground'
                  }`}
                >
                  {t.label}
                  <span className="tabular-nums text-foreground/50"> · {counts[t.slug]}</span>
                  {active && <motion.span layoutId="explore-tab-underline" className="absolute inset-x-0 -bottom-px h-0.5 bg-temptress" />}
                </button>
              );
            })}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent md:hidden" />
        </div>

        {/* filter strip: the same controls on every tab (no price: plants are tended, not bought) */}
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

        <div role="tabpanel" id="explore-panel" aria-labelledby={`explore-tab-${tab}`} className="mt-8 min-h-[32rem]">
          {loading ? (
            <SpecimenGridSkeleton count={8} />
          ) : visible.length === 0 ? (
            <div className="border border-border bg-card/60 p-12 text-center">
              <Leaf size={32} className="mx-auto mb-3 text-foreground/20" />
              <p className="font-display text-xl tracking-wide">No plants found in {tabLabel}</p>
              {activeFilters > 0 ? (
                <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-temptress underline">
                  Reset filters <span className="tabular-nums">({activeFilters})</span>
                </button>
              ) : (
                <p className="mt-2 text-sm text-foreground/60">This bed is still being planted. Check back soon.</p>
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
              {visible.map((item) => (
                <SpecimenCard key={item.id} specimen={item.raw} index={0} showAdminActions={isAdmin} onDeleted={load} />
              ))}
            </motion.div>
          )}
        </div>
      </div>
    </main>
  );
}
