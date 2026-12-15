import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Response } from "express";

const parseQty = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;
};

export const getBasket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const items = await prisma.basket_item.findMany({ where: { userId }, include: { product: true }, orderBy: { id: "asc" } });
    const total = items.reduce((sum, i) => sum + i.quantity * i.product.price, 0);
    res.status(200).json({ items, total });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch basket";
    res.status(500).json({ message });
  }
};

export const addToBasket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const productId = Number(req.body.productId);
    const qty = parseQty(req.body.quantity ?? 1);
    if (!Number.isInteger(productId) || qty === null) {
      res.status(400).json({ message: "productId and a quantity from 1 to 99 are required" });
      return;
    }
    const product = await prisma.product.findFirst({ where: { id: productId, active: true } });
    if (!product) { res.status(404).json({ message: "Product not found" }); return; }
    const existing = await prisma.basket_item.findUnique({ where: { userId_productId: { userId, productId } } });
    const newQty = (existing?.quantity ?? 0) + qty;
    if (newQty > product.stock) {
      res.status(409).json({ message: `Only ${product.stock} in stock` });
      return;
    }
    const item = await prisma.basket_item.upsert({
      where: { userId_productId: { userId, productId } },
      update: { quantity: newQty },
      create: { userId, productId, quantity: qty },
    });
    res.status(201).json(item);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add to basket";
    res.status(500).json({ message });
  }
};

export const setBasketQuantity = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const productId = Number(req.params.productId);
    const qty = parseQty(req.body.quantity);
    if (!Number.isInteger(productId) || qty === null) {
      res.status(400).json({ message: "A quantity from 1 to 99 is required" });
      return;
    }
    const existing = await prisma.basket_item.findUnique({ where: { userId_productId: { userId, productId } }, include: { product: true } });
    if (!existing) { res.status(404).json({ message: "Not in your basket" }); return; }
    if (qty > existing.product.stock) {
      res.status(409).json({ message: `Only ${existing.product.stock} in stock` });
      return;
    }
    const item = await prisma.basket_item.update({ where: { id: existing.id }, data: { quantity: qty } });
    res.status(200).json(item);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update basket";
    res.status(500).json({ message });
  }
};

export const removeFromBasket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const productId = Number(req.params.productId);
    await prisma.basket_item.deleteMany({ where: { userId, productId } });
    res.status(200).json({ message: "Removed" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove from basket";
    res.status(500).json({ message });
  }
};
