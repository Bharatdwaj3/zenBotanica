import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Response } from "express";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { GROVE_SERVICE_URL, GARDENERS_SERVICE_URL, INTERNAL_SERVICE_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } from "../config/env.config.ts";
import { notifyRetainer } from "../config/notification.config.ts";

// Retainer for a newly fostered plant: the active caretaker with the fewest open
// visit tasks (ties go to the lowest user id). Null means "leave it for a curator".
const pickCaretaker = async (): Promise<number | null> => {
  try {
    const r = await fetch(`${GARDENERS_SERVICE_URL}/api/v1/internal/caretakers`, {
      headers: { "x-internal-secret": INTERNAL_SERVICE_SECRET },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return null;
    const body = (await r.json()) as { ids?: unknown };
    const ids = (Array.isArray(body.ids) ? body.ids : []).filter((n): n is number => Number.isInteger(n)).sort((a, b) => a - b);
    if (ids.length === 0) return null;
    const rows = await prisma.care_task.groupBy({
      by: ["caretakerId"],
      where: { active: true, caretakerId: { in: ids } },
      _count: { _all: true },
    });
    const load = new Map<number, number>();
    for (const row of rows) if (row.caretakerId !== null) load.set(row.caretakerId, row._count._all);
    let best = ids[0];
    for (const id of ids) if ((load.get(id) ?? 0) < (load.get(best) ?? 0)) best = id;
    return best;
  } catch {
    return null;
  }
};
import { FOSTER_FEE_RUPEES, FOSTER_CYCLE_DAYS, FEE_WINDOW_DAYS, GRACE_DAYS } from "../config/foster.config.ts";

const razorpay = new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET });

// FOSTERING: a long-term plant fostering. The city dweller (foster-master) keeps the plant and does
// basic tasks; a retainer (caretaker) visits every VISIT_INTERVAL_DAYS and logs each visit.
// A fostering has no 14-day due date and no late penalty; dueAt is just the monthly
// renewal date (the monthly fee attaches there in a later slice).
const MAX_FOSTERED = 20;
const VISIT_INTERVAL_DAYS = 3;
const FOSTER_ROLES = ["tourist"];
const CONDITIONS = ["healthy", "thirsty", "pests", "declining", "dead"];
const NEEDS = ["water", "soil", "accessory", "light", "pest"];

const addDays = (from: Date, days: number): Date => {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
};

