import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Leaf, MapPin, CalendarClock, UserCheck, History, Wallet } from 'lucide-react';
import { loadRazorpayScript } from '../util/razorpay';
import {
  getMyTendings, endTending, getVisits, getPlant, startFeePayment, verifyFeePayment,
  conditionLabel, needLabel, errorText, formatDate,
} from '../util/fosterApi';
import CareButtons from '../components/CareButtons';

const PlantCard = ({ tending, plant, onChanged, index }) => {
  const task = tending.careTask;
  const active = !tending.returnedAt;
  const overdue = active && task && task.caretakerId && new Date(task.nextDueAt) < new Date();
  const [open, setOpen] = useState(false);
  const [visits, setVisits] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const toggleHistory = async () => {
    const next = !open;
    setOpen(next);
    if (next && task && visits === null) {
      try {
        const res = await getVisits(task.id);
        setVisits(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setVisits([]);
        setNote(errorText(err, 'Could not load check-ins'));
      }
    }
  };

  const handleReturn = async () => {
    if (!window.confirm('Rehome this plant? Its caretaker will stop checking in.')) return;
    setBusy(true);
    setNote('');
    try {
      await endTending(tending.id);
      onChanged();
    } catch (err) {
      setNote(errorText(err, 'Could not rehome the plant'));
      setBusy(false);
    }
  };

  const fee = tending.fee;
  const handlePay = async () => {
    setBusy(true);
    setNote('');
    try {
      const loaded = await loadRazorpayScript();
      if (loaded === false) {
        setNote('Could not load the payment window - check your connection and try again.');
        setBusy(false);
        return;
      }
      const { data } = await startFeePayment(tending.id);
      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        order_id: data.order.id,
        name: 'Frithgarth',
        description: 'Monthly plant fostering fee',
        handler: async (response) => {
          try {
            await verifyFeePayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            onChanged();
          } catch (err) {
            setNote('Payment went through but could not be confirmed - please contact support.');
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      setNote(errorText(err, 'Could not start the payment'));
      setBusy(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="content-card p-5 flex gap-4"
    >
      <div className="w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden bg-foreground/5 flex items-center justify-center">
        {plant?.coverUrl ? (
          <img src={plant.coverUrl} alt={plant.title} className="w-full h-full object-cover" />
        ) : (
          <Leaf size={32} className="text-foreground/20" />
        )}
      </div>

      <div className="flex-grow min-w-0">
        <h3 className="text-lg font-bold leading-snug">
          {plant ? <Link to={`/content/${plant.id}`}>{plant.title}</Link> : `Plant #${tending.specimenId}`}
        </h3>
        {plant?.scientificName && <p className="text-xs italic text-foreground/50">{plant.scientificName}</p>}

        {active ? (
          <div className="mt-2 space-y-1 text-sm text-foreground/70">
            <p className="flex items-center gap-2">
              <UserCheck size={14} />
              {task?.caretakerId ? 'A caretaker is assigned' : 'Waiting for a caretaker to be assigned'}
            </p>
            {task && task.caretakerId && (
              <p className={'flex items-center gap-2 ' + (overdue ? 'text-primary font-semibold' : '')}>
                <CalendarClock size={14} />
                Next visit {overdue ? 'was due ' : ''}{formatDate(task.nextDueAt)}
              </p>
            )}
            {tending.visitAddress && (
              <p className="flex items-center gap-2"><MapPin size={14} />{tending.visitAddress}</p>
            )}
            {fee && (
              <div className={'mt-2 rounded-lg border p-3 ' + (fee.status === 'overdue' ? 'border-primary' : 'border-border')}>
                <p className="flex items-center gap-2 font-semibold text-foreground">
                  <Wallet size={14} /> Monthly fee Rs {fee.amount}
                  {fee.status === 'ok' && ' - next due ' + formatDate(fee.dueAt)}
                  {fee.status === 'due_soon' && ' - due ' + formatDate(fee.dueAt)}
                  {fee.status === 'overdue' && ' - overdue'}
                </p>
                {fee.status === 'overdue' && (
                  <p className="text-xs text-primary mt-1">
                    Visits are paused. The plant is recalled on {formatDate(fee.graceEndsAt)} unless the fee is paid.
                  </p>
                )}
                {fee.status !== 'ok' && (
                  <button onClick={handlePay} disabled={busy} className="btn-primary mt-2 disabled:opacity-50">
                    Pay Rs {fee.amount}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-foreground/60">
            {tending.endedReason === 'dead' ? 'This one didn’t make it. RIP, little sprout.' : tending.endedReason === 'lapsed' ? 'Recalled - the fee was not paid.' : 'Returned'} - {formatDate(tending.returnedAt)}
          </p>
        )}

        {active && task && task.caretakerId && <CareButtons tending={tending} task={task} />}
        <div className="mt-3 flex flex-wrap gap-3 items-center">
          {task && (
            <button onClick={toggleHistory} className="text-sm text-primary font-semibold flex items-center gap-1">
              <History size={14} /> {open ? 'Hide check-ins' : 'Visit history'}
            </button>
          )}
          {active && (
            <button onClick={handleReturn} disabled={busy} className="text-sm text-foreground/60 underline disabled:opacity-50">
              Return plant
            </button>
          )}
        </div>

        {open && (
          <ul className="mt-3 space-y-2 text-sm">
            {visits === null && <li className="text-foreground/50">Loading...</li>}
            {visits && visits.length === 0 && <li className="text-foreground/50">No check-ins yet. Still settling in.</li>}
            {visits && visits.map((v) => (
              <li key={v.id} className="border-t border-border pt-2">
                <span className="font-semibold">{formatDate(v.visitedAt)}</span> - {conditionLabel(v.condition)}
                {v.note && <span className="text-foreground/60">: {v.note}</span>}
                {v.needs && v.needs.length > 0 && <span className="text-foreground/60"> (needs: {v.needs.map(needLabel).join(', ')})</span>}
              </li>
            ))}
          </ul>
        )}
        {note && <p className="text-xs text-red-500 mt-2">{note}</p>}
      </div>
    </motion.article>
  );
};

const MyPlants = () => {
  const [tendings, setTendings] = useState(null);
  const [plants, setPlants] = useState({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await getMyTendings();
      const mine = (Array.isArray(res.data) ? res.data : []).filter((l) => l.fostered);
      setTendings(mine);
      const ids = [...new Set(mine.map((l) => l.specimenId))];
      const found = await Promise.all(ids.map((id) => getPlant(id).then((r) => r.data).catch(() => null)));
      const map = {};
      found.forEach((p) => { if (p) map[p.id] = p; });
      setPlants(map);
    } catch (err) {
      setError(errorText(err, 'Could not load your plants'));
      setTendings([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const active = (tendings || []).filter((l) => !l.returnedAt);
  const past = (tendings || []).filter((l) => l.returnedAt);

  return (
    <main className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl tracking-wide mb-1">My plant family</h1>
      <p className="text-sm text-foreground/60 mb-8">
        Plants you are fostering. A caretaker checks in every 3 days; you do the basic care in between.
      </p>

      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {tendings === null && <p className="text-foreground/50">Loading...</p>}

      {tendings && active.length === 0 && (
        <div className="content-card p-6 text-sm">
          You are not fostering any plants yet. <Link to="/explore" className="text-primary font-semibold">Explore plants</Link> and
          pick one to foster.
        </div>
      )}

      <div className="space-y-4">
        {active.map((l, i) => (
          <PlantCard key={l.id} tending={l} plant={plants[l.specimenId]} onChanged={load} index={i} />
        ))}
      </div>

      {past.length > 0 && (
        <>
          <h2 className="font-display text-xl tracking-wide mt-10 mb-3">Rehomed &amp; remembered</h2>
          <div className="space-y-4">
            {past.map((l, i) => (
              <PlantCard key={l.id} tending={l} plant={plants[l.specimenId]} onChanged={load} index={i} />
            ))}
          </div>
        </>
      )}
    </main>
  );
};

export default MyPlants;
