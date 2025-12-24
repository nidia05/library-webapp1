import { useEffect, useMemo, useState } from "react";
import api from "../services/api";

export default function AIQueryPanel({ defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);

  const [summary, setSummary] = useState("");
  const [table, setTable] = useState(null); // { columns:[], rows:[] }
  const [error, setError] = useState("");

  const canSend = prompt.trim().length > 0 && !loading;

  const normalizeTable = (t) => {
    if (!t || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return null;

    const columns = t.columns;

    // If rows are already arrays -> ok
    const isArrayRows = t.rows.length > 0 && Array.isArray(t.rows[0]);

    // If rows are objects -> convert to arrays based on columns
    const rows = isArrayRows
      ? t.rows
      : t.rows.map((obj) => columns.map((c) => obj?.[c] ?? ""));

    return { columns, rows, raw: t.rows };
  };

  const handleAsk = async (e) => {
    e.preventDefault();
    setError("");
    setSummary("");
    setTable(null);

    const p = prompt.trim();
    if (!p) return;

    setLoading(true);
    try {
      // Backend route in your server.js: POST /api/ai/query
      const res = await api.post("/ai/query", { prompt: p });

      const data = res?.data || {};
      setSummary(data.summary || data.answer || "");
      setTable(normalizeTable(data.table));
    } catch (err) {
      console.error("AIQueryPanel error:", err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "AI agent failed to respond.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <button className="btn secondary" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide AI Agent" : "Show AI Agent"}
        </button>
      </div>

      {open && (
        <div className="card" style={{ width: "100%", maxWidth: 1120, margin: "0 auto" }}>
          <h2 style={{ marginTop: 0, marginBottom: 8 }}>AI Agent Chat</h2>
          <div className="hint" style={{ marginBottom: 16 }}>
            Ask questions like “Who owns the most books?” or “Show the five most expensive books.”
          </div>

          <form onSubmit={handleAsk} style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input
              className="input"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask the AI agent..."
              style={{ flex: 1, fontSize: 16 }}
            />
            <button className="btn accent" type="submit" disabled={!canSend}>
              {loading ? "Sending..." : "Send"}
            </button>
          </form>

          {error && (
            <div style={{ color: "var(--danger)", marginTop: 14, fontWeight: 700 }}>
              {error}
            </div>
          )}

          {summary && (
            <div style={{ marginTop: 16, padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.04)" }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>Summary</div>
              <div style={{ color: "#d8e7ff" }}>{summary}</div>
            </div>
          )}

          {table && table.columns?.length > 0 && (
            <div style={{ marginTop: 16, overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {table.columns.map((c) => (
                      <th
                        key={c}
                        style={{
                          textAlign: "left",
                          padding: "10px 12px",
                          borderBottom: "1px solid rgba(255,255,255,0.08)",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: 14,
                        }}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      {row.map((cell, j) => (
                        <td
                          key={j}
                          style={{
                            padding: "10px 12px",
                            color: "rgba(233,242,255,0.92)",
                            fontSize: 14,
                            verticalAlign: "top",
                          }}
                        >
                          {String(cell ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!summary && !error && !loading && (
            <div className="hint" style={{ marginTop: 14 }}>
              Try: “Who owns the most books?” • “Which is the most popular book?” • “Show the five most expensive books.”
            </div>
          )}
        </div>
      )}
    </div>
  );
}
