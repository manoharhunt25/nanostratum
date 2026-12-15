const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Design = require("../models/designModel");
const Order = require("../models/orderModel");
const User = require("../models/userModel");
const { PROVIDER_ROLES } = require("../models/userModel");
const BuildReport = require("../models/buildReportModel");
const { STAGES } = require("../models/buildReportModel");
const build = require("../lib/buildModel");
const { STATES, stateOf, milesBetween, stateList } = require("../lib/usStates");

const AUTHOR_FIELDS = "name company location pic role";

// Published designs for everyone, drafts only for their architect
const loadVisibleDesign = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid design id");
  }
  const design = await Design.findById(req.params.id);
  const isOwner = design && req.user && design.architect.equals(req.user._id);
  if (!design || (design.status !== "published" && !isOwner)) {
    res.status(404);
    throw new Error("Design not found");
  }
  return design;
};

// @route GET /api/designs/:id/plan  (public): what the planner can offer for this design
const planOptions = asyncHandler(async (req, res) => {
  const design = await loadVisibleDesign(req, res);
  res.json({
    mixes: Object.entries(build.MIXES).map(([key, m]) => ({ key, ...m })),
    addOns: build.addOnsFor(design.category).map(({ key, label, cost }) => ({ key, label, cost })),
    components: build.COMPONENTS,
    rates: { machine: build.MACHINE_RATE, crew: build.CREW_RATE, finishing: build.ROOF_RATE },
    states: stateList(),
    defaults: build.defaultSelections(design),
  });
});

// @route POST /api/designs/:id/plan  (public): an itemised estimate and nearby providers
const makePlan = asyncHandler(async (req, res) => {
  const design = await loadVisibleDesign(req, res);
  const body = req.body || {};
  const result = build.estimate(design, body);
  const site = typeof body.state === "string" && STATES[body.state.toUpperCase()] ? body.state.toUpperCase() : null;

  const users = await User.find({ role: { $in: PROVIDER_ROLES } }).limit(200);
  const providers = users
    .map((u) => {
      const miles = site ? milesBetween(site, stateOf(u.location)) : null;
      return { ...u.toPublic(), miles };
    })
    .sort((a, b) => (a.miles ?? 1e9) - (b.miles ?? 1e9) || (a.company || a.name).localeCompare(b.company || b.name));

  const byRole = Object.fromEntries(PROVIDER_ROLES.map((r) => [r, providers.filter((p) => p.role === r).slice(0, 3)]));
  res.json({ ...result, site, siteName: site ? STATES[site][0] : null, providers: byRole });
});

// Recomputes a design's review count and average after a report changes
const refreshRating = async (designId) => {
  const [agg] = await BuildReport.aggregate([
    { $match: { design: new mongoose.Types.ObjectId(String(designId)) } },
    { $group: { _id: null, n: { $sum: 1 }, avg: { $avg: "$rating" } } },
  ]);
  await Design.updateOne({ _id: designId }, { reviewCount: agg ? agg.n : 0, ratingAvg: agg ? Math.round(agg.avg * 10) / 10 : 0 });
};

// @route GET /api/designs/:id/reports  (public)
const listReports = asyncHandler(async (req, res) => {
  const design = await loadVisibleDesign(req, res);
  const reports = await BuildReport.find({ design: design._id }).sort({ updatedAt: -1 }).limit(50).populate("author", AUTHOR_FIELDS);
  let canReport = false;
  if (req.user) canReport = Boolean(await Order.exists({ buyer: req.user._id, "items.design": design._id }));
  res.json({
    reports: reports.map((r) => {
      const o = r.toObject();
      // Hide emails and anything else not meant for the public
      o.author = o.author && { _id: o.author._id, name: o.author.name, company: o.author.company, location: o.author.location, pic: o.author.pic, role: o.author.role };
      return o;
    }),
    canReport,
    stages: STAGES,
  });
});

// @route POST /api/designs/:id/reports  (buyers only): create or update your report
const saveReport = asyncHandler(async (req, res) => {
  const design = await loadVisibleDesign(req, res);
  const bought = await Order.exists({ buyer: req.user._id, "items.design": design._id });
  if (!bought) {
    res.status(403);
    throw new Error("Only builders who bought this design can report on it");
  }
  const b = req.body || {};
  const rating = Math.round(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) {
    res.status(400);
    throw new Error("Rating must be from 1 to 5");
  }
  if (b.stage !== undefined && !STAGES.includes(b.stage)) {
    res.status(400);
    throw new Error(`Stage must be one of: ${STAGES.join(", ")}`);
  }
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const hours = Number(b.printHours);
  const update = {
    rating,
    stage: b.stage || "planning",
    location: text(b.location, 80),
    notes: text(b.notes, 2000),
    printHours: b.printHours === undefined || b.printHours === "" || !Number.isFinite(hours) || hours < 0 ? undefined : Math.min(hours, 2000),
  };
  const report = await BuildReport.findOneAndUpdate(
    { design: design._id, author: req.user._id },
    { $set: update },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await refreshRating(design._id);
  res.status(201).json(report);
});

// @route DELETE /api/designs/:id/reports/mine  (author)
const deleteReport = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid design id");
  }
  const { deletedCount } = await BuildReport.deleteOne({ design: req.params.id, author: req.user._id });
  if (!deletedCount) {
    res.status(404);
    throw new Error("You haven't reported on this design");
  }
  await refreshRating(req.params.id);
  res.json({ message: "Report deleted" });
});

module.exports = { planOptions, makePlan, listReports, saveReport, deleteReport, refreshRating };
