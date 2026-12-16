const path = require("path");
const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Design = require("../models/designModel");
const { CATEGORIES, FILE_KINDS, PLANS, ROOFS } = require("../models/designModel");
const Order = require("../models/orderModel");
const { removeImages, removeDesignFiles } = require("../middleware/upload");
const fileStore = require("../config/fileStore");

const ARCHITECT_FIELDS = "name company location pic role";
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const num = (v) => (v === undefined || v === "" ? undefined : Number(v));
const str = (v) => (typeof v === "string" ? v.trim() : undefined);

// Multipart forms send arrays as JSON strings; accept either form
const list = (v) => {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v !== "string" || !v.trim()) return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return v.split(",").map((s) => s.trim()).filter(Boolean);
  }
};

const loadOwnDesign = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid design id");
  }
  const design = await Design.findById(req.params.id);
  if (!design) {
    res.status(404);
    throw new Error("Design not found");
  }
  if (!design.architect.equals(req.user._id)) {
    res.status(403);
    throw new Error("You can only change your own designs");
  }
  return design;
};

// Copies the editable text and number fields from the request onto a design
const applyFields = (design, body, res) => {
  const title = str(body.title);
  if (title !== undefined) design.title = title;
  for (const f of ["summary", "description"]) {
    const v = str(body[f]);
    if (v !== undefined) design[f] = v;
  }
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) {
      res.status(400);
      throw new Error(`Category must be one of: ${CATEGORIES.join(", ")}`);
    }
    design.category = body.category;
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      res.status(400);
      throw new Error("Price must be a number of 0 or more");
    }
    design.price = Math.round(price * 100) / 100;
  }
  for (const s of ["areaSqFt", "bedrooms", "bathrooms", "stories", "printTimeHours", "concreteCubicYards"]) {
    const v = num(body[s]);
    if (v === undefined) continue;
    if (!Number.isFinite(v) || v < 0) {
      res.status(400);
      throw new Error(`${s} must be a number of 0 or more`);
    }
    design.specs[s] = v;
  }
  for (const [key, allowed] of [["plan", PLANS], ["roof", ROOFS]]) {
    if (body[key] === undefined) continue;
    if (!allowed.includes(body[key])) {
      res.status(400);
      throw new Error(`${key} must be one of: ${allowed.join(", ")}`);
    }
    if (!design.form) design.form = {};
    design.form[key] = body[key];
  }
  if (body.tags !== undefined) design.tags = list(body.tags).slice(0, 12);
  if (body.customizable !== undefined) design.customizable = list(body.customizable).slice(0, 12);
  if (body.status !== undefined) {
    if (!["published", "draft"].includes(body.status)) {
      res.status(400);
      throw new Error("Status must be published or draft");
    }
    design.status = body.status;
  }
};

// Adds newly uploaded images and files to a design
const attachUploads = (design, req, res) => {
  const images = (req.files && req.files.images) || [];
  const files = (req.files && req.files.files) || [];
  design.images.push(...images.map((f) => `/uploads/images/${f.filename}`));

  const kinds = list(req.body.fileKinds);
  files.forEach((f, i) => {
    const kind = kinds[i] || (/\.(gcode|nc)$/i.test(f.originalname) ? "gcode" : "blueprint");
    if (!FILE_KINDS.includes(kind)) {
      res.status(400);
      throw new Error(`File kind must be one of: ${FILE_KINDS.join(", ")}`);
    }
    design.files.push({ name: f.originalname, kind, storedAs: f.filename, size: f.size });
  });
};

// Deletes uploaded files when a request fails part-way
const discardUploads = (req) => {
  removeImages(((req.files && req.files.images) || []).map((f) => f.filename));
  removeDesignFiles(((req.files && req.files.files) || []).map((f) => f.filename));
};

// @route GET /api/designs  (public)
const listDesigns = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = { status: "published" };
  if (CATEGORIES.includes(q.category)) filter.category = q.category;
  const minPrice = num(q.minPrice);
  const maxPrice = num(q.maxPrice);
  if (Number.isFinite(minPrice) || Number.isFinite(maxPrice)) {
    filter.price = {};
    if (Number.isFinite(minPrice)) filter.price.$gte = minPrice;
    if (Number.isFinite(maxPrice)) filter.price.$lte = maxPrice;
  }
  const minBeds = num(q.bedrooms);
  if (Number.isFinite(minBeds)) filter["specs.bedrooms"] = { $gte: minBeds };
  const search = str(q.search);
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ title: rx }, { summary: rx }, { tags: rx }];
  }
  if (mongoose.isValidObjectId(q.architect)) filter.architect = q.architect;

  const sorts = {
    newest: { createdAt: -1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
    popular: { salesCount: -1, ratingAvg: -1, createdAt: -1 },
    rated: { ratingAvg: -1, reviewCount: -1, salesCount: -1 },
  };
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 24, 1), 60);

  const designs = await Design.find(filter)
    .sort(sorts[q.sort] || sorts.newest)
    .limit(limit)
    .populate("architect", ARCHITECT_FIELDS);
  res.json(designs.map((d) => d.toPublic()));
});

