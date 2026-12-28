// Explore: three tabs over the plants of the grove. Pure functions only, so the page stays small and this file can be tested on its own.

export const TABS = [
  { slug: 'flora', label: 'Flora', kind: 'FLORA' },
  { slug: 'herbs', label: 'Herbs', kind: 'HERB' },
  { slug: 'seeds', label: 'Seeds', kind: 'SEED' },
];
export const DEFAULT_TAB = 'flora';
export const isTab = (slug) => TABS.some((t) => t.slug === slug);

export const LOW_STOCK = 2; // at or under this many copies a plant counts as "Low / Rare"

export const AVAILABILITY = [
  { id: 'all', label: 'All' },
  { id: 'in-stock', label: 'In stock' },
  { id: 'low-rare', label: 'Low / Rare' },
];

export const SORTS = [
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'Name (A–Z)' },
  { id: 'available', label: 'Most available' },
];
export const DEFAULT_SORT = 'newest';

const kindsOf = (s) => (Array.isArray(s.kind) ? s.kind : [s.kind]).filter(Boolean).map((k) => String(k).toUpperCase());
const availabilityOf = (n) => (n <= 0 ? 'out' : n <= LOW_STOCK ? 'low-rare' : 'in-stock');

// plants only; test rows from the role audit are left out; a plant listed under two kinds shows on both tabs
export const normalize = (specimens = []) => {
  const seen = new Set();
  const out = [];
  specimens.forEach((s) => {
    const kinds = kindsOf(s);
    if (!TABS.some((t) => kinds.includes(t.kind))) return;
    if (/zbaudit/i.test(String(s.title || ''))) return;
    if (seen.has(s.id)) return;
    seen.add(s.id);
    const stock = Number(s.availableStock) || 0;
    out.push({
      id: s.id,
      raw: s,
      name: String(s.title || ''),
      text: `${s.title || ''} ${s.cultivator || ''} ${s.scientificName || ''} ${s.nursery || ''}`.toLowerCase(),
      kinds,
      stockCount: stock,
      availability: availabilityOf(stock),
      createdAt: s.createdAt || null,
      order: out.length,
    });
  });
  return out;
};

export const inTab = (item, slug) => {
  const tab = TABS.find((t) => t.slug === slug);
  return Boolean(tab) && item.kinds.includes(tab.kind);
};

export const passesFilters = (item, { q = '', availability = 'all' }) => {
  if (q && !item.text.includes(q.toLowerCase())) return false;
  if (availability !== 'all' && item.availability !== availability) return false;
  return true;
};

export const countActiveFilters = ({ q = '', availability = 'all' }) => (q.trim() ? 1 : 0) + (availability !== 'all' ? 1 : 0);

const when = (i) => Date.parse(i.createdAt) || 0;
export const sortItems = (list, sortBy) => {
  const sorters = {
    newest: (a, b) => when(b) - when(a) || Number(b.id) - Number(a.id),
    name: (a, b) => a.name.localeCompare(b.name),
    available: (a, b) => b.stockCount - a.stockCount || a.name.localeCompare(b.name),
  };
  return [...list].sort(sorters[sortBy] || sorters[DEFAULT_SORT]);
};
