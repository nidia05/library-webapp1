const express = require("express");
const router = express.Router();
const User = require("../models/User");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return res.status(401).json({ message: "Missing Authorization" });
  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

const adminMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") return res.status(403).json({ message: "Admin access required" });
  next();
};

// Multer setup
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "avatars");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safe = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, safe);
  },
});
const upload = multer({ storage });

// GET /api/users (admin only, only normal users)
router.get("/", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const users = await User.find({ role: "user" }).select("name email role createdAt avatar").lean();
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/me
router.get("/me", authMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("name email role createdAt avatar").lean();
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id (admin can only view normal users)
router.get("/:id", authMiddleware, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (String(req.user.id) === String(id)) {
      // self
      const user = await User.findById(id).select("name email role createdAt avatar").lean();
      if (!user) return res.status(404).json({ message: "User not found" });
      return res.json(user);
    }
    // admin can only view normal users
    if (req.user.role === "admin") {
      const user = await User.findOne({ _id: id, role: "user" }).select("name email role createdAt avatar").lean();
      if (!user) return res.status(404).json({ message: "User not found or not a normal user" });
      return res.json(user);
    }
    return res.status(403).json({ message: "Access denied" });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/me
router.put("/me", authMiddleware, async (req, res, next) => {
  try {
    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    const allowed = ["name", "email", "password"];
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) u[k] = req.body[k];
    });
    await u.save();
    res.json({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar });
  } catch (err) {
    next(err);
  }
});

// POST /api/users/me/avatar
router.post("/me/avatar", authMiddleware, upload.single("avatar"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    const publicPath = `/api/uploads/avatars/${req.file.filename}`;
    u.avatar = publicPath;
    await u.save();
    res.json({ avatar: u.avatar });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
