import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import { GROVE_SERVICE_URL, GARDENERS_SERVICE_URL, INTERNAL_SERVICE_SECRET } from "../config/env.config.ts";
import type { Request, Response } from "express";
import type { Response as ExpressResponse } from "express";
import { feeInfo } from "./foster.controller.ts";

const SESSION_PERIOD_DAYS = 14;
const MAX_EXTENSIONS = 2;
const PENALTY_PER_DAY = 50;
const MAX_UNPAID_PENALTIES = 1000;
const MAX_ACTIVE_SESSIONS: Record<string, number> = {
  apprentice: 3,
  botanist: 5,
  apprentice_botanist: 5,
  admin: 0,
};

const withWiltingInfo = (careSession: any) => {
  const isWilting = !careSession.returnedAt && careSession.dueAt < new Date();
  const daysWilting = isWilting
    ? Math.ceil((new Date().getTime() - careSession.dueAt.getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  return { ...careSession, isWilting, daysWilting };
};

const adjustSpecimenStock = async (specimenId: number, delta: number): Promise<Response> => {
  return fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${specimenId}/stock`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-internal-secret": INTERNAL_SERVICE_SECRET,
    },
    body: JSON.stringify({ delta }),
  }) as unknown as Response;
};

const getSpecimen = async (specimenId: number) => {
  const res = await fetch(`${GROVE_SERVICE_URL}/api/v1/specimen/${specimenId}`);
  if (!res.ok) return null;
  return res.json();
};

// Shared tending logic — used by both the public `tendPlant` route (real user, via cookie/JWT)
// and the internal `/internal/tend` route (called by grove's cart tend-all, no user session).
// Returns a plain { status, body } result instead of writing to `res` directly, so both callers
// can decide how to respond (one HTTP call vs. one entry in a tend-all results list).
const attemptTend = async (userId: number, userRole: string, specimenId: number) => {
  const maxActive = MAX_ACTIVE_SESSIONS[userRole] ?? 0;
  if (maxActive === 0) {
    return { status: 403, body: { message: "Your role is not permitted to tend plants" } };
  }

  const specimen = await getSpecimen(specimenId);
  if (!specimen) {
    return { status: 404, body: { message: "Specimen not found" } };
  }
  if (specimen.availableStock < 1) {
    return { status: 409, body: { message: "No stock currently available" } };
  }

  const activeCareSessionCount = await prisma.tending.count({
    where: { userId, returnedAt: null, fostered: false },
  });
  if (activeCareSessionCount >= maxActive) {
    return { status: 403, body: { message: `You have reached the maximum of ${maxActive} active careSessions` } };
  }

  const unpaidCareSessionPenalties = await prisma.tending.aggregate({
    where: { userId, penaltyAmount: { gt: 0 } },
    _sum: { penaltyAmount: true },
  });
  const unpaidIssuedPenalties = await prisma.penalty.aggregate({
    where: { userId, paid: false },
    _sum: { amount: true },
  });
  const totalUnpaid = (unpaidCareSessionPenalties._sum.penaltyAmount || 0) + (unpaidIssuedPenalties._sum.amount || 0);
  if (totalUnpaid > MAX_UNPAID_PENALTIES) {
    return { status: 403, body: { message: `You have unpaid penalties of ${totalUnpaid} — please clear them before fostering another plant` } };
  }

  const dueAt = new Date();
  dueAt.setDate(dueAt.getDate() + SESSION_PERIOD_DAYS);

  const careSession = await prisma.tending.create({
    data: { specimenId: specimen.id, userId, dueAt },
  });

  const groveRes = await adjustSpecimenStock(specimen.id, -1);
  if (!(groveRes as any).ok) {
    await prisma.tending.delete({ where: { id: careSession.id } });
    return { status: 502, body: { message: "Could not reserve a copy right now — please try again" } };
  }

  return { status: 201, body: careSession };
};

const tendPlant = async (req: AuthRequest, res: ExpressResponse): Promise<void> => {
  try {
    const { specimenId } = req.body;
    const userId = req.user?.id;
    const userRole = req.user?.role || "";

    if (!specimenId) {
      res.status(400).json({ message: "specimenId is required" });
      return;
    }

    const result = await attemptTend(userId!, userRole, Number(specimenId));
    res.status(result.status).json(result.body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to tend specimen";
    res.status(500).json({ message });
  }
};

// Admin-only: issues a careSession on behalf of a chosen gardener. `tendPlant` above
// always uses the caller's own id/role — that's correct for self-service
// tending, but useless for an admin issuing on someone else's behalf
// (admins have a 0-careSession cap, so it would always 403). This looks up the
// target gardener's real role server-side rather than trusting the client.
const issueCareSessionForGardener = async (req: AuthRequest, res: ExpressResponse): Promise<void> => {
  try {
    const { specimenId, userId } = req.body;
    if (!specimenId || !userId) {
      res.status(400).json({ message: "specimenId and userId are required" });
      return;
    }

    const gardenerRes = await fetch(`${GARDENERS_SERVICE_URL}/api/v1/internal/users/by-ids?ids=${Number(userId)}`, {
      headers: { "x-internal-secret": INTERNAL_SERVICE_SECRET },
    });
    if (!gardenerRes.ok) {
      res.status(502).json({ message: "Could not verify gardener" });
      return;
    }
    const gardeners = await gardenerRes.json();
    const gardener = Array.isArray(gardeners) ? gardeners[0] : null;
    if (!gardener) {
      res.status(404).json({ message: "Gardener not found" });
      return;
    }

    const result = await attemptTend(Number(userId), gardener.role, Number(specimenId));
    res.status(result.status).json(result.body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to issue careSession";
    res.status(500).json({ message });
  }
};

const returnPlant = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tendingId = Number(req.params.id);
    const userId = req.user?.id;
    // obsolete for nam-bonsai lane: "admin" is a retired role, kept so older accounts still work.
    const isAdmin = req.user?.role === "admin";

    const careSession = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (!careSession) {
      res.status(404).json({ message: "CareSession not found" });
      return;
    }
    if (careSession.returnedAt) {
      res.status(409).json({ message: "This specimen was already returned" });
      return;
    }
    if (careSession.userId !== userId && !isAdmin) {
      res.status(403).json({ message: "You can only return your own careSessions" });
      return;
    }

    const returnedAt = new Date();
    const daysLate = careSession.fostered ? 0 : Math.max(0, Math.ceil((returnedAt.getTime() - careSession.dueAt.getTime()) / (1000 * 60 * 60 * 24)));
    const penaltyAmount = daysLate * PENALTY_PER_DAY;

    const updatedCareSession = await prisma.tending.update({
      where: { id: tendingId },
      data: { returnedAt, penaltyAmount },
    });
    const groveRes = await adjustSpecimenStock(careSession.specimenId, 1);
    if (!(groveRes as any).ok) {
      console.error(`CareSession ${tendingId} returned, but Flora stock count was not incremented. Needs manual fix.`);
    }
    if (careSession.fostered) {
      await prisma.care_task.updateMany({ where: { tendingId }, data: { active: false } });
      await prisma.tending.update({ where: { id: tendingId }, data: { endedReason: "returned" } });
    }

    res.status(200).json(updatedCareSession);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to return specimen";
    res.status(500).json({ message });
  }
};

const listMyCareSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const careSessions = await prisma.tending.findMany({
      where: { userId: req.user?.id },
      orderBy: { tendedAt: "desc" },
    });
    const fosteredIds = careSessions.filter((c: any) => c.fostered).map((c: any) => c.id);
    const tasks = fosteredIds.length > 0
      ? await prisma.care_task.findMany({ where: { tendingId: { in: fosteredIds } } })
      : [];
    const taskByTending = new Map(tasks.map((t: any) => [t.tendingId, t]));
    res.status(200).json(careSessions.map((c: any) => ({ ...withWiltingInfo(c), careTask: taskByTending.get(c.id) ?? null, fee: feeInfo(c) })));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch careSessions";
    res.status(500).json({ message });
  }
};

// Enriches careSessions with { role, Fname, Lname } from gardeners, via one bulk call
// per request instead of one lookup per careSession. Fails open — if gardeners is
// briefly unreachable, careSessions still return, just without the extra info.
const attachUserInfo = async (careSessions: any[]) => {
  const uniqueUserIds = [...new Set(careSessions.map((careSession) => careSession.userId))];
  if (uniqueUserIds.length === 0) return careSessions;
  try {
    const response = await fetch(
      `${GARDENERS_SERVICE_URL}/api/v1/internal/users/by-ids?ids=${uniqueUserIds.join(",")}`,
      { headers: { "x-internal-secret": INTERNAL_SERVICE_SECRET } }
    );
    if (!response.ok) return careSessions;
    const users = await response.json();
    const userMap = new Map(users.map((u: any) => [u.id, u]));
    return careSessions.map((careSession) => ({ ...careSession, user: userMap.get(careSession.userId) ?? null }));
  } catch {
    return careSessions;
  }
};

const listAllCareSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const careSessions = await prisma.tending.findMany({ orderBy: { tendedAt: "desc" } });
    const careSessionsWithInfo = careSessions.map(withWiltingInfo);
    const enrichedCareSessions = await attachUserInfo(careSessionsWithInfo);
    res.status(200).json(enrichedCareSessions);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch careSessions";
    res.status(500).json({ message });
  }
};

const listWiltingCareSessions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const careSessions = await prisma.tending.findMany({
      where: {
        returnedAt: null,
        dueAt: { lt: new Date() },
      },
      orderBy: { dueAt: "asc" },
    });
    res.status(200).json(careSessions.map(withWiltingInfo));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch wilting careSessions";
    res.status(500).json({ message });
  }
};

const extendTending = async (req: AuthRequest, res: ExpressResponse): Promise<void> => {
  try {
    const tendingId = Number(req.params.id);
    const userId = req.user?.id;
    // obsolete for nam-bonsai lane: "admin" is a retired role, kept so older accounts still work.
    const isAdmin = req.user?.role === "admin";

    const careSession = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (!careSession) {
      res.status(404).json({ message: "CareSession not found" });
      return;
    }
    if (careSession.returnedAt) {
      res.status(409).json({ message: "This specimen was already returned" });
      return;
    }
    if (careSession.userId !== userId && !isAdmin) {
      res.status(403).json({ message: "You can only extend your own careSessions" });
      return;
    }

    if (careSession.extensionCount >= MAX_EXTENSIONS) {
      res.status(400).json({ message: `You have reached the maximum of ${MAX_EXTENSIONS} extensions for this careSession` });
      return;
    }

    const newDueAt = new Date(careSession.dueAt);
    newDueAt.setDate(newDueAt.getDate() + SESSION_PERIOD_DAYS);

    const updatedCareSession = await prisma.tending.update({
      where: { id: tendingId },
      data: { dueAt: newDueAt, extensionCount: { increment: 1 } },
    });

    res.status(200).json(updatedCareSession);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to extend specimen";
    res.status(500).json({ message });
  }
};

export { tendPlant, issueCareSessionForGardener, returnPlant, listMyCareSessions, listAllCareSessions, listWiltingCareSessions, extendTending, attemptTend, createCareSessionPenalty, waiveCareSessionPenalty };

// Creates (or returns the existing) payable `penalty` record for a wilting careSession's
// penaltyAmount, so the existing Razorpay penalty-payment flow can handle it. Idempotent —
// safe to call every time the "Pay Penalty" button is clicked.
const createCareSessionPenalty = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tendingId = Number(req.params.id);
    const userId = req.user?.id;

    const careSession = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (!careSession) {
      res.status(404).json({ message: "CareSession not found" });
      return;
    }
    if (careSession.userId !== userId) {
      res.status(403).json({ message: "You can only pay penalties on your own careSessions" });
      return;
    }
    if (!careSession.penaltyAmount || careSession.penaltyAmount <= 0) {
      res.status(400).json({ message: "This careSession has no outstanding penalty" });
      return;
    }

    const penalty = await prisma.penalty.upsert({
      where: { tendingId: careSession.id },
      update: {},
      create: {
        userId: careSession.userId,
        amount: careSession.penaltyAmount,
        reason: "Late",
        issuedBy: careSession.userId,
        tendingId: careSession.id,
      },
    });

    res.status(200).json(penalty);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create penalty for careSession";
    res.status(500).json({ message });
  }
};

// Admin-only: writes off a careSession's outstanding penalty entirely. Unlike createCareSessionPenalty
// (self-service, owner-only), this has no ownership check — that's the whole point,
// since it also covers orphaned careSessions where the original user no longer exists.
const waiveCareSessionPenalty = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tendingId = Number(req.params.id);
    const adminId = req.user?.id;

    const careSession = await prisma.tending.findUnique({ where: { id: tendingId } });
    if (!careSession) {
      res.status(404).json({ message: "CareSession not found" });
      return;
    }
    if (!careSession.penaltyAmount || careSession.penaltyAmount <= 0) {
      res.status(400).json({ message: "This careSession has no outstanding penalty" });
      return;
    }

    const waivedAmount = careSession.penaltyAmount;

    await prisma.penalty.upsert({
      where: { tendingId: careSession.id },
      update: { waived: true },
      create: {
        userId: careSession.userId,
        amount: waivedAmount,
        reason: "Waived by admin",
        issuedBy: adminId ?? careSession.userId,
        tendingId: careSession.id,
        waived: true,
      },
    });

    const updatedCareSession = await prisma.tending.update({
      where: { id: careSession.id },
      data: { penaltyAmount: 0 },
    });

    res.status(200).json(updatedCareSession);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to waive penalty";
    res.status(500).json({ message });
  }
};
