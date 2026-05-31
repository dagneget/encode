import React, { useRef, useState } from "react";
import {
  encodePayloadIntoImageData,
  capacityBytesFromImageData,
  decodePayloadFromImageData,
  readEmbeddedLength,
} from "../../utils/lsb";
import { encryptStringMessage, decryptStringMessage } from "../../utils/aes";
import { useToast } from "../ToastProvider";

function CapacityBar({ pct }: { pct: number }) {
  const total = 10;
  const filled = Math.round((pct / 100) * total);
  return (
    <div className="seg-bar" aria-label={`Capacity ${pct}%`}>
      {Array.from({ length: total }).map((_, i) => {
        const on = i < filled;
        const cls = on
          ? pct > 80 ? "filled danger"
          : pct > 50 ? "filled warn"
          : "filled"
          : "";
        return <div key={i} className={`seg-bar-cell ${cls}`} />;
      })}
    </div>
  );
}

export default function HideMessage() {
  const { show } = useToast();
  const [imageFile, setImageFile]       = useState<File | null>(null);
  const [message, setMessage]           = useState("");
  const [password, setPassword]         = useState("");
  const [encryptBefore, setEncryptBefore] = useState(true);
  const [capacity, setCapacity]         = useState<number | null>(null);
  const [imgDims, setImgDims]           = useState<{ w: number; h: number } | null>(null);
  const [previewUrl, setPreviewUrl]     = useState<string | null>(null);
  const [stegoUrl, setStegoUrl]         = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  async function loadImage(file: File) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = canvasRef.current!;
      canvas.width  = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setCapacity(capacityBytesFromImageData(imageData));
      setImgDims({ w: img.width, h: img.height });
      setPreviewUrl(canvas.toDataURL("image/png"));
    };
    img.src = url;
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!["image/png", "image/bmp"].includes(f.type)) {
      show("Only PNG or BMP (lossless) supported", "error");
      return;
    }
    setImageFile(f);
    await loadImage(f);
  }

  async function onHide() {
    if (!imageFile) return show("Select an image", "error");
    if (!message)   return show("Enter a message", "error");
    try {
      let payloadBytes = new TextEncoder().encode(message);
      if (encryptBefore) {
        const res = await encryptStringMessage(message, password);
        payloadBytes = new Uint8Array(res.data);
      }
      const canvas = canvasRef.current!;
      const ctx    = canvas.getContext("2d")!;
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const stego  = encodePayloadIntoImageData(imageData, payloadBytes);
      ctx.putImageData(stego, 0, 0);
      canvas.toBlob(b => {
        if (!b) return show("Failed to create stego image", "error");
        const a    = document.createElement("a");
        a.href     = URL.createObjectURL(b);
        a.download = imageFile.name.replace(/(\.png|\.bmp)$/i, "") + "_stego.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setStegoUrl(canvas.toDataURL("image/png"));
        show("Stego image created", "success");
      }, "image/png");
    } catch (e: any) {
      show("Failed to embed message: " + (e.message || e), "error");
    }
  }

  const usedBytes = new TextEncoder().encode(message).length;
  const cap       = capacity ?? 0;
  const pct       = cap ? Math.min(100, Math.round((usedBytes / cap) * 100)) : 0;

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
          aria-label="Select carrier image"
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
            {imageFile ? imageFile.name : "UPLOAD_CARRIER_FILE"}
          </div>
          <input
            type="file"
            accept="image/png,image/bmp"
            aria-label="Select carrier image file"
            onChange={onFileChange}
          />
        </div>

        {/* secret message */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--text-dim)" }}>SECRET MESSAGE</span>
            <span style={{ fontSize: 9, letterSpacing: "0.08em", color: "var(--muted-2)" }}>UTF-8 ENCODING</span>
          </div>
          <div className="t-input-wrap">
            <textarea
              rows={4}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Enter clandestine data..."
              aria-label="Secret message to hide"
            />
          </div>
        </div>

        {/* AES toggle + password */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: encryptBefore ? 10 : 0 }}>
          <span style={{ fontSize: 10, letterSpacing: "0.1em", color: "var(--text-dim)" }}>AES-256 PROTECTION</span>
          <label className="toggle" aria-label="Toggle AES-256 encryption">
            <input
              type="checkbox"
              checked={encryptBefore}
              onChange={e => setEncryptBefore(e.target.checked)}
            />
            <span className="toggle-slider" />
          </label>
          {encryptBefore && (
            <div className="t-input-wrap" style={{ flex: 1 }}>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="PASSWORD"
                aria-label="AES encryption password"
              />
            </div>
          )}
        </div>

        {/* capacity */}
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)" }}>CARRIER CAPACITY</span>
            <span style={{ fontSize: 10, color: pct > 80 ? "var(--danger)" : pct > 50 ? "var(--warn)" : "var(--accent)" }}>
              {pct}%
            </span>
          </div>
          <CapacityBar pct={pct} />
          <div style={{ fontSize: 9, color: "var(--muted-2)", marginTop: 4, letterSpacing: "0.06em" }}>
            {usedBytes} / {cap} bytes
          </div>
        </div>

        {/* action */}
        <div style={{ marginTop: 16 }}>
          <button className="btn-primary" style={{ width: "100%" }} onClick={onHide}>
            [EXECUTE_STEGO_MERGE]
          </button>
        </div>
      </div>

      {/* right panel — analytics */}
      <div className="analytics-panel">
        <div className="analytics-title">PROCESS ANALYTICS</div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <div className="analytics-stat">
            <div className="k">CARRIER RESOLUTION</div>
            <div className="v">
              {imgDims ? `${imgDims.w}x${imgDims.h} PX` : "—"}
            </div>
          </div>
          <div className="analytics-stat">
            <div className="k">PAYLOAD SIZE</div>
            <div className="v">
              {usedBytes > 0 ? `${(usedBytes / 1024).toFixed(1)} KB` : "—"}
            </div>
          </div>
        </div>

        {/* image preview */}
        <div className="image-preview" style={{ flex: 1, minHeight: 200 }}>
          {(stegoUrl || previewUrl) ? (
            <img
              src={stegoUrl || previewUrl!}
              alt={stegoUrl ? "Stego image preview" : "Carrier image preview"}
            />
          ) : (
            <div style={{ color: "var(--muted)", fontSize: 10, letterSpacing: "0.08em" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" style={{ display: "block", margin: "0 auto 8px", opacity: 0.3 }}>
                <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.2"/>
                <circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M3 15l5-5 4 4 3-3 6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              NO_CARRIER_LOADED
            </div>
          )}
          <div className="image-preview-label">
            {stegoUrl ? "STEGO_OUTPUT" : previewUrl ? "PREVIEWING_CARRIER" : "AWAITING_INPUT"}
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />
    </>
  );
}
