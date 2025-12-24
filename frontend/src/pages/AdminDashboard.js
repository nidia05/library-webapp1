import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import Modal from "../components/Modal";
import BookDetail from "./BookDetail";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [selectedUser, setSelectedUser] = useState(null);
  const [userBooks, setUserBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(false);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [activeBookId, setActiveBookId] = useState(null);

  const [q, setQ] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/admin/stats");
      setStats(res.data);
      const u = await api.get("/users");
      setUsers(u.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setRole = async (id, role) => {
    try {
      await api.put(`/admin/users/${id}/role`, { role });
      load();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message);
    }
  };

  const delUser = async (id) => {
    if (window.confirm("Delete user and their books?") !== true) return;
    try {
      await api.delete(`/admin/users/${id}`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message);
    }
  };

  const openUser = async (u) => {
    setSelectedUser(u);
    setBooksLoading(true);
    setUserBooks([]);
    try {
      const res = await api.get(`/books/user/${u._id}`);
      setUserBooks(res.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load user's books");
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
    setUserBooks((prev) => prev.map((b) => (b._id === updated._id ? updated : b)));
  };

  const onBookDeleted = (id) => {
    setUserBooks((prev) => prev.filter((b) => b._id !== id));
  };

  const filteredUsers = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return users;
    return users.filter((u) => {
      const name = (u.name || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      return name.includes(term) || email.includes(term);
    });
  }, [users, q]);

  return (
    <div className="card">
      <div className="admin-shell">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ marginTop: 0, marginBottom: 6 }}>Admin dashboard</h2>
            <div className="hint" style={{ marginBottom: 6 }}>
              Manage users and their books. Use “View Books” to inspect and edit.
            </div>
          </div>

          <button className="btn secondary" onClick={load} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && <div style={{ color: "var(--danger)" }}>{error}</div>}
        {loading && (
          <div className="center">
            <div className="spinner" />
          </div>
        )}

        {stats && (
          <div className="stat-row">
            <div className="stat-card">
              Users: <strong>{stats.totalUsers}</strong>
            </div>
            <div className="stat-card">
              Books: <strong>{stats.totalBooks}</strong>
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h3 style={{ marginBottom: 6 }}>Users</h3>
            <div className="hint" style={{ marginTop: 0 }}>
              Search, promote/demote, delete, or open user’s library.
            </div>
          </div>

          <input
            className="input"
            style={{ maxWidth: 360 }}
            placeholder="Search by name or email…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          {filteredUsers.map((u) => (
            <div key={u._id} className="admin-user-row">
              <div style={{ cursor: "pointer" }} onClick={() => openUser(u)}>
                <div style={{ fontWeight: 800 }}>{u.name}</div>
                <div className="kv">
                  {u.email} • {u.role}
                </div>
              </div>

              <div className="admin-user-actions">
                <button className="btn secondary" onClick={() => setRole(u._id, u.role === "admin" ? "user" : "admin")}>
                  {u.role === "admin" ? "Demote" : "Promote"}
                </button>
                <button className="btn danger" onClick={() => delUser(u._id)}>
                  Delete
                </button>
                <button className="btn" onClick={() => openUser(u)}>
                  View Books
                </button>
              </div>
            </div>
          ))}

          {filteredUsers.length === 0 && <div className="hint">No users found.</div>}
        </div>

        {/* Modal showing selected user's books */}
        <Modal
          open={!!selectedUser}
          onClose={() => {
            setSelectedUser(null);
            setUserBooks([]);
          }}
        >
          <h3 style={{ marginTop: 0 }}>{selectedUser ? `Books for ${selectedUser.name || selectedUser.email}` : "User books"}</h3>

          {booksLoading && (
            <div className="center">
              <div className="spinner" />
            </div>
          )}

          {!booksLoading && userBooks.length === 0 && <div className="hint">No books</div>}

          <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
            {userBooks.map((b) => (
              <div key={b._id} className="book-card" style={{ cursor: "pointer" }} onClick={() => openBook(b._id)}>
                <div className="book-title">{b.title}</div>
                <div className="kv">
                  {b.author} • {b.genre} • {b.status}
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
    </div>
  );
}
