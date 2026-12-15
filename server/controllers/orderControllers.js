const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Order = require("../models/orderModel");
const { ROYALTY_RATE } = require("../models/orderModel");
const Design = require("../models/designModel");

const cents = (n) => Math.round(n * 100) / 100;

// @route POST /api/orders  (protected)
// Body: { items: [{ designId, customization }] }. Prices always come from the
// database, never from the request. Demo checkout: no payment is taken.
const createOrder = asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0 || items.length > 20) {
    res.status(400);
    throw new Error("Send between 1 and 20 items");
  }
  const ids = items.map((i) => i && i.designId);
  if (!ids.every((id) => mongoose.isValidObjectId(id)) || new Set(ids.map(String)).size !== ids.length) {
    res.status(400);
    throw new Error("Each item needs a different, valid designId");
  }

  const designs = await Design.find({ _id: { $in: ids }, status: "published" });
  if (designs.length !== ids.length) {
    res.status(400);
    throw new Error("One or more designs are no longer available");
  }
  if (designs.some((d) => d.architect.equals(req.user._id))) {
    res.status(400);
    throw new Error("You can't buy your own design");
  }
  const alreadyOwned = await Order.exists({ buyer: req.user._id, "items.design": { $in: ids } });
  if (alreadyOwned) {
    res.status(400);
    throw new Error("You already own one of these designs");
  }

  const byId = new Map(designs.map((d) => [String(d._id), d]));
  const orderItems = items.map((i) => {
    const d = byId.get(String(i.designId));
    return {
      design: d._id,
      title: d.title,
      architect: d.architect,
      price: d.price,
      royalty: cents(d.price * ROYALTY_RATE),
      customization: typeof i.customization === "string" ? i.customization.trim().slice(0, 1000) : "",
    };
  });

  const order = await Order.create({
    buyer: req.user._id,
    items: orderItems,
    total: cents(orderItems.reduce((s, i) => s + i.price, 0)),
  });
  await Design.updateMany({ _id: { $in: ids } }, { $inc: { salesCount: 1 } });

  res.status(201).json(order);
});

// @route GET /api/orders/mine  (protected): the buyer's orders, newest first
const myOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ buyer: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: "items.design", select: "title images files category" })
    .populate("items.architect", "name company");
  res.json(
    orders.map((o) => {
      const obj = o.toObject();
      obj.items = obj.items.map((it) => ({
        ...it,
        design: it.design && {
          ...it.design,
          files: (it.design.files || []).map(({ _id, name, kind, size }) => ({ _id, name, kind, size })),
        },
      }));
      return obj;
    })
  );
});

// @route GET /api/orders/owned  (protected): ids of designs the user has bought
const ownedDesignIds = asyncHandler(async (req, res) => {
  const ids = await Order.distinct("items.design", { buyer: req.user._id });
  res.json(ids.map(String));
});

// @route GET /api/orders/sales  (architect): every sale of the caller's designs, with royalty totals
const mySales = asyncHandler(async (req, res) => {
  const orders = await Order.find({ "items.architect": req.user._id })
    .sort({ createdAt: -1 })
    .populate("buyer", "name company role");
  const sales = [];
  for (const o of orders) {
    for (const it of o.items) {
      if (!it.architect.equals(req.user._id)) continue;
      sales.push({
        orderId: o._id,
        date: o.createdAt,
        design: it.design,
        title: it.title,
        price: it.price,
        royalty: it.royalty,
        customization: it.customization,
        buyer: o.buyer && { _id: o.buyer._id, name: o.buyer.name, company: o.buyer.company, role: o.buyer.role },
      });
    }
  }
  res.json({
    royaltyRate: ROYALTY_RATE,
    count: sales.length,
    revenue: cents(sales.reduce((s, x) => s + x.price, 0)),
    royalties: cents(sales.reduce((s, x) => s + x.royalty, 0)),
    sales,
  });
});

module.exports = { createOrder, myOrders, ownedDesignIds, mySales };
