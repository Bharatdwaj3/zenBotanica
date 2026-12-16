import prisma from "../config/prisma-client.ts";
import { GROVE_SERVICE_URL, INTERNAL_SERVICE_SECRET } from "../config/env.config.ts";
import { GRACE_DAYS } from "../config/foster.config.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

// Daily: fostered plants whose fee is overdue get their visits paused; after GRACE_DAYS they are recalled
// (loan closed as "lapsed", stock put back). Safe to run more than once a day.
export const runFosterFeeCheck = async (): Promise<void> => {
  console.log("[foster-fee.job] Checking fostered plants with an unpaid fee...");
  const now = new Date();
  const overdue = await prisma.tending.findMany({
    where: { fostered: true, returnedAt: null, dueAt: { lt: now } },
  });

  let paused = 0;
  let recalled = 0;
  for (const loan of overdue) {
    const graceEnds = new Date(loan.dueAt.getTime() + GRACE_DAYS * DAY_MS);

    if (graceEnds > now) {
      const r = await prisma.care_task.updateMany({
        where: { tendingId: loan.id, active: true },
        data: { active: false },
      });
      if (r.count > 0) paused += 1;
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
  }
  console.log(`[foster-fee.job] Done: ${paused} paused, ${recalled} recalled.`);
};
