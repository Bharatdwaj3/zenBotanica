import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { getCareTasks, completeCareTask, reassignCareTask } from "../controller/care.controller.ts";
import { logCareVisit, listCareVisits } from "../controller/foster.controller.ts";

import { logCareAction, listCareActions } from "../controller/careaction.controller.ts";
const router = Router();

router.use(authUser);

router.get("/", checkPermission("listCareTask"), getCareTasks);
router.patch("/:id/complete", checkPermission("completeCareTask"), completeCareTask);
router.patch("/:id/reassign", checkPermission("manageCareTask"), reassignCareTask);
router.post("/:id/visit", checkPermission("logVisit"), logCareVisit);
router.get("/:id/visits", checkPermission("viewVisits"), listCareVisits);
router.post("/action", checkPermission("careAction"), logCareAction);
router.get("/actions/:tendingId", checkPermission("viewCareActions"), listCareActions);

export default router;
