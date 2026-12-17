import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Package, MapPin, Phone } from 'lucide-react';
import { getAllOrders, setOrderFulfilment } from '../util/shopApi';

const STEPS = ['NEW', 'PACKED', 'SHIPPED', 'DELIVERED'];
const STEP_LABEL = { NEW: 'New', PACKED: 'Packed', SHIPPED: 'Shipped', DELIVERED: 'Delivered' };
const ACTION_LABEL = { PACKED: 'Mark packed', SHIPPED: 'Mark shipped', DELIVERED: 'Mark delivered' };

const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

const OrderCard = ({ order, onChanged, index }) => {
  const next = STEPS[STEPS.indexOf(order.fulfilment) + 1];
  const [tracking, setTracking] = useState(order.trackingNote || '');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const advance = async () => {
    setBusy(true);
    setNote('');
    try {
      await setOrderFulfilment(order.id, next, next === 'SHIPPED' ? tracking.trim() || undefined : undefined);
      onChanged();
    } catch (err) {
      setNote(err?.response?.data?.message || 'Could not update the order');
      setBusy(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      className="content-card p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold flex items-center gap-2"><Package size={16} /> Order #{order.id}</h3>
          <p className="text-xs text-foreground/50">{fmt(order.createdAt)}</p>
        </div>
        <div className="text-right">
          <p className="font-bold">Rs {order.amount}</p>
          <p className="text-sm font-semibold text-secondary">{STEP_LABEL[order.fulfilment] || order.fulfilment}</p>
        </div>
      </div>

      <ul className="mt-3 text-sm space-y-0.5">
        {(order.items || []).map((it) => (
          <li key={it.id}>{it.quantity} x {it.name}</li>
        ))}
      </ul>

      <div className="mt-3 text-sm text-foreground/70 space-y-1">
        {order.shipAddress ? (
          <>
            <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5 flex-shrink-0" /><span>{order.shipName} - {order.shipAddress}</span></p>
            <p className="flex items-center gap-2"><Phone size={14} />{order.shipPhone}</p>
          </>
        ) : (
          <p className="text-foreground/50">No delivery details on this order (placed before they were collected).</p>
        )}
        {order.trackingNote && <p><span className="font-semibold">Tracking:</span> {order.trackingNote}</p>}
      </div>

      {next && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {next === 'SHIPPED' && (
            <input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              maxLength={300}
              placeholder="Courier and tracking number (optional)"
              className="flex-grow min-w-[12rem] rounded-lg border border-border bg-card p-2 text-sm"
            />
          )}
          <button onClick={advance} disabled={busy} className="btn-primary disabled:opacity-50">{ACTION_LABEL[next]}</button>
          {note && <span className="text-xs text-red-500 w-full">{note}</span>}
        </div>
      )}
    </motion.article>
  );
};

const StaffOrders = () => {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('NEW');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getAllOrders(filter === 'ALL' ? {} : { fulfilment: filter });
      setOrders(Array.isArray(res.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load orders');
      setOrders([]);
    }
  }, [filter]);

  useEffect(() => {
    setOrders(null);
    load();
  }, [load]);

  return (
    <main className="max-w-4xl mx-auto px-4 pt-28 pb-20">
      <h1 className="font-display text-3xl tracking-wide mb-1">Manage orders</h1>
      <p className="text-sm text-foreground/60 mb-6">Paid shop orders. Move each one forward as you pack and ship it.</p>

      <div className="flex flex-wrap gap-2 mb-6">
        {['ALL', ...STEPS].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={'px-3 py-1.5 rounded-full text-sm border ' + (filter === s ? 'bg-primary text-background border-primary' : 'border-border text-foreground/70')}
          >
            {s === 'ALL' ? 'All' : STEP_LABEL[s]}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {orders === null && <p className="text-foreground/50">Loading...</p>}
      {orders && orders.length === 0 && <div className="content-card p-6 text-sm">No orders here.</div>}

      <div className="space-y-4">
        {(orders || []).map((o, i) => (
          <OrderCard key={o.id + ':' + o.fulfilment} order={o} onChanged={load} index={i} />
        ))}
      </div>
    </main>
  );
};

export default StaffOrders;
