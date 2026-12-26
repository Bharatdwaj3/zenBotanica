import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Package, ShoppingCart, Tag } from 'lucide-react';
import { addProductToBasket } from '../store/cartSlice';
import { SHOP_CATEGORIES } from '../util/shopApi';

const SHOPPER_ROLES = ['apprentice', 'botanist', 'caretaker', 'curator', 'admin'];

const ProductCard = ({ product, index = 0 }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.avatar);
  const inBasket = useSelector((state) => state.cart.items.some((i) => i.productId === product.id));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const canBuy = Boolean(user) && SHOPPER_ROLES.includes(user.role);
  const outOfStock = product.stock <= 0;
  const categoryLabel = SHOP_CATEGORIES.find((c) => c.id === product.category)?.label;

  const handleAdd = async () => {
    setNote('');
    setBusy(true);
    const result = await dispatch(addProductToBasket({ productId: product.id, quantity: 1 }));
    if (addProductToBasket.rejected.match(result)) {
      setNote(result.payload || 'Could not add to basket');
    }
    setBusy(false);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="content-card flex flex-col h-full"
    >
      <Link to={`/shop/${product.id}`} aria-label={`Details for ${product.name}`} className="relative block aspect-square bg-foreground/5 overflow-hidden rounded-t-[3rem] rounded-b-md flex-shrink-0">
        {product.imageUrl ? (
          <img src={product.imageUrl} className="w-full h-full object-cover" alt={product.name} />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-secondary/10 to-accent/10">
            <Package size={48} className="text-foreground/20" strokeWidth={1.5} />
          </div>
        )}
        {categoryLabel && (
          <div className="absolute top-6 left-3 right-3">
            <span className="inline-flex max-w-full items-center gap-1.5 px-2.5 py-1 rounded-full bg-card/95 border border-border text-xs font-semibold whitespace-nowrap">
              <Tag size={11} className="shrink-0" />
              <span className="truncate">{categoryLabel}</span>
            </span>
          </div>
        )}
      </Link>

      <div className="p-5 flex flex-col flex-grow">
        <h3 className="text-lg font-bold leading-snug text-foreground mb-1.5 line-clamp-2">
          <Link to={`/shop/${product.id}`} className="transition-colors hover:text-primary">{product.name}</Link>
        </h3>
        {product.description && (
          <p className="text-sm text-foreground/60 mb-3 line-clamp-2">{product.description}</p>
        )}

        <div className="mt-auto pt-3 border-t border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm mb-3">
            <span className="font-bold text-primary">₹{product.price}</span>
            <span className={outOfStock ? 'text-primary font-semibold' : 'text-secondary font-semibold'}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </span>
          </div>

          {canBuy ? (
            <button
              onClick={handleAdd}
              disabled={busy || outOfStock}
              className="w-full btn-primary disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <ShoppingCart size={16} />
              {outOfStock ? 'Out of stock' : inBasket ? 'Add one more' : 'Add to basket'}
            </button>
          ) : user ? null : (
            <Link to="/login" className="block text-center text-sm text-primary font-semibold">
              Sign in to buy
            </Link>
          )}
          {note && <p className="text-xs text-red-500 mt-2">{note}</p>}
        </div>
      </div>
    </motion.article>
  );
};

export default ProductCard;
