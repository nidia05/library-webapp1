import { useEffect, useState } from "react";
import api from "../services/api";
import Modal from "../components/Modal";
import BookDetail from "./BookDetail";
import AddEditBook from "./AddEditBook";

export default function Books() {
  const [books, setBooks] = useState([]);
  const [error, setError] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeBookId, setActiveBookId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [tab, setTab] = useState("reading"); // "reading", "completed", "planned", "progress"
  const [progressSessions, setProgressSessions] = useState([]); // [{bookId, pagesRead, date}]

  // Tab counts
  const readingCount = books.filter(b => b.status === "reading").length;
  const completedCount = books.filter(b => b.status === "completed").length;
  const plannedCount = books.filter(b => b.status === "planned").length;

  // Average rating
  const ratedBooks = books.filter(b => b.rating);
  const avgRating = ratedBooks.length
    ? (ratedBooks.reduce((sum, b) => sum + b.rating, 0) / ratedBooks.length).toFixed(2)
    : null;

  const loadBooks = async () => {
    setLoading(true);
    setError(null);
    setErrorDetails(null);
    try {
      const res = await api.get("/books/my");
      setBooks(res.data);
    } catch (err) {
      console.error("loadBooks error:", err);
      const status = err?.response?.status;
      const data = err?.response?.data;
      setError(
        status ? `Request failed (status ${status}).` : err?.message || "Failed to load books."
      );
      if (data) setErrorDetails({ status, data });
      setBooks([]);
    } finally {
      setLoading(false);
    }
  };

  const removeBook = async (id) => {
    setLoading(true);
    setError(null);
    setErrorDetails(null);
    try {
      await api.delete(`/books/${id}`);
      await loadBooks();
    } catch (err) {
      console.error("removeBook error:", err);
      const status = err?.response?.status;
      const data = err?.response?.data;
      setError(status ? `Request failed (status ${status}).` : err?.message || "Failed to remove book.");
      if (data) setErrorDetails({ status, data });
    } finally {
      setLoading(false);
    }
  };

  // ping backend: treat 404 as "endpoint not implemented" (warning) and fallback to /books/my for health
  const checkServer = async () => {
    setError(null);
    setErrorDetails(null);
    setWarning(null);
    try {
      const res = await api.get("/auth/ping");
      // ping exists — show any returned data in details (non-error)
      if (res?.data) setErrorDetails({ status: res.status, data: res.data });
    } catch (err) {
      console.error("checkServer error:", err);
      const status = err?.response?.status;
      const data = err?.response?.data;
      // If ping endpoint is not implemented (404), warn but don't block the app.
      if (status === 404) {
        setWarning("Backend does not expose /auth/ping (404). Using /books/my to verify connectivity.");
        if (data) setErrorDetails({ status, data });
        // try a fallback check using /books/my (non-fatal)
        try {
          const res2 = await api.get("/books/my");
          if (res2?.data) setErrorDetails({ status: res2.status, data: res2.data });
        } catch (err2) {
          console.error("fallback /books/my error:", err2);
          const s2 = err2?.response?.status;
          const d2 = err2?.response?.data;
          setError(s2 ? `Fallback /books/my failed (status ${s2}).` : err2?.message || "Fallback check failed.");
          if (d2) setErrorDetails({ status: s2, data: d2 });
        }
      } else {
        // other errors are treated as real errors
        setError(status ? `Cannot reach backend at /api/auth/ping (status ${status}).` : err?.message || "Cannot reach backend at /api/auth/ping.");
        if (data) setErrorDetails({ status, data });
      }
    }
  };

  const openBook = (id) => {
    setActiveBookId(id);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setActiveBookId(null);
  };

  const openAdd = () => setAddOpen(true);
  const closeAdd = () => setAddOpen(false);

  const onBookSaved = (updated) => {
    // update list item
    setBooks((prev) => prev.map(b => (b._id === updated._id ? updated : b)));
  };

  const onBookDeleted = (id) => {
    setBooks((prev) => prev.filter(b => b._id !== id));
  };

  // Prevent duplicate books (by title, case-insensitive)
  const onAddSaved = (newBook) => {
    setBooks(prev => [newBook, ...prev]);
  };

  // Check if a book with the same title exists (case-insensitive)
  const bookExists = (title) => {
    return books.some(
      (b) => b.title.trim().toLowerCase() === title.trim().toLowerCase()
    );
  };

  // Pass the current tab as the default status to AddEditBook
  const handleAddBook = async (payload) => {
    setError(null);
    if (bookExists(payload.title)) {
      setError("You already have this book in your library.");
      return false;
    }
    try {
      const res = await api.post("/books", { ...payload, status: tab });
      onAddSaved(res.data);
      closeAdd();
      return true;
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        err?.message ||
        "Failed to add book"
      );
      return false;
    }
  };

  useEffect(() => {
    checkServer().then(() => {
      loadBooks();
    });
  }, []);

  const sanitizeCoverUrl = (url) => url ? url.replace(/^http:/, "https:") : null;
  const selectCover = (b) => sanitizeCoverUrl(b.thumbnail || b.coverUrl);

  // Normalize book data for display
  const normalizedBooks = books.map(b => ({
    ...b,
    coverUrl: selectCover(b) || "/default-cover.png",
    author: b.author || "Unknown author",
    genre: b.genre || "N/A",
    totalPages: b.totalPages || 300,
    description: b.description || "",
  }));

  // Move book from planned to reading
  const moveToReading = async (book) => {
    try {
      await api.put(`/books/${book._id}`, { status: "reading", readingProgress: 0 });
      loadBooks();
    } catch (err) {
      setError("Failed to move book to Currently Reading.");
    }
  };

  // Filter books by tab/status
  const filteredBooks = normalizedBooks.filter(b => {
    if (tab === "reading") return b.status === "reading";
    if (tab === "completed") return b.status === "completed";
    if (tab === "planned") return b.status === "planned";
    return true;
  });

  // For progress tab: log reading session
  const [sessionBookId, setSessionBookId] = useState("");
  const [sessionPages, setSessionPages] = useState("");
  const [sessionMsg, setSessionMsg] = useState("");

  // Progress tab: log session
  const handleLogSession = async (e) => {
    e.preventDefault();
    setSessionMsg("");
    if (!sessionBookId || !sessionPages || isNaN(Number(sessionPages))) {
      setSessionMsg("Select a book and enter pages read.");
      return;
    }
    const book = books.find(b => b._id === sessionBookId);
    if (!book) {
      setSessionMsg("Book not found.");
      return;
    }
    const totalPages = book.totalPages || 300;
    const prevPages = Math.round((book.readingProgress / 100) * totalPages);
    const pagesRead = Number(sessionPages);
    let newPages = prevPages + pagesRead;
    if (newPages > totalPages) newPages = totalPages;
    let newProgress = Math.round((newPages / totalPages) * 100);
    let newStatus = book.status;
    if (newProgress >= 100) {
      newProgress = 100;
      newStatus = "completed";
    }
    try {
      await api.put(`/books/${book._id}`, { readingProgress: newProgress, status: newStatus });
      setSessionMsg(`Logged ${pagesRead} pages. Progress updated.`);
      setSessionBookId("");
      setSessionPages("");
      loadBooks();
    } catch (err) {
      setSessionMsg("Failed to log session.");
    }
  };

  // Update progress: if reaches 100%, move to "completed"
  const handleProgressChange = async (book, pagesRead) => {
    let progress = Math.round((pagesRead / (book.totalPages || 300)) * 100);
    let status = book.status;
    if (progress >= 100) {
      status = "completed";
      progress = 100;
    }
    try {
      await api.put(`/books/${book._id}`, { readingProgress: progress, status });
      loadBooks();
    } catch (err) {
      setError("Failed to update progress.");
    }
  };

  return (
    <div className="card" style={{ fontSize: 19, padding: 32, maxWidth: 980, margin: "0 auto" }}>
      <h2 style={{ margin: 0, fontSize: 32 }}>My Books</h2>
      <div className="hint" style={{ fontSize: 18 }}>
        Organize your books by reading status, add new ones, and track your progress.
        {avgRating && (
          <span style={{ marginLeft: 18, color: "var(--accent-2)" }}>
            Avg. rating: <strong>{avgRating} ★</strong>
          </span>
        )}
      </div>
      <div style={{ marginTop: 24, marginBottom: 16, display: "flex", gap: 18 }}>
        <button className={"btn" + (tab === "reading" ? "" : " secondary")} style={{ fontSize: 20, padding: "14px 24px" }} onClick={() => setTab("reading")}>
          Currently Reading <span className="kv" style={{ marginLeft: 4 }}>{readingCount}</span>
        </button>
        <button className={"btn" + (tab === "completed" ? "" : " secondary")} style={{ fontSize: 20, padding: "14px 24px" }} onClick={() => setTab("completed")}>
          Read <span className="kv" style={{ marginLeft: 4 }}>{completedCount}</span>
        </button>
        <button className={"btn" + (tab === "planned" ? "" : " secondary")} style={{ fontSize: 20, padding: "14px 24px" }} onClick={() => setTab("planned")}>
          Future Reads <span className="kv" style={{ marginLeft: 4 }}>{plannedCount}</span>
        </button>
        <button className={"btn" + (tab === "progress" ? "" : " secondary")} style={{ fontSize: 20, padding: "14px 24px" }} onClick={() => setTab("progress")}>
          Progress
        </button>
        {["reading", "completed", "planned"].includes(tab) && (
          <button className="btn accent" style={{ marginLeft: "auto", fontSize: 20, padding: "14px 24px" }} onClick={openAdd}>
            <span style={{ fontSize: 22, marginRight: 4 }}>＋</span> Add Book
          </button>
        )}
      </div>

      {error && <div style={{ color: "var(--danger)", marginTop: 12 }}>{error}</div>}
      {warning && <div style={{ color: "var(--accent-2)", marginTop: 12 }}>{warning}</div>}
      {errorDetails && (
        <details style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>
          <summary style={{ cursor: "pointer" }}>Show server response</summary>
          <pre style={{ marginTop: 8 }}>{JSON.stringify(errorDetails, null, 2)}</pre>
        </details>
      )}

      {tab !== "progress" && (
        <div className="discovery-grid">
          {filteredBooks.map(b => (
            <div key={b._id} className="book-card">
              <img src={b.coverUrl} alt={b.title} />
              <h4>{b.title}</h4>
              <p>{b.author}</p>
              <p>Genre: {b.genre}</p>
              <p>Pages: {b.totalPages}</p>
              {tab === "reading" && (
                <>
                  <div style={{ width: "100%", height: 14, background: "#1a2b1a", borderRadius: 6, margin: "12px 0 8px 0" }}>
                    <div style={{
                      width: `${b.readingProgress || 0}%`,
                      height: "100%",
                      background: "linear-gradient(90deg, #7bd389, #4f9ef7)",
                      borderRadius: 6,
                      transition: "width 0.3s"
                    }} />
                  </div>
                  <div className="kv" style={{ fontSize: 16 }}>
                    Progress: {b.readingProgress}% ({Math.round((b.readingProgress / 100) * b.totalPages)}/{b.totalPages} pages)
                  </div>
                </>
              )}
              {tab === "planned" && (
                <button
                  className="btn accent"
                  style={{ fontSize: 16, marginTop: 10 }}
                  onClick={() => moveToReading(b)}
                >
                  Start Reading
                </button>
              )}
              {tab === "completed" && (
                <div className="kv" style={{ fontSize: 18 }}>
                  Rating: {b.rating ? <span style={{ color: "gold", fontWeight: 700 }}>{b.rating} ★</span> : (
                    <span style={{ color: "var(--muted)" }}>
                      <span style={{ marginRight: 8 }}>Not rated</span>
                      {[1,2,3,4,5].map(i => (
                        <span
                          key={i}
                          className={"star" + ((b.rating || 0) >= i ? " filled" : "")}
                          style={{ cursor: "pointer", fontSize: 24 }}
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              await api.put(`/books/${b._id}`, { rating: i });
                              loadBooks();
                            } catch {}
                          }}
                        >★</span>
                      ))}
                    </span>
                  )}
                </div>
              )}
              <button className="book-remove" style={{ fontSize: 18 }} onClick={(e) => { e.stopPropagation(); removeBook(b._id); }}>Remove</button>
            </div>
          ))}
          {filteredBooks.length === 0 && !loading && (
            <div className="center hint" style={{ gridColumn: "1/-1", padding: 32, fontSize: 20 }}>
              <span role="img" aria-label="empty">📚</span> No books in this list yet.<br />
              <button className="btn accent" style={{ marginTop: 14, fontSize: 20 }} onClick={openAdd}>Add your first book</button>
            </div>
          )}
        </div>
      )}

      {tab === "progress" && (
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontSize: 26 }}>Log a Reading Session</h3>
          <form onSubmit={handleLogSession} style={{ display: "flex", gap: 18, alignItems: "center", marginBottom: 20 }}>
            <select className="input" value={sessionBookId} onChange={e => setSessionBookId(e.target.value)} style={{ maxWidth: 260, fontSize: 18 }}>
              <option value="">Select book</option>
              {normalizedBooks.filter(b => b.status === "reading").map(b => (
                <option key={b._id} value={b._id}>{b.title}</option>
              ))}
            </select>
            <input
              className="input"
              type="number"
              min={1}
              placeholder="Pages read"
              value={sessionPages}
              onChange={e => setSessionPages(e.target.value)}
              style={{ maxWidth: 140, fontSize: 18 }}
            />
            <button className="btn accent" type="submit" style={{ fontSize: 18 }}>Log</button>
          </form>
          {sessionMsg && <div className="hint" style={{ marginBottom: 16, fontSize: 17 }}>{sessionMsg}</div>}
          <div className="hint" style={{ fontSize: 17 }}>Select a book you're currently reading and log how many pages you read in this session. Progress bars update automatically.</div>
        </div>
      )}

      <Modal open={addOpen} onClose={closeAdd} title="Add book">
        <AddEditBook
          onSaved={onAddSaved}
          onClose={closeAdd}
          defaultStatus={tab}
          onAddBook={handleAddBook}
        />
      </Modal>

      <Modal open={modalOpen} onClose={closeModal} title="Book details">
        {modalOpen && (
          <BookDetail
            bookId={activeBookId}
            onClose={closeModal}
            onSaved={onBookSaved}
            onDeleted={onBookDeleted}
          />
        )}
      </Modal>
    </div>
  );
}
