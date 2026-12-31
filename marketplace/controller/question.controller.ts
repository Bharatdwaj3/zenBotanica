import type { Response } from "express";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import { notifyUser } from "../config/notify.ts";

// Ask the instructor: a buyer of a plant (a PAID order with a product linked to that plant) asks a question; a caretaker or curator answers.
//   GET   /listing/questions/plant/:specimenId   buyer: { canAsk, questions: their own for that plant }
//   POST  /listing/questions                      buyer asks { specimenId, question }
//   GET   /listing/questions                      caretaker/curator: the queue (open first)
//   PATCH /listing/questions/:id/answer           caretaker/curator answers { answer }
// Mounted under /listing because the ingress already routes that prefix to this service.

const MAX_OPEN_PER_BUYER = 5;

const hasBought = async (userId: number, specimenId: number): Promise<boolean> => {
  const n = await prisma.shop_order_item.count({ where: { order: { userId, status: "PAID" }, product: { plantId: specimenId } } });
  return n > 0;
};

export const plantQuestions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const specimenId = Number(req.params.specimenId);
    if (userId == null || !Number.isInteger(specimenId)) { res.status(400).json({ message: "Invalid request" }); return; }
    const canAsk = await hasBought(userId, specimenId);
    const questions = await prisma.plant_question.findMany({ where: { specimenId, askedBy: userId }, orderBy: { createdAt: "desc" }, take: 50 });
    res.status(200).json({ canAsk, questions });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load questions" });
  }
};

export const askQuestion = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const specimenId = Number(req.body?.specimenId);
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (userId == null || !Number.isInteger(specimenId) || question.length < 3 || question.length > 500) {
      res.status(400).json({ message: "A plant and a question of 3 to 500 characters are required" });
      return;
    }
    if (!(await hasBought(userId, specimenId))) { res.status(403).json({ message: "Only buyers of this plant can ask the instructor" }); return; }
    const open = await prisma.plant_question.count({ where: { askedBy: userId, status: "OPEN" } });
    if (open >= MAX_OPEN_PER_BUYER) { res.status(403).json({ message: `You can have at most ${MAX_OPEN_PER_BUYER} unanswered questions at a time` }); return; }
    const row = await prisma.plant_question.create({ data: { specimenId, askedBy: userId, question } });
    res.status(201).json(row);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to send the question" });
  }
};

export const questionQueue = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const open = await prisma.plant_question.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 200 });
    const done = await prisma.plant_question.findMany({ where: { status: "ANSWERED" }, orderBy: { answeredAt: "desc" }, take: 50 });
    res.status(200).json([...open, ...done]);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to load the queue" });
  }
};

export const answerQuestion = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const id = Number(req.params.id);
    const answer = typeof req.body?.answer === "string" ? req.body.answer.trim() : "";
    if (userId == null || !Number.isInteger(id) || answer.length < 2 || answer.length > 2000) {
      res.status(400).json({ message: "An answer of 2 to 2000 characters is required" });
      return;
    }
    const row = await prisma.plant_question.findUnique({ where: { id } });
    if (!row) { res.status(404).json({ message: "Question not found" }); return; }
    const updated = await prisma.plant_question.update({ where: { id }, data: { answer, answeredBy: userId, status: "ANSWERED", answeredAt: new Date() } });
    void notifyUser(row.askedBy, "The instructor answered your question", `Your question: "${row.question}"\n\nAnswer: ${answer}\n\nYou can also read it on the plant page.`);
    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : "Failed to save the answer" });
  }
};
