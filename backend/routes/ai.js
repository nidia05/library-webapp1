const express = require("express");

const OpenAIImport = require("openai");
const OpenAI = OpenAIImport.OpenAI || OpenAIImport.default || OpenAIImport;

const User = require("../models/User");
const Book = require("../models/Book");

const router = express.Router();

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};

router.post("/chat", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) return res.status(400).json({ message: "Message is required." });

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ message: "OPENAI_API_KEY missing on server." });
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.6,
      messages: [
        {
          role: "system",
          content:
            "You are Nidia, a friendly librarian assistant inside a reading tracker app. Give concise, helpful answers and book recommendations. Keep it short unless the user asks for detail.",
        },
        { role: "user", content: message },
      ],
    });

    const answer = completion?.choices?.[0]?.message?.content?.trim() || "";
    res.json({ answer: answer || "Sorry, I couldn't answer that right now." });
  } catch (err) {
    const detail =
      err?.response?.data?.error?.message ||
      err?.error?.message ||
      err?.message ||
      "AI assistant failed to respond.";

    res.status(500).json({
      message: "AI assistant failed to respond.",
      ...(process.env.NODE_ENV !== "production" ? { detail } : {}),
    });
  }
});

router.post("/query", requireAdmin, async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || "").trim();
    if (!prompt) return res.status(400).json({ message: "Prompt is required" });

    const q = prompt.toLowerCase();

    const sendTable = (summary, columns, rows) => {
      res.json({ summary, table: { columns, rows } });
    };

    if (q.includes("owns the most books") || q.includes("most books owner") || q.includes("who has the most books")) {
      const agg = await Book.aggregate([
        { $group: { _id: "$user", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]);

      const users = await User.find({ _id: { $in: agg.map((a) => a._id) } })
        .select("name email")
        .lean();

      const map = new Map(users.map((u) => [String(u._id), u]));
      const rows = agg.map((a) => {
        const u = map.get(String(a._id));
        return [u?.name || "Unknown", u?.email || "-", a.count];
      });

      const top = rows[0];
      const summary = top ? `${top[0]} (${top[1]}) owns the most books: ${top[2]}` : "No books found.";
      return sendTable(summary, ["User", "Email", "Books"], rows);
    }

    if (q.includes("most popular book") || q.includes("popular book")) {
      const agg = await Book.aggregate([
        { $group: { _id: { title: "$title", author: "$author" }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]);

      const rows = agg.map((a) => [a._id.title, a._id.author || "Unknown", a.count]);
      const top = rows[0];
      const summary = top ? `Most popular: "${top[0]}" (${top[1]}) appears ${top[2]} time(s).` : "No books found.";

      return sendTable(summary, ["Title", "Author", "Copies"], rows);
    }

    if (q.includes("most expensive") || q.includes("five most expensive") || q.includes("top 5 expensive")) {
      const books = await Book.find().sort({ price: -1 }).limit(5).lean();
      const userIds = [...new Set(books.map((b) => String(b.user)))];
      const users = await User.find({ _id: { $in: userIds } }).select("name email").lean();
      const map = new Map(users.map((u) => [String(u._id), u]));

      const rows = books.map((b) => {
        const u = map.get(String(b.user));
        return [b.title, b.author || "Unknown", b.price || 0, u?.name || "Unknown", u?.email || "-"];
      });

      return sendTable("Top 5 most expensive books (across all users).", ["Title", "Author", "Price", "Owner", "Email"], rows);
    }

    if (q.includes("list books for user email")) {
      const match = prompt.match(/list books for user email\s+(.+)/i);
      const email = match?.[1]?.trim();
      if (!email) return res.status(400).json({ message: "Email required" });

      const u = await User.findOne({ email }).select("_id name email").lean();
      if (!u) return sendTable(`User not found for email: ${email}`, ["Title", "Author", "Genre", "Status"], []);

      const books = await Book.find({ user: u._id }).sort({ createdAt: -1 }).lean();
      const rows = books.map((b) => [b.title, b.author || "Unknown", b.genre || "General", b.status || "planned"]);

      return sendTable(`Books for ${u.name} (${u.email}).`, ["Title", "Author", "Genre", "Status"], rows);
    }

    return sendTable(
      "Supported queries",
      ["Examples"],
      [
        ["Who owns the most books?"],
        ["Which is the most popular book?"],
        ["Show the five most expensive books."],
        ["List books for user email test@gmail.com"],
      ]
    );
  } catch (err) {
    res.status(500).json({ message: "AI query failed" });
  }
});

module.exports = router;
