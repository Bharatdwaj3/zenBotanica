import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, BadgeCheck, ShoppingCart, Tag } from 'lucide-react';
import Plate from '../components/Plate';
import ProductCard from '../components/ProductCard';
import ProductPlaceholder from '../components/ProductPlaceholder';
import ProductReference from '../components/ProductReference';
import { getProducts, SHOP_CATEGORIES } from '../util/shopApi';
import { getSpecimen } from '../util/groveApi';
import { addProductToBasket } from '../store/cartSlice';

const SHOPPER_ROLES = ['apprentice', 'botanist', 'caretaker', 'curator', 'admin'];

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.avatar);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [plant, setPlant] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const product = products.find((p) => String(p.id) === String(id));
  const inBasket = useSelector((state) => state.cart.items.some((i) => String(i.productId) === String(id)));

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getProducts()
      .then((res) => {
        if (alive) {
          setProducts(Array.isArray(res.data) ? res.data : []);
          setError('');
        }
      })
      .catch((err) => {
        if (alive) setError(err.response ? 'Something went wrong on our end.' : 'Cannot reach the server - check your network.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  // a seed packet that is tied to a plant links to that plant's page
  useEffect(() => {
    let alive = true;
    setPlant(null);
    if (product?.plantId) {
      getSpecimen(product.plantId)
        .then((res) => {
          if (alive) setPlant(res.data);
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [product?.plantId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background text-foreground pt-28 px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-6 text-foreground/70">{error || 'We could not find that product.'}</p>
          <Link to="/shop" className="font-semibold text-primary">Back to the garden shop</Link>
        </div>
      </div>
    );
  }

  const canBuy = Boolean(user) && SHOPPER_ROLES.includes(user.role);
  const outOfStock = product.stock <= 0;
  const categoryLabel = SHOP_CATEGORIES.find((c) => c.id === product.category)?.label;
  const related = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);

  const handleAdd = async () => {
    setNote('');
    setBusy(true);
    const result = await dispatch(addProductToBasket({ productId: product.id, quantity: 1 }));
    setNote(addProductToBasket.rejected.match(result) ? (result.payload || 'Could not add to basket') : 'Added to your basket.');
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="mx-auto max-w-6xl">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-foreground/60 transition-colors hover:text-foreground">
          <ArrowLeft size={20} /> Back to the shop
        </button>

        <header className="mb-8 border-b border-border pb-5">
          <p className="font-display text-xs font-bold uppercase tracking-[0.25em] text-foreground/55">Garden supplies</p>
          <h1 className="font-display text-4xl tracking-wide md:text-5xl">{product.name}</h1>
        </header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-5 lg:col-span-4">
            <Plate className="p-4">
              <div className="aspect-square overflow-hidden rounded-b-md rounded-t-[3rem] bg-foreground/5">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                ) : (
                  <ProductPlaceholder product={product} large />
                )}
              </div>
            </Plate>
          </div>

          <div className="space-y-6 md:col-span-7 lg:col-span-8">
            <Plate className="p-6 md:p-8">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {categoryLabel && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-temptress px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-ivory">
                    <Tag size={12} /> {categoryLabel}
                  </span>
                )}
                {product.certified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rainforest px-3 py-0.5 text-xs font-semibold text-rainforest">
                    <BadgeCheck size={14} /> Certified{product.certifiedBy ? ` by ${product.certifiedBy}` : ''}
                  </span>
                )}
              </div>
              {product.description && <p className="mb-6 leading-relaxed text-foreground/75">{product.description}</p>}

              <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-border pt-4">
                <span className="font-display text-3xl font-bold text-primary">₹{product.price}</span>
                <span className={outOfStock ? 'font-semibold text-berry' : 'font-semibold text-rainforest'}>
                  {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                </span>
              </div>

              <div className="mt-4">
                {canBuy ? (
                  <button onClick={handleAdd} disabled={busy || outOfStock} className="btn-primary flex items-center justify-center gap-2 disabled:opacity-50">
                    <ShoppingCart size={18} />
                    {outOfStock ? 'Out of stock' : inBasket ? 'Add one more' : 'Add to basket'}
                  </button>
                ) : user ? null : (
                  <Link to="/login" className="font-semibold text-primary">Sign in to buy</Link>
                )}
                {note && <p className={`mt-3 text-sm font-medium ${note.startsWith('Added') ? 'text-rainforest' : 'text-berry'}`}>{note}</p>}
              </div>
            </Plate>

            <ProductReference name={product.name} />

            {plant && (
              <Plate className="p-6 md:p-8">
                <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.25em] text-foreground/55">Grows into</p>
                <Link to={`/content/${plant.id}`} className="flex items-center gap-4">
                  {plant.coverUrl && (
                    <img src={plant.coverUrl} alt="" referrerPolicy="no-referrer" className="h-20 w-20 shrink-0 rounded-b-md rounded-t-[2rem] object-cover" />
                  )}
                  <span>
                    <span className="block font-display text-xl">{plant.title}</span>
                    {plant.scientificName && <span className="block font-accent italic text-foreground/70">{plant.scientificName}</span>}
                    <span className="mt-1 block text-sm font-semibold text-primary">See the plant</span>
                  </span>
                </Link>
              </Plate>
            )}
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 font-display text-2xl tracking-wide">More {categoryLabel ? `in ${categoryLabel}` : 'from the shop'}</h2>
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {related.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default ProductDetail;
