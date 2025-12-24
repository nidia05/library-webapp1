import { useEffect, useState } from "react";
import api from "../services/api";

export default function BookDetail({ bookId, onClose, onSaved, onDeleted }) {
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("");
  const [price, setPrice] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("");
  const [readingProgress, setReadingProgress] = useState(0);
  const [rating, setRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (!bookId) return;
    let cancelled = false;
    setLoading(true);
    api.get(`/books/${bookId}`)
      .then(res => {
        if (cancelled) return;
        setBook(res.data);
        setTitle(res.data?.title || "");
        setStatus(res.data?.status || "");
        setPrice(res.data?.price ?? "");
        setAuthor(res.data?.author || "");
        setGenre(res.data?.genre || "");
        setReadingProgress(res.data?.readingProgress ?? 0);
        setRating(res.data?.rating ?? null);
      })
      .catch(err => {
        console.error("Book detail load:", err);
        setError(err?.response?.data || err?.message || "Failed to load book");
      })
      .finally(() => setLoading(false));
    return () => { cancelled = true; };
  }, [bookId]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = { title, status, price, author, genre, readingProgress, rating };
      const res = await api.put(`/books/${bookId}`, payload);
      setBook(res.data);
      onSaved && onSaved(res.data);
    } catch (err) {
      console.error("save book:", err);
      setError(err?.response?.data || err?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    // eslint-disable-next-line no-restricted-globals
    if (window.confirm("Delete this book?") !== true) return;
    setSaving(true);
    try {
      await api.delete(`/books/${bookId}`);
      onDeleted && onDeleted(bookId);
      onClose && onClose();
    } catch (err) {
      console.error("delete book:", err);
      setError(err?.response?.data || err?.message || "Delete failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="center"><div className="spinner" /></div>;
  if (!book) return <div>No book loaded.</div>;

  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Edit Book</h3>
      <div style={{ marginTop: 12 }} className="form-grid">
        <input className="input" placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} />
        <input className="input" placeholder="Author" value={author} onChange={e => setAuthor(e.target.value)} />
        <input className="input" placeholder="Genre" value={genre} onChange={e => setGenre(e.target.value)} />
        <div style={{ display: "flex", gap: 8 }}>
          <select className="input" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="planned">Future Read</option>
            <option value="reading">Currently Reading</option>
            <option value="completed">Read</option>
          </select>
          <input className="input" value={price} onChange={e => setPrice(e.target.value)} placeholder="Price" />
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {/* Only show progress slider if status is "reading" */}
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
            <div style={{ flex: 1, color: "var(--muted)", fontSize: 13, paddingLeft: 8 }}>
              <span>Progress available when status is "Currently Reading"</span>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className="stars" aria-label="Rating">
              {[1,2,3,4,5].map((i) => {
                const filled = (hoverRating || rating || 0) >= i;
                return (
                  <span
                    key={i}
                    className={"star" + (filled ? " filled" : "")}
                    onMouseEnter={() => setHoverRating(i)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(i)}
                    style={{ cursor: "pointer", fontSize: 20 }}
                    role="button"
                    aria-pressed={rating === i}
                  >
                    ★
                  </span>
                );
              })}
            </div>
            <div className="kv">{rating ? `${rating} / 5` : "No rating"}</div>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn" onClick={save} disabled={saving}>{saving ? <span className="spinner" /> : "Save"}</button>
          <button className="btn danger" onClick={remove} disabled={saving}>Delete</button>
        </div>
        {error && <div style={{ color: "var(--danger)", marginTop: 8 }}>{typeof error === "string" ? error : JSON.stringify(error)}</div>}
      </div>
    </div>
  );
}
