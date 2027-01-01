import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { getEssay, deleteEssay, fmtDate, errMsg } from '../util/hubApi';

// Reading an essay. The author gets Edit and Remove.
export default function Essay() {
  const { essayId } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.avatar);
  const [essay, setEssay] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setEssay(null); setError('');
    getEssay(essayId).then((r) => setEssay(r.data)).catch((err) => setError(errMsg(err, 'Essay not found')));
  }, [essayId]);

  const remove = async () => {
    if (!window.confirm('Remove this essay? Readers will no longer see it.')) return;
    try { await deleteEssay(essay.id); navigate(`/botanists/${essay.authorId}`); }
    catch (err) { setError(errMsg(err, 'Could not remove the essay')); }
  };

  if (error) return <main className="max-w-3xl mx-auto px-6 pt-28 pb-16"><p className="text-red-500">{error}</p><Link to="/botanists" className="underline text-sm">Back to the botanists</Link></main>;
  if (!essay) return <main className="max-w-3xl mx-auto px-6 pt-28 pb-16 text-foreground/50">Loading...</main>;

  const uid = user?.id ?? user?.userId;
  const mine = uid != null && Number(uid) === essay.authorId;
  const paragraphs = String(essay.body).split(/\n{2,}/);
  return (
    <main className="max-w-3xl mx-auto px-6 pt-28 pb-16">
      <Link to={`/botanists/${essay.authorId}`} className="text-sm underline text-foreground/60">More from {essay.authorName}</Link>
      <h1 className="font-display text-4xl tracking-wide mt-4">{essay.title}</h1>
      <p className="text-sm text-foreground/60 mt-1">By <Link to={`/botanists/${essay.authorId}`} className="underline">{essay.authorName}</Link> - {fmtDate(essay.createdAt)}</p>
      {essay.summary && <p className="mt-4 italic text-foreground/80">{essay.summary}</p>}
      <article className="mt-8">
        {paragraphs.map((t, i) => <p key={i} className="mb-5 leading-relaxed whitespace-pre-line">{t}</p>)}
      </article>
      {(mine || user?.role === 'curator') && (
        <div className="mt-8 flex gap-4 text-sm">
          {mine && <Link to={`/essays/${essay.id}/edit`} className="btn-outline">Edit</Link>}
          <button onClick={remove} className="underline text-foreground/60">Remove</button>
        </div>
      )}
    </main>
  );
}
