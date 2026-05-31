import React, { useState, useCallback } from "react";
import { encryptArrayBuffer } from "../../utils/aes";
import { useToast } from "../ToastProvider";

function estimateStrength(pw: string) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8)  score += 20;
  if (pw.length >= 12) score += 20;
  if (/[0-9]/.test(pw))          score += 20;
  if (/[A-Z]/.test(pw))          score += 20;
  if (/[^A-Za-z0-9]/.test(pw))   score += 20;
  return Math.min(100, score);
}

function StrengthDots({ pct }: { pct: number }) {
  const total = 10;
  const filled = Math.round((pct / 100) * total);
  return (
    <div className="seg-bar" aria-label={`Password strength ${pct}%`}>
      {Array.from({ length: total }).map((_, i) => {
        const on = i < filled;
        const cls = on
          ? pct < 40 ? "filled danger"
          : pct < 70 ? "filled warn"
          : "filled"
          : "";
        return <div key={i} className={`seg-bar-cell ${cls}`} />;
      })}
    </div>
  );
}

export default function EncryptPanel() {
  const { show } = useToast();
  const [file, setFile]         = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [meta, setMeta]         = useState<{ saltHex?: string; ivHex?: string } | null>(null);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  }, []);

  async function onEncrypt() {
    if (!file)     return show("Select a file first", "error");
    if (!password) return show("Enter a passphrase", "error");
    try {
      const buf    = await file.arrayBuffer();
      const result = await encryptArrayBuffer(buf, password);
      setMeta({ saltHex: result.saltHex, ivHex: result.ivHex });
      const blob = new Blob([result.data], { type: "application/octet-stream" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = file.name + ".enc";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      show("Encrypted and downloaded", "success");
    } catch (e: any) {
      show("Encryption failed: " + (e.message || e), "error");
    }
  }

  function onGenerate() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    setPassword(Array.from(arr).map(b => b.toString(16).padStart(2,"0")).join(""));
    show("Generated a secure passphrase — save it!", "info");
  }

  const strength = estimateStrength(password);
  const strengthLabel = strength < 40 ? "WEAK" : strength < 70 ? "MODERATE" : "SECURE";
  const strengthPct   = strength + "%_" + strengthLabel;

  return (
    <div className="panel">
      {/* header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ color: "var(--muted-2)" }}>
            <rect x="3" y="6" width="8" height="7" rx="1" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.2"/>
          </svg>
          <span className="panel-title" style={{ margin: 0 }}>ENCRYPT_STATION</span>
        </div>
        <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--muted-2)" }}>
          STATUS: {file ? "FILE_LOADED" : "AWAITING_DATA"}
        </span>
      </div>

      {/* dropzone */}
      <div
        className={"dropzone " + (dragOver ? "dragover" : "")}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        role="button"
        aria-label="Drop file to encrypt"
        tabIndex={0}
      >
        <div className="dropzone-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M12 4v12M8 8l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M4 18h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </div>
        <div className="dropzone-label">
          {file ? file.name : "DRAG_FILES_TO_ENCRYPT_HERE"}
        </div>
        <div className="dropzone-sub">
          {file ? `${(file.size / 1024).toFixed(1)} KB` : "OR SELECT_PATH FROM TERMINAL"}
        </div>
        <input
          type="file"
          aria-label="Select file to encrypt"
          onChange={e => setFile(e.target.files?.[0] || null)}
        />
      </div>

      {/* passphrase */}
      <div style={{ marginTop: 14 }}>
        <div style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 6 }}>
          MASTER_PASSPHRASE
        </div>
        <div className="t-input-wrap">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="ENTER_SECURE_PHRASE"
            aria-label="Encryption passphrase"
          />
        </div>
      </div>

      {/* strength */}
      <div style={{ marginTop: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <span style={{ fontSize: 10, letterSpacing: "0.08em", color: "var(--muted-2)" }}>ENTROPY_ANALYSIS</span>
          <span style={{ fontSize: 10, letterSpacing: "0.08em", color: strength >= 70 ? "var(--accent-2)" : strength >= 40 ? "var(--warn)" : "var(--danger)" }}>
            {strengthPct}
          </span>
        </div>
        <StrengthDots pct={strength} />
      </div>

      {/* action */}
      <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
        <button className="btn-ghost" onClick={onGenerate} type="button">
          GENERATE
        </button>
        <button className="btn-primary" style={{ flex: 1 }} onClick={onEncrypt}>
          [ENCRYPT FILE]
        </button>
      </div>

      {/* meta readout */}
      {meta && (
        <div className="terminal-readout" style={{ marginTop: 12, fontSize: 10 }}>
          <div>ALGORITHM : AES-256-GCM</div>
          <div>KEY_DERIVE : PBKDF2 / SHA-256</div>
          <div>ITERATIONS : 100,000</div>
          <div style={{ wordBreak: "break-all" }}>SALT : {meta.saltHex}</div>
          <div style={{ wordBreak: "break-all" }}>IV   : {meta.ivHex}</div>
        </div>
      )}
    </div>
  );
}
