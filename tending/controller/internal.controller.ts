import prisma from '../config/prisma-client.ts';
import type { Request, Response } from 'express';
import { attemptTend } from './session.controller.ts';
import { notifyUser } from '../config/notification.config.ts';

// Returns tending counts per specimen. Optionally scoped to the last N days
// (e.g. ?days=7 for "trending this week") via the tendedAt timestamp.
// With no `days` param, counts across all-time session history.
export const getSessionCounts = async (req: Request, res: Response): Promise<void> => {
  try {
    const days = req.query.days ? Number(req.query.days) : null;
    const where = days
      ? { tendedAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } }
      : {};

    const counts = await prisma.tending.groupBy({
      by: ['specimenId'],
      where,
      _count: { specimenId: true },
      orderBy: { _count: { specimenId: 'desc' } },
    });

    const result = counts.map((c) => ({
      specimenId: c.specimenId,
      count: c._count.specimenId,
    }));

    res.status(200).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch session counts';
    res.status(500).json({ message });
  }
};

// Called by grove's cart tend-all — tends one specimen on behalf of a user, using the same
// caps (active-session limit, penalty threshold, role-based block) as the public tendPlant route.
// userId/role are passed in the body since there's no real user session on an internal call.
export const internalTend = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, role, specimenId } = req.body;
    if (!userId || !role || !specimenId) {
      res.status(400).json({ message: 'userId, role, and specimenId are required' });
      return;
    }
    const result = await attemptTend(Number(userId), role, Number(specimenId));
    res.status(result.status).json(result.body);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to tend specimen';
    res.status(500).json({ message });
  }
};

// Called by grove: is this caretaker assigned (active care task) to this specimen?
export const caretakerAssigned = async (req: Request, res: Response): Promise<void> => {
  try {
    const caretakerId = Number(req.query.caretakerId);
    const specimenId = Number(req.query.specimenId);
    if (!Number.isInteger(caretakerId) || !Number.isInteger(specimenId)) {
      res.status(400).json({ message: 'caretakerId and specimenId are required' });
      return;
    }
    const task = await prisma.care_task.findFirst({ where: { caretakerId, specimenId, active: true } });
    res.status(200).json({ assigned: task != null });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to check the assignment';
    res.status(500).json({ message });
  }
};

// Internal-only: another service asks for an email to one user. Answers at once; the email goes out in the background.
export const notifyRelay = async (req: Request, res: Response): Promise<void> => {
  const userId = Number(req.body?.userId);
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!Number.isInteger(userId) || userId < 1 || subject.length < 1 || subject.length > 150 || text.length < 1 || text.length > 2000) {
    res.status(400).json({ message: 'userId, a subject (1-150 chars) and a text (1-2000 chars) are required' });
    return;
  }
  void notifyUser(userId, subject, text);
  res.status(202).json({ message: 'queued' });
};
