import prisma from "../config/prisma-client.ts";
import type { Request, Response } from "express";

// curator action: approve a merchant account so it can create listings (the id is the USER id)
export const approveMerchant = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId)) { res.status(400).json({ message: "Invalid user id" }); return; }
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, username: true, role: true } });
    if (!user) { res.status(404).json({ message: "User not found" }); return; }
    if (user.role !== "merchant") { res.status(400).json({ message: "User is not a merchant" }); return; }
    const merchant = await prisma.merchant.upsert({
      where: { userId },
      update: { approved: true },
      create: { userId, email: user.email, Fname: user.username ?? "Merchant", Lname: "-", approved: true },
    });
    res.status(200).json(merchant);
  } catch (error) {
    res.status(500).json({ message: "Failed to approve merchant" });
  }
};
