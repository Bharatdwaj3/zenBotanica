import nodemailer from 'nodemailer';
import { MAILHOG_HOST, MAILHOG_PORT, GROVE_SERVICE_URL, GARDENERS_SERVICE_URL, INTERNAL_SERVICE_SECRET } from './env.config.ts';
import { FOSTER_FEE_RUPEES, GRACE_DAYS } from './foster.config.ts';

// Notificationhog needs no auth/TLS — it's a local dev-only fake SMTP server.
// Swapping to a real provider later only means changing this transport config.
const transporter = nodemailer.createTransport({
  host: MAILHOG_HOST,
  port: MAILHOG_PORT,
  secure: false,
});

interface CareReminderEnotificationParams {
  to: string;
  specimenTitle: string;
  dueAt: Date;
  isWilting: boolean;
  daysWilting: number;
}

export const sendReminderEmail = async ({
  to,
  specimenTitle,
  dueAt,
  isWilting,
  daysWilting,
}: CareReminderEnotificationParams): Promise<void> => {
  const subject = isWilting
    ? `Wilting: "${specimenTitle}" is ${daysWilting} day${daysWilting === 1 ? '' : 's'} late`
    : `CareReminder: "${specimenTitle}" is due soon`;

  const body = isWilting
    ? `Your session of "${specimenTitle}" was due on ${dueAt.toDateString()} and is now ${daysWilting} day(s) past due and wilting. Please return it as soon as possible to avoid further penalties.`
    : `Your session of "${specimenTitle}" is due on ${dueAt.toDateString()}. Please return or extend it before then.`;

  await transporter.sendMail({
    from: '"Mionchoillte" <notify@mionchoillte.local>',
    to,
    subject,
    text: body,
  });
};

// ---- Fostering notices. Best-effort: they log and carry on, they never throw.
const lookupEmail = async (userId: number): Promise<string | null> => {
  try {
    const res = await fetch(`${GARDENERS_SERVICE_URL}/api/v1/internal/user/${userId}`, {
      headers: { 'x-internal-secret': INTERNAL_SERVICE_SECRET },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { email?: string };
    return user.email || null;
  } catch {
    return null;
  }
};

const lookupTitle = async (specimenId: number): Promise<string> => {
  try {
    const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${specimenId}`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return `Plant #${specimenId}`;
    const s = (await res.json()) as { title?: string };
    return s.title || `Plant #${specimenId}`;
  } catch {
    return `Plant #${specimenId}`;
  }
};

const sendNotice = async (tag: string, userId: number, subject: string, text: string): Promise<void> => {
  try {
    const to = await lookupEmail(userId);
    if (!to) { console.error(`[notify] ${tag} not sent: no email for user ${userId}`); return; }
    await transporter.sendMail({ from: '"Mionchoillte" <notify@mionchoillte.local>', to, subject, text });
    console.log(`[notify] ${tag} sent to user ${userId}`);
  } catch (error) {
    console.error(`[notify] ${tag} failed for user ${userId}:`, error instanceof Error ? error.message : error);
  }
};

export type FosterMasterNotice = 'fee_soon' | 'paused' | 'recalled';

// date: fee_soon = the due date; paused = the day the plant will be recalled; recalled = unused.
export const notifyFosterMaster = async (userId: number, specimenId: number, kind: FosterMasterNotice, date: Date): Promise<void> => {
  const title = await lookupTitle(specimenId);
  if (kind === 'fee_soon') {
    await sendNotice(kind, userId, `Fee due soon: "${title}"`,
      `The monthly fee of Rs ${FOSTER_FEE_RUPEES} for fostering "${title}" falls due on ${date.toDateString()}. You can pay it on the My plants page. If it is not paid, visits pause after the due date and the plant is recalled ${GRACE_DAYS} days later.`);
  } else if (kind === 'paused') {
    await sendNotice(kind, userId, `Visits paused: "${title}"`,
      `The fee for fostering "${title}" is overdue, so caretaker visits are paused. Pay Rs ${FOSTER_FEE_RUPEES} on the My plants page to restart them. If it stays unpaid, the plant will be recalled on ${date.toDateString()}.`);
  } else {
    await sendNotice(kind, userId, `Plant recalled: "${title}"`,
      `The fee for fostering "${title}" was not paid within ${GRACE_DAYS} days of the due date, so the plant has been recalled and the fostering has ended.`);
  }
};

export const notifyRetainer = async (userId: number | null, specimenId: number, address: string | null, intervalDays: number): Promise<void> => {
  if (userId === null) return;
  const title = await lookupTitle(specimenId);
  await sendNotice('retainer', userId, `New plant to visit: "${title}"`,
    `You are now the caretaker for "${title}". Please visit it every ${intervalDays} days and log each visit on the Plant visits page.${address ? ` Visit address: ${address}` : ''}`);
};

// Relay used by the other services (POST /api/v1/internal/notify): they hold no mail settings, tending sends for them.
export const notifyUser = async (userId: number, subject: string, text: string): Promise<void> => {
  await sendNotice('relay', userId, subject, text);
};
