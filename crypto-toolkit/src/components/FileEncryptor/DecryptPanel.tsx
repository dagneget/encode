import React, { useState, useCallback } from "react";
import { decryptArrayBuffer } from "../../utils/aes";
import { useToast } from "../ToastProvider";

export default function DecryptPanel() {
  const { show } = useToast();
  const [file, setFile]         = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [lastInfo, setLastInfo] = useState<{ name?: string; size?: number } | null>(null);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  }, []);

  async function onDecrypt() {
    if (!file) return show("Select .enc file", "error");
    try {
      const buf   = await file.arrayBuffer();
      const plain = await decryptArrayBuffer(buf, password);
      const blob  = new Blob([plain], { type: "application/octet-stream" });
      const a     = document.createElement("a");
      a.href      = URL.createObjectURL(blob);
      const name  = file.name.replace(/\.enc$/, "") || "decrypted_" + file.name;
      a.download  = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setLastInfo({ name, size: plain.byteLength });
      show("Decryption succeeded", "success");
    } catch (e: any) {
      show("Decryption failed: " + (e.message || e), "error");
    }
  }

  return (
    <div className="panel">
      {/* header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ color: "var(--muted-2)" }}>
            <rect x="3" y="6" width="8" height="7" rx="1" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.2"/>
            <line x1="5" y1="9" x2="9" y2="9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          <span className="panel-title" style={{ margin: 0 }}>DECRYPT_STATION</span>
        </div>
        <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--muted-2)" }}>
          SESSION: LOCAL_ONLY
        </span>
      </div>

      {/* dropzone */}
      <div
        className={"dropzone " + (dragOver ? "dragover" : "")}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        role="button"
        aria-label="Drop encrypted file"
        tabIndex={0}
      >
        <div className="dropzone-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M14 2v6h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            <line x1="9" y1="15" x2="15" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </div>
        <div className="dropzone-label">
          {file ? file.name : "UPLOAD_.ENC_BINARY"}
        </div>
        <div className="dropzone-sub">
          {file ? `${(file.size / 1024).toFixed(1)} KB` : "VERIFYING CHECKSUM..."}
        </div>
        <input
          type="file"
          aria-label="Select encrypted file"
          onChange={e => setFile(e.target.files?.[0] || null)}
        />
      </div>

      {/* passphrase */}
      <div style={{ marginTop: 14 }}>
        <div style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 6 }}>
          AUTH_KEY_INDEX
        </div>
        <div className="t-input-wrap">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="PHRASE_VALIDATION_REQ"
            aria-label="Decryption passphrase"
          />
        </div>
      </div>

      {/* system params */}
      <div style={{
        marginTop: 12,
        background: "var(--surface-2)",
        border: "1px solid var(--border)",
        borderRadius: 4,
        padding: "10px 12px",
        fontSize: 10,
        letterSpacing: "0.06em",
        color: "var(--muted-2)",
      }}>
        <div style={{ fontSize: 9, letterSpacing: "0.12em", color: "var(--muted)", marginBottom: 6 }}>
          SYSTEM_PARAMETERS
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 0" }}>
          <span>ALGO: <span style={{ color: "var(--text-dim)" }}>AES-256</span></span>
          <span>MODE: <span style={{ color: "var(--text-dim)" }}>GCM</span></span>
          <span>ITER: <span style={{ color: "var(--text-dim)" }}>600,000</span></span>
          <span>SALT: <span style={{ color: "var(--text-dim)" }}>AUTO</span></span>
        </div>
      </div>

      {/* action */}
      <div style={{ marginTop: 14 }}>
        <button className="btn-primary" style={{ width: "100%" }} onClick={onDecrypt}>
          [DECRYPT FILE]
        </button>
      </div>

      {/* result */}
      {lastInfo && (
        <div className="terminal-readout" style={{ marginTop: 12, fontSize: 10 }}>
          <div>FILE : {lastInfo.name}</div>
          <div>SIZE : {lastInfo.size} bytes</div>
          <div style={{ color: "var(--accent-2)" }}>STATUS : DECRYPTION_OK</div>
        </div>
      )}
    </div>
  );
}
