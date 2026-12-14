import nodemailer from 'nodemailer';
import { MAILHOG_HOST, MAILHOG_PORT } from './env.config.ts';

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
