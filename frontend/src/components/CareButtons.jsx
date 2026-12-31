import React, { useCallback, useEffect, useState } from 'react';
import { Droplets, Shovel, Package } from 'lucide-react';
import { getVisits, getCareActions, logCareAction, needLabel, careKindLabel, errorText, formatDate } from '../util/fosterApi';

// On My plants: what the caretaker said the plant needs, and the three jobs the owner can do between check-ins.
export default function CareButtons({ tending, task }) {
  const [latest, setLatest] = useState(null);
  const [actions, setActions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const v = await getVisits(task.id);
      const list = Array.isArray(v.data) ? [...v.data].sort((a, b) => new Date(b.visitedAt) - new Date(a.visitedAt)) : [];
      setLatest(list[0] || null);
    } catch { setLatest(null); }
    try {
      const a = await getCareActions(tending.id);
      setActions(Array.isArray(a.data) ? a.data : []);
    } catch { setActions([]); }
  }, [task.id, tending.id]);
  useEffect(() => { load(); }, [load]);

  const doIt = async (kind) => {
    let note;
    if (kind === 'accessory') {
      note = window.prompt('What did you add? (for example: moss pole, new pot)');
      if (note === null) return;
    }
    setBusy(true); setMsg('');
    try { await logCareAction(tending.id, kind, note && note.trim() ? note.trim() : undefined); await load(); }
    catch (err) { setMsg(errorText(err, 'Could not save')); }
    finally { setBusy(false); }
  };

  const needs = latest?.needs || [];
  const btn = 'text-sm rounded-lg border border-border px-3 py-1.5 flex items-center gap-1 hover:bg-foreground/5 disabled:opacity-50';
  return (
    <div className="mt-3 rounded-lg border border-border p-3 space-y-2 text-sm">
      {needs.length > 0 && <p className="font-semibold text-primary">Caretaker says it needs: {needs.map(needLabel).join(', ')}</p>}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => doIt('water')} disabled={busy} className={btn}><Droplets size={14} /> I watered it</button>
        <button onClick={() => doIt('soil')} disabled={busy} className={btn}><Shovel size={14} /> I changed the soil</button>
        <button onClick={() => doIt('accessory')} disabled={busy} className={btn}><Package size={14} /> I added an accessory</button>
      </div>
      {actions.slice(0, 3).map((a) => (
        <p key={a.id} className="text-foreground/60">{formatDate(a.doneAt)} - {careKindLabel(a.kind)}{a.note ? ': ' + a.note : ''}</p>
      ))}
      {msg && <p className="text-xs text-red-500">{msg}</p>}
    </div>
  );
}
