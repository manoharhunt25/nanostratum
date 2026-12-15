const express = require("express");
const {
  listDesigns,
  myDesigns,
  getDesign,
  createDesign,
  updateDesign,
  deleteDesign,
  downloadFile,
} = require("../controllers/designControllers");
const { protect, optionalAuth, requireRole } = require("../middleware/authMiddleWare");
const { handleDesignUpload } = require("../middleware/upload");
const { planOptions, makePlan, listReports, saveReport, deleteReport } = require("../controllers/buildControllers");

const router = express.Router();

router.get("/", listDesigns);
router.get("/mine", protect, requireRole("architect"), myDesigns);
router.post("/", protect, requireRole("architect"), handleDesignUpload, createDesign);
router.get("/:id", optionalAuth, getDesign);
router.put("/:id", protect, requireRole("architect"), handleDesignUpload, updateDesign);
router.delete("/:id", protect, requireRole("architect"), deleteDesign);
router.get("/:id/files/:fileId", protect, downloadFile);
router.route("/:id/plan").get(optionalAuth, planOptions).post(optionalAuth, makePlan);
router.route("/:id/reports").get(optionalAuth, listReports).post(protect, saveReport);
router.delete("/:id/reports/mine", protect, deleteReport);

module.exports = router;
