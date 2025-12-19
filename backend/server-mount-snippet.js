// ...existing server setup (express, bodyParser, mongoose, auth middleware etc.)...

const usersRouter = require("./routes/users");
const booksDetailsRouter = require("./routes/books.details");

// mount routers (adjust order if you already have /api/books collection routes)
app.use("/api/users", usersRouter);
app.use("/api/books", booksDetailsRouter);

// add a lightweight ping (non-auth) endpoint so frontend health checks succeed
app.get("/api/auth/ping", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// ensure JSON error handler (place after all routes)
app.use((err, req, res, next) => {
  console.error(err && err.stack ? err.stack : err);
  const status = err.status || 500;
  // send JSON error (avoid leaking stack in production)
  res.status(status).json({
    message: err.message || "Internal Server Error",
    // include error details in development only:
    ...(process.env.NODE_ENV !== "production" ? { error: err } : {}),
  });
});

// ...existing server listen code...
