import type { Response } from "express";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import { notifyUser } from "../config/notify.ts";

// Plant kit: what a plant needs to thrive (pot, soil, tools...). A merchant suggests a shop product for a plant;
// the plant's botanist (or a curator) approves or rejects it. Approved items show on the plant page first.
//   GET    /specimen/:id/kit            approved items (public)
//   GET    /specimen/:id/kit/queue      merchant: their own suggestions; the plant's botanist or a curator: what waits for a decision
//   POST   /specimen/:id/kit            merchant suggests a product
//   DELETE /specimen/:id/kit/:kitId     the suggesting merchant withdraws a pending suggestion
//   PATCH  /specimen/:id/kit/:kitId     the plant's botanist or a curator approves or rejects
// The product id points at a marketplace product; the page resolves names and photos from the shop list, so an id the shop
// no longer lists is simply not shown.

const DECIDERS = ["botanist", "apprentice_botanist", "curator"];
const bad = (n: number): boolean => Number.isInteger(n) === false || n < 1;

const loadSpecimen = async (specimenId: number) =>
  prisma.specimen.findFirst({ where: { id: specimenId, deletedAt: null }, select: { id: true, botanistUserId: true } });

// a curator may decide for any plant; a botanist only for the plant they are set as botanist of (Stewardship)
const mayDecide = (req: AuthRequest, specimen: { botanistUserId: number | null }): boolean => {
  const role = req.user?.role ?? "";
  if (role === "curator") return true;
  return DECIDERS.includes(role) && specimen.botanistUserId != null && specimen.botanistUserId === req.user?.id;
};

export const getKit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const specimenId = Number(req.params.id);
    if (bad(specimenId)) { res.status(400).json({ message: "Invalid plant id" }); return; }
    const rows = await prisma.specimen_kit.findMany({
      where: { specimenId, status: "APPROVED" },
      orderBy: { decidedAt: "asc" },
      select: { id: true, productId: true, note: true },
    });
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load the kit" });
  }
};

export const getKitQueue = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const specimenId = Number(req.params.id);
    const userId = req.user?.id;
    if (bad(specimenId) || userId == null) { res.status(400).json({ message: "Invalid request" }); return; }
    const specimen = await loadSpecimen(specimenId);
    if (specimen == null) { res.status(404).json({ message: "Plant not found" }); return; }

    const canSuggest = req.user?.role === "merchant";
    const canDecide = mayDecide(req, specimen);
    let items: unknown[] = [];
    if (canSuggest) {
      items = await prisma.specimen_kit.findMany({ where: { specimenId, suggestedBy: userId }, orderBy: { createdAt: "desc" } });
    } else if (canDecide) {
      items = await prisma.specimen_kit.findMany({ where: { specimenId, status: "SUGGESTED" }, orderBy: { createdAt: "asc" } });
    } else {
      res.status(403).json({ message: "Only merchants and this plant's botanist can see the kit desk" });
      return;
    }
    res.status(200).json({ canSuggest, canDecide, items });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load the kit desk" });
  }
};

export const suggestKit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const specimenId = Number(req.params.id);
    const productId = Number(req.body?.productId);
    const userId = req.user?.id;
    const note = req.body?.note ? String(req.body.note).trim().slice(0, 200) : null;
    if (bad(specimenId) || bad(productId) || userId == null) { res.status(400).json({ message: "productId is required" }); return; }
    if ((await loadSpecimen(specimenId)) == null) { res.status(404).json({ message: "Plant not found" }); return; }

    const existing = await prisma.specimen_kit.findFirst({ where: { specimenId, productId } });
    if (existing != null) {
      res.status(409).json({ message: `This product is already ${existing.status.toLowerCase()} for this plant` });
      return;
    }
    const row = await prisma.specimen_kit.create({ data: { specimenId, productId, note, suggestedBy: userId } });
    res.status(201).json(row);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to suggest the product" });
  }
};

export const withdrawKit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const specimenId = Number(req.params.id);
    const kitId = Number(req.params.kitId);
    if (bad(specimenId) || bad(kitId)) { res.status(400).json({ message: "Invalid request" }); return; }
    const row = await prisma.specimen_kit.findFirst({ where: { id: kitId, specimenId } });
    if (row == null) { res.status(404).json({ message: "Suggestion not found" }); return; }
    if (row.suggestedBy !== req.user?.id) { res.status(403).json({ message: "You can only withdraw your own suggestions" }); return; }
    if (row.status !== "SUGGESTED") { res.status(409).json({ message: "This suggestion has already been decided" }); return; }
    await prisma.specimen_kit.delete({ where: { id: kitId } });
    res.status(200).json({ message: "Withdrawn" });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to withdraw" });
  }
};

export const decideKit = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const specimenId = Number(req.params.id);
    const kitId = Number(req.params.kitId);
    const decision = String(req.body?.decision ?? "");
    if (bad(specimenId) || bad(kitId) || ["APPROVED", "REJECTED"].includes(decision) === false) {
      res.status(400).json({ message: "decision must be APPROVED or REJECTED" });
      return;
    }
    const specimen = await loadSpecimen(specimenId);
    if (specimen == null) { res.status(404).json({ message: "Plant not found" }); return; }
    if (mayDecide(req, specimen) === false) {
      res.status(403).json({ message: "Only this plant's botanist or a curator can decide" });
      return;
    }
    const row = await prisma.specimen_kit.findFirst({ where: { id: kitId, specimenId } });
    if (row == null) { res.status(404).json({ message: "Suggestion not found" }); return; }
    if (row.status !== "SUGGESTED") { res.status(409).json({ message: "This suggestion has already been decided" }); return; }
    const updated = await prisma.specimen_kit.update({
      where: { id: kitId },
      data: { status: decision, decidedBy: req.user?.id ?? null, decidedAt: new Date() },
    });
    try {
      const plant = await prisma.specimen.findUnique({ where: { id: specimenId }, select: { title: true } });
      void notifyUser(row.suggestedBy, `Kit suggestion ${decision === "APPROVED" ? "approved" : "rejected"}`, `Your kit suggestion for "${plant?.title ?? "a plant"}" was ${decision === "APPROVED" ? "approved and now shows on the plant page" : "rejected"}.`);
    } catch { /* never block the decision */ }
    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to record the decision" });
  }
};
