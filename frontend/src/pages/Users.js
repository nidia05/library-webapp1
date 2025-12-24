import { useEffect, useState } from "react";
import api from "../services/api";
import Modal from "../components/Modal";
import BookDetail from "./BookDetail";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userBooks, setUserBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [activeBookId, setActiveBookId] = useState(null);

  useEffect(() => {
    setLoading(true);
    api.get("/users")
      .then(res => setUsers(res.data))
      .catch(err => {
        console.error("load users:", err);
        setError(err?.response?.data || err?.message || "Failed to load users");
      })
      .finally(() => setLoading(false));
  }, []);

  const openUser = async (u) => {
    setSelectedUser(u);
    setBooksLoading(true);
    setUserBooks([]);
    try {
      const res = await api.get(`/books/user/${u._id}`); // admin endpoint
      setUserBooks(res.data || []);
    } catch (err) {
      console.error("load user books:", err);
      setError(err?.response?.data || err?.message || "Failed to load user's books");
    } finally {
      setBooksLoading(false);
    }
  };

  const openBook = (id) => {
    setActiveBookId(id);
    setBookModalOpen(true);
  };

  const closeBookModal = () => {
    setBookModalOpen(false);
    setActiveBookId(null);
  };

  const onBookSaved = (updated) => {
    setUserBooks(prev => prev.map(b => b._id === updated._id ? updated : b));
  };

  const onBookDeleted = (id) => {
    setUserBooks(prev => prev.filter(b => b._id !== id));
  };

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Users</h2>
      {error && <div style={{ color: "var(--danger)" }}>{typeof error === "string" ? error : JSON.stringify(error)}</div>}
      {loading && <div className="center"><div className="spinner" /></div>}
      <div style={{ marginTop: 12 }}>
        {users.map(u => (
          <div key={u._id} className="book-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", cursor: "pointer" }} onClick={() => openUser(u)}>
              <img
                src={u.avatar || '/default-avatar.png'}
                alt="avatar"
                className="avatar"
                style={{ width: 36, height: 36, borderRadius: "50%", marginRight: 12, objectFit: "cover", border: "2px solid #4f9ef7" }}
              />
              <div>
                <div style={{ fontWeight: 700 }}>{u.name || u.email}</div>
                <div className="kv">{u.email}</div>
              </div>
            </div>
            <div className="kv">Joined {new Date(u.createdAt).toLocaleDateString()}</div>
          </div>
        ))}
        {!loading && users.length === 0 && <div className="hint center">No users found</div>}
      </div>

      {/* Modal showing selected user's books */}
      <Modal open={!!selectedUser} onClose={() => { setSelectedUser(null); setUserBooks([]); }}>
        <h3 style={{ marginTop: 0 }}>{selectedUser ? `Books for ${selectedUser.name || selectedUser.email}` : "User books"}</h3>
        {booksLoading && <div className="center"><div className="spinner" /></div>}
        {!booksLoading && userBooks.length === 0 && <div className="hint">No books</div>}
        <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
          {userBooks.map(b => (
            <div key={b._id} className="book-card" style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }} onClick={() => openBook(b._id)}>
              <img
                src={b.thumbnail || b.coverUrl || "/default-cover.png"}
                alt={b.title}
                style={{ width: 48, height: 68, objectFit: "cover", borderRadius: 6, marginRight: 10, background: "#101828" }}
              />
              <div>
                <div className="book-title">{b.title}</div>
                <div className="kv">{b.author} • {b.genre} • {b.status}</div>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={bookModalOpen} onClose={closeBookModal} title="Book details (admin)">
        {bookModalOpen && (
          <BookDetail bookId={activeBookId} onClose={closeBookModal} onSaved={onBookSaved} onDeleted={onBookDeleted} />
        )}
      </Modal>
    </div>
  );
}
