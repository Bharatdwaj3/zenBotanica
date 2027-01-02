import { Request, Response } from "express";
import prisma from "../config/prisma-client.ts";
import crypto from "crypto";
import { setAccessToken, setRefreshToken, clearAuthCookies } from "../middleware/token.middleware.ts";

// never send the password hash or stored refresh token to a client
export const toSafeUser = <T extends { password?: unknown; refreshToken?: unknown }>(user: T) => {
  const { password, refreshToken, ...safe } = user;
  return { ...safe, accountType: (safe as { role?: unknown }).role }; // computed, same as role
};

export const hashPassword = (password: string) => {
  return crypto.pbkdf2Sync(password, 'mionchoillte-salt', 10000, 64, 'sha512').toString('hex');
};

const comparePassword = (password: string, hashedPassword: string) => {
  const hash = hashPassword(password);
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(hashedPassword));
};

// roles a visitor may pick at signup; privileged roles are assigned server-side only
const SIGNUP_ROLES = ["apprentice", "botanist", "apprentice_botanist", "caretaker", "tourist", "farmer", "merchant"]; // curator is never open to signup

export const register = async (req: Request, res: Response) => {
  try {
    const { email, username, password, role } = req.body;
    if (!SIGNUP_ROLES.includes(role)) return res.status(400).json({ error: "Invalid role" });
    if (username !== undefined && username !== null && username !== "" && !/^[A-Za-z0-9_.-]{3,30}$/.test(String(username))) {
      return res.status(400).json({ error: "Username must be 3 to 30 letters, numbers, dots, dashes or underscores" });
    }
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(400).json({ error: "User already exists" });
    const user = await prisma.user.create({ data: { email, username, password: hashPassword(password), role } });
    res.status(201).json({ message: "User registered", user: toSafeUser(user) });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") return res.status(400).json({ error: "That username is already taken" });
    res.status(500).json({ error: "Registration failed" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !comparePassword(password, user.password)) return res.status(401).json({ error: "Invalid credentials" });
    setAccessToken(res, user);
    await setRefreshToken(res, user);
    res.json({ message: "Login successful", user: toSafeUser(user) });
  } catch (error) { res.status(500).json({ error: "Login failed" }); }
};

export const logout = async (req: any, res: Response) => {
  try {
    await prisma.user.update({ where: { id: req.user.id }, data: { refreshToken: null } });
    clearAuthCookies(res);
    res.json({ message: "Logged out successfully" });
  } catch (error) { res.status(500).json({ error: "Logout failed" }); }
};

export const getProfile = async (req: any, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: { botanist: true, apprentice: true } });
    res.json(user && toSafeUser(user));
  } catch (error) { res.status(500).json({ error: "Failed to get profile" }); }
};

export const updateUserRole = async (req: Request, res: Response) => {
  try {
    const { userId, role } = req.body;
    const user = await prisma.user.update({ where: { id: Number(userId) }, data: { role } });
    res.json({ message: "Role updated", user: toSafeUser(user) });
  } catch (error) { res.status(500).json({ error: "Failed to update role" }); }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const userId = Number(req.params.id ?? req.params.userId);
    if (!Number.isInteger(userId)) { res.status(400).json({ message: "Invalid user id" }); return; }
    await prisma.user.delete({ where: { id: userId } });
    res.json({ message: "User deleted" });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2025') { res.status(404).json({ message: "User not found" }); return; }
    res.status(500).json({ error: "Failed to delete user" });
  }
};

export const completeProfile = async (req: any, res: Response) => {
  try {
    const { Fname, Lname, age, gender, Expertise, Subjects } = req.body;
    const ageNum = Number(age);
    if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      res.status(400).json({ message: "Age must be a whole number between 1 and 120" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user?.role === 'botanist') {
      await prisma.botanist.create({ data: { userId: Number(req.user.id), email: user.email, Fname, Lname, age: ageNum, gender, Expertise: Expertise as any } as any });
    } else if (user?.role === 'apprentice' || user?.role === 'apprentice_botanist') {
      await prisma.apprentice.create({ data: { userId: Number(req.user.id), email: user.email, Fname, Lname, age: ageNum, gender, Subjects: Subjects as any } as any });
    }
    res.json({ message: "Profile completed" });
  } catch (error) {
    console.error("[auth] completeProfile failed:", error instanceof Error ? error.message.split("\n").slice(-3).join(" ") : error);
    const duplicate = (error as { code?: string })?.code === "P2002";
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? "Profile already completed" : "Failed to complete profile" });
  }
};
// A member edits their own username and photo link. Nothing else can be changed here.
export const updateMyProfile = async (req: any, res: Response) => {
  try {
    const body = req.body ?? {};
    const data: { username?: string | null; avatar?: string | null } = {};
    if (body.username !== undefined) {
      const u = body.username === null ? "" : String(body.username).trim();
      if (u === "") data.username = null;
      else if (!/^[A-Za-z0-9_.-]{3,30}$/.test(u)) return res.status(400).json({ error: "Username must be 3-30 letters, numbers, dots, dashes or underscores" });
      else data.username = u;
    }
    if (body.avatar !== undefined) {
      const a = body.avatar === null ? "" : String(body.avatar).trim();
      if (a === "") data.avatar = null;
      else {
        let ok = false;
        try { ok = new URL(a).protocol === "https:" && a.length <= 500; } catch { ok = false; }
        if (!ok) return res.status(400).json({ error: "The photo link must be a web address starting with https:// (up to 500 characters)" });
        data.avatar = a;
      }
    }
    if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to change" });
    const user = await prisma.user.update({ where: { id: req.user.id }, data, include: { botanist: true, apprentice: true } });
    res.json(toSafeUser(user));
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") return res.status(400).json({ error: "That username is already taken" });
    res.status(500).json({ error: "Failed to update profile" });
  }
};
