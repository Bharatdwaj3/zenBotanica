import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getEssay, createEssay, updateEssay, errMsg } from '../util/hubApi';

// Write a new essay (/essays/new) or edit one of your own (/essays/:id/edit). Publishing emails everyone who follows you.
export default function EssayEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!id) return;
    getEssay(id).then((r) => { setTitle(r.data.title); setSummary(r.data.summary || ''); setBody(r.data.body); }).catch((err) => setMsg(errMsg(err, 'Could not load the essay')));
  }, [id]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const data = { title, summary, body };
      const res = id ? await updateEssay(id, data) : await createEssay(data);
      navigate(`/botanists/${res.data.authorId}/essays/${res.data.id}`);
    } catch (err) { setMsg(errMsg(err, 'Could not save')); setBusy(false); }
  };

  const field = 'w-full rounded-lg border border-border bg-card p-3 text-sm';
  return (
    <main className="max-w-3xl mx-auto px-6 pt-28 pb-16">
      <h1 className="font-display text-3xl tracking-wide mb-1">{id ? 'Edit essay' : 'Write an essay'}</h1>
      <p className="text-sm text-foreground/60 mb-6">{id ? 'Changes show at once; followers are not emailed again.' : 'When you publish, everyone who follows you gets an email.'}</p>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold mb-1" htmlFor="essay-title">Title</label>
          <input id="essay-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} className={field} />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1" htmlFor="essay-summary">Short summary (optional, shown in emails and lists)</label>
          <textarea id="essay-summary" value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} maxLength={300} className={field} />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1" htmlFor="essay-body">Essay</label>
          <textarea id="essay-body" value={body} onChange={(e) => setBody(e.target.value)} rows={18} maxLength={20000} className={field} placeholder="Leave a blank line between paragraphs." />
          <p className="text-xs text-foreground/50 mt-1">{body.length} / 20000 characters (at least 50)</p>
        </div>
        <button type="submit" disabled={busy || title.trim().length < 3 || body.trim().length < 50} className="btn-primary disabled:opacity-50">{busy ? 'Saving...' : id ? 'Save changes' : 'Publish'}</button>
        {msg && <p className="text-sm text-red-500">{msg}</p>}
      </form>
    </main>
  );
}
