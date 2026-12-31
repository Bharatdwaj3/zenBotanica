// Pure dashboard numbers per role. Dashboard.jsx fetches; this only counts and words things (so it can be tested without a browser).
export const TENDER_ROLES = ['apprentice', 'botanist', 'apprentice_botanist'];
const CONDITION = { healthy: 'Healthy', thirsty: 'Was thirsty', pests: 'Pests found', declining: 'Declining', dead: 'Dead' };
const NEED = { water: 'water', soil: 'change soil', accessory: 'add accessory', light: 'light change', pest: 'pest treatment' };
const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '-');
const list = (x) => (Array.isArray(x) ? x : []);
const isPast = (d, now) => d != null && new Date(d) < now;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const byDateDesc = (key) => (a, b) => new Date(b[key] || 0) - new Date(a[key] || 0);

export function buildDashboard(role, data, now = new Date()) {
  const d = data || {};
  const title = (id) => (d.titles && d.titles[id]) || `Plant #${id}`;
  const stats = [], attention = [], recent = [], links = [];
  const warn = (text, to, danger, action) => attention.push({ text, to: to || null, danger: !!danger, action: action || null });
  const tendings = list(d.tendings), tasks = list(d.tasks), questions = list(d.questions), supplies = list(d.supplies), orders = list(d.orders), visits = list(d.visits);
  const openQuestions = questions.filter((q) => q.status === 'OPEN');
  const visitLine = (v) => `${title(v.specimenId)}: ${CONDITION[v.condition] || v.condition}` + (list(v.needs).length ? ' (needs ' + list(v.needs).map((n) => NEED[n] || n).join(', ') + ')' : '');
  const visitRecent = () => visits.slice().sort(byDateDesc('visitedAt')).slice(0, 5).forEach((v) => recent.push({ text: visitLine(v), at: v.visitedAt }));

  if (role === 'tourist') {
    const fostered = tendings.filter((l) => l.fostered), active = fostered.filter((l) => !l.returnedAt);
    const overdue = active.filter((l) => l.careTask && l.careTask.caretakerId && isPast(l.careTask.nextDueAt, now));
    const feeIssue = active.filter((l) => l.fee && l.fee.status && l.fee.status !== 'ok');
    const unassigned = active.filter((l) => !(l.careTask && l.careTask.caretakerId));
    const next = active.filter((l) => l.careTask && l.careTask.caretakerId).map((l) => new Date(l.careTask.nextDueAt)).sort((a, b) => a - b)[0];
    stats.push({ label: 'Plants fostering', value: active.length }, { label: 'Next visit', value: next ? fmt(next) : '-' }, { label: 'Fees due', value: feeIssue.length, danger: feeIssue.length > 0 }, { label: 'Orders', value: orders.length });
    overdue.forEach((l) => warn(`${title(l.specimenId)}: check-in was due ${fmt(l.careTask.nextDueAt)}`, '/my-plants', true));
    feeIssue.forEach((l) => warn(`${title(l.specimenId)}: monthly fee ${l.fee.status === 'overdue' ? 'is overdue' : 'is due soon'}`, '/my-plants', l.fee.status === 'overdue'));
    unassigned.forEach((l) => warn(`${title(l.specimenId)}: waiting for a caretaker`, '/my-plants', false));
    visitRecent();
    links.push({ to: '/explore', label: 'Explore plants' }, { to: '/my-plants', label: 'My plants' }, { to: '/orders', label: 'My orders' }, { to: '/wishlist', label: 'Wishlist' });
  } else if (TENDER_ROLES.includes(role)) {
    const active = tendings.filter((l) => !l.returnedAt);
    const overdue = active.filter((l) => isPast(l.dueAt, now));
    const penalised = active.filter((l) => Number(l.penaltyAmount) > 0);
    stats.push({ label: 'Active tendings', value: active.length }, { label: 'Overdue', value: overdue.length, danger: overdue.length > 0 }, { label: 'Penalties', value: penalised.length, danger: penalised.length > 0 }, { label: 'Orders', value: orders.length });
    overdue.forEach((l) => warn(`${title(l.specimenId)}: was due back ${fmt(l.dueAt)}`, null, true, 'tendings'));
    penalised.forEach((l) => warn(`${title(l.specimenId)}: a penalty of Rs ${l.penaltyAmount} is open`, null, true, 'tendings'));
    tendings.slice().sort(byDateDesc('tendedAt')).slice(0, 5).forEach((l) => recent.push({ text: `${l.returnedAt ? 'Returned' : 'Tended'} ${title(l.specimenId)}`, at: l.returnedAt || l.tendedAt }));
    links.push({ to: '/explore', label: 'Explore plants' }, { to: '/shop', label: 'Garden shop' }, { to: '/wishlist', label: 'Wishlist' }, { to: '/orders', label: 'My orders' });
  } else if (role === 'caretaker') {
    const mine = tasks.filter((t) => t.tendingId != null);
    const overdue = mine.filter((t) => t.caretakerId && isPast(t.nextDueAt, now));
    const soon = mine.filter((t) => t.caretakerId && !isPast(t.nextDueAt, now) && new Date(t.nextDueAt) - now < 24 * 3600 * 1000);
    const openSup = supplies.filter((s) => s.status === 'OPEN' || s.status === 'ACCEPTED');
    stats.push({ label: 'Plants I look after', value: mine.length }, { label: 'Overdue', value: overdue.length, danger: overdue.length > 0 }, { label: 'Due in 24 h', value: soon.length }, { label: 'Questions waiting', value: openQuestions.length }, { label: 'Open supplies', value: openSup.length });
    overdue.forEach((t) => warn(`${title(t.specimenId)}: check-in overdue since ${fmt(t.nextDueAt)}`, '/visits', true));
    soon.forEach((t) => warn(`${title(t.specimenId)}: check-in due ${fmt(t.nextDueAt)}`, '/visits', false));
    if (openQuestions.length) warn(`${plural(openQuestions.length, 'instructor question is', 'instructor questions are')} waiting for an answer`, '/questions', false);
    if (openSup.length) warn(`${plural(openSup.length, 'supply request is', 'supply requests are')} still open`, '/supplies', false);
    visitRecent();
    links.push({ to: '/visits', label: 'Plant visits' }, { to: '/questions', label: 'Instructor questions' }, { to: '/supplies', label: 'Supplies' }, { to: '/orders', label: 'My orders' });
  } else if (role === 'merchant') {
    const open = supplies.filter((s) => s.status === 'OPEN'), accepted = supplies.filter((s) => s.status === 'ACCEPTED'), delivered = supplies.filter((s) => s.status === 'DELIVERED');
    stats.push({ label: 'Open requests', value: open.length, danger: open.length > 0 }, { label: 'Accepted by me', value: accepted.length }, { label: 'Delivered', value: delivered.length });
    if (open.length) warn(`${plural(open.length, 'request is', 'requests are')} waiting for you to accept`, '/supplies', false);
    if (accepted.length) warn(`${plural(accepted.length, 'accepted request is', 'accepted requests are')} not delivered yet`, '/supplies', false);
    supplies.slice().sort(byDateDesc('createdAt')).slice(0, 5).forEach((s) => recent.push({ text: `${s.productName || 'Product ' + s.productId} x${s.quantity} - ${String(s.status || '').toLowerCase()}`, at: s.createdAt }));
    links.push({ to: '/supplies', label: 'Supplies' }, { to: '/shop', label: 'Garden shop' });
  } else if (role === 'curator') {
    const mine = tasks.filter((t) => t.tendingId != null);
    const unassigned = mine.filter((t) => !t.caretakerId), overdue = mine.filter((t) => t.caretakerId && isPast(t.nextDueAt, now));
    const openSup = supplies.filter((s) => s.status === 'OPEN' || s.status === 'ACCEPTED'), paid = orders.filter((o) => o.status === 'PAID');
    stats.push({ label: 'Active check-ins', value: mine.length }, { label: 'No caretaker', value: unassigned.length, danger: unassigned.length > 0 }, { label: 'Overdue', value: overdue.length, danger: overdue.length > 0 }, { label: 'Questions open', value: openQuestions.length }, { label: 'Open supplies', value: openSup.length }, { label: 'Paid orders', value: paid.length });
    if (unassigned.length) warn(`${plural(unassigned.length, 'plant is', 'plants are')} waiting for a caretaker`, '/visits', true);
    if (overdue.length) warn(`${plural(overdue.length, 'check-in is', 'check-ins are')} overdue`, '/visits', true);
    if (openQuestions.length) warn(`${plural(openQuestions.length, 'instructor question is', 'instructor questions are')} unanswered`, '/questions', false);
    if (openSup.length) warn(`${plural(openSup.length, 'supply request is', 'supply requests are')} not delivered yet`, '/supplies', false);
    orders.slice().sort(byDateDesc('createdAt')).slice(0, 5).forEach((o) => recent.push({ text: `Order #${o.id} - ${String(o.status || '').toLowerCase()}`, at: o.createdAt }));
    links.push({ to: '/visits', label: 'Plant visits' }, { to: '/questions', label: 'Instructor questions' }, { to: '/supplies', label: 'Supplies' }, { to: '/staff/orders', label: 'All orders' }, { to: '/staff/shop', label: 'Manage shop' }, { to: '/staff/new', label: 'Add a plant' });
  } else {
    links.push({ to: '/explore', label: 'Explore plants' }, { to: '/shop', label: 'Garden shop' }, { to: '/orders', label: 'My orders' });
  }
  return { stats, attention, recent, links };
}
