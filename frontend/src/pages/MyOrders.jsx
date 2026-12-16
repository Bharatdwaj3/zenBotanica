import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Package, MapPin } from 'lucide-react';
import { getMyOrders } from '../util/shopApi';

const STEPS = ['NEW', 'PACKED', 'SHIPPED', 'DELIVERED'];
const STEP_LABEL = { NEW: 'Order received', PACKED: 'Packed', SHIPPED: 'Shipped', DELIVERED: 'Delivered' };

const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

const statusText = (o) => {
  if (o.status === 'PAID') return STEP_LABEL[o.fulfilment] || o.fulfilment;
  if (o.status === 'FAILED') return 'Payment failed';
  return 'Payment not completed';
};

const MyOrders = () => {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyOrders()
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : []))
      .catch((err) => {
        setError(err?.response?.data?.message || 'Could not load your orders');
        setOrders([]);
      });
  }, []);

  return (
    <main className="max-w-3xl mx-auto px-4 pt-28 pb-20">
      <h1 className="font-display text-3xl tracking-wide mb-1">My orders</h1>
      <p className="text-sm text-foreground/60 mb-8">Garden shop orders and where they are.</p>

      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {orders === null && <p className="text-foreground/50">Loading...</p>}
      {orders && orders.length === 0 && (
        <div className="content-card p-6 text-sm">
          No orders yet. <Link to="/shop" className="text-primary font-semibold">Browse the garden shop</Link>
        </div>
      )}

      <div className="space-y-4">
        {(orders || []).map((o, i) => {
          const paid = o.status === 'PAID';
          const stepIndex = STEPS.indexOf(o.fulfilment);
          return (
            <motion.article
              key={o.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="content-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold flex items-center gap-2"><Package size={16} /> Order #{o.id}</h3>
                  <p className="text-xs text-foreground/50">{fmt(o.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">Rs {o.amount}</p>
                  <p className={'text-sm font-semibold ' + (paid ? 'text-secondary' : 'text-foreground/50')}>{statusText(o)}</p>
                </div>
              </div>

              {paid && (
                <div className="flex gap-1 mt-3" aria-label="Progress">
                  {STEPS.map((s, k) => (
                    <div key={s} className={'h-1.5 flex-1 rounded-full ' + (k <= stepIndex ? 'bg-secondary' : 'bg-foreground/10')} />
                  ))}
                </div>
              )}

              <ul className="mt-3 text-sm text-foreground/70 space-y-0.5">
                {(o.items || []).map((it) => (
                  <li key={it.id}>{it.quantity} x {it.name}</li>
                ))}
              </ul>
              {o.shipAddress && (
                <p className="mt-3 text-xs text-foreground/60 flex items-start gap-2">
                  <MapPin size={13} className="mt-0.5 flex-shrink-0" />
                  <span>{o.shipName}, {o.shipPhone} - {o.shipAddress}</span>
                </p>
              )}
              {o.trackingNote && <p className="mt-2 text-sm"><span className="font-semibold">Note:</span> {o.trackingNote}</p>}
            </motion.article>
          );
        })}
      </div>
    </main>
  );
};

export default MyOrders;
