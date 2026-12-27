// Finds the Wikipedia page for a specimen or product name. Wikipedia titles are case-sensitive ("Monarch butterfly",
// not "Monarch Butterfly"), so each name is tried as written and in sentence case, longest name first, then with
// leading words dropped ("Antique Brass Compass" -> "Brass Compass" -> "Compass"), then a careful title search.
const UA = "zenBotanica/1.0 (learning project)";
const WIKI = "https://en.wikipedia.org";

const getJson = async (url: string): Promise<any> => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) return null;
    } catch {
      // network hiccup: fall through to one retry
    }
    await new Promise((res) => setTimeout(res, 400));
  }
  return null;
};
const summary = async (n: string): Promise<any> => {
  const w = await getJson(`${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(n.replace(/ /g, "_"))}`);
  return w && w.type === "standard" && w.extract ? w : null;
};
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const sentence = (t: string) => t.slice(0, 1).toUpperCase() + t.slice(1).toLowerCase();

// Names where the generic fallback would pick a wrong page. Only these titles are looked up from this list;
// if none of the listed pages exists, no embed is shown rather than a wrong one.
const OVERRIDES: Record<string, string[]> = {
  "petrified wood": ["Petrified wood"],
  "seven-spot ladybird": ["Coccinella septempunctata"],
  "terracotta pot": ["Flowerpot"],
  "mysterious glowing spore": ["Bioluminescence"],
};

const findWikiByTitle = async (title: string, allowSingleWord = true): Promise<any> => {
  const t = title.trim();
  if (!t) return null;
  const forced = OVERRIDES[t.toLowerCase()];
  if (forced) {
    for (const f of forced) {
      const s = await summary(f);
      if (s) return s;
    }
    return null;
  }
  const w = t.split(/\s+/);
  const cands = [t];
  for (let i = 1; i < w.length; i++) {
    if (allowSingleWord || w.length - i >= 2) cands.push(w.slice(i).join(" "));
  }
  const exact: string[] = [];
  for (const c of cands) for (const v of [c, sentence(c)]) if (!exact.includes(v)) exact.push(v);
  for (const c of exact) {
    const s = await summary(c);
    if (s) return s;
  }
  for (const c of cands) {
    const r = await getJson(`${WIKI}/w/rest.php/v1/search/title?q=${encodeURIComponent(c)}&limit=8`);
    const have = new Set(words(c));
    for (const p of r?.pages ?? []) {
      const tw = words(String(p.title || ""));
      if (tw.length > 0 && tw.every((x) => have.has(x))) {
        const s = await summary(String(p.title));
        if (s) return s;
      }
    }
  }
  return null;
};

export { findWikiByTitle };
