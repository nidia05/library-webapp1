import { useNavigate } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import api from "../services/api";

export default function HomeDashboard() {
  const nav = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch (e) {
      return null;
    }
  });

  // Ensure avatar updates after login/profile change
  useEffect(() => {
    const syncUser = () => {
      try {
        setUser(JSON.parse(localStorage.getItem("user") || "null"));
      } catch {}
    };
    window.addEventListener("storage", syncUser);
    return () => window.removeEventListener("storage", syncUser);
  }, []);

  useEffect(() => {
    try {
      setUser(JSON.parse(localStorage.getItem("user") || "null"));
    } catch {}
  }, []);

  // --- Chatbot state --
  const [chat, setChat] = useState([
    {
      from: "ai",
      text: "Hi! I'm Nidia, your personal librarian. Ask me about any book, author, or get recommendations!",
    },
  ]);
  const [input, setInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Scroll to bottom on new message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  // Send prompt to backend AI librarian endpoint
  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || aiLoading) return;

    setChat((prev) => [...prev, { from: "user", text }]);
    setInput("");
    setAiLoading(true);

    try {
      // Backend route: POST /api/ai/chat  { message }
      const res = await api.post("/ai/chat", { message: text });
      const answer = res?.data?.answer || "Sorry, I couldn't find an answer right now.";

      setChat((prev) => [...prev, { from: "ai", text: answer }]);
    } catch (err) {
      console.error("HomeDashboard AI chat error:", err);
      setChat((prev) => [
        ...prev,
        {
          from: "ai",
          text: err?.response?.data?.message || "Sorry, there was an error contacting your librarian assistant.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="card abril-text" style={{ maxWidth: 980, margin: "0 auto", padding: 36 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 18 }}>
        {user?.avatar && (
          <img
            src={user.avatar}
            alt="avatar"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              objectFit: "cover",
              boxShadow: "0 2px 8px rgba(79,158,247,0.13)",
            }}
          />
        )}
        <h2 style={{ margin: 0 }}>Hi, {user?.name || "Reader"}!</h2>
      </div>

      <div className="hint" style={{ marginBottom: 18, fontSize: 18 }}>
        Welcome to <b>ReadBoxd</b>.<br />
        Your life in pages.
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <button
          className="btn"
          style={{
            fontSize: 18,
            background: "linear-gradient(90deg, #7bd389 60%, #4f9ef7 100%)",
            color: "#222",
            fontWeight: 800,
            border: "none",
          }}
          onClick={() => nav("/books")}
        >
          My Books
        </button>

        <button
          className="btn"
          style={{
            fontSize: 18,
            background: "linear-gradient(90deg, #4f9ef7 60%, #7bd389 100%)",
            color: "#fff",
            fontWeight: 800,
            border: "none",
          }}
          onClick={() => nav("/discovery")}
        >
          Discovery
        </button>

        <button
          className="btn"
          style={{
            fontSize: 18,
            background: "linear-gradient(90deg, #ffb347 60%, #ff6b6b 100%)",
            color: "#222",
            fontWeight: 800,
            border: "none",
          }}
          onClick={() => nav("/profile")}
        >
          Profile
        </button>
      </div>

      {/* --- AI Chatbot UI --- */}
      <div
        style={{
          marginTop: 64,
          background: "rgba(79,158,247,0.08)",
          borderRadius: 14,
          padding: 28,
          boxShadow: "0 2px 12px rgba(79,158,247,0.08)",
          maxWidth: 811,
          width: "100%",
          marginLeft: "auto",
          marginRight: "auto",
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 18, color: "var(--accent)" }}>
          <span role="img" aria-label="robot">
            🤖
          </span>{" "}
          Nidia – Your AI Librarian
        </div>

        <div
          style={{
            minHeight: 80,
            maxHeight: 220,
            overflowY: "auto",
            background: "rgba(0,0,0,0.07)",
            borderRadius: 8,
            padding: 10,
            marginBottom: 10,
            fontSize: 15,
          }}
        >
          {chat.map((msg, i) => (
            <div
              key={i}
              style={{
                margin: "6px 0",
                textAlign: msg.from === "user" ? "right" : "left",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  background: msg.from === "user" ? "var(--accent-2)" : "var(--accent)",
                  color: msg.from === "user" ? "#222" : "#fff",
                  borderRadius: 8,
                  padding: "6px 12px",
                  maxWidth: "80%",
                  fontWeight: 500,
                }}
              >
                {msg.text}
              </span>
            </div>
          ))}
          {aiLoading && (
            <div style={{ margin: "6px 0", textAlign: "left" }}>
              <span
                style={{
                  display: "inline-block",
                  background: "var(--accent)",
                  color: "#fff",
                  borderRadius: 8,
                  padding: "6px 12px",
                  maxWidth: "80%",
                  fontWeight: 500,
                  opacity: 0.85,
                }}
              >
                ...
              </span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSend} style={{ display: "flex", gap: 8 }}>
          <input
            className="input"
            style={{ flex: 1, fontSize: 15 }}
            placeholder="Ask your librarian about books, authors, genres, or get recommendations..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
            disabled={aiLoading}
          />
          <button className="btn accent" type="submit" style={{ minWidth: 60 }} disabled={aiLoading}>
            {aiLoading ? "..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
