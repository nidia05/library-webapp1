const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Book = require("../models/Book");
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

// helpers
const sanitizeCoverUrl = (url) => {
  if (!url) return "";
  return String(url).replace(/^http:/, "https:");
};

// GET /api/books/my
router.get("/my", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/my/top
router.get("/my/top", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: req.user.id, rating: { $ne: null } })
      .sort({ rating: -1, updatedAt: -1 })
      .limit(4)
      .lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/my/read
router.get("/my/read", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: req.user.id, status: "completed" }).sort({ updatedAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/my/current
router.get("/my/current", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: req.user.id, status: "reading" }).sort({ updatedAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/discover
router.get("/discover", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: { $ne: req.user.id } }).sort({ createdAt: -1 }).limit(100).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/user/:id (admin only)
router.get("/user/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const uid = req.params.id;
    if (!mongoose.isValidObjectId(uid)) return res.status(400).json({ message: "Invalid user id" });
    const books = await Book.find({ user: uid }).sort({ createdAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// POST /api/books
router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const title = (req.body.title || "").trim();
    if (!title) return res.status(400).json({ message: "Title required" });

    const coverCandidate = req.body.thumbnail || req.body.coverUrl || "";
    const cover = sanitizeCoverUrl(coverCandidate);

    const payload = {
      title,
      author: req.body.author || "Unknown",
      genre: req.body.genre || "General",
      status: req.body.status || "planned",
      price: req.body.price || 0,
      readingProgress: req.body.readingProgress ?? 0,
      rating: req.body.rating ?? null,
      totalPages: req.body.totalPages || 300,
      user: req.user.id,

      // ✅ store both
      thumbnail: cover,
      coverUrl: cover,
      description: req.body.description || "",
    };

    const book = new Book(payload);
    await book.save();
    res.status(201).json(book);
  } catch (err) {
    next(err);
  }
});

// GET /api/books/:id
router.get("/:id", authMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const book = await Book.findById(req.params.id).lean();
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (req.user.role !== "admin" && String(book.user) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// PUT /api/books/:id
router.put("/:id", authMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (req.user.role !== "admin" && String(book.user) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    const allowed = [
      "title",
      "author",
      "genre",
      "status",
      "price",
      "readingProgress",
      "rating",
      "totalPages",
      "description",
      "thumbnail",
      "coverUrl",
    ];

    allowed.forEach((k) => {
      if (req.body[k] !== undefined) book[k] = req.body[k];
    });

    // normalize cover if provided
    if (req.body.thumbnail !== undefined || req.body.coverUrl !== undefined) {
      const coverCandidate = req.body.thumbnail || req.body.coverUrl || "";
      const cover = sanitizeCoverUrl(coverCandidate);
      book.thumbnail = cover;
      book.coverUrl = cover;
    }

    await book.save();
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/books/:id
router.delete("/:id", authMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (req.user.role !== "admin" && String(book.user) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    await book.deleteOne();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
