import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { checkout, verifyPayment, myOrders } from "../controller/order.controller.ts";

const router = Router();
router.use(authUser);
router.get("/", checkPermission("shopBuy"), myOrders);
router.post("/checkout", checkPermission("shopBuy"), checkout);
router.post("/verify", checkPermission("shopBuy"), verifyPayment);
export default router;
