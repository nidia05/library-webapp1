const mongoose = require("mongoose");

const BookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    author: { type: String, default: "Unknown", trim: true },
    genre: { type: String, default: "General", trim: true },
    status: { type: String, enum: ["planned", "reading", "completed"], default: "planned" },
    price: { type: Number, default: 0 },
    readingProgress: { type: Number, min: 0, max: 100, default: 0 },
    rating: { type: Number, min: 0, max: 5, default: null },
    totalPages: { type: Number, min: 1, default: 300 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    thumbnail: { type: String, trim: true }, // stored cover URL from Google Books
  },
  { timestamps: true }
);

BookSchema.index({ user: 1 });

module.exports = mongoose.model("Book", BookSchema);
