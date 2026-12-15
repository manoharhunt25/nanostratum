const asyncHandler = require("express-async-handler");
const generateToken = require("../config/generateToken");
const User = require("../models/userModel");
const { ROLES, PROVIDER_ROLES } = require("../models/userModel");

// Only accept plain strings, so request bodies can't smuggle MongoDB query
// operators (for example {"$ne": null}) into database lookups.
const isText = (v) => typeof v === "string" && v.trim() !== "";
const optText = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

// Escape user input before using it inside a regular expression.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const withToken = (user) => ({ ...user.toPublic(), token: generateToken(user._id) });

// @route POST /api/user  (public)
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!isText(name) || !isText(email) || !isText(password)) {
    res.status(400);
    throw new Error("Please enter all the fields");
  }
  if (password.length < 8) {
    res.status(400);
    throw new Error("Password must be at least 8 characters");
  }
  const role = req.body.role === undefined ? "customer" : req.body.role;
  if (!ROLES.includes(role)) {
    res.status(400);
    throw new Error("Invalid role");
  }

  if (await User.exists({ email: email.trim().toLowerCase() })) {
    res.status(400);
    throw new Error("User already exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    company: optText(req.body.company, 120) || "",
    location: optText(req.body.location, 120) || "",
  });
  res.status(201).json(withToken(user));
});

// @route POST /api/user/login  (public)
const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!isText(email) || !isText(password)) {
    res.status(400);
    throw new Error("Email and password are required");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (user && (await user.matchPassword(password))) {
    res.json(withToken(user));
  } else {
    res.status(401);
    throw new Error("Invalid credentials");
  }
});

// @route GET /api/user/me  (protected)
const getMe = asyncHandler(async (req, res) => {
  res.json(req.user.toPublic());
});

// @route PUT /api/user/me  (protected): profile fields only; role and email stay fixed
const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const name = optText(req.body.name, 80);
  if (name !== undefined) {
    if (!name) {
      res.status(400);
      throw new Error("Name can't be empty");
    }
    user.name = name;
  }
  for (const [field, max] of [["company", 120], ["location", 120], ["bio", 1000]]) {
    const v = optText(req.body[field], max);
    if (v !== undefined) user[field] = v;
  }
  await user.save();
  res.json(user.toPublic());
});

// @route GET /api/user?search=  (protected): people search for messaging
const allUsers = asyncHandler(async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const filter = { _id: { $ne: req.user._id } };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ name: rx }, { company: rx }];
  }
  const users = await User.find(filter).limit(50);
  res.send(users.map((u) => u.toPublic()));
});

// @route GET /api/user/providers?role=&search=  (public): contractor, supplier and dealer directory
const listProviders = asyncHandler(async (req, res) => {
  const role = typeof req.query.role === "string" ? req.query.role : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const filter = { role: PROVIDER_ROLES.includes(role) ? role : { $in: PROVIDER_ROLES } };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ name: rx }, { company: rx }, { location: rx }, { bio: rx }];
  }
  const users = await User.find(filter).sort({ company: 1, name: 1 }).limit(100);
  res.json(users.map((u) => u.toPublic()));
});

module.exports = { registerUser, authUser, getMe, updateMe, allUsers, listProviders };
