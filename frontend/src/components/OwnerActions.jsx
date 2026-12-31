import React, { useEffect, useState } from 'react';
import { getCareActions, careKindLabel, formatDate } from '../util/fosterApi';

// On the caretaker's check-in card: what the owner did since the last visit (or in the last 3 days).
export default function OwnerActions({ task }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    getCareActions(task.tendingId).then((r) => { if (live) setRows(Array.isArray(r.data) ? r.data : []); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [task.tendingId, task.lastCompletedAt]);
  if (!rows) return null;
  const from = task.lastCompletedAt ? new Date(task.lastCompletedAt) : new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const recent = rows.filter((r) => new Date(r.doneAt) > from);
  return (
    <p className="mt-2 text-sm text-foreground/70">
      {recent.length === 0 ? 'Owner has not logged any care since the last visit.'
        : 'Owner did since the last visit: ' + recent.map((r) => careKindLabel(r.kind) + (r.note ? ' (' + r.note + ')' : '') + ' ' + formatDate(r.doneAt)).join('; ')}
    </p>
  );
}
