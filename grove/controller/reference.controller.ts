import type { Response, Request } from "express";
import prisma from "../config/prisma-client.ts";

// Context blocks built from free public sources (Wikipedia, Wiktionary, Wikidata), cached for a day.
//   GET /specimen/:id/context   minerals: chemistry + geology; fauna/fungi/artifacts/unknown: etymology, history, culture
//   GET /specimen/reference     a short Wikipedia summary for a shop product, looked up by its name
// Every lookup is optional: when a source has nothing, that part is left out and the page hides the block.

const UA = "zenBotanica/1.0 (learning project)";
const TTL_MS = 24 * 60 * 60 * 1000;
const WIKI = "https://en.wikipedia.org";
const WIKT = "https://en.wiktionary.org";
const WD = "https://www.wikidata.org";
const cache = new Map<string, { at: number; data: any }>();

const getJson = async (url: string): Promise<any> => {
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  return r.json();
};
const safe = async (url: string): Promise<any> => getJson(url).catch(() => null);
const remember = (key: string, data: any) => {
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), data });
};
const recall = (key: string): any => {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < TTL_MS ? hit.data : null;
};

const wikiUrl = (n: string) => `${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(n.replace(/ /g, "_"))}`;
const standard = (w: any) => (w && w.type === "standard" && w.extract ? w : null);
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// exact page title first, then a careful search (accept a hit only when every word of its title is in the query)
const findWiki = async (names: string[]): Promise<any> => {
  for (const n of names.filter(Boolean)) {
    const direct = standard(await safe(wikiUrl(n)));
    if (direct) return direct;
    const r = await safe(`${WIKI}/w/rest.php/v1/search/title?q=${encodeURIComponent(n)}&limit=3`);
    const have = new Set(words(n));
    for (const p of r?.pages ?? []) {
      const tw = words(String(p.title || ""));
      if (tw.length > 0 && tw.every((w) => have.has(w))) {
        const hit = standard(await safe(wikiUrl(String(p.title))));
        if (hit) return hit;
      }
    }
  }
  return null;
};

// plain text of a whole article or dictionary entry, cut into its headed sections
const fullText = async (host: string, title: string): Promise<string> => {
  const r = await safe(`${host}/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(title)}`);
  return String(r?.query?.pages?.[0]?.extract || "");
};
const sectionsOf = (text: string): { head: string; body: string }[] => {
  const out: { head: string; body: string }[] = [];
  const re = /^(={2,4})\s*(.+?)\s*\1\s*$/gm;
  let last = 0;
  let head = "";
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ head, body: text.slice(last, m.index).trim() });
    head = m[2];
    last = re.lastIndex;
  }
  out.push({ head, body: text.slice(last).trim() });
  return out;
};
// first paragraphs of a section, cut at a sentence end near `max` characters
const clip = (body: string, max = 650): string => {
  const flat = body.split(/\n+/).map((p) => p.trim()).filter(Boolean).join(" ");
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return end > 200 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
};
const pick = (secs: { head: string; body: string }[], re: RegExp, used: Set<string>): string | null => {
  for (const s of secs) {
    if (s.head && !used.has(s.head) && re.test(s.head) && s.body.length > 40) {
      used.add(s.head);
      return clip(s.body);
    }
  }
  return null;
};

// ---- Wikidata ----
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
const tidyFormula = (f: string) =>
  f.replace(/\{\\displaystyle|\}$/g, "").replace(/_\{?(\d+)\}?/g, (_m, d: string) => d.split("").map((c) => SUB[c] || c).join("")).replace(/[{}\\]/g, "").trim();

const wdEntity = async (q: string): Promise<any> => {
  const s = await safe(`${WD}/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&limit=1&format=json`);
  const id = s?.search?.[0]?.id;
  if (!id) return null;
  const e = await safe(`${WD}/w/api.php?action=wbgetentities&ids=${id}&props=claims|descriptions|labels&languages=en&format=json`);
  const ent = e?.entities?.[id];
  return ent ? { id, label: ent.labels?.en?.value || q, description: ent.descriptions?.en?.value || "", claims: ent.claims || {} } : null;
};
const claimItems = (claims: any, prop: string): string[] =>
  (claims[prop] || []).map((c: any) => c?.mainsnak?.datavalue?.value?.id).filter(Boolean).slice(0, 4);
