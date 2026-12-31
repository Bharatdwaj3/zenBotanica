import type { Response } from "express";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import { notifyUser } from "../config/notify.ts";

// Supply requests: a caretaker asks for a shop product for a plant they look after; a merchant accepts it and later
// marks it delivered; a curator oversees every request. Status: OPEN -> ACCEPTED -> DELIVERED, or CANCELLED.
//   POST  /listing/supply              caretaker asks
//   GET   /listing/supply              caretaker: their own; merchant: open ones plus the ones they accepted; curator: all
//   PATCH /listing/supply/:id/accept   merchant takes an open request
//   PATCH /listing/supply/:id/deliver  the merchant who accepted it marks it delivered
//   PATCH /listing/supply/:id/cancel   the caretaker (while open) or a curator (until delivered)
// Mounted under /listing because the ingress already routes that prefix to this service.

const MAX_OPEN_PER_CARETAKER = 20;
const bad = (n: number): boolean => Number.isInteger(n) === false || n < 1;

// Email the caretaker who asked for supplies (best-effort).
const tellRequester = async (id: number, what: string): Promise<void> => {
  try {
    const row = await prisma.supply_request.findUnique({ where: { id } });
    if (!row) return;
    const p = await prisma.product.findUnique({ where: { id: row.productId }, select: { name: true } });
    await notifyUser(row.requestedBy, `Supply request ${what}`, `Your supply request for ${row.quantity} x ${p?.name ?? "product " + row.productId} was ${what}. You can see it on the Supplies page.`);
  } catch { /* never block the action */ }
};

const withNames = async (rows: any[]): Promise<any[]> => {
  const ids = [...new Set(rows.map((r) => r.productId))];
  const products = ids.length ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  const names = new Map(products.map((p) => [p.id, p.name]));
  return rows.map((r) => ({ ...r, productName: names.get(r.productId) ?? `Product ${r.productId}` }));
};

export const createSupply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const specimenId = Number(req.body?.specimenId);
    const productId = Number(req.body?.productId);
    const quantity = Number(req.body?.quantity ?? 1);
    const note = req.body?.note ? String(req.body.note).trim().slice(0, 200) : null;
    if (userId == null || bad(specimenId) || bad(productId) || bad(quantity) || quantity > 50) {
      res.status(400).json({ message: "specimenId, productId and a quantity from 1 to 50 are required" });
      return;
    }
    const product = await prisma.product.findFirst({ where: { id: productId, active: true }, select: { id: true } });
    if (product == null) { res.status(404).json({ message: "Product not found" }); return; }

    const open = await prisma.supply_request.count({ where: { requestedBy: userId, status: "OPEN" } });
    if (open >= MAX_OPEN_PER_CARETAKER) {
      res.status(403).json({ message: `You can have at most ${MAX_OPEN_PER_CARETAKER} open requests at a time` });
      return;
    }
    const row = await prisma.supply_request.create({ data: { specimenId, productId, quantity, note, requestedBy: userId } });
    res.status(201).json((await withNames([row]))[0]);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to create the request" });
  }
};

export const listSupply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const role = req.user?.role;
    const userId = req.user?.id;
    let where: any = {};
    if (role === "caretaker") where = { requestedBy: userId };
    else if (role === "merchant") where = { OR: [{ status: "OPEN" }, { merchantId: userId }] };
    const rows = await prisma.supply_request.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
    res.status(200).json(await withNames(rows));
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load requests" });
  }
};

export const acceptSupply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const userId = req.user?.id;
    if (bad(id) || userId == null) { res.status(400).json({ message: "Invalid request" }); return; }
    // updateMany with the status in the filter: two merchants pressing Accept together cannot both win
    const done = await prisma.supply_request.updateMany({ where: { id, status: "OPEN" }, data: { status: "ACCEPTED", merchantId: userId } });
    if (done.count === 0) { res.status(409).json({ message: "This request is no longer open" }); return; }
    void tellRequester(id, "accepted");
    res.status(200).json({ message: "Accepted" });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to accept" });
  }
};

export const deliverSupply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const userId = req.user?.id;
    if (bad(id) || userId == null) { res.status(400).json({ message: "Invalid request" }); return; }
    const done = await prisma.supply_request.updateMany({ where: { id, status: "ACCEPTED", merchantId: userId }, data: { status: "DELIVERED" } });
    if (done.count === 0) { res.status(409).json({ message: "Only the merchant who accepted a request can mark it delivered" }); return; }
    void tellRequester(id, "delivered");
    res.status(200).json({ message: "Delivered" });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to mark delivered" });
  }
};

export const cancelSupply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const role = req.user?.role;
    const userId = req.user?.id;
    if (bad(id) || userId == null) { res.status(400).json({ message: "Invalid request" }); return; }
    const row = await prisma.supply_request.findUnique({ where: { id } });
    if (row == null) { res.status(404).json({ message: "Request not found" }); return; }
    // obsolete for nam-bonsai lane: "admin" is a retired role, kept so older accounts still work.
    const isStaff = role === "curator" || role === "admin";
    const own = role === "caretaker" && row.requestedBy === userId && row.status === "OPEN";
    if (!isStaff && !own) { res.status(403).json({ message: "You can only cancel your own open requests" }); return; }
    if (row.status === "DELIVERED" || row.status === "CANCELLED") { res.status(409).json({ message: "This request is already closed" }); return; }
    await prisma.supply_request.update({ where: { id }, data: { status: "CANCELLED" } });
    if (!own) void tellRequester(id, "cancelled by staff");
    res.status(200).json({ message: "Cancelled" });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to cancel" });
  }
};
