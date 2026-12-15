const express = require("express");
const { createOrder, myOrders, ownedDesignIds, mySales } = require("../controllers/orderControllers");
const { protect, requireRole } = require("../middleware/authMiddleWare");

const router = express.Router();

router.post("/", protect, createOrder);
router.get("/mine", protect, myOrders);
router.get("/owned", protect, ownedDesignIds);
router.get("/sales", protect, requireRole("architect"), mySales);

module.exports = router;
