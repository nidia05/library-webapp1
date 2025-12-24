import AIQueryPanel from "../components/AIQueryPanel";

export default function Admin() {
  return (
    <div className="card">
      <div className="page-head">
        <div>
          <h2 style={{ margin: 0 }}>AI Query Agent</h2>
          <div className="hint" style={{ marginTop: 6 }}>
            Ask questions about your library data (admin). Results show as tables and summaries.
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <AIQueryPanel defaultOpen />
      </div>
    </div>
  );
}
