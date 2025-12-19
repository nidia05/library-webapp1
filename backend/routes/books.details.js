const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Book = require("../models/Book"); // adjust path if needed

// GET /api/books/:id
router.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const book = await Book.findById(req.params.id).lean();
    if (!book) return res.status(404).json({ message: "Book not found" });
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// PUT /api/books/:id
// Accepts partial updates for allowed fields only
router.put("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const allowed = ["title", "author", "genre", "status", "price"];
    const updates = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    });
    const updated = await Book.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ message: "Book not found" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/books/:id
router.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const doc = await Book.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: "Book not found" });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
