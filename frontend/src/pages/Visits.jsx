import React, { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Leaf, MapPin, CalendarClock } from 'lucide-react';
import {
  getCareTasks, getPlant, getCaretakers, logVisit, assignRetainer,
  CONDITIONS, NEEDS, errorText, formatDate,
} from '../util/fosterApi';
import OwnerActions from '../components/OwnerActions';

const AssignBox = ({ task, caretakers, onDone }) => {
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const handleAssign = async () => {
    if (!pick) { setNote('Choose a caretaker first.'); return; }
    setBusy(true);
    setNote('');
    try {
      await assignRetainer(task.id, Number(pick));
      onDone();
    } catch (err) {
      setNote(errorText(err, 'Could not assign'));
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {caretakers.length > 0 ? (
        <select value={pick} onChange={(e) => setPick(e.target.value)} className="rounded-lg border border-border bg-card p-2 text-sm">
          <option value="">Choose a caretaker</option>
          {caretakers.map((c) => (
            <option key={c.userId} value={c.userId}>{c.Fname} {c.Lname}</option>
          ))}
        </select>
      ) : (
        <input
          type="number"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          placeholder="Caretaker user id"
          className="rounded-lg border border-border bg-card p-2 text-sm w-40"
        />
      )}
      <button onClick={handleAssign} disabled={busy} className="btn-primary disabled:opacity-50">Assign</button>
      {note && <span className="text-xs text-red-500">{note}</span>}
    </div>
  );
};

const VisitForm = ({ task, onDone }) => {
  const [condition, setCondition] = useState('healthy');
  const [text, setText] = useState('');
  const [needs, setNeeds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const handleLog = async () => {
    if (condition === 'dead' && !window.confirm('Mark this plant as dead? This ends the fostering and cannot be undone.')) return;
    setBusy(true);
    setNote('');
    try {
      await logVisit(task.id, condition, text.trim() || undefined, needs);
      onDone();
    } catch (err) {
      setNote(errorText(err, 'Could not log the check-in'));
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <select value={condition} onChange={(e) => setCondition(e.target.value)} className="rounded-lg border border-border bg-card p-2 text-sm">
        {CONDITIONS.map((c) => (<option key={c.id} value={c.id}>{c.label}</option>))}
      </select>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        placeholder="Note (optional)"
        className="flex-grow min-w-[10rem] rounded-lg border border-border bg-card p-2 text-sm"
      />
      <div className="w-full flex flex-wrap gap-3 text-sm">
        <span className="text-foreground/60">Needs next:</span>
        {NEEDS.map((n) => (
          <label key={n.id} className="flex items-center gap-1"><input type="checkbox" checked={needs.includes(n.id)} onChange={(e) => setNeeds(e.target.checked ? [...needs, n.id] : needs.filter((x) => x !== n.id))} /> {n.label}</label>
        ))}
      </div>
      <button onClick={handleLog} disabled={busy} className="btn-primary disabled:opacity-50">Log check-in</button>
      {note && <span className="text-xs text-red-500 w-full">{note}</span>}
    </div>
  );
};

const TaskCard = ({ task, plant, isCurator, caretakers, onChanged, index }) => {
  const assigned = task.caretakerId != null;
  const overdue = assigned && new Date(task.nextDueAt) < new Date();
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="content-card p-5"
    >
      <h3 className="text-lg font-bold flex items-center gap-2">
        <Leaf size={18} /> {plant ? plant.title : `Plant #${task.specimenId}`}
      </h3>
      <div className="mt-2 space-y-1 text-sm text-foreground/70">
        {task.visitAddress && <p className="flex items-center gap-2"><MapPin size={14} />{task.visitAddress}</p>}
        {assigned && (
          <p className={'flex items-center gap-2 ' + (overdue ? 'text-primary font-semibold' : '')}>
            <CalendarClock size={14} /> {overdue ? 'Thirsty since' : 'Next visit'} {formatDate(task.nextDueAt)}
          </p>
        )}
        {!assigned && <p className="text-foreground/60">No caretaker assigned yet.</p>}
        {assigned && isCurator && <p className="text-foreground/50">Caretaker user id {task.caretakerId}</p>}
      </div>

      {assigned && <OwnerActions task={task} />}
      {assigned && <VisitForm task={task} onDone={onChanged} />}
      {isCurator && <AssignBox task={task} caretakers={caretakers} onDone={onChanged} />}
    </motion.article>
  );
};

const Visits = () => {
  const { user } = useSelector((state) => state.avatar);
  const isCurator = user?.role === 'curator';
  const [tasks, setTasks] = useState(null);
  const [plants, setPlants] = useState({});
  const [caretakers, setCaretakers] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getCareTasks();
      const list = (Array.isArray(res.data) ? res.data : []).filter((t) => t.tendingId != null);
      setTasks(list);
      const ids = [...new Set(list.map((t) => t.specimenId))];
      const found = await Promise.all(ids.map((id) => getPlant(id).then((r) => r.data).catch(() => null)));
      const map = {};
      found.forEach((p) => { if (p) map[p.id] = p; });
      setPlants(map);
    } catch (err) {
      setError(errorText(err, 'Could not load check-ins'));
      setTasks([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isCurator) return;
    getCaretakers()
      .then((res) => {
        const rows = Array.isArray(res.data) ? res.data : (res.data?.caretakers || []);
        setCaretakers(rows.filter((c) => c && c.userId != null));
      })
      .catch(() => setCaretakers([]));
  }, [isCurator]);

  const list = tasks || [];
  const unassigned = list.filter((t) => t.caretakerId == null);
  const assigned = list
    .filter((t) => t.caretakerId != null)
    .sort((a, b) => new Date(a.nextDueAt) - new Date(b.nextDueAt));

  return (
    <main className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl tracking-wide mb-1">Plant check-ins</h1>
      <p className="text-sm text-foreground/60 mb-8">
        {isCurator ? 'Assign caretakers and follow every check-in.' : 'Your plants to visit, soonest first.'}
      </p>

      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {tasks === null && <p className="text-foreground/50">Loading...</p>}
      {tasks && list.length === 0 && <div className="content-card p-6 text-sm">Nothing to check in on right now.</div>}

      {isCurator && unassigned.length > 0 && (
        <>
          <h2 className="font-display text-xl tracking-wide mb-3">Waiting for a caretaker</h2>
          <div className="space-y-4 mb-10">
            {unassigned.map((t, i) => (
              <TaskCard key={t.id} task={t} plant={plants[t.specimenId]} isCurator caretakers={caretakers} onChanged={load} index={i} />
            ))}
          </div>
        </>
      )}

      {assigned.length > 0 && (
        <>
          {isCurator && <h2 className="font-display text-xl tracking-wide mb-3">Scheduled check-ins</h2>}
          <div className="space-y-4">
            {assigned.map((t, i) => (
              <TaskCard key={t.id} task={t} plant={plants[t.specimenId]} isCurator={isCurator} caretakers={caretakers} onChanged={load} index={i} />
            ))}
          </div>
        </>
      )}
    </main>
  );
};

export default Visits;
