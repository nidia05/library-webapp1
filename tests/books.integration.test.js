const request = require("supertest");
const app = require("../server"); // Adjust if your express app export is different
const mongoose = require("mongoose");
const User = require("../models/User");
const Book = require("../models/Book");

let token;
let userId;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  await User.deleteMany({});
  await Book.deleteMany({});
  // Register a user and get token
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test User", email: "testuser@example.com", password: "testpass" });
  token = res.body.token;
  userId = res.body.user.id;
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe("Books API integration", () => {
  it("should add a book", async () => {
    const res = await request(app)
      .post("/api/books")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Integration Book", totalPages: 123 });
    expect(res.statusCode).toBe(201);
    expect(res.body.title).toBe("Integration Book");
    expect(res.body.totalPages).toBe(123);
  });

  it("should get my books", async () => {
    const res = await request(app)
      .get("/api/books/my")
      .set("Authorization", `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].title).toBe("Integration Book");
  });

  it("should update progress and move to completed if 100%", async () => {
    const books = await Book.find({ user: userId });
    const bookId = books[0]._id;
    const res = await request(app)
      .put(`/api/books/${bookId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ readingProgress: 100, status: "completed" });
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("completed");
    expect(res.body.readingProgress).toBe(100);
  });

  it("should delete a book", async () => {
    const books = await Book.find({ user: userId });
    const bookId = books[0]._id;
    const res = await request(app)
      .delete(`/api/books/${bookId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
