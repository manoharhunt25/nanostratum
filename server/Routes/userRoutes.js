const express = require("express");
const {
  registerUser,
  authUser,
  getMe,
  updateMe,
  allUsers,
  listProviders,
} = require("../controllers/userControllers");
const { protect } = require("../middleware/authMiddleWare");

const router = express.Router();

router.route("/").post(registerUser).get(protect, allUsers);
router.post("/login", authUser);
router.get("/providers", listProviders);
router.route("/me").get(protect, getMe).put(protect, updateMe);

module.exports = router;
