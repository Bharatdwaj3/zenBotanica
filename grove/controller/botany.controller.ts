import type { Response, Request } from "express";
import prisma from "../config/prisma-client.ts";
import { findWikiByTitle } from "./wikititle.ts";

const UA = "zenBotanica/1.0 (learning project)";
const TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<number, { at: number; data: unknown }>();

const getJson = async (url: string): Promise<any> => {
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  return r.json();
};

// Public botanical facts for one plant: taxonomy from GBIF, description from Wikipedia.
// Cached for a day so the details page never hammers the two free services.
const getBotanyFacts = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < TTL_MS) {
      res.status(200).json(hit.data);
      return;
    }
    const specimen = await prisma.specimen.findUnique({ where: { id } });
    if (!specimen || specimen.deletedAt) {
      res.status(404).json({ message: "Specimen not found" });
      return;
    }
    const scientific = ((specimen as { scientificName?: string | null }).scientificName || "").trim();
    const title = String((specimen as { title?: string | null }).title || "").trim();
    // plants use their scientific name; minerals, antiques and the like fall back to their title on Wikipedia only
    const name = scientific || title;
    if (!name) {
      res.status(200).json({ available: false });
      return;
    }
    const WIKI = "https://en.wikipedia.org";
    const wikiUrl = (n: string) => `${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(n.replace(/ /g, "_"))}`;
    const standard = (w: any) => (w && w.type === "standard" && w.extract ? w : null);
    const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    // search fallback: accept a hit only when every word of its title is in the specimen's name ("Compass" fits "Antique Brass Compass")
    const searchHit = async (q: string) => {
      const r = await getJson(`${WIKI}/w/rest.php/v1/search/title?q=${encodeURIComponent(q)}&limit=3`).catch(() => null);
      const have = new Set(words(q));
      for (const p of r?.pages ?? []) {
        const tw = words(String(p.title || ""));
        if (tw.length > 0 && tw.every((w) => have.has(w))) return standard(await getJson(wikiUrl(String(p.title))).catch(() => null));
      }
      return null;
    };
    // last resort: Wikidata's one-line description (CC0)
    const wikidataLine = async (q: string) => {
      const r = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&limit=1&format=json`).catch(() => null);
      const e = r?.search?.[0];
      return e && e.description ? { label: String(e.label || q), description: String(e.description), url: String(e.concepturi || e.url || "https://www.wikidata.org") } : null;
    };
    const [gbif, wikiRaw] = await Promise.all([
      scientific ? getJson(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(scientific)}`).catch(() => null) : Promise.resolve(null),
      getJson(wikiUrl(name)).catch(() => null),
    ]);
    const matched = Boolean(gbif && gbif.usageKey && gbif.matchType !== "NONE");
    let wiki = standard(wikiRaw);
    // no page under the exact name: genus page, then a careful search, then Wikidata's one-liner
    if (!wiki && scientific.includes(" ")) wiki = standard(await getJson(wikiUrl(scientific.split(" ")[0])).catch(() => null));
    if (!wiki) wiki = await searchHit(name);
    if (!wiki) wiki = await findWikiByTitle(title);
    const wd = wiki ? null : await wikidataLine(name);
    const sources: { name: string; url: string; note?: string }[] = [];
    if (matched) sources.push({ name: "GBIF Backbone Taxonomy", url: `https://www.gbif.org/species/${gbif.usageKey}` });
    if (wiki) sources.push({ name: "Wikipedia", url: wiki.content_urls?.desktop?.page ?? "https://en.wikipedia.org", note: "text under CC BY-SA 4.0; image credit is on the article page" });
    if (wd) sources.push({ name: "Wikidata", url: wd.url, note: "CC0" });
    const data = {
      available: matched || Boolean(wiki) || Boolean(wd),
      scientificName: matched ? gbif.scientificName : scientific || null,
      subject: scientific ? "plant" : "specimen",
      rank: matched ? gbif.rank ?? null : null,
      status: matched ? gbif.status ?? null : null,
      family: matched ? gbif.family ?? null : null,
      genus: matched ? gbif.genus ?? null : null,
      order: matched ? gbif.order ?? null : null,
      kingdom: matched ? gbif.kingdom ?? null : null,
      phylum: matched ? gbif.phylum ?? null : null,
      class: matched ? gbif.class ?? null : null,
      description: wiki ? wiki.extract : wd ? `${wd.label}: ${wd.description}` : null,
      thumbnail: wiki?.thumbnail?.source ?? null,
      wikiTitle: wiki?.title ?? null,
      sources,
    };
    if (data.available) {
      if (cache.size > 500) cache.clear();
      cache.set(id, { at: Date.now(), data });
    }
    res.status(200).json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "An error occurred";
    res.status(500).json({ message });
  }
};

export { getBotanyFacts };
