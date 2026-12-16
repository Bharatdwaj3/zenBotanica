import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { ShoppingCart, Package, X, Plus, Minus, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchCart, setProductQuantity, removeProductFromBasket } from '../store/cartSlice';
import { startCheckout, verifyShopPayment } from '../util/shopApi';
import { loadRazorpayScript } from '../util/razorpay';

// The basket for the garden shop (this page keeps the /cart route).
const Cart = () => {
  const dispatch = useDispatch();
  const { items, total, loading } = useSelector((state) => state.cart);
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState(null);
  const [ship, setShip] = useState({ name: '', phone: '', address: '' });

  useEffect(() => {
    dispatch(fetchCart());
  }, [dispatch]);

  const changeQuantity = async (productId, quantity) => {
    setMessage(null);
    const result = await dispatch(setProductQuantity({ productId, quantity }));
    if (setProductQuantity.rejected.match(result)) {
      setMessage({ type: 'error', text: result.payload });
    }
  };

  const handleRemove = (productId) => {
    setMessage(null);
    dispatch(removeProductFromBasket(productId));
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
        name: 'Frith-garth Shop',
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
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-display text-3xl tracking-wide mb-8 flex items-center gap-3">
          <ShoppingCart size={28} /> My basket
        </h1>

        {message && (
          <div className="bg-card rounded-2xl border border-border p-4 mb-6 flex items-center gap-2 text-sm">
            {message.type === 'success' ? (
              <CheckCircle2 size={16} className="text-green-500" />
            ) : (
              <AlertCircle size={16} className="text-red-500" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {items.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center text-foreground/60">
            <ShoppingCart size={32} className="mx-auto mb-3 text-foreground/20" />
            Your basket is empty.
            <div className="mt-4">
              <Link to="/shop" className="text-primary font-semibold">Browse the garden shop</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4 mb-8">
              {items.map((item) => (
                <div key={item.id} className="bg-card rounded-2xl border border-border p-4 flex gap-4 items-center">
                  <div className="w-16 h-16 rounded-lg bg-foreground/5 overflow-hidden flex-shrink-0">
                    {item.product?.imageUrl ? (
                      <img src={item.product.imageUrl} className="w-full h-full object-cover" alt={item.product.name} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package size={20} className="text-foreground/20" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{item.product?.name ?? 'Unknown product'}</p>
                    <p className="text-sm text-foreground/60">₹{item.product?.price} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => changeQuantity(item.productId, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label="One less"
                      className="p-1.5 rounded-lg border border-border hover:bg-foreground/5 disabled:opacity-30"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => changeQuantity(item.productId, item.quantity + 1)}
                      aria-label="One more"
                      className="p-1.5 rounded-lg border border-border hover:bg-foreground/5"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <p className="w-20 text-right font-bold">₹{item.quantity * (item.product?.price ?? 0)}</p>
                  <button
                    onClick={() => handleRemove(item.productId)}
                    aria-label="Remove"
                    className="p-2 rounded-lg hover:bg-foreground/5 text-foreground/40 hover:text-red-500 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 mb-6 space-y-3">
              <h2 className="font-bold">Delivery details</h2>
              <input
                value={ship.name}
                onChange={(e) => setShip({ ...ship, name: e.target.value })}
                placeholder="Full name"
                maxLength={80}
                className="w-full rounded-lg border border-border bg-background p-3 text-sm"
              />
              <input
                value={ship.phone}
                onChange={(e) => setShip({ ...ship, phone: e.target.value })}
                placeholder="Phone (10 digits)"
                type="tel"
                maxLength={16}
                className="w-full rounded-lg border border-border bg-background p-3 text-sm"
              />
              <textarea
                value={ship.address}
                onChange={(e) => setShip({ ...ship, address: e.target.value })}
                placeholder="Full delivery address with pincode"
                rows={3}
                maxLength={400}
                className="w-full rounded-lg border border-border bg-background p-3 text-sm"
              />
            </div>

            <div className="flex items-center justify-between mb-4 text-lg">
              <span className="font-bold">Total</span>
              <span className="font-bold">₹{total}</span>
            </div>

            <button
              onClick={handleCheckout}
              disabled={paying}
              className="w-full btn-primary disabled:opacity-50"
            >
              {paying ? 'Opening payment...' : `Pay ₹${total}`}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default Cart;
