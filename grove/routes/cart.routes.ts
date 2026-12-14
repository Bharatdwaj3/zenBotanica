import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import { addToCart, removeFromCart, listCart, tendAll } from "../controller/cart.controller.ts";

const router = Router();

router.get("/", authUser, listCart);
router.post("/", authUser, addToCart);
router.delete("/:specimenId", authUser, removeFromCart);
router.post("/tend-all", authUser, tendAll);

export default router;
