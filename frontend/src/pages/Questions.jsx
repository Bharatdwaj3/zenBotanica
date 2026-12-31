import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getQuestionQueue, answerQuestion } from '../util/shopApi';
import { getSpecimen } from '../util/groveApi';

// Instructor queue for caretakers and curators: open questions from plant buyers, then recent answers.
export default function Questions() {
  const [rows, setRows] = useState(null);
  const [titles, setTitles] = useState({});
  const [drafts, setDrafts] = useState({});
  const [msg, setMsg] = useState({});

  const load = async () => {
    try {
      const res = await getQuestionQueue();
      setRows(res.data);
      const ids = [...new Set(res.data.map((r) => r.specimenId))];
      const found = {};
      await Promise.all(ids.map((id) => getSpecimen(id).then((s) => { found[id] = s.data?.title; }).catch(() => {})));
      setTitles(found);
    } catch { setRows([]); }
  };
  useEffect(() => { load(); }, []);

  const send = async (id) => {
    try { await answerQuestion(id, drafts[id] || ''); setMsg({ ...msg, [id]: '' }); await load(); }
    catch (err) { setMsg({ ...msg, [id]: err?.response?.data?.message || 'Could not save.' }); }
  };

  const open = (rows || []).filter((r) => r.status === 'OPEN');
  const done = (rows || []).filter((r) => r.status === 'ANSWERED');
  const label = (r) => (titles[r.specimenId] ? titles[r.specimenId] : `Plant #${r.specimenId}`);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl font-semibold">Instructor questions</h1>
      {rows === null && <p className="text-foreground/50">Loading...</p>}
      {rows && open.length === 0 && <p className="text-foreground/60">No open questions right now.</p>}
      {open.map((r) => (
        <div key={r.id} className="rounded-lg border border-border p-4 space-y-2">
          <p className="text-sm text-foreground/60"><Link to={`/content/${r.specimenId}`} className="underline">{label(r)}</Link></p>
          <p className="font-medium">{r.question}</p>
          <textarea value={drafts[r.id] || ''} onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })} rows={3} placeholder="Your answer" className="w-full rounded border border-border bg-transparent p-2 text-sm" />
          <button onClick={() => send(r.id)} disabled={(drafts[r.id] || '').trim().length < 2} className="btn-primary disabled:opacity-50">Send answer</button>
          {msg[r.id] && <p className="text-sm text-berry">{msg[r.id]}</p>}
        </div>
      ))}
      {done.length > 0 && <h2 className="text-lg font-semibold pt-4">Recently answered</h2>}
      {done.map((r) => (
        <div key={r.id} className="rounded-lg border border-border p-4 text-sm space-y-1">
          <p className="text-foreground/60"><Link to={`/content/${r.specimenId}`} className="underline">{label(r)}</Link></p>
          <p className="font-medium">{r.question}</p>
          <p className="text-foreground/80">{r.answer}</p>
        </div>
      ))}
    </div>
  );
}
