import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { getProducts, getSupplyRequests, requestSupply, acceptSupply, deliverSupply, cancelSupply } from '../util/shopApi';
import { getSpecimens } from '../util/groveApi';
import { isPlant } from '../util/kinds';

const STATUS = { OPEN: 'Open', ACCEPTED: 'Accepted', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' };
const errorText = (err, fallback) => err?.response?.data?.message || fallback;
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');

const Choice = ({ label, value, onChange, children }) => (
  <label className="min-w-[10rem] flex-1 text-sm">
    <span className="mb-1 block font-semibold">{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full border-b border-foreground/30 bg-transparent py-1 outline-none focus:border-temptress">
      {children}
    </select>
  </label>
);

// Supplies: caretakers ask for what a plant needs, merchants accept and deliver, curators oversee.
const Supplies = () => {
  const { user } = useSelector((state) => state.avatar);
  const role = user?.role;
  const [rows, setRows] = useState(null);
  const [products, setProducts] = useState([]);
  const [plants, setPlants] = useState([]);
  const [plantId, setPlantId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [r, p, s] = await Promise.all([getSupplyRequests(), getProducts(), getSpecimens()]);
      setRows(Array.isArray(r.data) ? r.data : []);
      setProducts(Array.isArray(p.data) ? p.data : []);
      setPlants((Array.isArray(s.data) ? s.data : []).filter(isPlant));
    } catch (err) {
      setRows([]);
      setNote(errorText(err, 'Could not load the requests'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const plantName = useMemo(() => Object.fromEntries(plants.map((p) => [p.id, p.title])), [plants]);
  const run = async (fn, fallback) => {
    setBusy(true);
    setNote('');
    try {
      await fn();
      await load();
    } catch (err) {
      setNote(errorText(err, fallback));
    }
    setBusy(false);
  };

  const handleAsk = () => {
    if (!plantId || !productId) { setNote('Choose a plant and a product first.'); return; }
    run(async () => {
      await requestSupply({ specimenId: Number(plantId), productId: Number(productId), quantity: Number(quantity) || 1, note: text.trim() || undefined });
      setPlantId('');
      setProductId('');
      setQuantity('1');
      setText('');
    }, 'Could not send the request');
  };

  const list = rows || [];
  const open = list.filter((r) => r.status === 'OPEN' || r.status === 'ACCEPTED');
  const closed = list.filter((r) => r.status === 'DELIVERED' || r.status === 'CANCELLED');

  const renderRow = (r) => (
    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-semibold">{r.productName} <span className="tabular-nums text-foreground/60">x {r.quantity}</span></p>
        <p className="text-sm text-foreground/70">For {plantName[r.specimenId] || `plant #${r.specimenId}`} · asked {when(r.createdAt)}</p>
        {r.note && <p className="text-sm text-foreground/65">{r.note}</p>}
        <p className="text-xs uppercase tracking-wider text-foreground/55">{STATUS[r.status] || r.status}</p>
      </div>
      <div className="flex gap-3 text-sm font-semibold">
        {role === 'merchant' && r.status === 'OPEN' && (
          <button type="button" disabled={busy} onClick={() => run(() => acceptSupply(r.id), 'Could not accept')} className="text-rainforest underline disabled:opacity-50">Accept</button>
        )}
        {role === 'merchant' && r.status === 'ACCEPTED' && r.merchantId === user.id && (
          <button type="button" disabled={busy} onClick={() => run(() => deliverSupply(r.id), 'Could not mark delivered')} className="text-rainforest underline disabled:opacity-50">Mark delivered</button>
        )}
        {((role === 'caretaker' && r.status === 'OPEN') || (role === 'curator' && (r.status === 'OPEN' || r.status === 'ACCEPTED'))) && (
          <button type="button" disabled={busy} onClick={() => run(() => cancelSupply(r.id), 'Could not cancel')} className="text-berry underline disabled:opacity-50">Cancel</button>
        )}
      </div>
    </li>
  );

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-28">
      <h1 className="mb-1 flex items-center gap-3 font-display text-3xl tracking-wide"><Package size={26} /> Supplies</h1>
      <p className="mb-8 text-sm text-foreground/60">
        {role === 'caretaker' && 'Ask for what a plant you look after needs. A merchant will accept and deliver it.'}
        {role === 'merchant' && 'Open requests from caretakers. Accept one, then mark it delivered.'}
        {role === 'curator' && 'Every supply request, from asking to delivery.'}
      </p>

      {role === 'caretaker' && (
        <section className="content-card mb-8 p-5">
          <h2 className="mb-3 font-display text-xl tracking-wide">New request</h2>
          <div className="flex flex-wrap items-end gap-4">
            <Choice label="Plant" value={plantId} onChange={setPlantId}>
              <option value="">Choose a plant</option>
              {plants.map((p) => (<option key={p.id} value={p.id}>{p.title}</option>))}
            </Choice>
            <Choice label="Product" value={productId} onChange={setProductId}>
              <option value="">Choose a product</option>
              {products.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
            </Choice>
            <label className="w-20 text-sm">
              <span className="mb-1 block font-semibold">How many</span>
              <input type="number" min="1" max="50" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full border-b border-foreground/30 bg-transparent py-1 tabular-nums outline-none focus:border-temptress" />
            </label>
            <label className="min-w-[12rem] flex-1 text-sm">
              <span className="mb-1 block font-semibold">Note (optional)</span>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} className="w-full border-b border-foreground/30 bg-transparent py-1 outline-none focus:border-temptress" />
            </label>
            <button type="button" onClick={handleAsk} disabled={busy} className="btn-primary disabled:opacity-50">Ask for it</button>
          </div>
          <p className="mt-3 text-xs text-foreground/55">Not sure what to pick? <Link to="/shop" className="underline">Browse the shop</Link>.</p>
        </section>
      )}

      {note && <p className="mb-4 text-sm font-medium text-berry">{note}</p>}
      {rows === null && <p className="text-foreground/50">Loading...</p>}
      {rows && list.length === 0 && <div className="content-card p-6 text-sm">Nothing here yet.</div>}
      {open.length > 0 && (
        <>
          <h2 className="mb-2 font-display text-xl tracking-wide">{role === 'merchant' ? 'To do' : 'In progress'}</h2>
          <ul className="mb-8 divide-y divide-border border-y border-border">{open.map(renderRow)}</ul>
        </>
      )}
      {closed.length > 0 && (
        <>
          <h2 className="mb-2 font-display text-xl tracking-wide">Done</h2>
          <ul className="divide-y divide-border border-y border-border">{closed.map(renderRow)}</ul>
        </>
      )}
    </main>
  );
};

export default Supplies;
