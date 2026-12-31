import { Router } from "express";
import { authUser } from "../middleware/auth.middleware.ts";
import checkPermission from "../middleware/permission.middleware.ts";
import { plantQuestions, askQuestion, questionQueue, answerQuestion } from "../controller/question.controller.ts";

const router = Router();
router.use(authUser);
router.get("/plant/:specimenId", checkPermission("askInstructor"), plantQuestions);
router.post("/", checkPermission("askInstructor"), askQuestion);
router.get("/", checkPermission("answerQuestion"), questionQueue);
router.patch("/:id/answer", checkPermission("answerQuestion"), answerQuestion);
export default router;
