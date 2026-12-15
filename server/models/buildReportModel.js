const mongoose = require("mongoose");

const STAGES = ["planning", "printing", "finishing", "complete"];

// A buyer's account of building a design: where, how far along, how it went.
// One report per builder per design; posting again updates it.
const buildReportSchema = mongoose.Schema(
  {
    design: { type: mongoose.Schema.Types.ObjectId, ref: "Design", required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    location: { type: String, trim: true, maxlength: 80, default: "" },
    stage: { type: String, enum: STAGES, default: "planning" },
    rating: { type: Number, min: 1, max: 5, required: true },
    printHours: { type: Number, min: 0, max: 2000 },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
  },
  { timestamps: true }
);

buildReportSchema.index({ design: 1, author: 1 }, { unique: true });

const BuildReport = mongoose.model("BuildReport", buildReportSchema);

module.exports = BuildReport;
module.exports.STAGES = STAGES;
