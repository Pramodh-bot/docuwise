import { useState, useRef, useCallback } from "react";

const API = "http://localhost:8000";

const FileIcon = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <rect x="6" y="2" width="22" height="30" rx="2" fill="#1a1a2e" stroke="#7c6af7" strokeWidth="1.5"/>
    <path d="M22 2v8h6" stroke="#7c6af7" strokeWidth="1.5" fill="none"/>
    <rect x="10" y="14" width="14" height="1.5" rx="1" fill="#7c6af7" opacity="0.5"/>
    <rect x="10" y="18" width="10" height="1.5" rx="1" fill="#7c6af7" opacity="0.5"/>
    <rect x="10" y="22" width="12" height="1.5" rx="1" fill="#7c6af7" opacity="0.5"/>
    <circle cx="30" cy="30" r="8" fill="#7c6af7"/>
    <path d="M30 26v8M26 30h8" stroke="white" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const Spinner = () => (
  <svg className="spinner" width="20" height="20" viewBox="0 0 20 20">
    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="40" strokeDashoffset="30"/>
  </svg>
);

export default function App() {
  const [file, setFile] = useState(null);
  const [docText, setDocText] = useState("");
  const [filename, setFilename] = useState("");
  const [charCount, setCharCount] = useState(0);
  const [mode, setMode] = useState("idle"); // idle | uploading | ready | thinking
  const [tab, setTab] = useState("summary"); // summary | qa
  const [summary, setSummary] = useState("");
  const [qaHistory, setQaHistory] = useState([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef();
  const qaEndRef = useRef();

  const handleFile = useCallback(async (f) => {
    if (!f) return;
    setFile(f);
    setError("");
    setMode("uploading");
    setSummary("");
    setQaHistory([]);

    const fd = new FormData();
    fd.append("file", f);

    try {
      const res = await fetch(`${API}/extract`, { method: "POST", body: fd });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Extraction failed");
      }
      const data = await res.json();
      setDocText(data.text);
      setFilename(data.filename);
      setCharCount(data.char_count);
      setMode("ready");
    } catch (e) {
      setError(e.message);
      setMode("idle");
    }
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleSummarize = async () => {
    if (!docText || mode === "thinking") return;
    setMode("thinking");
    setError("");
    setSummary("");
    try {
      const res = await fetch(`${API}/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: docText }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      const data = await res.json();
      setSummary(data.summary);
    } catch (e) {
      setError(e.message);
    } finally {
      setMode("ready");
    }
  };

  const handleAsk = async () => {
    if (!question.trim() || !docText || mode === "thinking") return;
    const q = question.trim();
    setQuestion("");
    setMode("thinking");
    setError("");
    setQaHistory((h) => [...h, { role: "user", text: q }]);

    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: docText, question: q }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      const data = await res.json();
      setQaHistory((h) => [...h, { role: "ai", text: data.answer }]);
      setTimeout(() => qaEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e) {
      setError(e.message);
      setQaHistory((h) => [...h, { role: "ai", text: "⚠️ " + e.message }]);
    } finally {
      setMode("ready");
    }
  };

  const reset = () => {
    setFile(null); setDocText(""); setFilename(""); setCharCount(0);
    setMode("idle"); setSummary(""); setQaHistory([]); setQuestion(""); setError("");
  };

  return (
    <div className="app">
      <header>
        <div className="logo">
          <span className="logo-icon">⬡</span>
          <span className="logo-text">DocuWise</span>
        </div>
        <p className="tagline">Multimodal Document Intelligence — powered by Ollama</p>
      </header>

      <main>
        {mode === "idle" && (
          <div
            className={`dropzone ${dragging ? "drag-over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current.click()}
          >
            <FileIcon />
            <p className="drop-title">Drop your document here</p>
            <p className="drop-sub">PDF or image (PNG, JPG, TIFF) · Text is extracted locally</p>
            <button className="btn-primary" onClick={(e) => { e.stopPropagation(); fileRef.current.click(); }}>
              Choose File
            </button>
            <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.bmp,.tiff,.webp" hidden
              onChange={(e) => handleFile(e.target.files[0])} />
          </div>
        )}

        {mode === "uploading" && (
          <div className="status-card">
            <Spinner />
            <p>Extracting text from <strong>{file?.name}</strong>…</p>
          </div>
        )}

        {(mode === "ready" || mode === "thinking") && (
          <div className="workspace">
            <div className="doc-bar">
              <div className="doc-info">
                <span className="doc-name">📄 {filename}</span>
                <span className="doc-chars">{charCount.toLocaleString()} characters extracted</span>
              </div>
              <button className="btn-ghost" onClick={reset}>↩ New document</button>
            </div>

            <div className="tabs">
              <button className={`tab ${tab === "summary" ? "active" : ""}`} onClick={() => setTab("summary")}>
                Summary
              </button>
              <button className={`tab ${tab === "qa" ? "active" : ""}`} onClick={() => setTab("qa")}>
                Q&A
              </button>
            </div>

            {tab === "summary" && (
              <div className="panel">
                {!summary && (
                  <div className="empty-panel">
                    <p>Ask the model to summarize your entire document.</p>
                    <button className="btn-primary" onClick={handleSummarize} disabled={mode === "thinking"}>
                      {mode === "thinking" ? <><Spinner /> Summarizing…</> : "Generate Summary"}
                    </button>
                  </div>
                )}
                {summary && (
                  <div className="result-box">
                    <div className="result-label">Summary</div>
                    <pre className="result-text">{summary}</pre>
                    <button className="btn-ghost small" onClick={handleSummarize} disabled={mode === "thinking"}>
                      {mode === "thinking" ? <><Spinner /> Regenerating…</> : "↺ Regenerate"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "qa" && (
              <div className="panel qa-panel">
                <div className="qa-history">
                  {qaHistory.length === 0 && (
                    <div className="empty-panel">
                      <p>Ask anything about the document — dates, names, key facts.</p>
                    </div>
                  )}
                  {qaHistory.map((m, i) => (
                    <div key={i} className={`bubble ${m.role}`}>
                      <span className="bubble-label">{m.role === "user" ? "You" : "DocuWise"}</span>
                      <pre className="bubble-text">{m.text}</pre>
                    </div>
                  ))}
                  <div ref={qaEndRef} />
                </div>
                <div className="qa-input-row">
                  <input
                    className="qa-input"
                    placeholder="Ask a question about your document…"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAsk()}
                    disabled={mode === "thinking"}
                  />
                  <button className="btn-primary send" onClick={handleAsk} disabled={mode === "thinking" || !question.trim()}>
                    {mode === "thinking" ? <Spinner /> : "→"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {error && <div className="error-banner">⚠️ {error}</div>}
      </main>

      <footer>
        <p>Runs 100% locally · Ollama + Tesseract OCR · No data leaves your machine</p>
      </footer>
    </div>
  );
}
