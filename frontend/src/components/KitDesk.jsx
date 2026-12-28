import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { getProducts } from '../util/shopApi';
import { getKitQueue, suggestKit, withdrawKit, decideKit } from '../util/groveApi';

const DECIDERS = ['botanist', 'apprentice_botanist', 'curator'];
const STATUS = { SUGGESTED: 'Waiting', APPROVED: 'Approved', REJECTED: 'Not this time' };
const errorText = (err, fallback) => err?.response?.data?.message || fallback;

// The kit desk on a plant page. A merchant suggests shop products for the plant; the plant's botanist (or a curator)
// approves or rejects them. Everyone else sees nothing here: approved items appear in the shop band above.
const KitDesk = ({ specimen, onChanged }) => {
  const { user } = useSelector((state) => state.avatar);
  const role = user?.role;
  const relevant = role === 'merchant' || DECIDERS.includes(role);

  const [desk, setDesk] = useState(null);
  const [products, setProducts] = useState([]);
  const [pick, setPick] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    if (!relevant || !specimen) return;
    try {
      const [q, p] = await Promise.all([getKitQueue(specimen.id), getProducts()]);
      setDesk(q.data);
      setProducts(Array.isArray(p.data) ? p.data : []);
    } catch {
      setDesk(null); // not this plant's botanist, or signed out: show nothing
    }
  }, [relevant, specimen]);

  useEffect(() => {
    load();
  }, [load]);

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const taken = useMemo(() => new Set((desk?.items || []).map((i) => i.productId)), [desk]);

  if (!relevant || !desk || (!desk.canSuggest && !desk.canDecide)) return null;

  const run = async (fn, fallback) => {
    setBusy(true);
    setNote('');
    try {
      await fn();
      await load();
      if (onChanged) onChanged();
    } catch (err) {
      setNote(errorText(err, fallback));
    }
    setBusy(false);
  };

  const handleSuggest = () => {
    if (!pick) { setNote('Choose a product first.'); return; }
    run(async () => {
      await suggestKit(specimen.id, Number(pick), text.trim() || undefined);
      setPick('');
      setText('');
    }, 'Could not suggest that product');
  };

  const nameOf = (id) => byId[id]?.name || `Product ${id}`;

  return (
    <section className="mt-8 min-w-0 border-t border-border pt-5" aria-label="Kit desk">
      <h3 className="mb-1 font-display text-xl tracking-wide">Kit desk</h3>
      <p className="mb-4 text-sm text-foreground/65">
        {desk.canSuggest
          ? "Suggest shop products this plant needs. The plant's botanist decides; approved items appear above as its kit."
          : 'Products merchants suggest for this plant. Approve what it really needs.'}
      </p>

      {desk.canSuggest && (
        <div className="mb-5 flex flex-wrap items-end gap-3">
          <label className="min-w-[12rem] flex-1 text-sm">
            <span className="mb-1 block font-semibold">Product</span>
            <select value={pick} onChange={(e) => setPick(e.target.value)} className="w-full border-b border-foreground/30 bg-transparent py-1 outline-none focus:border-temptress">
              <option value="">Choose a product</option>
              {products.filter((p) => !taken.has(p.id)).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="min-w-[12rem] flex-1 text-sm">
            <span className="mb-1 block font-semibold">Why (optional)</span>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="e.g. drains well for this root ball" className="w-full border-b border-foreground/30 bg-transparent py-1 outline-none placeholder:text-foreground/40 focus:border-temptress" />
          </label>
          <button type="button" onClick={handleSuggest} disabled={busy} className="btn-primary disabled:opacity-50">Suggest</button>
        </div>
      )}

      {desk.items.length === 0 ? (
        <p className="text-sm text-foreground/60">{desk.canSuggest ? 'You have not suggested anything for this plant yet.' : 'Nothing is waiting for a decision.'}</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {desk.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{nameOf(i.productId)}</p>
                {i.note && <p className="text-sm text-foreground/65">{i.note}</p>}
                {desk.canSuggest && <p className="text-xs uppercase tracking-wider text-foreground/55">{STATUS[i.status] || i.status}</p>}
              </div>
              <div className="flex gap-3 text-sm font-semibold">
                {desk.canSuggest && i.status === 'SUGGESTED' && (
                  <button type="button" disabled={busy} onClick={() => run(() => withdrawKit(specimen.id, i.id), 'Could not withdraw')} className="text-foreground/70 underline disabled:opacity-50">Withdraw</button>
                )}
                {!desk.canSuggest && desk.canDecide && (
                  <>
                    <button type="button" disabled={busy} onClick={() => run(() => decideKit(specimen.id, i.id, 'APPROVED'), 'Could not approve')} className="text-rainforest underline disabled:opacity-50">Approve</button>
                    <button type="button" disabled={busy} onClick={() => run(() => decideKit(specimen.id, i.id, 'REJECTED'), 'Could not reject')} className="text-berry underline disabled:opacity-50">Reject</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-3 text-sm font-medium text-berry">{note}</p>}
    </section>
  );
};

export default KitDesk;
