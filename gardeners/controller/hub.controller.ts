import type { Response } from "express";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import { FRONTEND_ORIGIN } from "../config/env.config.ts";
import { notifyUser } from "../config/notify.ts";

// Botanists' pages: who the botanists are, who follows whom, and the essays they publish. Everything needs a login.
//   GET    /botanist/hub/directory            every botanist and apprentice botanist with follower and essay counts
//   GET    /botanist/hub/people/:id           one of them: counts, whether I follow, followers and following lists
//   GET    /botanist/hub/people/:id/essays    their essays, newest first
//   GET    /botanist/hub/essays/:id           one essay
//   POST   /botanist/hub/essays               write an essay (botanist, apprentice botanist); every follower gets an email
//   PATCH  /botanist/hub/essays/:id           the author edits
//   DELETE /botanist/hub/essays/:id           the author or a curator removes
//   POST / DELETE /botanist/hub/follow/:id    follow / unfollow
//   GET    /botanist/hub/feed                 latest essays from the people I follow
const AUTHORS = ["botanist", "apprentice_botanist"];
const PERSON = {
  id: true, role: true, avatar: true, username: true, isActive: true,
  botanist: { select: { Fname: true, Lname: true, Expertise: true, deletedAt: true } },
  apprentice: { select: { Fname: true, Lname: true, Subjects: true, deletedAt: true } },
};

const profileOf = (u: any): any => { const p = u.botanist ?? u.apprentice; return p && p.deletedAt == null ? p : null; };
const person = (u: any) => {
  const p = profileOf(u);
  return { userId: u.id, name: p ? `${p.Fname} ${p.Lname}` : (u.username || "A member"), role: u.role, expertise: p ? (p.Expertise ?? p.Subjects ?? null) : null, avatar: u.avatar ?? null };
};
const fail = (res: Response, error: unknown, fallback: string): void => { res.status(500).json({ message: error instanceof Error ? error.message : fallback }); };
const authorOf = async (id: number): Promise<any> => {
  if (!Number.isInteger(id) || id < 1) return null;
  const u: any = await prisma.user.findUnique({ where: { id }, select: PERSON });
  if (!u || !u.isActive || !AUTHORS.includes(u.role) || !profileOf(u)) return null;
  return u;
};
const cleanEssay = (body: any, partial: boolean) => {
  const out: any = {};
  const err = (m: string) => ({ error: m });
  if (!partial || body?.title !== undefined) { const t = typeof body?.title === "string" ? body.title.trim() : ""; if (t.length < 3 || t.length > 150) return err("A title of 3 to 150 characters is required"); out.title = t; }
  if (!partial || body?.body !== undefined) { const b = typeof body?.body === "string" ? body.body.trim() : ""; if (b.length < 50 || b.length > 20000) return err("The essay needs 50 to 20000 characters"); out.body = b; }
  if (body?.summary !== undefined) { const s = typeof body.summary === "string" ? body.summary.trim() : ""; if (s.length > 300) return err("The summary can be at most 300 characters"); out.summary = s || null; }
  return { data: out };
};
const essayCard = (e: any, names: Map<number, string>) => ({ id: e.id, title: e.title, summary: e.summary, authorId: e.authorId, authorName: names.get(e.authorId) ?? "A botanist", createdAt: e.createdAt, updatedAt: e.updatedAt });
const namesFor = async (ids: number[]): Promise<Map<number, string>> => {
  const users: any[] = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: PERSON }) : [];
  return new Map(users.map((u) => [u.id, person(u).name]));
};

export const directory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const users: any[] = await prisma.user.findMany({ where: { role: { in: AUTHORS as any }, isActive: true }, select: PERSON, orderBy: { id: "asc" }, take: 300 });
    const shown = users.filter((u) => profileOf(u));
    const ids = shown.map((u) => u.id);
    const fol: any[] = ids.length ? await prisma.follow.groupBy({ by: ["followeeId"], where: { followeeId: { in: ids } }, _count: { _all: true } }) : [];
    const ess: any[] = ids.length ? await prisma.essay.groupBy({ by: ["authorId"], where: { authorId: { in: ids }, deletedAt: null }, _count: { _all: true } }) : [];
    const mine: any[] = ids.length ? await prisma.follow.findMany({ where: { followerId: me, followeeId: { in: ids } }, select: { followeeId: true } }) : [];
    const fm = new Map<number, number>(fol.map((r) => [r.followeeId, r._count._all]));
    const em = new Map<number, number>(ess.map((r) => [r.authorId, r._count._all]));
    const mineSet = new Set<number>(mine.map((r) => r.followeeId));
    res.status(200).json(shown.map((u) => ({ ...person(u), followers: fm.get(u.id) ?? 0, essays: em.get(u.id) ?? 0, following: mineSet.has(u.id), isMe: u.id === me })));
  } catch (error) { fail(res, error, "Failed to load the botanists"); }
};

