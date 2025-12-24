import { useState } from "react";
import api from "../services/api";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);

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

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setErrorDetails(null);
    setSuccess(null);

    if (!name || !email || !password) {
      setError("Name, email and password are required.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!avatar) {
      setError("Please select an avatar.");
      return;
    }

    try {
      setLoading(true);
      const res = await api.post("/auth/register", { name, email, password, avatar });
      setSuccess(
        res?.data?.message ||
          "Registration successful. You can now sign in."
      );
      setTimeout(() => {
        window.location.href = "/login";
      }, 800);
    } catch (err) {
      console.error("Register error:", err);
      const status = err?.response?.status;
      const data = err?.response?.data;
      const serverMessage =
        (data && (data.message || data.error || JSON.stringify(data))) ||
        err?.message ||
        "Registration failed. Check backend or try different credentials.";
      setError(
        status ? `Request failed (status ${status}): ${serverMessage}` : serverMessage
      );
      if (data) setErrorDetails(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: 980, margin: "0 auto", fontSize: 18 }}>
      <h2 style={{ marginTop: 0, fontSize: 28 }}>Create an account</h2>
      <div className="hint" style={{ fontSize: 17 }}>Register as a normal user to manage your books.</div>

      {error && <div style={{ color: "var(--danger)", marginTop: 12 }}>{error}</div>}
      {errorDetails && (
        <details style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>
          <summary style={{ cursor: "pointer" }}>Show server response</summary>
          <pre style={{ marginTop: 8 }}>{JSON.stringify(errorDetails, null, 2)}</pre>
        </details>
      )}
      {success && (
        <div style={{ color: "var(--accent-2)", marginTop: 12 }}>{success}</div>
      )}

      <form onSubmit={submit} style={{ marginTop: 14 }} className="form-grid">
        <div>
          <input className="input" style={{ fontSize: 18 }} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <input className="input" style={{ fontSize: 18 }} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-row">
          <input className="input" style={{ fontSize: 18 }} placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <input className="input" style={{ fontSize: 18 }} placeholder="Confirm password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <div className="form-row" style={{ marginTop: 10 }}>
          <div className="hint" style={{ fontSize: 17, marginBottom: 6 }}>Pick your avatar:</div>
          <div style={{ display: "flex", gap: 16 }}>
            {avatarChoices.map(url => (
              <img
                key={url}
                src={url}
                alt="avatar choice"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 10,
                  border: avatar === url ? "3px solid var(--accent-2)" : "2px solid #fff",
                  cursor: "pointer",
                  boxShadow: avatar === url ? "0 0 0 2px var(--accent-2)" : "none"
                }}
                onClick={() => setAvatar(url)}
              />
            ))}
          </div>
        </div>
        <div className="form-actions">
          <button className="btn" type="submit" disabled={loading} style={{ fontSize: 18 }}>
            {loading ? <span className="spinner" /> : "Create account"}
          </button>
          <button type="button" className="btn secondary" style={{ fontSize: 18 }} onClick={() => window.location.href = "/login"}>Already have an account?</button>
        </div>
      </form>

      <div style={{ marginTop: 12, fontSize: 16 }} className="hint">
        <strong>Admin Login:</strong> Use credentials provided by system administrator (not available via registration).
      </div>
    </div>
  );
}
