import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { buyTicket, listTickets } from "../controller/ticket.controller.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Response, NextFunction } from "express";

const router = Router();
router.use(authUser);
router.post("/", checkPermission("buyTicket"), buyTicket);
// tourists may list their own tickets; staff keep the full list
router.get("/", (req: AuthRequest, res: Response, next: NextFunction) =>
  req.user?.role === "tourist" ? next() : checkPermission("listTickets")(req, res, next), listTickets);
export default router;