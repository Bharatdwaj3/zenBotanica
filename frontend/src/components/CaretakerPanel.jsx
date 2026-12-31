import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { canTendSpecimen, caretakerUpdate } from '../util/groveApi';

// Shown only to a caretaker who is assigned to this live plant: edit description, scientific name and stock.
export default function CaretakerPanel({ specimen, onSaved }) {
  const { user } = useSelector((state) => state.avatar);
  const [allowed, setAllowed] = useState(false);
  const [description, setDescription] = useState(specimen?.description || '');
  const [scientificName, setScientificName] = useState(specimen?.scientificName || '');
  const [totalStock, setTotalStock] = useState(specimen?.totalStock ?? 0);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.role !== 'caretaker' || !specimen?.id) { setAllowed(false); return; }
    let live = true;
    canTendSpecimen(specimen.id).then((res) => { if (live) setAllowed(res.data?.allowed === true); }).catch(() => { if (live) setAllowed(false); });
    return () => { live = false; };
  }, [user, specimen?.id]);

  if (!allowed) return null;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg('');
    try {
      await caretakerUpdate(specimen.id, { description, scientificName, totalStock: Number(totalStock) });
      setMsg('Saved.');
      if (onSaved) onSaved();
    } catch (err) {
      setMsg(err?.response?.data?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-4 rounded-lg border border-border p-4 space-y-3">
      <p className="font-semibold">You tend this plant</p>
      <label className="block text-sm">Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="mt-1 w-full rounded border border-border bg-transparent p-2" />
      </label>
      <label className="block text-sm">Scientific name
        <input value={scientificName} onChange={(e) => setScientificName(e.target.value)} className="mt-1 w-full rounded border border-border bg-transparent p-2" />
      </label>
      <label className="block text-sm">Plants in stock (total)
        <input type="number" min="0" value={totalStock} onChange={(e) => setTotalStock(e.target.value)} className="mt-1 w-32 rounded border border-border bg-transparent p-2" />
      </label>
      <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">{saving ? 'Saving...' : 'Save changes'}</button>
      {msg && <p className={'text-sm font-medium ' + (msg === 'Saved.' ? 'text-rainforest' : 'text-berry')}>{msg}</p>}
    </form>
  );
}
