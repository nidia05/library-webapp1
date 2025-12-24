import { useEffect, useState } from "react";
import api from "../services/api";
import { useUser } from "../App";

export default function Profile() {
  const { user } = useUser();
  const isAdmin = user?.role === "admin";

  const [profile, setProfile] = useState(null);
  const [top, setTop] = useState([]);
  const [current, setCurrent] = useState([]);
  const [read, setRead] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [topEdit, setTopEdit] = useState(false);
  const [topSelection, setTopSelection] = useState([]);

  // Avatar choices (now 8)
  const avatarChoices = [
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=bookworm",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=owl",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=coffee",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=glasses",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=cat",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=dog",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=fox",
    "https://api.dicebear.com/9.x/fun-emoji/svg?seed=rocket"
  ];

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/users/me");
      setProfile(res.data);
      setForm({ name: res.data.name || "", email: res.data.email || "", password: "" });
      const t = await api.get("/books/my/top");
      setTop(t.data || []);
      const c = await api.get("/books/my/current");
      setCurrent(c.data || []);
      const r = await api.get("/books/my/read");
      setRead(r.data || []);
    } catch (err) {
      console.error("profile load:", err);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  // Ensure avatar updates after login/profile change
  useEffect(() => {
    const syncProfile = () => {
      try {
        const user = JSON.parse(localStorage.getItem("user") || "null");
        if (user && user.avatar) setProfile(prev => prev ? { ...prev, avatar: user.avatar } : { ...user });
      } catch {}
    };
    window.addEventListener("storage", syncProfile);
    return () => window.removeEventListener("storage", syncProfile);
  }, []);
  useEffect(() => {
    // Also update on mount in case localStorage changed
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      if (user && user.avatar) setProfile(prev => prev ? { ...prev, avatar: user.avatar } : { ...user });
    } catch {}
  }, []);

  const onAvatarSelected = (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) setAvatarFile(f);
  };

  const uploadAvatar = async () => {
    if (!avatarFile) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("avatar", avatarFile);
      const res = await api.post("/users/me/avatar", fd, { headers: { "Content-Type": "multipart/form-data" } });
      // update profile and localStorage
      const newAvatar = res.data.avatar;
      setProfile(prev => ({ ...prev, avatar: newAvatar }));
      try {
        const stored = JSON.parse(localStorage.getItem("user") || "{}");
        stored.avatar = newAvatar;
        localStorage.setItem("user", JSON.stringify(stored));
      } catch (e) {}
      setAvatarFile(null);
      setMessage("Avatar uploaded");
    } catch (err) {
      console.error("avatar upload:", err);
      setMessage(err?.response?.data?.message || err?.message || "Upload failed");
    } finally { setUploadingAvatar(false); }
  };

  const pickAvatar = async (url) => {
    setUploadingAvatar(true);
    try {
      const u = await api.put("/users/me", { avatar: url });
      setProfile(prev => ({ ...prev, avatar: url }));
      try {
        const stored = JSON.parse(localStorage.getItem("user") || "{}");
        stored.avatar = url;
        localStorage.setItem("user", JSON.stringify(stored));
      } catch (e) {}
      setMessage("Avatar updated");
    } catch (err) {
      setMessage("Failed to update avatar");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const save = async () => {
    setMessage(null);
    try {
      const res = await api.put("/users/me", { name: form.name, email: form.email, password: form.password || undefined });
      setProfile(res.data);
      setEditing(false);
      setMessage("Saved");
      // update stored user name/email if present
      try { const stored = JSON.parse(localStorage.getItem("user") || "{}"); stored.name = res.data.name; stored.email = res.data.email; localStorage.setItem("user", JSON.stringify(stored)); } catch(e){}
    } catch (err) {
      console.error("profile save:", err);
      setMessage(err?.response?.data?.message || err?.message);
    }
  };

  const saveTopBooks = () => {
    setTop(topSelection.slice(0, 4));
    setTopEdit(false);
    setMessage("Top books updated");
    // Optionally, persist to backend or localStorage if needed
  };

  return (
    <div className="card" style={{ maxWidth: 980, margin: "0 auto" }}>
      <h2>My profile</h2>
      {loading && <div className="center"><div className="spinner" /></div>}
      {profile && (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 18 }}>
            {profile.avatar && (
              <img
                src={profile.avatar}
                alt="avatar"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 14,
                  objectFit: "cover",
                  boxShadow: "0 2px 12px rgba(79,158,247,0.18)"
                }}
              />
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: 26 }}>{profile.name}</div>
              <div className="kv">{profile.email}</div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              {/* Name and email now shown above with avatar */}
            </div>
           {/* Role hidden from user */}
          </div>
          {editing && (
            <div style={{ marginTop: 12 }}>
              <label className="kv" style={{ fontSize: 18 }}>Change avatar</label>
              <div className="hint" style={{ marginTop: 8, fontSize: 17 }}>
               Pick a free avatar below:
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
                {avatarChoices.map(url => (
                  <img
                    key={url}
                    src={url}
                    alt="avatar choice"
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 10,
                      border: profile.avatar === url ? "3px solid var(--accent-2)" : "2px solid #fff",
                      cursor: "pointer",
                      boxShadow: profile.avatar === url ? "0 0 0 2px var(--accent-2)" : "none"
                    }}
                    onClick={() => pickAvatar(url)}
                  />
                ))}
              </div>
            </div>
          )}

          {editing ? (
            <div style={{ marginTop: 12 }} className="form-grid">
              <input className="input" value={form.name} onChange={e=>setForm({...form, name: e.target.value})} />
              <input className="input" value={form.email} onChange={e=>setForm({...form, email: e.target.value})} />
              <input className="input" type="password" placeholder="New password (leave empty to keep)" value={form.password} onChange={e=>setForm({...form, password: e.target.value})} />
              <div className="form-actions">
                <button className="btn" onClick={save}>Save</button>
                <button className="btn secondary" onClick={()=>setEditing(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              <button className="btn" onClick={()=>setEditing(true)}>Edit profile</button>
            </div>
          )}

          {/* Only show reading summaries for non-admins */}
          {!isAdmin && (
            <>
              <div style={{ marginTop: 18 }}>
                <h3>Top books</h3>
                {!topEdit ? (
                  <div style={{ display: "flex", gap: 12 }}>
                    {top.map(b => (
                      <div key={b._id || b.title} className="book-card" style={{ minWidth: 160 }}>
                        <div className="book-title">{b.title}</div>
                        <div className="kv">{b.rating} ★</div>
                      </div>
                    ))}
                    {top.length === 0 && <div className="hint">No top books selected</div>}
                    <button className="btn secondary" style={{ marginLeft: 12 }} onClick={() => { setTopEdit(true); setTopSelection(top.map(b => b._id)); }}>Edit Top Books</button>
                  </div>
                ) : (
                  <div>
                    <div className="hint">Pick up to 4 books from your read books:</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                      {read.map(b => (
                        <label key={b._id} style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={topSelection.includes(b._id)}
                            disabled={topSelection.length >= 4 && !topSelection.includes(b._id)}
                            onChange={e => {
                              if (e.target.checked) setTopSelection(sel => sel.length < 4 ? [...sel, b._id] : sel);
                              else setTopSelection(sel => sel.filter(id => id !== b._id));
                            }}
                          />
                          <span>{b.title}</span>
                        </label>
                      ))}
                    </div>
                    <div className="form-actions" style={{ marginTop: 10 }}>
                      <button className="btn" onClick={saveTopBooks}>Save Top Books</button>
                      <button className="btn secondary" onClick={() => setTopEdit(false)}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          <h3 style={{ marginTop: 14 }}>Currently reading</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {current.map(b => <div key={b._id} className="book-card">{b.title}<div className="kv">Progress: {b.readingProgress}%</div></div>)}
            {current.length === 0 && <div className="hint">No current reads</div>}
          </div>

          <h3 style={{ marginTop: 14 }}>Read books</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {read.map(b => <div key={b._id} className="book-card">{b.title}</div>)}
            {read.length === 0 && <div className="hint">No completed books</div>}
          </div>
        </div>
      )}
    </div>
  );
}
