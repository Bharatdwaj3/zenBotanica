// obsolete for nam-bonsai lane: Explore now uses util/exploreTabs.js and its own tab bar (kept, not deleted)
import React from 'react';
import { motion } from 'framer-motion';
import { Leaf } from 'lucide-react';
import SpecimenCard from './SpecimenCard';
import SpecimenGridSkeleton from './SpecimenGridSkeleton';

const SpecimenGrid = ({ specimens, loading, showAdminActions = false, onSpecimenDeleted }) => {
  // 1. Show detailed skeleton while loading
  if (loading) {
    return <SpecimenGridSkeleton count={8} />;
  }

  // 2. Enhanced empty state matching the Frithgarth theme
  if (!specimens || specimens.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-12 text-center text-foreground/60">
        <Leaf size={32} className="mx-auto mb-3 text-accent/40" />
        <p className="text-sm font-medium tracking-wide">No plants found in the grove.</p>
      </div>
    );
  }

  // 3. Render the actual grid with smooth entrance animation
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
    >
      {specimens.map((specimen, index) => (
        <SpecimenCard
          key={specimen.id}
          specimen={specimen}
          index={index}
          showAdminActions={showAdminActions}
          onDeleted={onSpecimenDeleted}
        />
      ))}
    </motion.div>
  );
};

export default SpecimenGrid;
