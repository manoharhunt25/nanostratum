const mongoose = require("mongoose");
const { rateDesign } = require("../lib/buildModel");

const CATEGORIES = ["residential", "commercial", "shelter", "adu", "infrastructure"];
const FILE_KINDS = ["gcode", "blueprint", "model"];
// Footprint and roof used for the 3D model; "auto" picks one from the category and size
const PLANS = ["auto", "rounded", "box", "long", "wave", "arc", "lshape", "courtyard", "corner", "twin", "round", "hex"];
const ROOFS = ["auto", "flat", "parapet", "shed", "gable", "vault", "dome", "canopy"];

// Files buyers receive after purchase. Stored outside the public folder and
// only served through the protected download route.
const fileSchema = mongoose.Schema({
  name: { type: String, required: true },
  kind: { type: String, enum: FILE_KINDS, required: true },
  storedAs: { type: String, required: true },
  size: { type: Number, default: 0 },
});

const designSchema = mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    summary: { type: String, trim: true, maxlength: 240, default: "" },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    architect: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    price: { type: Number, required: true, min: 0 },
    specs: {
      areaSqFt: { type: Number, min: 0, default: 0 },
      bedrooms: { type: Number, min: 0, default: 0 },
      bathrooms: { type: Number, min: 0, default: 0 },
      stories: { type: Number, min: 1, default: 1 },
      printTimeHours: { type: Number, min: 0, default: 0 },
      concreteCubicYards: { type: Number, min: 0, default: 0 },
    },
    form: {
      plan: { type: String, enum: PLANS, default: "auto" },
      roof: { type: String, enum: ROOFS, default: "auto" },
    },
    customizable: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],
    images: [{ type: String }],
    files: [fileSchema],
    status: { type: String, enum: ["published", "draft"], default: "published" },
    salesCount: { type: Number, default: 0 },
    // Kept in step with build reports, so lists can show ratings cheaply
    reviewCount: { type: Number, default: 0 },
    ratingAvg: { type: Number, default: 0 },
  },
  { timestamps: true }
);

designSchema.index({ title: "text", summary: "text", description: "text", tags: "text" });

// What anyone browsing may see: file names and kinds, but never where they are stored
designSchema.methods.toPublic = function () {
  const d = this.toObject();
  d.files = (d.files || []).map(({ _id, name, kind, size }) => ({ _id, name, kind, size }));
  d.rating = rateDesign(d);
  return d;
};

const Design = mongoose.model("Design", designSchema);

module.exports = Design;
module.exports.CATEGORIES = CATEGORIES;
module.exports.FILE_KINDS = FILE_KINDS;
module.exports.PLANS = PLANS;
module.exports.ROOFS = ROOFS;
