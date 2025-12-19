const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Book = require("../models/Book");

// GET /api/admin/stats (only normal users)
router.get("/stats", async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments({ role: "user" });
    const userIds = await User.find({ role: "user" }).distinct("_id");
    const totalBooks = await Book.countDocuments({ user: { $in: userIds } });
    const booksByStatus = await Book.aggregate([
      { $match: { user: { $in: userIds } } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);
    res.json({ totalUsers, totalBooks, booksByStatus });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/users/:id/role (only normal users can be promoted/demoted)
router.put("/users/:id/role", async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role: "user" });
    if (!user) return res.status(404).json({ message: "User not found or not a normal user" });
    if (!["user", "admin"].includes(req.body.role)) return res.status(400).json({ message: "Invalid role" });
    user.role = req.body.role;
    await user.save();
    res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id (only normal users can be deleted)
router.delete("/users/:id", async (req, res, next) => {
  try {
    const u = await User.findOneAndDelete({ _id: req.params.id, role: "user" });
    if (!u) return res.status(404).json({ message: "User not found or not a normal user" });
    await Book.deleteMany({ user: u._id });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
