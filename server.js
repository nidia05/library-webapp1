require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const multer = require("multer");

const User = require("./backend/models/User");
const Book = require("./backend/models/Book");

const app = express();

// =====================
// Middleware
// =====================
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

// =====================
// Seed Admin User
// =====================
const seedAdminUser = async () => {
  try {
    const adminExists = await User.findOne({ role: "admin" });
    if (!adminExists) {
      const adminEmail = process.env.ADMIN_EMAIL || "admin@library.local";
      const adminPassword = process.env.ADMIN_PASSWORD || "AdminPassword123";
      const admin = new User({
        name: "Admin",
        email: adminEmail,
        password: adminPassword,
        role: "admin",
      });
      await admin.save();
      console.log(`✓ Default admin created: ${adminEmail} / ${adminPassword}`);
    } else {
      console.log("✓ Admin user already exists");
    }
  } catch (err) {
    console.error("Error seeding admin:", err.message);
  }
};

// =====================
// Database Connection
// =====================
const MONGO = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/library";

mongoose
  .connect(MONGO)
  .then(async () => {
    console.log("✓ MongoDB connected");
    await seedAdminUser();
  })
  .catch((err) => {
    console.error("✗ MongoDB connection failed:", err.message);
    console.error(
      "Server will continue running, but DB-backed endpoints will fail until MongoDB is reachable."
    );
  });

// =====================
// Auth Middleware
// =====================
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing Authorization" });
  }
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
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};

// =====================
// Static Files & Upload
// =====================
const UPLOAD_DIR = path.join(__dirname, "uploads", "avatars");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use("/api/uploads/avatars", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safe = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, safe);
  },
});
const upload = multer({ storage });

// =====================
// Routes: Auth
// =====================
app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ message: "Email already registered" });

    const user = new User({ name, email, password, role: "user" });
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/auth/ping", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// =====================
// Routes: Users
// =====================
app.get("/api/users", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const users = await User.find().select("name email role createdAt avatar _id").lean();
    res.json(users);
  } catch (err) {
    next(err);
  }
});

app.get("/api/users/me", authMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("name email role createdAt avatar").lean();
    res.json(user);
  } catch (err) {
    next(err);
  }
});

app.put("/api/users/me", authMiddleware, async (req, res, next) => {
  try {
    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    ["name", "email", "password"].forEach((k) => {
      if (req.body[k] !== undefined) u[k] = req.body[k];
    });
    await u.save();
    res.json({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar });
  } catch (err) {
    next(err);
  }
});

app.post("/api/users/me/avatar", authMiddleware, upload.single("avatar"), async (req, res, next) => {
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

// =====================
// Routes: Books
// =====================
app.get("/api/books/my", authMiddleware, async (req, res, next) => {
  try {
    const books = await Book.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

app.get("/api/books/user/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const books = await Book.find({ user: req.params.id }).sort({ createdAt: -1 }).lean();
    res.json(books);
  } catch (err) {
    next(err);
  }
});

app.post("/api/books", authMiddleware, async (req, res, next) => {
  try {
    const payload = {
      title: req.body.title,
      author: req.body.author || "Unknown",
      genre: req.body.genre || "General",
      status: req.body.status || "planned",
      price: req.body.price || 0,
      readingProgress: req.body.readingProgress ?? 0,
      rating: req.body.rating ?? null,
      totalPages: req.body.totalPages || 300,
      // IMPORTANT for covers: keep this if you add coverUrl to Book model
      coverUrl: req.body.coverUrl || "",
      user: req.user.id,
    };
    if (!payload.title) return res.status(400).json({ message: "Title required" });
    const book = new Book(payload);
    await book.save();
    res.status(201).json(book);
  } catch (err) {
    next(err);
  }
});

app.get("/api/books/:id", authMiddleware, async (req, res, next) => {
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

app.put("/api/books/:id", authMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });

    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (req.user.role !== "admin" && String(book.user) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    ["title", "author", "genre", "status", "price", "readingProgress", "rating", "totalPages", "coverUrl"].forEach((k) => {
      if (req.body[k] !== undefined) book[k] = req.body[k];
    });

    await book.save();
    res.json(book);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/books/:id", authMiddleware, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid book id" });

    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (req.user.role !== "admin" && String(book.user) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    await Book.deleteOne({ _id: req.params.id });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// =====================
// Routes: Admin
// =====================
app.get("/api/admin/stats", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalBooks = await Book.countDocuments();
    const booksByStatus = await Book.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    res.json({ totalUsers, totalBooks, booksByStatus });
  } catch (err) {
    next(err);
  }
});

app.put("/api/admin/users/:id/role", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (!["user", "admin"].includes(req.body.role)) return res.status(400).json({ message: "Invalid role" });
    user.role = req.body.role;
    await user.save();
    res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/admin/users/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const multer = require("multer");

const User = require("./backend/models/User");
const Book = require("./backend/models/Book");

const app = express();

// =====================
// Middleware
// =====================
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

// =====================
// Seed Admin User
// =====================
const seedAdminUser = async () => {
  try {
    const adminExists = await User.findOne({ role: "admin" });
    if (!adminExists) {
      const adminEmail = process.env.ADMIN_EMAIL || "admin@library.local";
      const adminPassword = process.env.ADMIN_PASSWORD || "AdminPassword123";
      const admin = new User({
        name: "Admin",
        email: adminEmail,
        password: adminPassword,
        role: "admin",
      });
      await admin.save();
      console.log(`✓ Default admin created: ${adminEmail} / ${adminPassword}`);
    } else {
      console.log("✓ Admin user already exists");
    }
  } catch (err) {
    console.error("Error seeding admin:", err.message);
  }
};


const MONGO = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/library";

mongoose
  .connect(MONGO)
  .then(async () => {
    console.log("✓ MongoDB connected");
    await seedAdminUser();
  })
  .catch((err) => {
    console.error("✗ MongoDB connection failed:", err.message);
    console.error(
      "Server will continue running, but DB-backed endpoints will fail until MongoDB is reachable."
    );
  });


const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing Authorization" });
  }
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
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};

const UPLOAD_DIR = path.join(__dirname, "uploads", "avatars");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use("/api/uploads/avatars", express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safe = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, safe);
  },
});
const upload = multer({ storage });

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ message: "Email already registered" });

    const user = new User({ name, email, password, role: "user" });
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/auth/ping", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});