const claimStrings = (claims: any, prop: string): string[] =>
  (claims[prop] || []).map((c: any) => c?.mainsnak?.datavalue?.value).filter((v: any) => typeof v === "string").slice(0, 2);
const claimQuantity = (claims: any, prop: string): string | null => {
  const v = claims[prop]?.[0]?.mainsnak?.datavalue?.value;
  if (!v || v.amount === undefined) return null;
  const a = String(v.amount).replace("+", "");
  const lo = v.lowerBound !== undefined ? String(v.lowerBound).replace("+", "") : null;
  const hi = v.upperBound !== undefined ? String(v.upperBound).replace("+", "") : null;
  return lo && hi && lo !== hi ? `${lo}–${hi}` : a;
};
const labelsFor = async (ids: string[]): Promise<Record<string, string>> => {
  const uniq = [...new Set(ids)].slice(0, 40);
  if (uniq.length === 0) return {};
  const r = await safe(`${WD}/w/api.php?action=wbgetentities&ids=${uniq.join("|")}&props=labels&languages=en&format=json`);
  const out: Record<string, string> = {};
  for (const id of uniq) {
    const l = r?.entities?.[id]?.labels?.en?.value;
    if (l) out[id] = l;
  }
  return out;
};

const isSpecimenPlant = (kinds: string[]) => kinds.some((k) => ["FLORA", "HERB", "SEED"].includes(k));

const getSpecimenContext = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const key = `ctx:${id}`;
    const hit = recall(key);
    if (hit) {
      res.status(200).json(hit);
      return;
    }
    const specimen: any = await prisma.specimen.findUnique({ where: { id } });
    if (!specimen || specimen.deletedAt) {
      res.status(404).json({ message: "Specimen not found" });
      return;
    }
    const kinds: string[] = ([] as unknown[]).concat(specimen.kind ?? specimen.genre ?? []).map((k) => String(k).toUpperCase());
    const title = String(specimen.title || "").trim();
    const scientific = String(specimen.scientificName || "").trim();
    const isMineral = kinds.includes("MINERAL");
    if (!title || (isSpecimenPlant(kinds) && !isMineral)) {
      res.status(200).json({ available: false });
      return;
    }

    const wiki = await findWiki(isMineral ? [title] : [title, scientific, scientific.split(" ")[0]]);
    const wikiTitle: string = wiki?.title || title;
    const text = wiki ? await fullText(WIKI, wikiTitle) : "";
    const secs = sectionsOf(text);
    const used = new Set<string>();
    const sources: { name: string; url: string; note?: string }[] = [];
    if (wiki) sources.push({ name: "Wikipedia", url: wiki.content_urls?.desktop?.page ?? WIKI, note: "text under CC BY-SA 4.0" });

    const sections: { label: string; text: string }[] = [];
    const facts: { label: string; value: string }[] = [];
    const related: { label: string; values: string[] }[] = [];
    let type: "mineral" | "culture" = "culture";

    const ent = await wdEntity(wikiTitle);
    const claims = ent?.claims || {};

    if (isMineral) {
      type = "mineral";
      const chemistry = pick(secs, /chemi|composition|structure|crystal|mineralog|propert|physical/i, used);
      const geology = pick(secs, /geolog|formation|occurrence|origin|distribution|deposit|petrolog|natural/i, used);
      if (chemistry) sections.push({ label: "Chemistry", text: chemistry });
      if (geology) sections.push({ label: "Geology", text: geology });
      // Wikidata facts only when the entry really is a mineral/rock (has a formula, crystal system or hardness)
      const formula = claimStrings(claims, "P274")[0];
      const hardness = claimQuantity(claims, "P1088");
      const crystalIds = claimItems(claims, "P556");
      const typeIds = claimItems(claims, "P31");
      const lab = await labelsFor([...crystalIds, ...typeIds]);
      if (formula || hardness || crystalIds.length > 0) {
        if (formula) facts.push({ label: "Chemical formula", value: tidyFormula(formula) });
        if (crystalIds.length > 0 && lab[crystalIds[0]]) facts.push({ label: "Crystal system", value: lab[crystalIds[0]] });
        if (hardness) facts.push({ label: "Mohs hardness", value: hardness });
        const kindLabel = typeIds.map((t) => lab[t]).filter(Boolean)[0];
        if (kindLabel) facts.push({ label: "Classified as", value: kindLabel });
        sources.push({ name: "Wikidata", url: `${WD}/wiki/${ent.id}`, note: "CC0" });
      }
    } else {
      const etym = pick(secs, /etymolog|terminolog|^names?$/i, used);
      const history = pick(secs, /^(history|origin|origins|background|discovery|development|historical)/i, used);
      const culture = pick(secs, /cultur|symbol|folklore|myth|societ|tradition|religio|trade|significance|popular|ethno|\buses?\b|human/i, used);
      // the dictionary: only for a one-word subject (e.g. "Compass"), so "can" is never mistaken for "Antique Watering Can"
      const oneWord = /^[A-Za-z-]+$/.test(wikiTitle) ? wikiTitle.toLowerCase() : "";
      let wiktEtym: string | null = null;
      if (oneWord) {
        const wt = sectionsOf(await fullText(WIKT, oneWord));
        const eng = wt.findIndex((s) => /^English$/i.test(s.head));
        const pool = eng >= 0 ? wt.slice(eng + 1) : wt;
        const e = pool.find((s) => /^Etymology/i.test(s.head) && s.body.length > 20);
        if (e) {
          wiktEtym = clip(e.body, 500);
          sources.push({ name: "Wiktionary", url: `${WIKT}/wiki/${encodeURIComponent(oneWord)}`, note: "CC BY-SA 4.0" });
        }
      }
      if (wiktEtym || etym) sections.push({ label: "Word origin", text: wiktEtym || (etym as string) });
      if (history) sections.push({ label: "History", text: history });
      if (culture) sections.push({ label: "Cultural use", text: culture });
      const ids: string[] = [];
      const wanted: [string, string][] = [["P31", "Kind of thing"], ["P279", "A type of"], ["P138", "Named after"], ["P2579", "Studied in"], ["P361", "Part of"]];
      const found: [string, string[]][] = wanted.map(([p, l]) => [l, claimItems(claims, p)]);
      found.forEach(([, v]) => ids.push(...v));
      const lab = await labelsFor(ids);
      for (const [label, vals] of found) {
        const names = vals.map((v) => lab[v]).filter(Boolean);
        if (names.length > 0) related.push({ label, values: names });
      }
      if (related.length > 0) sources.push({ name: "Wikidata", url: `${WD}/wiki/${ent.id}`, note: "CC0" });
    }

    const data = {
      available: sections.length > 0 || facts.length > 0 || related.length > 0,
      type,
      heading: type === "mineral" ? "Mineral chemistry & geology" : "Word, history & culture",
      facts,
      sections,
      related,
      sources,
    };
    if (data.available) remember(key, data);
    res.status(200).json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "An error occurred";
    res.status(500).json({ message });
  }
};

