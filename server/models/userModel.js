const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Marketplace participants (see README: who uses the platform)
const ROLES = ["customer", "architect", "contractor", "supplier", "dealer"];
const PROVIDER_ROLES = ["contractor", "supplier", "dealer"];

const userSchema = mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "customer" },
    company: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    bio: { type: String, trim: true, default: "", maxlength: 1000 },
    pic: { type: String, default: "" },
    isAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Hash the password only when it was set or changed
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// The fields anyone may see about a user
userSchema.methods.toPublic = function () {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    company: this.company,
    location: this.location,
    bio: this.bio,
    pic: this.pic,
  };
};

const User = mongoose.model("User", userSchema);

module.exports = User;
module.exports.ROLES = ROLES;
module.exports.PROVIDER_ROLES = PROVIDER_ROLES;
