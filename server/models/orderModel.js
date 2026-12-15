const mongoose = require("mongoose");

// Share of each sale paid to the design's architect as a royalty
const ROYALTY_RATE = 0.7;

const orderItemSchema = mongoose.Schema({
  design: { type: mongoose.Schema.Types.ObjectId, ref: "Design", required: true },
  title: { type: String, required: true },
  architect: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  price: { type: Number, required: true },
  royalty: { type: Number, required: true },
  customization: { type: String, trim: true, maxlength: 1000, default: "" },
});

const orderSchema = mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    total: { type: Number, required: true },
    // Demo marketplace: no real payment is taken
    payment: {
      method: { type: String, default: "demo" },
      status: { type: String, enum: ["paid"], default: "paid" },
    },
    status: { type: String, enum: ["completed"], default: "completed" },
  },
  { timestamps: true }
);

const Order = mongoose.model("Order", orderSchema);

module.exports = Order;
module.exports.ROYALTY_RATE = ROYALTY_RATE;
