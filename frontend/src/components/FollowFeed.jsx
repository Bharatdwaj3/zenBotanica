import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFeed, fmtDate } from '../util/hubApi';

// Dashboard block: the latest essays from the botanists this member follows.
export default function FollowFeed() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    getFeed().then((r) => { if (live) setRows(Array.isArray(r.data) ? r.data : []); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, []);
  if (rows === null) return null;
  return (
    <section>
      <h2 className="font-display text-xl tracking-wide text-temptress mb-3">From botanists you follow</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-foreground/60">Nothing yet. <Link to="/botanists" className="underline">Find botanists to follow</Link> and their essays will show up here.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.slice(0, 5).map((e) => (
            <li key={e.id} className="flex justify-between gap-4 border-b border-indochine/30 pb-2">
              <span><Link to={`/botanists/${e.authorId}/essays/${e.id}`} className="font-semibold underline-offset-2 hover:underline">{e.title}</Link> <span className="text-foreground/60">by {e.authorName}</span></span>
              <span className="text-foreground/50 whitespace-nowrap">{fmtDate(e.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
