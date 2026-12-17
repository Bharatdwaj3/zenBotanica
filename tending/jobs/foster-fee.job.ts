import prisma from "../config/prisma-client.ts";
import { GROVE_SERVICE_URL, INTERNAL_SERVICE_SECRET } from "../config/env.config.ts";
import { GRACE_DAYS, FEE_WINDOW_DAYS } from "../config/foster.config.ts";
import { notifyFosterMaster } from "../config/notification.config.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

// Daily: fostered plants whose fee is overdue get their visits paused; after GRACE_DAYS they are recalled
// (loan closed as "lapsed", stock put back). Safe to run more than once a day.
export const runFosterFeeCheck = async (): Promise<void> => {
  console.log("[foster-fee.job] Checking fostered plants with an unpaid fee...");
  const now = new Date();
  const overdue = await prisma.tending.findMany({
    where: { fostered: true, returnedAt: null, dueAt: { lt: now } },
  });

  // Fee reminders: the day the fee window opens and the day before it falls due.
  const upcoming = await prisma.tending.findMany({
    where: { fostered: true, returnedAt: null, dueAt: { gte: now } },
  });
  let reminded = 0;
  for (const loan of upcoming) {
    const daysLeft = Math.ceil((loan.dueAt.getTime() - now.getTime()) / DAY_MS);
    if (daysLeft === FEE_WINDOW_DAYS || daysLeft === 1) {
      await notifyFosterMaster(loan.userId, loan.specimenId, "fee_soon", loan.dueAt);
      reminded += 1;
    }
  }

  let paused = 0;
  let recalled = 0;
  for (const loan of overdue) {
    const graceEnds = new Date(loan.dueAt.getTime() + GRACE_DAYS * DAY_MS);

    if (graceEnds > now) {
      const r = await prisma.care_task.updateMany({
        where: { tendingId: loan.id, active: true },
        data: { active: false },
      });
      if (r.count > 0) {
        paused += 1;
        await notifyFosterMaster(loan.userId, loan.specimenId, "paused", graceEnds);
      }
      continue;
    }

    const claimed = await prisma.tending.updateMany({
      where: { id: loan.id, returnedAt: null },
      data: { returnedAt: now, endedReason: "lapsed" },
    });
    if (claimed.count === 0) continue;
    await prisma.care_task.updateMany({ where: { tendingId: loan.id }, data: { active: false } });

    try {
      const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${loan.specimenId}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-internal-secret": INTERNAL_SERVICE_SECRET },
        body: JSON.stringify({ delta: 1 }),
      });
      if (res.ok === false) {
        console.error(`[foster-fee.job] Loan ${loan.id} recalled, but plant stock was not put back. Needs a manual fix.`);
      }
    } catch (error) {
      console.error(`[foster-fee.job] Loan ${loan.id} recalled, but the stock call failed:`, error);
    }
    recalled += 1;
    await notifyFosterMaster(loan.userId, loan.specimenId, "recalled", now);
  }
  console.log(`[foster-fee.job] Done: ${reminded} reminded, ${paused} paused, ${recalled} recalled.`);
};
