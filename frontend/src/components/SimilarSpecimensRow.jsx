import React from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, Plus } from 'lucide-react';

export default function SimilarSpecimensRow({ title, specimens, emptyMessage, tidy = false }) {
  const navigate = useNavigate();

  if (!specimens || specimens.length === 0) {
    if (!emptyMessage) return null;
    return (
      <div className="mt-12">
        <h2 className="font-display text-lg tracking-wide text-foreground mb-4">{title}</h2>
        <div className="rounded-2xl border-2 border-dashed border-border bg-card/50 px-6 py-8 text-center text-sm text-foreground/50">
          {emptyMessage}
        </div>
      </div>
    );
  }

  // tidy: show 6, 3, 2 or 1 cards so a row is never left half empty
  const count = tidy ? (specimens.length >= 6 ? 6 : specimens.length >= 3 ? 3 : specimens.length) : Math.min(6, specimens.length);
  const visibleSpecimens = specimens.slice(0, count);
  const GRID = { 6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6', 3: 'grid-cols-3 lg:w-1/2', 2: 'grid-cols-2 lg:w-1/3', 1: 'grid-cols-1 w-1/2 sm:w-1/3 lg:w-1/6' };
  const gridClass = tidy ? GRID[count] : GRID[6];

  return (
    <div className="mt-12">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg tracking-wide text-foreground">{title}</h2>
        <Link
          to="/explore"
          className="text-xs font-semibold text-foreground/50 hover:text-primary transition-colors whitespace-nowrap"
        >
          View All →
        </Link>
      </div>

      <div className={`grid min-w-0 gap-4 ${gridClass}`}>
        {Array.isArray(visibleSpecimens) && visibleSpecimens.map((specimen, index) => (
          <motion.article
            key={specimen.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="content-card group cursor-pointer"
            onClick={() => navigate(`/content/${specimen.id}`)}
          >
            <div className="relative aspect-[2/3] bg-foreground/5 overflow-hidden rounded-t-xl">
              {specimen.coverUrl ? (
                <img
                  src={specimen.coverUrl}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  alt={specimen.title}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/10 to-accent/10">
                  <Leaf size={32} className="text-foreground/20" strokeWidth={1.5} />
                </div>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/content/${specimen.id}`);
                }}
                className="btn-primary-sm absolute bottom-2 left-2 right-2 justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Plus size={12} strokeWidth={2.5} />
                Tend
              </button>
            </div>
            <div className="p-3">
              <h3 className="text-sm font-bold leading-snug text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                {specimen.title}
              </h3>
              <p className="text-xs text-foreground/60 mt-1">{specimen.cultivator}</p>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  );
}