// @route GET /api/designs/mine  (architect)
const myDesigns = asyncHandler(async (req, res) => {
  const designs = await Design.find({ architect: req.user._id }).sort({ updatedAt: -1 });
  res.json(designs.map((d) => d.toPublic()));
});

// @route GET /api/designs/:id  (public; drafts only for their architect)
const getDesign = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid design id");
  }
  const design = await Design.findById(req.params.id).populate("architect", ARCHITECT_FIELDS + " bio");
  const isOwner = design && req.user && design.architect._id.equals(req.user._id);
  if (!design || (design.status !== "published" && !isOwner)) {
    res.status(404);
    throw new Error("Design not found");
  }
  const purchased =
    Boolean(req.user) &&
    Boolean(await Order.exists({ buyer: req.user._id, "items.design": design._id }));
  res.json({ ...design.toPublic(), isOwner: Boolean(isOwner), purchased });
});

// @route POST /api/designs  (architect, multipart)
const createDesign = asyncHandler(async (req, res) => {
  try {
    const design = new Design({ architect: req.user._id, specs: {} });
    applyFields(design, req.body, res);
    if (!design.title || !design.category || design.price === undefined) {
      res.status(400);
      throw new Error("Title, category and price are required");
    }
    attachUploads(design, req, res);
    await design.save();
    res.status(201).json(design.toPublic());
  } catch (error) {
    discardUploads(req);
    if (error.name === "ValidationError") res.status(400);
    throw error;
  }
});

// @route PUT /api/designs/:id  (owner, multipart)
const updateDesign = asyncHandler(async (req, res) => {
  try {
    const design = await loadOwnDesign(req, res);
    applyFields(design, req.body, res);

    const dropImages = list(req.body.removeImages);
    if (dropImages.length) {
      design.images = design.images.filter((img) => !dropImages.includes(img));
      removeImages(dropImages.filter((i) => i.startsWith("/uploads/images/")));
    }
    const dropFiles = list(req.body.removeFiles);
    if (dropFiles.length) {
      const removed = design.files.filter((f) => dropFiles.includes(String(f._id)));
      design.files = design.files.filter((f) => !dropFiles.includes(String(f._id)));
      // Keep files that buyers already paid for
      if (design.salesCount === 0) removeDesignFiles(removed.map((f) => f.storedAs));
    }

    attachUploads(design, req, res);
    await design.save();
    res.json(design.toPublic());
  } catch (error) {
    discardUploads(req);
    if (error.name === "ValidationError") res.status(400);
    throw error;
  }
});

// @route DELETE /api/designs/:id  (owner). Sold designs are unpublished instead, so buyers keep access.
const deleteDesign = asyncHandler(async (req, res) => {
  const design = await loadOwnDesign(req, res);
  if (design.salesCount > 0) {
    design.status = "draft";
    await design.save();
    return res.json({ message: "Design has sales, so it was unpublished instead of deleted", design: design.toPublic() });
  }
  removeImages(design.images.filter((i) => i.startsWith("/uploads/images/")));
  removeDesignFiles(design.files.map((f) => f.storedAs));
  await design.deleteOne();
  res.json({ message: "Design deleted" });
});

// @route GET /api/designs/:id/files/:fileId  (owner or buyer)
const downloadFile = asyncHandler(async (req, res) => {
  const { id, fileId } = req.params;
  if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(fileId)) {
    res.status(400);
    throw new Error("Invalid id");
  }
  const design = await Design.findById(id);
  const file = design && design.files.id(fileId);
  if (!file) {
    res.status(404);
    throw new Error("File not found");
  }
  const allowed =
    design.architect.equals(req.user._id) ||
    (await Order.exists({ buyer: req.user._id, "items.design": design._id }));
  if (!allowed) {
    res.status(403);
    throw new Error("Buy this design to download its files");
  }
  const sent = await fileStore.send(fileStore.DESIGN_FILES, path.basename(file.storedAs), res, {
    "Content-Disposition": `attachment; filename="${file.name.replace(/[^\w.\- ]/g, "_")}"`,
    "Cache-Control": "private, no-store",
  });
  if (!sent) {
    res.status(404);
    throw new Error("File is missing from storage");
  }
});

module.exports = {
  listDesigns,
  myDesigns,
  getDesign,
  createDesign,
  updateDesign,
  deleteDesign,
  downloadFile,
};