// "Okra (bhindi) seeds" -> "Okra seeds"; "Watering can, 2 litre" -> "Watering can"
const cleanProductName = (raw: string): string =>
  raw.replace(/\([^)]*\)/g, " ").split(",")[0].replace(/\b\d+(\.\d+)?\s*(kg|g|ml|l|litre|litres|inch|ft|m|cm|mm|pack of \d+)\b/gi, " ").replace(/\s+/g, " ").trim();

const getReference = async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = String(req.query.name || "").slice(0, 80);
    const name = cleanProductName(raw);
    if (!name) {
      res.status(200).json({ available: false });
      return;
    }
    const key = `ref:${name.toLowerCase()}`;
    const hit = recall(key);
    if (hit) {
      res.status(200).json(hit);
      return;
    }
    const trimmed = name.replace(/\b(seeds?|pack|block|set|kit)\b/gi, " ").replace(/\s+/g, " ").trim();
    const wiki = await findWiki([name, trimmed !== name ? trimmed : ""]);
    const data = wiki
      ? {
          available: true,
          title: String(wiki.title || name),
          description: String(wiki.extract),
          thumbnail: wiki.thumbnail?.source ?? null,
          sources: [{ name: "Wikipedia", url: wiki.content_urls?.desktop?.page ?? WIKI, note: "text under CC BY-SA 4.0; image credit is on the article page" }],
        }
      : { available: false };
    if (data.available) remember(key, data);
    res.status(200).json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "An error occurred";
    res.status(500).json({ message });
  }
};

export { getSpecimenContext, getReference };
