import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.middleware.ts';
import prisma from "../config/prisma-client.ts";
import { TENDING_SERVICE_URL, INTERNAL_SERVICE_SECRET } from '../config/env.config.ts';

// A caretaker may edit a few fields of a LIVE-tended plant that is assigned to them.
// "Assigned" = an active care task in the tending service (asked over the internal route).
const isAssignedLive = async (specimenId: number, userId: number): Promise<{ ok: boolean; status: number; message: string }> => {
  const specimen = await prisma.specimen.findUnique({ where: { id: specimenId } });
  if (!specimen || specimen.deletedAt != null) return { ok: false, status: 404, message: 'Plant not found' };
  const mode = (specimen.metadata as any)?.mode;
  if (mode !== 'live') return { ok: false, status: 403, message: 'Only live-tended plants can be edited by a caretaker' };
  const r = await fetch(`${TENDING_SERVICE_URL}/api/v1/internal/caretaker-assigned?caretakerId=${userId}&specimenId=${specimenId}`, {
    headers: { 'x-internal-secret': INTERNAL_SERVICE_SECRET },
  });
  if (!r.ok) return { ok: false, status: 502, message: 'Could not check the assignment' };
  const body = (await r.json()) as { assigned?: boolean };
  if (body.assigned !== true) return { ok: false, status: 403, message: 'This plant is not assigned to you' };
  return { ok: true, status: 200, message: '' };
};

export const canTendSpecimen = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (req.user?.role !== 'caretaker' || !Number.isInteger(id)) { res.status(200).json({ allowed: false }); return; }
    const r = await isAssignedLive(id, req.user.id);
    res.status(200).json({ allowed: r.ok });
  } catch {
    res.status(200).json({ allowed: false });
  }
};

export const caretakerUpdate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || !req.user) { res.status(400).json({ message: 'Invalid request' }); return; }
    const r = await isAssignedLive(id, req.user.id);
    if (!r.ok) { res.status(r.status).json({ message: r.message }); return; }
    const { description, scientificName, totalStock } = req.body ?? {};
    const data: Record<string, unknown> = {};
    if (description !== undefined) {
      if (typeof description !== 'string' || description.length > 5000) { res.status(400).json({ message: 'Description must be text of at most 5000 characters' }); return; }
      data.description = description.trim();
    }
    if (scientificName !== undefined) {
      if (typeof scientificName !== 'string' || scientificName.length > 200) { res.status(400).json({ message: 'Scientific name must be text of at most 200 characters' }); return; }
      data.scientificName = scientificName.trim() || null;
    }
    if (totalStock !== undefined) {
      const n = Number(totalStock);
      if (!Number.isInteger(n) || n < 0 || n > 10000) { res.status(400).json({ message: 'Stock must be a whole number from 0 to 10000' }); return; }
      const current = await prisma.specimen.findUnique({ where: { id } });
      if (!current) { res.status(404).json({ message: 'Plant not found' }); return; }
      const nextAvailable = current.availableStock + (n - current.totalStock);
      if (nextAvailable < 0) { res.status(400).json({ message: 'Stock cannot go below the number currently with fosterers' }); return; }
      data.totalStock = n;
      data.availableStock = nextAvailable;
    }
    if (Object.keys(data).length === 0) { res.status(400).json({ message: 'Nothing to update' }); return; }
    const updated = await prisma.specimen.update({ where: { id }, data });
    res.status(200).json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update the plant';
    res.status(500).json({ message });
  }
};
