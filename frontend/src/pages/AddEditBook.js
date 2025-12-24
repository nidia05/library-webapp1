import { useState, useEffect } from "react";
import api from "../services/api";

export default function AddEditBook({ onSaved, onClose, defaultStatus = "planned", onAddBook }) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("General");
  const [isbn, setIsbn] = useState("");
  const [readingProgress, setReadingProgress] = useState(0);
  const [rating, setRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [metadataError, setMetadataError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(defaultStatus);
  const [totalPages, setTotalPages] = useState(300);

  useEffect(() => {
    setStatus(defaultStatus);
  }, [defaultStatus]);

  // Fetch metadata from Google Books API by ISBN or title
  const fetchMetadata = async () => {
    setMetadataError(null);
    setMetadataLoading(true);
    try {
      let q = "";
      if (isbn && isbn.trim()) {
        q = `isbn:${encodeURIComponent(isbn.trim())}`;
      } else if (title && title.trim()) {
        q = `intitle:${encodeURIComponent(title.trim())}`;
      } else {
        setMetadataError("Provide ISBN or title to search.");
        setMetadataLoading(false);
        return;
      }
      const url = `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=5`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Google Books returned ${resp.status}`);
      const data = await resp.json();
      const item = Array.isArray(data.items) && data.items[0];
      if (!item) {
        setMetadataError("No metadata found.");
        setMetadataLoading(false);
        return;
      }
      const info = item.volumeInfo || {};
      if (info.title) setTitle(info.title);
      if (Array.isArray(info.authors) && info.authors.length) setAuthor(info.authors.join(", "));
      if (Array.isArray(info.categories) && info.categories.length) setGenre(info.categories[0]);
      if (info.averageRating !== undefined) setRating(Math.round(info.averageRating));
      setMetadataLoading(false);
    } catch (err) {
      console.error("fetchMetadata err:", err);
      setMetadataError(err?.message || "Failed to fetch metadata");
      setMetadataLoading(false);
    }
  };

  const GENRES = [
    "General",
    "Fiction",
    "Non-Fiction",
    "Fantasy",
    "Science Fiction",
    "Mystery",
    "Romance",
    "Biography",
    "History",
    "Philosophy"
  ];

  const submit = async (e) => {
    e && e.preventDefault();
    setError(null);
    if (!title) { setError("Title is required"); return; }
    if (!totalPages || isNaN(totalPages) || totalPages < 1) { setError("Total pages required"); return; }
    setLoading(true);
    try {
      const payload = {
        title,
        author,
        genre,
        status,
        readingProgress: status === "reading" ? Number(readingProgress) || 0 : 0,
        rating: rating === null ? null : Number(rating),
        totalPages: Number(totalPages)
      };
      // Use parent handler for duplicate check and add
      if (onAddBook) {
        const ok = await onAddBook(payload);
        if (!ok) setError("You already have this book in your library.");
        setLoading(false);
        return;
      }
      // fallback (should not be used)
      const res = await api.post("/books", payload);
      onSaved && onSaved(res.data);
      onClose && onClose();
    } catch (err) {
      console.error("Add book error:", err);
      const data = err?.response?.data;
      setError(data?.message || err?.message || "Failed to add book");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ fontSize: 18 }}>
      <h3 style={{ marginTop: 0, fontSize: 26 }}>Add book</h3>
      {error && <div style={{ color: "var(--danger)", marginBottom: 8 }}>{error}</div>}
      {metadataError && <div style={{ color: "var(--muted)", marginBottom: 8 }}>{metadataError}</div>}
      <form onSubmit={submit} className="form-grid">
        <div style={{ display: "flex", gap: 8 }}>
          <input className="input" placeholder="ISBN (optional)" value={isbn} onChange={e=>setIsbn(e.target.value)} />
          <button type="button" className="btn secondary" onClick={fetchMetadata} disabled={metadataLoading}>
            {metadataLoading ? <span className="spinner" /> : "Fetch metadata"}
          </button>
        </div>
        <input className="input" style={{ fontSize: 18 }} placeholder="Title" value={title} onChange={e=>setTitle(e.target.value)} />
        <div className="form-row">
          <input className="input" style={{ fontSize: 18 }} placeholder="Author" value={author} onChange={e=>setAuthor(e.target.value)} />
          <select className="input" style={{ fontSize: 18 }} value={genre} onChange={e=>setGenre(e.target.value)}>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div className="form-row">
          <input
            className="input"
            style={{ fontSize: 18 }}
            type="number"
            min={1}
            placeholder="Total pages"
            value={totalPages}
            onChange={e => setTotalPages(e.target.value)}
          />
        </div>
        <div className="form-row">
          <select className="input" style={{ fontSize: 18 }} value={status} onChange={e=>setStatus(e.target.value)}>
            <option value="planned">Future Read</option>
            <option value="reading">Currently Reading</option>
            <option value="completed">Read</option>
          </select>
          {status === "reading" ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="range"
                min={0}
                max={100}
                value={readingProgress}
                onChange={e => setReadingProgress(Number(e.target.value))}
                style={{ flex: 1 }}
              />
              <span className="kv" style={{ minWidth: 38 }}>{readingProgress}%</span>
            </div>
          ) : (
            <div style={{ flex: 1, color: "var(--muted)", fontSize: 16, paddingLeft: 8 }}>
              <span>Progress available when status is "Currently Reading"</span>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className="stars">
              {[1,2,3,4,5].map(i => {
                const filled = (hoverRating || rating || 0) >= i;
                return (
                  <span key={i}
                    className={"star" + (filled ? " filled" : "")}
                    onMouseEnter={() => setHoverRating(i)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(i)}
                    style={{ cursor: "pointer", fontSize: 24 }}
                  >★</span>
                );
              })}
            </div>
            <div className="kv">{rating ? `${rating} / 5` : "No rating"}</div>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn" type="submit" disabled={loading} style={{ fontSize: 18 }}>{loading ? <span className="spinner" /> : "Add"}</button>
          <button type="button" className="btn secondary" style={{ fontSize: 18 }} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
