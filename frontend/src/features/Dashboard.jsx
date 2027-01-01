import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolioStats } from '../components/MemberFolio';
import { getMyTendings, getCareTasks, getVisits, getPlant, formatDate } from '../util/fosterApi';
import { getMyOrders, getAllOrders, getSupplyRequests, getQuestionQueue } from '../util/shopApi';
import { buildDashboard, TENDER_ROLES } from './dashboardData';
import FollowFeed from '../components/FollowFeed';

const arr = (r) => { const x = r && r.data; return Array.isArray(x) ? x : (x && (x.items || x.rows)) || []; };
const safe = (p) => Promise.resolve(p).then(arr).catch(() => []);

// Role-aware overview: numbers, what needs attention, recent activity, quick links. Every call is optional; a failed one just shows less.
export default function Dashboard({ role, onOpenTendings }) {
  const [view, setView] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const d = { tendings: [], tasks: [], questions: [], supplies: [], orders: [], visits: [], titles: {} };
      const jobs = [];
      if (role === 'tourist' || TENDER_ROLES.includes(role)) { jobs.push(safe(getMyTendings()).then((x) => { d.tendings = x; })); jobs.push(safe(getMyOrders()).then((x) => { d.orders = x; })); }
      if (role === 'caretaker' || role === 'curator') { jobs.push(safe(getCareTasks()).then((x) => { d.tasks = x; })); jobs.push(safe(getQuestionQueue()).then((x) => { d.questions = x; })); }
      if (role === 'caretaker' || role === 'curator' || role === 'merchant') jobs.push(safe(getSupplyRequests()).then((x) => { d.supplies = x; }));
      if (role === 'curator') jobs.push(safe(getAllOrders()).then((x) => { d.orders = x; }));
      await Promise.all(jobs);

      const taskList = role === 'tourist' ? d.tendings.filter((l) => l.fostered && !l.returnedAt && l.careTask).map((l) => l.careTask) : role === 'caretaker' ? d.tasks.filter((t) => t.tendingId != null) : [];
      const visitLists = await Promise.all(taskList.slice(0, 6).map((t) => safe(getVisits(t.id)).then((rows) => rows.map((v) => ({ ...v, specimenId: t.specimenId })))));
      d.visits = visitLists.flat();

      const ids = [...new Set([...d.tendings.map((l) => l.specimenId), ...d.tasks.map((t) => t.specimenId), ...d.visits.map((v) => v.specimenId)])].slice(0, 14);
      await Promise.all(ids.map((id) => getPlant(id).then((r) => { d.titles[id] = r.data && r.data.title; }).catch(() => {})));
      if (live) setView(buildDashboard(role, d));
    })();
    return () => { live = false; };
  }, [role]);

  if (!view) return <p className="text-foreground/50">Loading...</p>;
  const { stats, attention, recent, links } = view;
  const h = 'font-display text-xl tracking-wide text-temptress mb-3';
  return (
    <div className="space-y-8">
      {stats.length > 0 && <FolioStats cells={stats} />}

      <section>
        <h2 className={h}>Needs your attention</h2>
        {attention.length === 0 ? <p className="text-sm text-foreground/60">All clear. Nothing needs you right now.</p> : (
          <ul className="space-y-2 text-sm">
            {attention.map((a, i) => (
              <li key={i} className={'rounded-lg border px-4 py-2.5 ' + (a.danger ? 'border-berry/60 text-berry' : 'border-indochine/40')}>
                {a.to ? <Link to={a.to} className="underline-offset-2 hover:underline">{a.text}</Link>
                  : a.action === 'tendings' && onOpenTendings ? <button onClick={onOpenTendings} className="text-left underline-offset-2 hover:underline">{a.text}</button>
                  : a.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <FollowFeed />

      {recent.length > 0 && (
        <section>
          <h2 className={h}>Recent activity</h2>
          <ul className="space-y-1.5 text-sm">
            {recent.map((r, i) => <li key={i} className="flex justify-between gap-4 border-b border-indochine/30 pb-1.5"><span>{r.text}</span><span className="text-foreground/50 whitespace-nowrap">{formatDate(r.at)}</span></li>)}
          </ul>
        </section>
      )}

      <section>
        <h2 className={h}>Quick links</h2>
        <div className="flex flex-wrap gap-2">
          {links.map((l) => <Link key={l.to} to={l.to} className="btn-outline">{l.label}</Link>)}
        </div>
      </section>
    </div>
  );
}
