import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Pencil } from 'lucide-react';
import { getDirectory, POSTER_ROLES, errMsg } from '../util/hubApi';
import FollowButton from '../components/FollowButton';
import { roleLabel } from '../util/roleLabel';
import { subjectLabel } from '../util/subjectLabel';

// A grid of every botanist and apprentice botanist: open a profile, follow, or write an essay if you are one.
export default function Botanists() {
  const { user } = useSelector((state) => state.avatar);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getDirectory().then((r) => setRows(Array.isArray(r.data) ? r.data : [])).catch((err) => { setError(errMsg(err, 'Could not load the botanists')); setRows([]); });
  }, []);

  const update = (id, following, followers) => setRows((list) => list.map((p) => (p.userId === id ? { ...p, following, followers } : p)));
  const canWrite = user && POSTER_ROLES.includes(user.role);

  return (
    <main className="max-w-6xl mx-auto px-6 pt-28 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl tracking-wide">Botanists</h1>
          <p className="text-sm text-foreground/60">The people behind the plants. Follow them to hear when they publish an essay.</p>
        </div>
        {canWrite && <Link to="/essays/new" className="btn-primary inline-flex items-center gap-2"><Pencil size={16} /> Write an essay</Link>}
      </div>
      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {rows === null && <p className="text-foreground/50">Loading...</p>}
      {rows && rows.length === 0 && !error && <div className="content-card p-6 text-sm">No botanists have joined yet.</div>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(rows || []).map((p) => (
          <article key={p.userId} className="content-card p-5 flex flex-col gap-3">
            <Link to={`/botanists/${p.userId}`} className="flex items-center gap-4">
              <div className="h-14 w-14 flex-shrink-0 rounded-full bg-foreground/10 overflow-hidden flex items-center justify-center font-display text-xl">
                {p.avatar ? <img src={p.avatar} alt={p.name} className="h-full w-full object-cover" /> : (p.name || '?')[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold leading-snug truncate">{p.name}</h3>
                <p className="text-xs italic text-foreground/60">{roleLabel(p.role)}</p>
                {p.expertise && <p className="text-xs text-foreground/70">{subjectLabel(p.expertise)}</p>}
              </div>
            </Link>
            <div className="flex gap-4 text-sm text-foreground/70">
              <span>{p.followers} {p.followers === 1 ? 'follower' : 'followers'}</span>
              <span>{p.essays} {p.essays === 1 ? 'essay' : 'essays'}</span>
            </div>
            {p.isMe ? <span className="text-xs text-foreground/50">This is you</span> : <FollowButton userId={p.userId} following={p.following} onChange={(f, n) => update(p.userId, f, n)} />}
          </article>
        ))}
      </div>
    </main>
  );
}
