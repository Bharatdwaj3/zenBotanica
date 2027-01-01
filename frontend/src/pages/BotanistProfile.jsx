import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPerson, getPersonEssays, AUTHOR_ROLES, fmtDate, errMsg } from '../util/hubApi';
import FollowButton from '../components/FollowButton';
import { roleLabel } from '../util/roleLabel';
import { subjectLabel } from '../util/subjectLabel';

// One botanist: follow button, follower / following counts and lists, and their essays.
export default function BotanistProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [essays, setEssays] = useState([]);
  const [tab, setTab] = useState('essays');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    getPerson(id).then((r) => setData(r.data)).catch((err) => setError(errMsg(err, 'Botanist not found')));
    getPersonEssays(id).then((r) => setEssays(Array.isArray(r.data) ? r.data : [])).catch(() => setEssays([]));
  }, [id]);
  useEffect(() => { setData(null); setError(''); load(); }, [load]);

  if (error) return <main className="max-w-4xl mx-auto px-6 pt-28 pb-16"><p className="text-red-500">{error}</p><Link to="/botanists" className="underline text-sm">Back to the botanists</Link></main>;
  if (!data) return <main className="max-w-4xl mx-auto px-6 pt-28 pb-16 text-foreground/50">Loading...</main>;

  const p = data.person;
  const tabBtn = (key, label) => (
    <button onClick={() => setTab(key)} className={'px-4 py-2 text-sm font-semibold border-b-2 ' + (tab === key ? 'border-primary text-primary' : 'border-transparent text-foreground/60')}>{label}</button>
  );
  const People = ({ list }) => (list.length === 0 ? <p className="text-sm text-foreground/60">Nobody yet.</p> : (
    <ul className="space-y-2 text-sm">
      {list.map((x) => (
        <li key={x.userId}>
          {AUTHOR_ROLES.includes(x.role) ? <Link to={`/botanists/${x.userId}`} className="font-semibold underline-offset-2 hover:underline">{x.name}</Link> : <span className="font-semibold">{x.name}</span>}
          <span className="text-foreground/60"> - {roleLabel(x.role)}</span>
        </li>
      ))}
    </ul>
  ));

  return (
    <main className="max-w-4xl mx-auto px-6 pt-28 pb-16">
      <Link to="/botanists" className="text-sm underline text-foreground/60">All botanists</Link>
      <header className="mt-4 flex flex-wrap items-center gap-5">
        <div className="h-20 w-20 rounded-full bg-foreground/10 overflow-hidden flex items-center justify-center font-display text-3xl">
          {p.avatar ? <img src={p.avatar} alt={p.name} className="h-full w-full object-cover" /> : (p.name || '?')[0].toUpperCase()}
        </div>
        <div className="min-w-0 flex-grow">
          <h1 className="font-display text-3xl tracking-wide">{p.name}</h1>
          <p className="italic text-foreground/60">{roleLabel(p.role)}{p.expertise ? ' - ' + subjectLabel(p.expertise) : ''}</p>
          <p className="text-sm text-foreground/70 mt-1">{data.followers} followers - {data.following} following - {data.essays} essays</p>
        </div>
        {data.isMe ? <span className="text-sm text-foreground/50">This is you</span> : (
          <FollowButton userId={p.userId} following={data.isFollowing} onChange={(f, n) => setData({ ...data, isFollowing: f, followers: n })} />
        )}
      </header>

      <nav className="mt-8 flex gap-2 border-b border-border">
        {tabBtn('essays', 'Essays')}{tabBtn('followers', 'Followers')}{tabBtn('following', 'Following')}
      </nav>
      <section className="mt-6">
        {tab === 'essays' && (essays.length === 0 ? <p className="text-sm text-foreground/60">No essays yet.</p> : (
          <ul className="space-y-4">
            {essays.map((e) => (
              <li key={e.id} className="content-card p-5">
                <Link to={`/botanists/${p.userId}/essays/${e.id}`} className="text-lg font-bold underline-offset-2 hover:underline">{e.title}</Link>
                <p className="text-xs text-foreground/50">{fmtDate(e.createdAt)}</p>
                {e.summary && <p className="mt-2 text-sm text-foreground/80">{e.summary}</p>}
              </li>
            ))}
          </ul>
        ))}
        {tab === 'followers' && <People list={data.followersList} />}
        {tab === 'following' && <People list={data.followingList} />}
      </section>
    </main>
  );
}
