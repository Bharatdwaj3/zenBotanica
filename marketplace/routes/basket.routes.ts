import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { getBasket, addToBasket, setBasketQuantity, removeFromBasket } from "../controller/basket.controller.ts";

const router = Router();
router.use(authUser);
router.get("/", checkPermission("shopBuy"), getBasket);
router.post("/", checkPermission("shopBuy"), addToBasket);
router.patch("/:productId", checkPermission("shopBuy"), setBasketQuantity);
router.delete("/:productId", checkPermission("shopBuy"), removeFromBasket);
export default router;
