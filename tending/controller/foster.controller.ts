import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Response } from "express";
import { GROVE_SERVICE_URL, INTERNAL_SERVICE_SECRET } from "../config/env.config.ts";

// FOSTERING: a long-term plant loan. The city dweller (foster-master) keeps the plant and does
// basic tasks; a retainer (caretaker) visits every VISIT_INTERVAL_DAYS and logs each visit.
// A fostered loan has no 14-day due date and no late penalty; dueAt is just the monthly
// renewal date (the monthly fee attaches there in a later slice).
const MAX_FOSTERED = 20;
const FOSTER_CYCLE_DAYS = 30;
const VISIT_INTERVAL_DAYS = 3;
const FOSTER_ROLES = ["apprentice", "botanist"];
const CONDITIONS = ["healthy", "thirsty", "pests", "declining", "dead"];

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
      res.status(403).json({ message: "Your role is not permitted to foster plants" });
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
    const loan = await prisma.tending.create({
      data: { specimenId, userId, dueAt: addDays(now, FOSTER_CYCLE_DAYS), fostered: true, visitAddress },
    });

    const reserved = await adjustStock(specimenId, -1);
    if (reserved === false) {
      await prisma.tending.delete({ where: { id: loan.id } });
      res.status(502).json({ message: "Could not reserve a plant right now, please try again" });
      return;
    }

    try {
      const careTask = await prisma.care_task.create({
        data: {
          specimenId,
          tendingId: loan.id,
          taskType: "visit",
          intervalDays: VISIT_INTERVAL_DAYS,
          nextDueAt: addDays(now, VISIT_INTERVAL_DAYS),
        },
      });
      res.status(201).json({ loan, careTask });
    } catch (inner) {
      await prisma.tending.delete({ where: { id: loan.id } });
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
      res.status(403).json({ message: "Only the assigned retainer can log a visit" });
      return;
    }

    const now = new Date();
    const isDead = condition === "dead";

    const visit = await prisma.care_visit.create({
      data: { careTaskId: task.id, caretakerId: userId, condition, note },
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
      const loan = await prisma.tending.findUnique({ where: { id: task.tendingId } });
      allowed = loan != null && loan.userId === userId;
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
