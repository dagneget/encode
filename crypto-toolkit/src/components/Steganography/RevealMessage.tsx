import React, { useRef, useState, useEffect } from "react";
import { decodePayloadFromImageData, readEmbeddedLength } from "../../utils/lsb";
import { decryptStringMessage } from "../../utils/aes";
import { useToast } from "../ToastProvider";

export default function RevealMessage() {
  const { show } = useToast();
  const [file, setFile]           = useState<File | null>(null);
  const [extracted, setExtracted] = useState<string | null>(null);
  const [password, setPassword]   = useState("");
  const [error, setError]         = useState<string | null>(null);
  const [debugVisible, setDebugVisible] = useState(false);
  const [debugInfo, setDebugInfo] = useState<{
    payloadLen: number | null;
    capacityBytes: number;
    rawLenBytes: Uint8Array | null;
  } | null>(null);
  const [imgDims, setImgDims]     = useState<{ w: number; h: number } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  /* Ctrl+Shift+D → debug panel */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) {
        setDebugVisible(v => !v);
      }
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setExtracted(null);
    setError(null);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = canvasRef.current!;
      canvas.width  = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      setImgDims({ w: img.width, h: img.height });
      setPreviewUrl(canvas.toDataURL("image/png"));
      try {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setDebugInfo(readEmbeddedLength(imageData) as any);
      } catch { setDebugInfo(null); }
    };
    img.src = url;
  }

  async function onReveal() {
    setError(null);
    setExtracted(null);
    if (!file) return show("Select an image", "error");
    try {
      const canvas    = canvasRef.current!;
      const ctx       = canvas.getContext("2d")!;
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      try { setDebugInfo(readEmbeddedLength(imageData) as any); } catch { setDebugInfo(null); }

      const payload = decodePayloadFromImageData(imageData);
      try {
        const text = new TextDecoder().decode(payload);
        setExtracted(text);
        show("Message extracted (plain text)", "success");
      } catch {
        if (!password) throw new Error("Payload binary — provide password to decrypt");
        const decrypted = await decryptStringMessage(payload.buffer, password);
        setExtracted(decrypted);
        show("Message extracted (decrypted)", "success");
      }
    } catch (e: any) {
      setError(e.message || String(e));
      show("Reveal failed: " + (e.message || e), "error");
    }
  }

  return (
    <>
      {/* left panel — controls */}
      <div className="panel">
        <div className="panel-title">TARGET IMAGE (.PNG/.BMP)</div>

        {/* image dropzone */}
        <div
          className="dropzone"
          style={{ marginBottom: 14 }}
          role="button"
          aria-label="Select stego image"
          tabIndex={0}
        >
          <div className="dropzone-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/>
              <circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M3 15l5-5 4 4 3-3 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="dropzone-label">
            {file ? file.name : "UPLOAD_STEGO_FILE"}
          </div>
          <div className="dropzone-sub">
            {file ? `${(file.size / 1024).toFixed(1)} KB` : "PNG / BMP ONLY"}
          </div>
          <input
            type="file"
            accept="image/png,image/bmp"
            aria-label="Select stego image file"
            onChange={onFileChange}
          />
        </div>

        {/* password */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--text-dim)", marginBottom: 6 }}>
            DECRYPTION KEY (IF ENCRYPTED)
          </div>
          <div className="t-input-wrap">
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="PHRASE_VALIDATION_REQ"
              aria-label="Decryption password"
            />
          </div>
        </div>

        {/* action */}
        <button className="btn-primary" style={{ width: "100%" }} onClick={onReveal}>
          [EXECUTE_REVEAL]
        </button>

        {/* extracted message */}
        {extracted && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 6 }}>
              EXTRACTED_PAYLOAD
            </div>
            <div className="terminal-readout" style={{ color: "var(--accent-2)", wordBreak: "break-all" }}>
              {extracted}
            </div>
          </div>
        )}

        {/* error */}
        {error && (
          <div style={{
            marginTop: 12,
            background: "rgba(255,60,60,0.06)",
            border: "1px solid rgba(255,60,60,0.15)",
            borderRadius: 4,
            padding: "10px 12px",
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--danger)", letterSpacing: "0.08em" }}>
              [NO HIDDEN MESSAGE FOUND — OR DECRYPTION FAILED]
            </div>
            <div style={{ fontSize: 10, color: "var(--muted-2)", marginTop: 4 }}>{error}</div>
          </div>
        )}

        {/* debug panel */}
        {debugVisible && debugInfo && (
          <div className="terminal-readout" style={{ marginTop: 12, fontSize: 10 }}>
            <div>PARSED_LEN: {debugInfo.payloadLen ?? "n/a"}</div>
            <div>CAPACITY: {debugInfo.capacityBytes ?? "n/a"} bytes</div>
            <div>
              RAW_LEN_BYTES:{" "}
              {debugInfo.rawLenBytes
                ? Array.from(debugInfo.rawLenBytes).map(b => b.toString(16).padStart(2,"0")).join(" ")
                : "n/a"}
            </div>
          </div>
        )}
      </div>

      {/* right panel — analytics */}
      <div className="analytics-panel">
        <div className="analytics-title">PROCESS ANALYTICS</div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <div className="analytics-stat">
            <div className="k">CARRIER RESOLUTION</div>
            <div className="v">{imgDims ? `${imgDims.w}x${imgDims.h} PX` : "—"}</div>
          </div>
          <div className="analytics-stat">
            <div className="k">PAYLOAD SIZE</div>
            <div className="v">
              {debugInfo?.payloadLen ? `${(debugInfo.payloadLen / 1024).toFixed(1)} KB` : "—"}
            </div>
          </div>
        </div>

        {/* image preview */}
        <div className="image-preview" style={{ flex: 1, minHeight: 200 }}>
          {previewUrl ? (
            <img src={previewUrl} alt="Stego image preview" />
          ) : (
            <div style={{ color: "var(--muted)", fontSize: 10, letterSpacing: "0.08em", textAlign: "center" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" style={{ display: "block", margin: "0 auto 8px", opacity: 0.3 }}>
                <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.2"/>
                <circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M3 15l5-5 4 4 3-3 6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              NO_CARRIER_LOADED
            </div>
          )}
          <div className="image-preview-label">
            {previewUrl ? "PREVIEWING_CARRIER" : "AWAITING_INPUT"}
          </div>
        </div>

        {/* extracted status */}
        {extracted && (
          <div style={{
            background: "rgba(57,255,20,0.06)",
            border: "1px solid rgba(57,255,20,0.15)",
            borderRadius: 4,
            padding: "8px 12px",
            fontSize: 10,
            color: "var(--accent-2)",
            letterSpacing: "0.08em",
          }}>
            ● PAYLOAD_EXTRACTED_SUCCESSFULLY
          </div>
        )}
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />
    </>
  );
}
