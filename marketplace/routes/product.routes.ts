import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import {
  createProduct, listProducts, listAllProducts, getProduct,
  updateProduct, deactivateProduct, certifyProduct,
} from "../controller/product.controller.ts";

import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import PERMISSIONS from "../config/permissions.config.ts";
import prisma from "../config/prisma-client.ts";

// curators (manageProducts) may change any product; a farmer only their own
const manageOwnOrAll = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const perms = PERMISSIONS[req.user?.role ?? ""] || [];
    if (perms.includes("manageProducts")) { next(); return; }
    if (perms.includes("createProduct")) {
      const p = await prisma.product.findUnique({ where: { id: Number(req.params.id) }, select: { farmerId: true } });
      if (p && p.farmerId === req.user?.id) { next(); return; }
    }
    res.status(403).json({ message: "Access denied: you can only change your own products" });
  } catch {
    res.status(500).json({ message: "Permission check failed" });
  }
};

const router = Router();
// public
router.get("/", listProducts);
router.get("/all", authUser, checkPermission("listProducts"), listAllProducts);
router.get("/:id", getProduct);
// signed in
router.use(authUser);
router.post("/", checkPermission("createProduct"), createProduct);
router.patch("/:id", manageOwnOrAll, updateProduct);
router.delete("/:id", manageOwnOrAll, deactivateProduct);
router.patch("/:id/certify", checkPermission("certifyProduct"), certifyProduct);
export default router;
