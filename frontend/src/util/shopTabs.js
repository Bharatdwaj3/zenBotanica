// Garden shop: four tabs over two kinds of things, products (bought) and curios (non-plant specimens, looked at).
// Pure functions only, so the page stays small and this file can be tested on its own.

export const TABS = [
  { slug: 'tools', label: 'Tools' },
  { slug: 'plant-friends', label: 'Plant-Friends' },
  { slug: 'soil-supplements', label: 'Soil & Supplements' },
  { slug: 'instruments', label: 'Instruments' },
];
export const DEFAULT_TAB = 'tools';
export const isTab = (slug) => TABS.some((t) => t.slug === slug);

// product category -> tab. Anything unlisted lands on Tools.
const PRODUCT_TAB = {
  tools: 'tools',
  protection: 'tools',
  seeds: 'soil-supplements',
  'soil-feed': 'soil-supplements',
  planters: 'instruments',
  irrigation: 'instruments',
};
export const LOW_PRODUCT_STOCK = 30; // at or under this many in stock a product counts as "Low / Rare"
export const LOW_CURIO_STOCK = 2;

const kindsOf = (s) => (Array.isArray(s.kind) ? s.kind : [s.kind]).filter(Boolean).map((k) => String(k).toUpperCase());
const availabilityOf = (n, low) => (n <= 0 ? 'out' : n <= low ? 'low-rare' : 'in-stock');

export const normalize = (products = [], curios = []) => {
  const seen = new Set();
  const out = [];
  const add = (item) => {
    const key = `${item.type}:${item.name.trim().toLowerCase()}`;
    if (seen.has(key)) return; // a repeated mock row is shown once
    seen.add(key);
    out.push({ ...item, order: out.length });
  };
  products.forEach((p) =>
    add({
      type: 'product',
      id: p.id,
      raw: p,
      name: String(p.name || ''),
      text: `${p.name || ''} ${p.description || ''}`.toLowerCase(),
      tab: PRODUCT_TAB[p.category] || 'tools',
      price: Number(p.price),
      stockCount: Number(p.stock) || 0,
      availability: availabilityOf(Number(p.stock) || 0, LOW_PRODUCT_STOCK),
      createdAt: p.createdAt || null,
      featured: Boolean(p.certified),
    }),
  );
  curios.forEach((s) =>
    add({
      type: 'curio',
      id: s.id,
      raw: s,
      name: String(s.title || ''),
      text: `${s.title || ''} ${s.cultivator || ''} ${s.scientificName || ''}`.toLowerCase(),
      tab: kindsOf(s).includes('FAUNA') ? 'plant-friends' : 'instruments',
      price: null,
      stockCount: Number(s.availableStock) || 0,
      availability: availabilityOf(Number(s.availableStock) || 0, LOW_CURIO_STOCK),
      createdAt: s.createdAt || null,
      featured: Boolean(s.featured || s.isFeatured),
    }),
  );
  return out;
};

export const PRICE_BRACKETS = [
  { id: 'all', label: 'All' },
  { id: 'under', label: 'Under ₹100' },
  { id: 'mid', label: 'Mid' },
  { id: 'curator', label: 'Curator ₹400+' },
];
const inBracket = (price, id) => (id === 'under' ? price < 100 : id === 'mid' ? price >= 100 && price < 400 : id === 'curator' ? price >= 400 : true);

export const AVAILABILITY = [
  { id: 'all', label: 'All' },
  { id: 'in-stock', label: 'In stock' },
  { id: 'low-rare', label: 'Low / Rare' },
];

export const SORTS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: Low → High' },
  { id: 'price-desc', label: 'Price: High → Low' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'Name (A–Z)' },
];

// filters apply to every tab alike; a curio has no price, so any price bracket hides curios
export const passesFilters = (item, { q = '', availability = 'all', price = 'all' }) => {
  if (q && !item.text.includes(q.toLowerCase())) return false;
  if (availability !== 'all' && item.availability !== availability) return false;
  if (price !== 'all' && (item.price === null || !inBracket(item.price, price))) return false;
  return true;
};

export const countActiveFilters = ({ q = '', availability = 'all', price = 'all' }) =>
  (q.trim() ? 1 : 0) + (availability !== 'all' ? 1 : 0) + (price !== 'all' ? 1 : 0);

const when = (i) => Date.parse(i.createdAt) || 0;
export const sortItems = (list, sortBy) => {
  const byPrice = (dir) => (a, b) => {
    if (a.price === null && b.price === null) return a.order - b.order;
    if (a.price === null) return 1; // unpriced curios go last
    if (b.price === null) return -1;
    return (a.price - b.price) * dir || a.order - b.order;
  };
  const sorters = {
    featured: (a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order,
    'price-asc': byPrice(1),
    'price-desc': byPrice(-1),
    newest: (a, b) => when(b) - when(a) || Number(b.id) - Number(a.id),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return [...list].sort(sorters[sortBy] || sorters.featured);
};