app.get("/api/users", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const users = await User.find().select("name email role createdAt avatar _id").lean();
    res.json(users);
  } catch (err) {
    next(err);
  }
});

app.get("/api/users/me", authMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("name email role createdAt avatar").lean();
    res.json(user);
  } catch (err) {
    next(err);
  }
});

app.put("/api/users/me", authMiddleware, async (req, res, next) => {
  try {
    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).json({ message: "User not found" });

    ["name", "email", "password", "avatar"].forEach((k) => {
      if (req.body[k] !== undefined) u[k] = req.body[k];
    });

    await u.save();
    res.json({ id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar });
  } catch (err) {
    next(err);
  }
});

app.post("/api/users/me/avatar", authMiddleware, upload.single("avatar"), async (req, res, next) => {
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


app.use("/api/books", require("./backend/routes/books"));

app.get("/api/admin/stats", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalBooks = await Book.countDocuments();
    const booksByStatus = await Book.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    res.json({ totalUsers, totalBooks, booksByStatus });
  } catch (err) {
    next(err);
  }
});

app.put("/api/admin/users/:id/role", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (!["user", "admin"].includes(req.body.role)) return res.status(400).json({ message: "Invalid role" });
    user.role = req.body.role;
    await user.save();
    res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/admin/users/:id", authMiddleware, adminMiddleware, async (req, res, next) => {
  try {
    const u = await User.findByIdAndDelete(req.params.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    await Book.deleteMany({ user: u._id });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

app.use("/api/ai", authMiddleware, require("./backend/routes/ai"));

// =====================
// Health Check
// =====================
app.get("/api", (req, res) => res.json({ ok: true, msg: "API root" }));

// =====================
// Error Handler
// =====================
app.use((err, req, res, next) => {
  console.error("Error:", err && err.stack ? err.stack : err);
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || "Internal Server Error",
    ...(process.env.NODE_ENV !== "production" ? { error: err.message } : {}),
  });
});

// =====================
// Start Server
// =====================
const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
    console.log(`✓ API base: http://localhost:${PORT}/api`);
  });
}

module.exports = app;

    const u = await User.findByIdAndDelete(req.params.id);
    if (!u) return res.status(404).json({ message: "User not found" });
    await Book.deleteMany({ user: u._id });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});


app.use("/api/ai", require("./backend/routes/ai"));

// =====================
// Health Check
// =====================
app.get("/api", (req, res) => res.json({ ok: true, msg: "API root" }));

// =====================
// Error Handler
// =====================
app.use((err, req, res, next) => {
  console.error("Error:", err && err.stack ? err.stack : err);
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || "Internal Server Error",
    ...(process.env.NODE_ENV !== "production" ? { error: err.message } : {}),
  });
});

// =====================
// Start Server
// =====================
const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
    console.log(`✓ API base: http://localhost:${PORT}/api`);
  });
}

module.exports = app;
