import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { 
  tendPlant, 
  issueCareSessionForGardener,
  returnPlant, 
  listMyCareSessions, 
  listAllCareSessions, 
  listWiltingCareSessions,
  extendTending,
  createCareSessionPenalty,
  waiveCareSessionPenalty,
} from "../controller/session.controller.ts";
import { runCareReminderCheck } from "../jobs/care-reminder.job.ts";
import { fosterPlant, createFeeOrder, verifyFee } from "../controller/foster.controller.ts";

const router = Router();

router.post("/", authUser, checkPermission("tendPlant"), tendPlant);
router.post("/foster", authUser, checkPermission("fosterPlant"), fosterPlant);
router.post("/fee/verify", authUser, checkPermission("payFee"), verifyFee);
router.post("/:id/fee/order", authUser, checkPermission("payFee"), createFeeOrder);
router.post("/issue", authUser, checkPermission("issueSession"), issueCareSessionForGardener);
router.put("/:id/return", authUser, checkPermission("returnPlant"), returnPlant);
router.get("/mine", authUser, checkPermission("viewSession"), listMyCareSessions);
router.put("/:id/extend", authUser, checkPermission("returnPlant"), extendTending);
router.post("/:id/create-penalty", authUser, checkPermission("payPenalty"), createCareSessionPenalty);
router.patch("/:id/waive-penalty", authUser, checkPermission("issuePenalty"), waiveCareSessionPenalty);
router.get("/wilting", authUser, checkPermission("listSession"), listWiltingCareSessions);
router.get("/", authUser, checkPermission("listSession"), listAllCareSessions);

// TEMPORARY: Manual trigger for testing the care-reminder system
router.get("/test-care-reminders", authUser, async (req, res) => {
  try {
    await runCareReminderCheck();
    res.status(200).json({ message: "CareReminder check triggered. Check Mailhog UI." });
  } catch (error) {
    res.status(500).json({ error: "Failed to trigger check" });
  }
});

export default router;
