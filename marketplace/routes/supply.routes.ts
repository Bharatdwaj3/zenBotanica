import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { createSupply, listSupply, acceptSupply, deliverSupply, cancelSupply } from "../controller/supply.controller.ts";

const router = Router();
router.use(authUser);
router.post("/", checkPermission("requestSupply"), createSupply);
router.get("/", checkPermission("listSupply"), listSupply);
router.patch("/:id/accept", checkPermission("fulfilSupply"), acceptSupply);
router.patch("/:id/deliver", checkPermission("fulfilSupply"), deliverSupply);
router.patch("/:id/cancel", checkPermission("listSupply"), cancelSupply);
export default router;
