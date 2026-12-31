import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { getPlantQuestions, askInstructor } from '../util/shopApi';

// On a plant for sale: a buyer can ask the instructor and read the answers. Everyone else sees nothing.
export default function AskInstructor({ specimen }) {
  const { user } = useSelector((state) => state.avatar);
  const [data, setData] = useState(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const isSale = specimen?.metadata?.mode === 'sale';

  const load = () => getPlantQuestions(specimen.id).then((res) => setData(res.data)).catch(() => setData(null));
  useEffect(() => { if (user && isSale && specimen?.id) load(); else setData(null); }, [user, isSale, specimen?.id]);

  if (!user || !isSale || !data || (!data.canAsk && data.questions.length === 0)) return null;

  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try { await askInstructor(specimen.id, text); setText(''); setMsg('Sent. The instructor will answer here.'); await load(); }
    catch (err) { setMsg(err?.response?.data?.message || 'Could not send.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-4 rounded-lg border border-border p-4 space-y-3">
      <p className="font-semibold">Ask the instructor</p>
      {data.canAsk && (
        <form onSubmit={send} className="space-y-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} placeholder="How do I plant it, water it, repot it..." className="w-full rounded border border-border bg-transparent p-2 text-sm" />
          <button type="submit" disabled={busy || text.trim().length < 3} className="btn-primary disabled:opacity-50">{busy ? 'Sending...' : 'Send question'}</button>
        </form>
      )}
      {msg && <p className={'text-sm font-medium ' + (msg.startsWith('Sent') ? 'text-rainforest' : 'text-berry')}>{msg}</p>}
      {data.questions.map((q) => (
        <div key={q.id} className="text-sm border-t border-border pt-2">
          <p className="font-medium">{q.question}</p>
          {q.answer ? <p className="mt-1 text-foreground/80">{q.answer}</p> : <p className="mt-1 text-foreground/50">Waiting for the instructor...</p>}
        </div>
      ))}
    </div>
  );
}
