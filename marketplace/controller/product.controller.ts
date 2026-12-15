import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Request, Response } from "express";

const CATEGORIES = ["seeds", "soil-feed", "tools", "irrigation", "planters", "protection", "general"];

const isWholeNumber = (v: unknown, min: number): boolean => Number.isInteger(Number(v)) && Number(v) >= min;

export const createProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, price, category, imageUrl, stock, plantId } = req.body;
    if (!name || !isWholeNumber(price, 1)) {
      res.status(400).json({ message: "name and a positive whole-rupee price are required" });
      return;
    }
    if (category && !CATEGORIES.includes(category)) {
      res.status(400).json({ message: `category must be one of: ${CATEGORIES.join(", ")}` });
      return;
    }
    if (stock !== undefined && !isWholeNumber(stock, 0)) {
      res.status(400).json({ message: "stock must be a whole number, 0 or more" });
      return;
    }
    const product = await prisma.product.create({
      data: {
        name,
        description: description ?? "",
        price: Number(price),
        farmerId: Number(req.user?.id),
        category: category ?? "general",
        imageUrl: imageUrl ?? null,
        stock: Number(stock ?? 0),
        plantId: plantId ? Number(plantId) : null,
      },
    });
    res.status(201).json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create product";
    res.status(500).json({ message });
  }
};

// public: only active products, optional ?category= and ?plantId=
export const listProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const where: { active: boolean; category?: string; plantId?: number } = { active: true };
    if (typeof req.query.category === "string") where.category = req.query.category;
    if (typeof req.query.plantId === "string" && Number.isInteger(Number(req.query.plantId))) {
      where.plantId = Number(req.query.plantId);
    }
    const products = await prisma.product.findMany({ where, orderBy: { id: "desc" } });
    res.status(200).json(products);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch products";
    res.status(500).json({ message });
  }
};

export const getProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ message: "Invalid product id" });
      return;
    }
    const product = await prisma.product.findFirst({ where: { id, active: true } });
    if (!product) {
      res.status(404).json({ message: "Product not found" });
      return;
    }
    res.status(200).json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch product";
    res.status(500).json({ message });
  }
};

// staff: includes inactive products
export const listAllProducts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const products = await prisma.product.findMany({ orderBy: { id: "desc" } });
    res.status(200).json(products);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch products";
    res.status(500).json({ message });
  }
};

export const updateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { name, description, price, category, imageUrl, stock, plantId, active } = req.body;
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (price !== undefined) {
      if (!isWholeNumber(price, 1)) { res.status(400).json({ message: "price must be a positive whole number" }); return; }
      data.price = Number(price);
    }
    if (category !== undefined) {
      if (!CATEGORIES.includes(category)) { res.status(400).json({ message: "Unknown category" }); return; }
      data.category = category;
    }
    if (imageUrl !== undefined) data.imageUrl = imageUrl || null;
    if (stock !== undefined) {
      if (!isWholeNumber(stock, 0)) { res.status(400).json({ message: "stock must be a whole number, 0 or more" }); return; }
      data.stock = Number(stock);
    }
    if (plantId !== undefined) data.plantId = plantId ? Number(plantId) : null;
    if (active !== undefined) data.active = Boolean(active);
    const product = await prisma.product.update({ where: { id }, data });
    res.status(200).json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update product";
    res.status(500).json({ message });
  }
};

// "delete" only hides the product (active=false); nothing is removed
export const deactivateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const product = await prisma.product.update({ where: { id }, data: { active: false } });
    res.status(200).json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to hide product";
    res.status(500).json({ message });
  }
};

export const certifyProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const productId = Number(req.params.id);
    const curatorId = req.user?.id;
    const product = await prisma.product.update({
      where: { id: productId },
      data: { certified: true, certifiedBy: Number(curatorId) },
    });
    res.status(200).json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to certify product";
    res.status(500).json({ message });
  }
};
