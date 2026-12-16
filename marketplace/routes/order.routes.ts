import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { checkout, verifyPayment, myOrders, allOrders, setFulfilment } from "../controller/order.controller.ts";

const router = Router();
router.use(authUser);
router.get("/", checkPermission("shopBuy"), myOrders);
router.get("/all", checkPermission("manageOrders"), allOrders);
router.post("/checkout", checkPermission("shopBuy"), checkout);
router.post("/verify", checkPermission("shopBuy"), verifyPayment);
router.patch("/:id/fulfilment", checkPermission("manageOrders"), setFulfilment);
export default router;