const getSpecimen = async (specimenId: number) => {
  const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${specimenId}`);
  if (res.ok === false) return null;
  return res.json();
};

const adjustStock = async (specimenId: number, delta: number): Promise<boolean> => {
  const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${specimenId}/stock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-internal-secret": INTERNAL_SERVICE_SECRET },
    body: JSON.stringify({ delta }),
  });
  return res.ok;
};

export const fosterPlant = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role || "";
    const specimenId = Number(req.body?.specimenId);
    const visitAddress = req.body?.visitAddress ? String(req.body.visitAddress).trim().slice(0, 300) : null;

    if (userId == null || Number.isInteger(specimenId) === false || specimenId < 1) {
      res.status(400).json({ message: "specimenId is required" });
      return;
    }
    if (FOSTER_ROLES.includes(role) === false) {
      res.status(403).json({ message: "Only tourists can foster plants" });
      return;
    }

    const activeCount = await prisma.tending.count({
      where: { userId, returnedAt: null, fostered: true },
    });
    if (activeCount >= MAX_FOSTERED) {
      res.status(403).json({ message: `You can foster at most ${MAX_FOSTERED} plants at a time` });
      return;
    }

    const specimen = await getSpecimen(specimenId);
    if (specimen == null) {
      res.status(404).json({ message: "Specimen not found" });
      return;
    }
    if (specimen.availableStock < 1) {
      res.status(409).json({ message: "No plant of this kind is available to foster right now" });
      return;
    }

    const now = new Date();
    const tending = await prisma.tending.create({
      data: { specimenId, userId, dueAt: addDays(now, FOSTER_CYCLE_DAYS), fostered: true, visitAddress },
    });

    const reserved = await adjustStock(specimenId, -1);
    if (reserved === false) {
      await prisma.tending.delete({ where: { id: tending.id } });
      res.status(502).json({ message: "Could not reserve a plant right now, please try again" });
      return;
    }

    try {
      const careTask = await prisma.care_task.create({
        data: {
          specimenId,
          tendingId: tending.id,
          caretakerId: await pickCaretaker(),
          taskType: "visit",
          intervalDays: VISIT_INTERVAL_DAYS,
          nextDueAt: addDays(now, VISIT_INTERVAL_DAYS),
        },
      });
      void notifyRetainer(careTask.caretakerId, specimenId, tending.visitAddress ?? null, VISIT_INTERVAL_DAYS);
      res.status(201).json({ tending, careTask });
    } catch (inner) {
      await prisma.tending.delete({ where: { id: tending.id } });
      await adjustStock(specimenId, 1);
      throw inner;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to foster plant";
    res.status(500).json({ message });
  }
};

export const logCareVisit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const taskId = Number(req.params.id);
    const userId = req.user?.id;
    const role = req.user?.role;
    const condition = String(req.body?.condition || "");
    const note = req.body?.note ? String(req.body.note).slice(0, 500) : null;
    const needs = Array.isArray(req.body?.needs) ? [...new Set(req.body.needs.map(String))].filter((n) => NEEDS.includes(n)).slice(0, 5) : [];

    if (userId == null || Number.isInteger(taskId) === false) {
      res.status(400).json({ message: "Invalid care task" });
      return;
    }
    if (CONDITIONS.includes(condition) === false) {
      res.status(400).json({ message: `condition must be one of: ${CONDITIONS.join(", ")}` });
      return;
    }

    const task = await prisma.care_task.findUnique({ where: { id: taskId } });
    if (task == null) {
      res.status(404).json({ message: "Care task not found" });
      return;
    }
    if (task.active === false) {
      res.status(409).json({ message: "This care task is closed" });
      return;
    }
    const isAssigned = task.caretakerId != null && task.caretakerId === userId;
    if (isAssigned === false && role !== "curator") {
      res.status(403).json({ message: "Only the assigned caretaker can log a visit" });
      return;
    }

    const now = new Date();
    const isDead = condition === "dead";

    const visit = await prisma.care_visit.create({
      data: { careTaskId: task.id, caretakerId: userId, condition, note, needs },
    });
    const updatedTask = await prisma.care_task.update({
      where: { id: task.id },
      data: {
        lastCompletedAt: now,
        nextDueAt: addDays(now, task.intervalDays),
        active: isDead ? false : true,
      },
    });
    if (isDead && task.tendingId != null) {
      await prisma.tending.update({
        where: { id: task.tendingId },
        data: { returnedAt: now, endedReason: "dead" },
      });
    }

    res.status(201).json({ visit, task: updatedTask });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to log visit";
    res.status(500).json({ message });
  }
};

export const listCareVisits = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const taskId = Number(req.params.id);
    const userId = req.user?.id;
    const role = req.user?.role;

    const task = await prisma.care_task.findUnique({ where: { id: taskId } });
    if (task == null) {
      res.status(404).json({ message: "Care task not found" });
      return;
    }

    let allowed = role === "curator" || (task.caretakerId != null && task.caretakerId === userId);
    if (allowed === false && task.tendingId != null) {
      const tending = await prisma.tending.findUnique({ where: { id: task.tendingId } });
      allowed = tending != null && tending.userId === userId;
    }
    if (allowed === false) {
      res.status(403).json({ message: "You cannot view visits for this plant" });
      return;
    }

    const visits = await prisma.care_visit.findMany({
      where: { careTaskId: task.id },
      orderBy: { visitedAt: "desc" },
    });
    res.status(200).json(visits);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch visits";
    res.status(500).json({ message });
  }
};

// What the foster-master owes for an open fostering right now, or null when no fee applies.
export const feeInfo = (tending: any, now: Date = new Date()) => {
  if (tending.fostered !== true || tending.returnedAt != null) return null;
  const due = new Date(tending.dueAt);
  const windowStart = addDays(due, -FEE_WINDOW_DAYS);
  const status = now >= due ? "overdue" : now >= windowStart ? "due_soon" : "ok";
  return { amount: FOSTER_FEE_RUPEES, dueAt: due, status, graceEndsAt: addDays(due, GRACE_DAYS) };
};

// Starts (or resumes) the payment for this cycle's fee. The amount always comes from the server.
export const createFeeOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tendingId = Number(req.params.id);
    const userId = req.user?.id;
    const tending = Number.isInteger(tendingId) ? await prisma.tending.findUnique({ where: { id: tendingId } }) : null;
    if (tending == null || tending.userId !== userId) {
      res.status(404).json({ message: "Plant not found" });
      return;
    }
    const info = feeInfo(tending);
    if (info == null) {
      res.status(409).json({ message: "No fee is payable on this plant" });
      return;
    }
    if (info.status === "ok") {
      res.status(409).json({ message: "The next fee can be paid from " + addDays(info.dueAt, -FEE_WINDOW_DAYS).toDateString() });
      return;
    }

    let fee = await prisma.foster_fee.upsert({
      where: { tendingId_periodEnd: { tendingId: tending.id, periodEnd: tending.dueAt } },
      update: {},
      create: { tendingId: tending.id, userId: tending.userId, amount: FOSTER_FEE_RUPEES, periodEnd: tending.dueAt },
    });
    if (fee.razorpayOrderId == null) {
      const order = await razorpay.orders.create({
        amount: fee.amount * 100, // paise
        currency: "INR",
        receipt: `fosterfee_${fee.id}`,
      });
      fee = await prisma.foster_fee.update({ where: { id: fee.id }, data: { razorpayOrderId: order.id } });
    }
    res.status(200).json({
      order: { id: fee.razorpayOrderId, amount: fee.amount * 100, currency: "INR" },
      keyId: RAZORPAY_KEY_ID,
      feeId: fee.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to start the payment";
    res.status(500).json({ message });
  }
};

// Checks Razorpay's signature, marks the fee paid, moves the due date forward and un-pauses visits.
// Safe to call twice: the second call changes nothing.
export const verifyFee = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ message: "Missing payment details" });
      return;
    }
    const fee = await prisma.foster_fee.findFirst({ where: { razorpayOrderId: String(razorpay_order_id), userId } });
    if (fee == null) {
      res.status(404).json({ message: "Fee not found" });
      return;
    }
    if (fee.status === "PAID") {
      const same = await prisma.tending.findUnique({ where: { id: fee.tendingId } });
      res.status(200).json({ fee, tending: same });
      return;
    }

    const expected = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(String(razorpay_signature));
    if (a.length !== b.length || crypto.timingSafeEqual(a, b) === false) {
      res.status(400).json({ message: "Payment signature did not match" });
      return;
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.foster_fee.updateMany({
        where: { id: fee.id, status: "DUE" },
        data: { status: "PAID", razorpayPaymentId: String(razorpay_payment_id), paidAt: now },
      });
      if (claimed.count === 0) return;
      const tending = await tx.tending.findUnique({ where: { id: fee.tendingId } });
      if (tending == null || tending.returnedAt != null) return;
      await tx.tending.update({ where: { id: tending.id }, data: { dueAt: addDays(tending.dueAt, FOSTER_CYCLE_DAYS) } });
      await tx.care_task.updateMany({
        where: { tendingId: tending.id, active: false },
        data: { active: true, nextDueAt: addDays(now, VISIT_INTERVAL_DAYS) },
      });
    });

    const done = await prisma.foster_fee.findUnique({ where: { id: fee.id } });
    const tendingNow = await prisma.tending.findUnique({ where: { id: fee.tendingId } });
    res.status(200).json({ fee: done, tending: tendingNow });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment verification failed";
    res.status(500).json({ message });
  }
};
