import type { Response, Request } from "express";
import prisma from "../config/prisma-client.ts";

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
    const wikiUrl = (n: string) => `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(n.replace(/ /g, "_"))}`;
    const standard = (w: any) => (w && w.type === "standard" && w.extract ? w : null);
    const [gbif, wikiRaw] = await Promise.all([
      scientific ? getJson(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(scientific)}`).catch(() => null) : Promise.resolve(null),
      getJson(wikiUrl(name)).catch(() => null),
    ]);
    const matched = Boolean(gbif && gbif.usageKey && gbif.matchType !== "NONE");
    let wiki = standard(wikiRaw);
    // no page for the species: fall back to its genus page
    if (!wiki && scientific.includes(" ")) wiki = standard(await getJson(wikiUrl(scientific.split(" ")[0])).catch(() => null));
    const sources: { name: string; url: string; note?: string }[] = [];
    if (matched) sources.push({ name: "GBIF Backbone Taxonomy", url: `https://www.gbif.org/species/${gbif.usageKey}` });
    if (wiki) sources.push({ name: "Wikipedia", url: wiki.content_urls?.desktop?.page ?? "https://en.wikipedia.org", note: "text under CC BY-SA 4.0; image credit is on the article page" });
    const data = {
      available: matched || Boolean(wiki),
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
      description: wiki ? wiki.extract : null,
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
