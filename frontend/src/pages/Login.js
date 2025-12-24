import { useState } from "react";
import api, { setAuthToken } from "../services/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.post("/auth/login", { email, password });
      const token = res?.data?.token || res?.data?.accessToken || res?.data;
      const user = res?.data?.user;
      if (!token) throw new Error("No token returned from /auth/login");
      setAuthToken(token);
      try {
        if (user) localStorage.setItem("user", JSON.stringify(user));
      } catch (e) {}
      window.location.href = user?.role === "user" ? "/home" : "/admin";
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Login failed. Check credentials and backend."
      );
    }
  };

  return (
    <div className="card" style={{ maxWidth: 980, margin: "0 auto" }}>
      <h2 style={{ marginTop: 0 }}>Sign in</h2>
      <div className="hint">Use your account to access your books.</div>
      {error && (
        <div style={{ color: "var(--danger)", marginTop: 12 }}>{error}</div>
      )}
      <form
        onSubmit={submit}
        style={{ marginTop: 14 }}
        className="form-grid"
      >
        <div>
          <input
            className="input"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <input
            className="input"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="form-actions">
          <button className="btn" type="submit">
            Sign in
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => (window.location.href = "/register")}
          >
            Create account
          </button>
        </div>
      </form>

      <div style={{ marginTop: 12, color: "var(--muted)", fontSize: "12px" }}>
        <strong>Demo credentials:</strong>
        <br />
        Admin: admin@library.local / AdminPassword123
        <br />
        (Or register a new user account)
      </div>
    </div>
  );
}
