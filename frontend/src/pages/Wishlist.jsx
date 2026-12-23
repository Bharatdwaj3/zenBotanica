import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Heart, Leaf, X } from 'lucide-react';
import { fetchWishlist, removeSpecimenFromWishlist } from '../store/wishlistSlice';
import MemberFolio from '../components/MemberFolio';
import EmptyPlate from '../components/EmptyPlate';

const Wishlist = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, loading, error } = useSelector((state) => state.wishlist);

  useEffect(() => {
    dispatch(fetchWishlist());
  }, [dispatch]);

  const handleRemove = (specimenId) => dispatch(removeSpecimenFromWishlist(specimenId));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <MemberFolio title="My Wishlist" subtitle="Plants you are keeping an eye on.">
      <div>

        {error && <p className="text-sm text-red-500 mb-6">{error}</p>}

        {items.length === 0 ? (
          <EmptyPlate message="No plants pressed in your wishlist yet." cta={{ to: '/explore', label: 'Explore the grove' }} />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div key={item.id} className="bg-card rounded-2xl border border-indochine/40 p-4 flex gap-4 items-center">
                <div
                  className="w-14 h-20 rounded-lg bg-foreground/5 overflow-hidden flex-shrink-0 cursor-pointer"
                  onClick={() => navigate(`/content/${item.specimenId}`)}
                >
                  {item.specimen?.coverUrl ? (
                    <img src={item.specimen.coverUrl} className="w-full h-full object-cover" alt={item.specimen.title} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Leaf size={20} className="text-foreground/20" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{item.specimen?.title ?? 'Unknown plant'}</p>
                  <p className="text-sm text-foreground/60">{item.specimen?.cultivator}</p>
                </div>
                <button
                  onClick={() => handleRemove(item.specimenId)}
                  className="p-2 rounded-lg hover:bg-foreground/5 text-foreground/40 hover:text-red-500 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </MemberFolio>
  );
};

export default Wishlist;
