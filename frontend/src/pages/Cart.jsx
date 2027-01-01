import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { ShoppingCart, Package, X, Plus, Minus, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchCart, setProductQuantity, removeProductFromBasket } from '../store/cartSlice';
import { startCheckout, verifyShopPayment } from '../util/shopApi';
import { loadRazorpayScript } from '../util/razorpay';

// nam basket: axial + mosaic-grid-3 dispatch ledger.
// Left of the axis: the requisition ledger (items). Right of it: delivery (dispatch) over the settlement stub.
const LEDGER_COLS = 'sm:grid-cols-[3.5rem_minmax(0,1fr)_6.5rem_5rem_2rem]';
const FIELD =
  'w-full min-w-0 rounded-[3px] border border-[#00281B]/30 bg-[#F5E7C8] px-3 py-2 text-sm text-[#00281B] ' +
  'placeholder:text-[#00281B]/40 focus:outline-none focus:border-[#1E5868] focus:ring-1 focus:ring-[#1E5868]';
const LABEL = 'block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00281B]/70 mb-1';

const Cart = () => {
  const dispatch = useDispatch();
  const { items, total, loading } = useSelector((state) => state.cart);
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState(null);
  const [ship, setShip] = useState({ name: '', phone: '', address: '' });

  useEffect(() => {
    dispatch(fetchCart());
  }, [dispatch]);

  const handleRemove = (productId) => {
    setMessage(null);
    dispatch(removeProductFromBasket(productId));
  };

  const changeQuantity = async (productId, quantity) => {
    if (quantity < 1) {
      handleRemove(productId);
      return;
    }
    setMessage(null);
    const result = await dispatch(setProductQuantity({ productId, quantity }));
    if (setProductQuantity.rejected.match(result)) {
      setMessage({ type: 'error', text: result.payload });
    }
  };

  const handleCheckout = async () => {
    const phoneOk = /^(\+91)?[0-9]{10}$/.test(ship.phone.replace(/[\s-]/g, ''));
    if (ship.name.trim().length < 2 || phoneOk === false || ship.address.trim().length < 10) {
      setMessage({ type: 'error', text: 'Please fill in your name, a 10-digit phone number and the full delivery address.' });
      return;
    }
    setPaying(true);
    setMessage(null);
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setMessage({ type: 'error', text: 'Could not load the payment window - check your connection and try again.' });
        setPaying(false);
        return;
      }

      const { data } = await startCheckout({
        name: ship.name.trim(),
        phone: ship.phone.trim(),
        address: ship.address.trim(),
      });

      const razorpayOptions = {
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        order_id: data.order.id,
        name: 'Frithgarth Shop',
        description: 'Garden supplies',
        handler: async (response) => {
          try {
            await verifyShopPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await dispatch(fetchCart());
            setMessage({ type: 'success', text: 'Payment received. Thank you! Follow it under My orders.' });
          } catch (err) {
            setMessage({ type: 'error', text: 'Payment succeeded but verification failed - please contact support.' });
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      };

      const razorpayInstance = new window.Razorpay(razorpayOptions);
      razorpayInstance.open();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to start payment - please try again.' });
      setPaying(false);
    }
  };

  if (loading && items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#BECAA3]">
        <div className="w-10 h-10 border-2 border-[#46000B] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-[#BECAA3] text-[#00281B] pt-28 pb-24 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto min-w-0 min-h-[60vh]">
        <h1 className="font-display text-2xl sm:text-3xl tracking-wide mb-1 flex items-center gap-3">
          <ShoppingCart size={26} /> My basket
        </h1>
        <p className="text-xs uppercase tracking-[0.2em] text-[#00281B]/60 mb-5">Dispatch ledger</p>

        {message && (
          <div
            className={`mb-5 flex items-start gap-2 rounded-[3px] border border-[#00281B]/20 border-l-2 bg-[#F5E7C8] px-4 py-3 text-sm min-w-0 ${
              message.type === 'success' ? 'border-l-[#1E5868]' : 'border-l-[#46000B]'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#1E5868]" />
            ) : (
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-[#46000B]" />
            )}
            <span className="min-w-0 break-words">{message.text}</span>
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-[3px] border border-[#00281B]/20 border-t-2 border-t-[#1E5868] bg-[#F5E7C8] p-10 text-center min-w-0">
            <ShoppingCart size={28} className="mx-auto mb-3 text-[#00281B]/30" />
            <p className="text-[#00281B]/70">Your basket is empty.</p>
            <div className="mt-4">
              <Link to="/shop" className="text-sm font-semibold uppercase tracking-[0.14em] text-[#46000B] underline underline-offset-4">
                Browse the garden shop
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_1px_minmax(0,5fr)] gap-y-5 lg:gap-x-6 items-stretch">
            {/* Tile 1 - items (left of the axis) */}
            <section
              aria-label="Requisition"
              className="min-w-0 rounded-[3px] border border-[#00281B]/20 border-t-2 border-t-[#1E5868] bg-[#F5E7C8]"
            >
              <div className={`hidden sm:grid ${LEDGER_COLS} gap-x-3 px-4 py-2 border-b border-[#00281B]/20 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00281B]/60`}>
                <span className="col-span-2">Specimen</span>
                <span className="text-center">Qty</span>
                <span className="text-right">Subtotal</span>
                <span />
              </div>
              <ul className="divide-y divide-[#00281B]/20">
                {items.map((item) => (
                  <li key={item.id} className={`grid grid-cols-[3.5rem_minmax(0,1fr)] ${LEDGER_COLS} gap-x-3 gap-y-2 items-center px-4 py-3 min-w-0`}>
                    <div className="h-14 w-14 overflow-hidden rounded-t-full rounded-b-[2px] bg-[#00281B]/10">
                      {item.product?.imageUrl ? (
                        <img src={item.product.imageUrl} className="h-full w-full object-cover" alt={item.product.name} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Package size={18} className="text-[#00281B]/30" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{item.product?.name ?? 'Unknown product'}</p>
                      <p className="text-xs text-[#00281B]/60 tabular-nums">₹{item.product?.price} each</p>
                    </div>
                    <div className="col-start-2 flex items-center justify-between gap-3 sm:contents">
                      <div className="inline-flex items-stretch justify-self-center rounded-[3px] border border-[#00281B]/30 bg-[#F5E7C8]">
                        <button
                          onClick={() => changeQuantity(item.productId, item.quantity - 1)}
                          aria-label={item.quantity <= 1 ? 'Remove from basket' : 'One less'}
                          className="flex h-8 w-8 items-center justify-center text-[#00281B] hover:bg-[#00281B]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E5868]"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="flex w-8 items-center justify-center border-x border-[#00281B]/30 text-sm font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => changeQuantity(item.productId, item.quantity + 1)}
                          aria-label="One more"
                          className="flex h-8 w-8 items-center justify-center text-[#00281B] hover:bg-[#00281B]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E5868]"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <p className="text-right font-semibold tabular-nums sm:w-20 sm:justify-self-end">
                        ₹{item.quantity * (item.product?.price ?? 0)}
                      </p>
                      <button
                        onClick={() => handleRemove(item.productId)}
                        aria-label="Remove"
                        className="flex h-8 w-8 items-center justify-center justify-self-end rounded-[3px] text-[#00281B]/50 hover:text-[#46000B] hover:bg-[#00281B]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E5868]"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Axial spine (desktop only) */}
            <div aria-hidden="true" className="hidden lg:block bg-[#00281B]/25" />

            {/* Right rail: Tile 2 (dispatch) over Tile 3 (settlement) */}
            <div className="flex min-w-0 flex-col gap-5">
              <section
                aria-label="Dispatch"
                className="min-w-0 rounded-[3px] border border-[#00281B]/20 border-t-2 border-t-[#1E5868] bg-[#F5E7C8] p-4"
              >
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]">Delivery details</h2>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="ship-name" className={LABEL}>Full name</label>
                    <input
                      id="ship-name"
                      value={ship.name}
                      onChange={(e) => setShip({ ...ship, name: e.target.value })}
                      placeholder="Full name"
                      maxLength={80}
                      className={FIELD}
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-phone" className={LABEL}>Phone</label>
                    <input
                      id="ship-phone"
                      value={ship.phone}
                      onChange={(e) => setShip({ ...ship, phone: e.target.value })}
                      placeholder="Phone (10 digits)"
                      type="tel"
                      maxLength={16}
                      className={`${FIELD} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-address" className={LABEL}>Address</label>
                    <textarea
                      id="ship-address"
                      value={ship.address}
                      onChange={(e) => setShip({ ...ship, address: e.target.value })}
                      placeholder="Full delivery address with pincode"
                      rows={3}
                      maxLength={400}
                      className={`${FIELD} resize-none break-words`}
                    />
                  </div>
                </div>
              </section>

              <section
                aria-label="Settlement"
                className="mt-auto min-w-0 rounded-[3px] border border-[#00281B]/20 border-t-2 border-t-[#46000B] bg-[#F5E7C8] p-4"
              >
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]">Dispatch summary</h2>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[#00281B]/70">Subtotal</dt>
                    <dd className="tabular-nums">₹{total}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[#00281B]/70">Conservatory handling</dt>
                    <dd className="text-xs uppercase tracking-[0.14em] text-[#00281B]/60">Included</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-[#00281B]/20 pt-2 text-base">
                    <dt className="font-semibold">Total</dt>
                    <dd className="font-bold tabular-nums">₹{total}</dd>
                  </div>
                </dl>
                <button
                  onClick={handleCheckout}
                  disabled={paying}
                  className="mt-4 w-full rounded-[3px] bg-[#46000B] px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#F5E7C8] transition-colors hover:bg-[#46000B]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E5868] disabled:opacity-50"
                >
                  {paying ? 'Opening payment...' : <>Pay <span className="tabular-nums">₹{total}</span></>}
                </button>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
