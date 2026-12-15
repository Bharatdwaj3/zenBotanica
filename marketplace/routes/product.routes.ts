import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import {
  createProduct, listProducts, listAllProducts, getProduct,
  updateProduct, deactivateProduct, certifyProduct,
} from "../controller/product.controller.ts";

const router = Router();
// public
router.get("/", listProducts);
router.get("/all", authUser, checkPermission("listProducts"), listAllProducts);
router.get("/:id", getProduct);
// signed in
router.use(authUser);
router.post("/", checkPermission("createProduct"), createProduct);
router.patch("/:id", checkPermission("manageProducts"), updateProduct);
router.delete("/:id", checkPermission("manageProducts"), deactivateProduct);
router.patch("/:id/certify", checkPermission("certifyProduct"), certifyProduct);
export default router;
