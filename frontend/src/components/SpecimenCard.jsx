import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Leaf, Tag, Pencil, Trash2, Heart } from 'lucide-react';
import { deleteSpecimen } from '../util/groveApi';
import { addSpecimenToWishlist, removeSpecimenFromWishlist } from '../store/wishlistSlice';

// Badge colour by kind (Mucha palette). Anything not listed keeps the plain look.
const GREEN = 'bg-rainforest text-ivory';
const KIND_STYLE = {
  FLORA: GREEN, HERB: GREEN, SEED: GREEN,
  FAUNA: 'bg-cello text-ivory',
  FUNGUS: 'bg-berry text-ivory',
  MINERAL: 'bg-lavender text-ivory',
  UNKNOWN: 'bg-lavender text-ivory',
  ARTIFACT: 'bg-indochine text-temptress',
};

const SpecimenCard = ({ specimen, index = 0, showAdminActions = false, onDeleted }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.avatar);
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const isAdmin = showAdminActions && user?.role === 'curator';

  const inWishlist = wishlistItems.some((item) => item.specimenId === specimen.id);

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm('Delete this plant permanently?') === false) return;
    try {
      await deleteSpecimen(specimen.id);
      onDeleted?.(specimen.id);
    } catch (err) {
      alert('Failed to delete plant');
    }
  };

  const handleToggleWishlist = (e) => {
    e.stopPropagation();
    dispatch(inWishlist ? removeSpecimenFromWishlist(specimen.id) : addSpecimenToWishlist(specimen.id));
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      className="content-card group cursor-pointer flex flex-col h-full"
      onClick={() => navigate(`/content/${specimen.id}`)}
    >
      <div className="relative aspect-[3/4] bg-peach/60 overflow-hidden rounded-t-[4.5rem] rounded-b-md flex-shrink-0">
        {specimen.coverUrl ? (
          <img
            src={specimen.coverUrl}
            className="w-full h-full object-cover mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
            alt={specimen.title}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/10 to-accent/10">
            <Leaf size={48} className="text-foreground/20" strokeWidth={1.5} />
          </div>
        )}

        {isAdmin && (
          <div className="absolute top-10 right-3 flex gap-2 z-10">
            <button
              onClick={(e) => { e.stopPropagation(); navigate(`/staff/new?edit=${specimen.id}`); }}
              className="p-2 rounded-full bg-card/90 border border-border text-foreground/60 hover:text-primary transition-all"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={handleDelete}
              className="p-2 rounded-full bg-card/90 border border-border text-foreground/60 hover:text-primary transition-all"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        {isAdmin === false && user && (
          <div className="absolute top-10 right-3 flex gap-2 z-10">
            <button
              onClick={handleToggleWishlist}
              aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
              className="p-2 rounded-full bg-card/90 border border-border text-foreground/60 hover:text-primary transition-all"
            >
              <Heart size={14} className={inWishlist ? 'fill-primary text-primary' : ''} />
            </button>
          </div>
        )}

        {specimen.kind?.[0] && (
          <div className="absolute top-10 left-3">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-sm border border-black/10 text-xs font-semibold ${KIND_STYLE[specimen.kind[0]] || 'bg-card/95 text-foreground/70'}`}>
              <Tag size={11} />
              {specimen.kind[0].replace('_', ' ')}
            </span>
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col flex-grow">
        <h3 className="text-lg font-bold leading-snug text-foreground mb-1.5 line-clamp-2 group-hover:text-primary transition-colors">
          {specimen.title}
        </h3>
        <p className="text-sm text-foreground/60 mb-4">{specimen.cultivator}</p>

        <div className="mt-auto pt-3 border-t border-border flex items-center justify-between text-xs text-foreground/50">
          <span>{specimen.nursery}</span>
          <span className={specimen.availableStock > 0 ? 'text-secondary font-semibold' : 'text-primary font-semibold'}>
            {specimen.availableStock > 0 ? `${specimen.availableStock} available` : 'Unavailable'}
          </span>
        </div>
      </div>
    </motion.article>
  );
};

export default SpecimenCard;
