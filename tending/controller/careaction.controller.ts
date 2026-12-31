import type { Response } from "express";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";

// The owner's own care jobs on a fostered plant, in between the caretaker's 3-day check-ins.
//   POST /care/action              owner logs { tendingId, kind: water|soil|accessory, note? }
//   GET  /care/actions/:tendingId  owner, the assigned caretaker or a curator reads the recent ones
const KINDS = ["water", "soil", "accessory"];
const MAX_PER_DAY = 30;

export const logCareAction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tendingId = Number(req.body?.tendingId);
    const kind = String(req.body?.kind || "");
    const note = req.body?.note ? String(req.body.note).trim().slice(0, 200) : null;
    if (userId == null || !Number.isInteger(tendingId) || !KINDS.includes(kind)) {
      res.status(400).json({ message: `tendingId and a kind (${KINDS.join(", ")}) are required` });
      return;
    }
    const tending = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (tending == null || tending.userId !== userId || tending.fostered === false) { res.status(403).json({ message: "This is not your plant" }); return; }
    if (tending.returnedAt != null) { res.status(409).json({ message: "This plant has been returned" }); return; }
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const today = await prisma.care_action.count({ where: { tendingId, doneAt: { gte: since } } });
    if (today >= MAX_PER_DAY) { res.status(429).json({ message: "That is plenty of care for one day" }); return; }
    const row = await prisma.care_action.create({ data: { tendingId, userId, kind, note } });
    res.status(201).json(row);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to save" });
  }
};

export const listCareActions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const tendingId = Number(req.params.tendingId);
    if (userId == null || !Number.isInteger(tendingId)) { res.status(400).json({ message: "Invalid request" }); return; }
    const tending = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (tending == null) { res.status(404).json({ message: "Not found" }); return; }
    let allowed = role === "curator" || tending.userId === userId;
    if (!allowed) {
      const task = await prisma.care_task.findUnique({ where: { tendingId } });
      allowed = task != null && task.caretakerId === userId;
    }
    if (!allowed) { res.status(403).json({ message: "Not allowed" }); return; }
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const rows = await prisma.care_action.findMany({ where: { tendingId, doneAt: { gte: since } }, orderBy: { doneAt: "desc" }, take: 60 });
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load" });
  }
};
