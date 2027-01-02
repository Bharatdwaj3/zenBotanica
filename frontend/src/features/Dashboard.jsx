import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolioStats } from '../components/MemberFolio';
import { getMyTendings, getCareTasks, getVisits, getPlant, formatDate } from '../util/fosterApi';
import { getMyOrders, getAllOrders, getSupplyRequests, getQuestionQueue } from '../util/shopApi';
import { getSpecimens } from '../util/groveApi';
import { buildDashboard, TENDER_ROLES } from './dashboardData';
import FollowFeed from '../components/FollowFeed';

const arr = (r) => { const x = r && r.data; return Array.isArray(x) ? x : (x && (x.items || x.rows)) || []; };
const safe = (p) => Promise.resolve(p).then(arr).catch(() => []);
const isQuiet = (s) => s.value === 0 || s.value === '-';

// Role-aware overview: numbers, what needs attention, recent activity, quick links, recommended plates. Every call is optional; a failed one just shows less.
export default function Dashboard({ role, onOpenTendings }) {
  const [view, setView] = useState(null);
  const [plates, setPlates] = useState(null);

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

  // Recommended plates: two plants with a photo, featured ones first. Optional; never blocks the dashboard.
  useEffect(() => {
    let live = true;
    Promise.resolve(getSpecimens())
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        const pick = list.filter((s) => s && s.coverUrl && !s.deletedAt).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, 2);
        if (live) setPlates(pick);
      })
      .catch(() => { if (live) setPlates([]); });
    return () => { live = false; };
  }, []);

  if (!view) return <p className="text-[#00281B]/50">Loading...</p>;
  const { stats, attention, recent, links } = view;
  const liveStats = stats.filter((s) => !isQuiet(s));
  const quietStats = stats.filter(isQuiet);
  const h = 'mb-3 border-b border-[#00281B]/25 pb-1 font-display text-lg tracking-wide text-[#46000B]';

  return (
    <div className="min-w-0 space-y-8">
      {liveStats.length > 0 && <FolioStats cells={liveStats} />}
      {quietStats.length > 0 && (
        <p className="min-w-0 rounded-[3px] border border-[#00281B]/20 bg-[#BECAA3]/25 px-3 py-2 text-xs text-[#1E5868]">
          <span className="font-semibold uppercase tracking-[0.16em] text-[#00281B]">Folio status</span>
          {liveStats.length === 0 ? ' · nothing recorded yet: ' : ' · quiet: '}
          <span className="break-words">{quietStats.map((s) => s.label.toLowerCase()).join(', ')}</span>
        </p>
      )}

      <section className="min-w-0">
        <h2 className={h}>Needs your attention</h2>
        {attention.length === 0 ? <p className="text-sm text-[#00281B]/60">All clear. Nothing needs you right now.</p> : (
          <ul className="space-y-2 text-sm">
            {attention.map((a, i) => (
              <li key={i} className={'min-w-0 rounded-[3px] border border-l-2 bg-[#BECAA3]/25 px-4 py-2.5 break-words ' + (a.danger ? 'border-[#00281B]/20 border-l-[#46000B] text-[#46000B]' : 'border-[#00281B]/20 border-l-[#1E5868]')}>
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
        <section className="min-w-0">
          <h2 className={h}>Recent activity</h2>
          <ul className="divide-y divide-[#00281B]/20 rounded-[3px] border border-[#00281B]/20 text-sm">
            {recent.map((r, i) => (
              <li key={i} className="flex min-w-0 justify-between gap-4 px-3 py-2">
                <span className="min-w-0 truncate">{r.text}</span>
                <span className="whitespace-nowrap text-[#00281B]/50 tabular-nums">{formatDate(r.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="min-w-0">
        <h2 className={h}>Quick links</h2>
        <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-4">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="min-w-0 truncate rounded-[3px] border border-[#00281B]/25 border-t-2 border-t-[#1E5868] bg-[#BECAA3]/25 px-3 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#00281B] hover:border-t-[#46000B] hover:text-[#46000B]">
              {l.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="min-w-0 rounded-[3px] border border-[#00281B]/20 border-t-2 border-t-[#46000B] bg-[#BECAA3]/25 p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]">Recommended plates</h2>
        {plates && plates.length > 0 ? (
          <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {plates.map((s) => (
              <li key={s.id} className="min-w-0">
                <Link to={`/content/${s.id}`} className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] gap-3 rounded-[3px] border border-[#00281B]/25 bg-[#F5E7C8] p-2 hover:border-[#46000B]">
                  <span className="block h-20 w-20 overflow-hidden rounded-[3px] bg-[#00281B]/[0.07] ring-1 ring-inset ring-[#00281B]/20">
                    <img src={s.coverUrl} alt={s.title} className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0 self-center">
                    <span className="block truncate font-semibold">{s.title}</span>
                    {s.scientificName && <span className="block truncate text-xs italic text-[#1E5868]">{s.scientificName}</span>}
                    {s.accessionNumber && <span className="block truncate text-[11px] uppercase tracking-[0.14em] text-[#00281B]/50 tabular-nums">{s.accessionNumber}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[3px] bg-[#00281B]/[0.07] px-3 py-4 text-sm text-[#00281B]/60 ring-1 ring-inset ring-[#00281B]/20">
            {plates === null ? 'Loading plates...' : 'No plates to show yet.'}
          </p>
        )}
        <Link to="/explore" className="mt-3 inline-block text-xs font-semibold uppercase tracking-[0.14em] text-[#46000B] underline underline-offset-4">Explore all plants</Link>
      </section>
    </div>
  );
}
