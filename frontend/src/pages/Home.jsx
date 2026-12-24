import React, { useEffect, useState } from "react";
import { Footer } from "../layout/index";
import { Hero } from "../components/Hero";
import { ValueProp } from "../components/ValueProp";
import Flourish from "../components/Flourish";
import SimilarSpecimensRow from "../components/SimilarSpecimensRow";
import { getTrending, getFeatured, getNewArrivals } from "../util/groveApi";

export default function Home() {
  const [trending, setTrending] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);

  useEffect(() => {
    Promise.all([getTrending(12, 30), getNewArrivals(20)])
      .then(([t, a]) => {
        const real = t.data.slice(0, 6);
        const taken = new Set(real.map((s) => s.id));
        const topUp = a.data.slice(6).filter((s) => !taken.has(s.id));
        setTrending([...real, ...topUp].slice(0, 6));
      })
      .catch(() => setTrending([]));
    getFeatured().then((res) => setFeatured(res.data)).catch(() => setFeatured([]));
    getNewArrivals(12).then((res) => setNewArrivals(res.data)).catch(() => setNewArrivals([]));
  }, []);

  // New Arrivals never repeats a plant already shown in Trending
  const trendingIds = new Set(trending.map((s) => s.id));
  const freshArrivals = newArrivals.filter((s) => !trendingIds.has(s.id)).slice(0, 6);

  // up to 8 plants with photos, newest first, no repeats: the hero collage
  const collage = [...newArrivals, ...trending, ...featured]
    .filter((s, i, all) => s?.coverUrl && all.findIndex((x) => x.id === s.id) === i)
    .slice(0, 8);

  return (
    <main className="bg-background text-foreground selection:bg-primary/20">
      <div className="pt-20">
        <Hero spotlightSpecimen={featured[0]} floatingSpecimens={featured.slice(1, 4)} collageSpecimens={collage} />
      </div>
      <section className="relative overflow-hidden py-24 px-6 lg:px-24 bg-cello">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        <Flourish name="corner" className="pointer-events-none absolute left-4 top-4 hidden w-32 text-peach md:block" opacity={0.22} />
        <Flourish name="corner" flipX flipY className="pointer-events-none absolute bottom-4 right-4 hidden w-32 text-peach md:block" opacity={0.22} />
        <ValueProp />
      </section>

      <Flourish name="garland" className="pointer-events-none mx-auto my-10 w-[min(80%,22rem)] text-indochine" opacity={0.85} />

      <div className="relative isolate mx-auto max-w-7xl px-6 lg:px-12 pb-24 space-y-4">
        <Flourish name="curve" className="pointer-events-none absolute left-0 top-0 -z-10 hidden w-40 text-indochine xl:block" opacity={0.14} />
        <Flourish name="curve" flipX className="pointer-events-none absolute right-0 top-0 -z-10 hidden w-40 text-indochine xl:block" opacity={0.14} />
        <SimilarSpecimensRow title="Trending This Week" specimens={trending} emptyMessage="No trending specimens yet — check back once a few tendings come in." />
        <SimilarSpecimensRow title="Featured" specimens={featured} />
        {freshArrivals.length >= 3 && <SimilarSpecimensRow title="New Arrivals" specimens={freshArrivals} />}
      </div>

      <Footer />
    </main>
  );
}