export const personDetail = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const id = Number(req.params.id);
    const u = await authorOf(id);
    if (!u) { res.status(404).json({ message: "Botanist not found" }); return; }
    const [followers, following, essays, mine] = await Promise.all([
      prisma.follow.count({ where: { followeeId: id } }),
      prisma.follow.count({ where: { followerId: id } }),
      prisma.essay.count({ where: { authorId: id, deletedAt: null } }),
      prisma.follow.findFirst({ where: { followerId: me, followeeId: id } }),
    ]);
    const fRows: any[] = await prisma.follow.findMany({ where: { followeeId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { followerId: true } });
    const gRows: any[] = await prisma.follow.findMany({ where: { followerId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { followeeId: true } });
    const all = [...new Set<number>([...fRows.map((r) => r.followerId), ...gRows.map((r) => r.followeeId)])];
    const users: any[] = all.length ? await prisma.user.findMany({ where: { id: { in: all } }, select: PERSON }) : [];
    const byId = new Map<number, any>(users.map((x) => [x.id, person(x)]));
    res.status(200).json({
      person: person(u), followers, following, essays, isFollowing: mine != null, isMe: id === me,
      followersList: fRows.map((r) => byId.get(r.followerId)).filter(Boolean),
      followingList: gRows.map((r) => byId.get(r.followeeId)).filter(Boolean),
    });
  } catch (error) { fail(res, error, "Failed to load the botanist"); }
};

export const personEssays = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ message: "Invalid request" }); return; }
    const rows: any[] = await prisma.essay.findMany({ where: { authorId: id, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 50 });
    const names = await namesFor([id]);
    res.status(200).json(rows.map((e) => essayCard(e, names)));
  } catch (error) { fail(res, error, "Failed to load the essays"); }
};

export const readEssay = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ message: "Invalid request" }); return; }
    const e: any = await prisma.essay.findFirst({ where: { id, deletedAt: null } });
    if (!e) { res.status(404).json({ message: "Essay not found" }); return; }
    const names = await namesFor([e.authorId]);
    res.status(200).json({ ...essayCard(e, names), body: e.body });
  } catch (error) { fail(res, error, "Failed to load the essay"); }
};

const announce = async (author: any, essay: any): Promise<void> => {
  try {
    const rows: any[] = await prisma.follow.findMany({ where: { followeeId: author.id }, select: { followerId: true }, take: 500 });
    const name = person(author).name;
    const teaser = essay.summary || (essay.body.length > 240 ? essay.body.slice(0, 240) + "..." : essay.body);
    const link = `${FRONTEND_ORIGIN}/botanists/${author.id}/essays/${essay.id}`;
    for (let i = 0; i < rows.length; i += 10) {
      await Promise.all(rows.slice(i, i + 10).map((r) => notifyUser(r.followerId, `New essay from ${name}: ${essay.title}`, `${name} published a new essay: "${essay.title}"\n\n${teaser}\n\nRead it here: ${link}`)));
    }
  } catch { /* never block publishing */ }
};

export const createEssay = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const author = await authorOf(me);
    if (!author) { res.status(403).json({ message: "Complete your profile before writing essays" }); return; }
    const c: any = cleanEssay(req.body, false);
    if (c.error) { res.status(400).json({ message: c.error }); return; }
    const row = await prisma.essay.create({ data: { authorId: me, ...c.data } });
    void announce(author, row);
    res.status(201).json(row);
  } catch (error) { fail(res, error, "Failed to publish the essay"); }
};

export const updateEssay = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const id = Number(req.params.id);
    const e: any = Number.isInteger(id) ? await prisma.essay.findFirst({ where: { id, deletedAt: null } }) : null;
    if (!e) { res.status(404).json({ message: "Essay not found" }); return; }
    if (e.authorId !== me) { res.status(403).json({ message: "You can only edit your own essays" }); return; }
    const c: any = cleanEssay(req.body, true);
    if (c.error) { res.status(400).json({ message: c.error }); return; }
    const row = await prisma.essay.update({ where: { id }, data: c.data });
    res.status(200).json(row);
  } catch (error) { fail(res, error, "Failed to save the essay"); }
};

export const deleteEssay = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const id = Number(req.params.id);
    const e: any = Number.isInteger(id) ? await prisma.essay.findFirst({ where: { id, deletedAt: null } }) : null;
    if (!e) { res.status(404).json({ message: "Essay not found" }); return; }
    if (e.authorId !== me && req.user?.role !== "curator") { res.status(403).json({ message: "You can only remove your own essays" }); return; }
    await prisma.essay.update({ where: { id }, data: { deletedAt: new Date() } });
    res.status(200).json({ message: "Removed" });
  } catch (error) { fail(res, error, "Failed to remove the essay"); }
};

export const followUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const id = Number(req.params.id);
    if (id === me) { res.status(400).json({ message: "You cannot follow yourself" }); return; }
    if (!(await authorOf(id))) { res.status(404).json({ message: "Botanist not found" }); return; }
    await prisma.follow.createMany({ data: [{ followerId: me, followeeId: id }], skipDuplicates: true });
    res.status(200).json({ following: true, followers: await prisma.follow.count({ where: { followeeId: id } }) });
  } catch (error) { fail(res, error, "Failed to follow"); }
};

export const unfollowUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ message: "Invalid request" }); return; }
    await prisma.follow.deleteMany({ where: { followerId: me, followeeId: id } });
    res.status(200).json({ following: false, followers: await prisma.follow.count({ where: { followeeId: id } }) });
  } catch (error) { fail(res, error, "Failed to unfollow"); }
};

export const feed = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const me = req.user?.id as number;
    const rows: any[] = await prisma.follow.findMany({ where: { followerId: me }, select: { followeeId: true }, take: 500 });
    const ids = rows.map((r) => r.followeeId);
    if (ids.length === 0) { res.status(200).json([]); return; }
    const essays: any[] = await prisma.essay.findMany({ where: { authorId: { in: ids }, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 30 });
    const names = await namesFor([...new Set<number>(essays.map((e) => e.authorId))]);
    res.status(200).json(essays.map((e) => essayCard(e, names)));
  } catch (error) { fail(res, error, "Failed to load the feed"); }
};
