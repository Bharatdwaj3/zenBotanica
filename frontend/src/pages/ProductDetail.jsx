import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, BadgeCheck, Hash, ShoppingCart, Tag } from 'lucide-react';
import Plate from '../components/Plate';
import ProductCard from '../components/ProductCard';
import ProductPlaceholder from '../components/ProductPlaceholder';
import ProductReference from '../components/ProductReference';
import { getProducts, SHOP_CATEGORIES } from '../util/shopApi';
import { getSpecimen } from '../util/groveApi';
import { addProductToBasket } from '../store/cartSlice';

const SHOPPER_ROLES = ['apprentice', 'apprentice_botanist', 'botanist', 'caretaker', 'tourist', 'curator', 'admin'];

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
  const [hasRef, setHasRef] = useState(null);

  // a new product starts with 'not known yet' for its about-panel
  useEffect(() => {
    setHasRef(null);
  }, [id]);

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
  // tidy shelves: 4, 2 or 1 cards, never a half-empty row; the second shelf shows other categories
  const tidy = (list) => list.slice(0, list.length >= 4 ? 4 : list.length >= 2 ? 2 : list.length);
  const related = tidy(products.filter((p) => p.category === product.category && p.id !== product.id));
  const others = tidy(products.filter((p) => p.category !== product.category && p.id !== product.id));

  const handleAdd = async () => {
    setNote('');
    setBusy(true);
    const result = await dispatch(addProductToBasket({ productId: product.id, quantity: 1 }));
    setNote(addProductToBasket.rejected.match(result) ? (result.payload || 'Could not add to basket') : 'Added to your basket.');
    setBusy(false);
  };

  const catalogueNo = String(product.id).padStart(5, '0');
  const refShown = hasRef !== false;
  const plantSpan = refShown ? 'lg:col-span-7' : 'lg:col-span-12';
  const refSpan = plant ? 'lg:col-span-5 lg:col-start-8' : 'lg:col-span-12 lg:col-start-1';
  const shelf = (title, list) =>
    list.length === 0 ? null : (
      <section key={title} className="min-w-0">
        <h2 className="mb-4 font-display text-2xl tracking-wide">{title}</h2>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {list.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>
    );

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="mx-auto max-w-6xl">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-foreground/60 transition-colors hover:text-foreground">
          <ArrowLeft size={20} /> Back to the shop
        </button>

        <header className="mb-8 flex flex-col gap-4 border-b border-indochine/40 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.25em] text-foreground/55">Garden supplies</p>
            <h1 className="mt-1 font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">{product.name}</h1>
          </div>
          {(categoryLabel || product.certified) && (
            <p className="font-accent text-lg italic leading-snug text-foreground/70 md:max-w-xs md:text-right">
              {categoryLabel}
              {product.certified && (
                <span className="mt-1 flex items-center gap-2 text-base md:justify-end">
                  <BadgeCheck size={16} /> Certified{product.certifiedBy ? ` by ${product.certifiedBy}` : ''}
                </span>
              )}
            </p>
          )}
        </header>

        {/* Editorial mosaic, same as the specimen page: big image top-left, reading panels around it. One column below lg. */}
        <div className="grid grid-cols-1 items-stretch gap-5 tabular-nums lg:grid-cols-12 [&_.plate]:rounded-[4px] [&_.plate]:border [&_.plate]:border-burnham/20 [&_.plate]:shadow-none [&_.content-card]:rounded-[4px] [&_.content-card]:shadow-none">
          {/* image: the big top-left block */}
          <div className="min-w-0 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <Plate className="flex h-full min-w-0 flex-col p-3">
              <div className="relative aspect-[4/5] overflow-hidden rounded-b-md rounded-t-[7rem] bg-peach/60 lg:aspect-auto lg:min-h-[26rem] lg:flex-1">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                ) : (
                  <ProductPlaceholder product={product} large />
                )}
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-temptress/90 px-4 py-2 font-display text-[0.7rem] font-bold uppercase tracking-[0.2em] text-ivory">
                  <span className="inline-flex min-w-0 items-center gap-1"><Hash size={12} />{catalogueNo}</span>
                  <span>Catalogue</span>
                </div>
              </div>
            </Plate>
          </div>

          {/* what it is: category, certification, description */}
          <div className="min-w-0 lg:col-span-5 lg:col-start-8 lg:row-start-1">
            <Plate className="h-full min-w-0 space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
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
              {product.description && <p className="leading-relaxed text-foreground/75">{product.description}</p>}
            </Plate>
          </div>

          {/* price, stock, primary action */}
          <div className="min-w-0 lg:col-span-5 lg:col-start-8 lg:row-start-2">
            <Plate className="h-full min-w-0 space-y-4 p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span className="font-display text-3xl font-bold text-primary">₹{product.price}</span>
                <span className={outOfStock ? 'font-semibold text-berry' : 'font-semibold text-rainforest'}>
                  {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                </span>
              </div>
              <div>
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
          </div>

          {/* grows into: the plant this packet belongs to (only for seed packets tied to a plant) */}
          {plant && (
            <div className={`min-w-0 lg:col-start-1 lg:row-start-3 ${plantSpan}`}>
              <Plate className="h-full min-w-0 p-6 md:p-8">
                <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.25em] text-foreground/55">Grows into</p>
                <Link to={`/content/${plant.id}`} className="flex items-center gap-4">
                  {plant.coverUrl && (
                    <img src={plant.coverUrl} alt="" referrerPolicy="no-referrer" className="h-20 w-20 shrink-0 rounded-b-md rounded-t-[2rem] object-cover" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-display text-xl">{plant.title}</span>
                    {plant.scientificName && <span className="block font-accent italic text-foreground/70">{plant.scientificName}</span>}
                    <span className="mt-1 block text-sm font-semibold text-primary">See the plant</span>
                  </span>
                </Link>
              </Plate>
            </div>
          )}

          {/* about: Wikipedia description (hidden when nothing is found) */}
          {refShown && (
            <div className={`min-w-0 lg:row-start-3 ${refSpan}`}>
              <ProductReference name={product.name} onAvailable={setHasRef} />
            </div>
          )}
        </div>

        <div className="mt-10 space-y-10 [&_.content-card]:rounded-[4px] [&_.content-card]:shadow-none">
          {shelf(`More ${categoryLabel ? `in ${categoryLabel}` : 'from the shop'}`, related)}
          {shelf('More from the shop', others)}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
