import crypto from "node:crypto";
import prisma from "../config/prisma-client.ts";
import type { AuthRequest } from "../middleware/auth.middleware.ts";
import type { Response } from "express";
import { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } from "../config/env.config.ts";

export const checkout = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      res.status(503).json({ message: "Payments are not configured" });
      return;
    }
    const shipName = String(req.body?.name ?? "").trim();
    const shipPhone = String(req.body?.phone ?? "").replace(/[\s-]/g, "");
    const shipAddress = String(req.body?.address ?? "").trim();
    if (shipName.length < 2 || shipName.length > 80) {
      res.status(400).json({ message: "Please enter the name for delivery" });
      return;
    }
    if (/^(\+91)?[0-9]{10}$/.test(shipPhone) === false) {
      res.status(400).json({ message: "Please enter a 10-digit phone number" });
      return;
    }
    if (shipAddress.length < 10 || shipAddress.length > 400) {
      res.status(400).json({ message: "Please enter the full delivery address" });
      return;
    }
    const userId = Number(req.user?.id);
    const items = await prisma.basket_item.findMany({ where: { userId }, include: { product: true } });
    if (items.length === 0) { res.status(400).json({ message: "Your basket is empty" }); return; }
    for (const i of items) {
      if (!i.product.active || i.product.stock < i.quantity) {
        res.status(409).json({ message: `${i.product.name}: not enough in stock` });
        return;
      }
    }
    const amount = items.reduce((sum, i) => sum + i.quantity * i.product.price, 0);
    const order = await prisma.shop_order.create({
      data: {
        userId,
        amount,
        shipName,
        shipPhone,
        shipAddress,
        items: { create: items.map((i) => ({ productId: i.productId, name: i.product.name, price: i.product.price, quantity: i.quantity })) },
      },
    });
    const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amount * 100, currency: "INR", receipt: `zb-${order.id}` }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) {
      await prisma.shop_order.update({ where: { id: order.id }, data: { status: "FAILED" } });
      res.status(502).json({ message: "The payment provider refused the order" });
      return;
    }
    const rzp = (await r.json()) as { id: string };
    await prisma.shop_order.update({ where: { id: order.id }, data: { razorpayOrderId: rzp.id } });
    res.status(201).json({ order: rzp, keyId: RAZORPAY_KEY_ID, orderId: order.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    res.status(500).json({ message });
  }
};

export const verifyPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ message: "Missing payment details" });
      return;
    }
    const order = await prisma.shop_order.findFirst({
      where: { razorpayOrderId: String(razorpay_order_id), userId },
      include: { items: true },
    });
    if (!order) { res.status(404).json({ message: "Order not found" }); return; }
    if (order.status === "PAID") { res.status(200).json(order); return; }

    const expected = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(String(razorpay_signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(400).json({ message: "Payment signature did not match" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.shop_order.updateMany({
        where: { id: order.id, status: { not: "PAID" } },
        data: { status: "PAID", razorpayPaymentId: String(razorpay_payment_id) },
      });
      if (claimed.count === 0) return;
      for (const i of order.items) {
        await tx.$executeRaw`UPDATE "product" SET "stock" = GREATEST("stock" - ${i.quantity}, 0) WHERE "id" = ${i.productId}`;
      }
      await tx.basket_item.deleteMany({ where: { userId } });
    });
    const done = await prisma.shop_order.findUnique({ where: { id: order.id }, include: { items: true } });
    res.status(200).json(done);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment verification failed";
    res.status(500).json({ message });
  }
};

export const myOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = Number(req.user?.id);
    const orders = await prisma.shop_order.findMany({ where: { userId }, include: { items: true }, orderBy: { id: "desc" } });
    res.status(200).json(orders);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch orders";
    res.status(500).json({ message });
  }
};

const FULFILMENT = ["NEW", "PACKED", "SHIPPED", "DELIVERED"];

// Staff: paid orders with delivery details, newest first. Optional ?fulfilment=NEW|PACKED|SHIPPED|DELIVERED
export const allOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const f = String(req.query.fulfilment ?? "");
    const where: any = { status: "PAID" };
    if (FULFILMENT.includes(f)) where.fulfilment = f;
    const orders = await prisma.shop_order.findMany({ where, include: { items: true }, orderBy: { id: "desc" }, take: 200 });
    res.status(200).json(orders);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch orders";
    res.status(500).json({ message });
  }
};

// Staff: move a paid order forward (NEW -> PACKED -> SHIPPED -> DELIVERED). Never backward.
export const setFulfilment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const next = String(req.body?.fulfilment ?? "");
    const note = req.body?.trackingNote ? String(req.body.trackingNote).trim().slice(0, 300) : null;
    if (Number.isInteger(id) === false || FULFILMENT.includes(next) === false) {
      res.status(400).json({ message: "fulfilment must be one of: " + FULFILMENT.join(", ") });
      return;
    }
    const order = await prisma.shop_order.findUnique({ where: { id } });
    if (order == null) { res.status(404).json({ message: "Order not found" }); return; }
    if (order.status !== "PAID") { res.status(409).json({ message: "Only paid orders can be fulfilled" }); return; }
    if (FULFILMENT.indexOf(next) <= FULFILMENT.indexOf(order.fulfilment)) {
      res.status(409).json({ message: "An order can only move forward" });
      return;
    }
    const updated = await prisma.shop_order.update({
      where: { id },
      data: { fulfilment: next, trackingNote: note ?? order.trackingNote },
      include: { items: true },
    });
    res.status(200).json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update order";
    res.status(500).json({ message });
  }
};
