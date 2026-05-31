import React, { useState } from "react";
import HideMessage from "./HideMessage";
import RevealMessage from "./RevealMessage";

export default function StegoPanel() {
  const [mode, setMode] = useState<"hide" | "reveal">("hide");

  return (
    <div>
      {/* page header */}
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 className="page-title" style={{ fontSize: 40 }}>STEGO_ENGINE</h1>
            <div className="page-subtitle">
              ADVANCED LEAST SIGNIFICANT BIT (LSB) ENCODING // 256-BIT AES LAYER
            </div>
          </div>

          {/* mode toggle */}
          <div className="stego-tabs" role="tablist" aria-label="Steganography mode">
            <button
              className={"stego-tab " + (mode === "hide" ? "active" : "")}
              onClick={() => setMode("hide")}
              role="tab"
              aria-selected={mode === "hide"}
            >
              HIDE<br/>MESSAGE
            </button>
            <button
              className={"stego-tab " + (mode === "reveal" ? "active" : "")}
              onClick={() => setMode("reveal")}
              role="tab"
              aria-selected={mode === "reveal"}
            >
              REVEAL<br/>MESSAGE
            </button>
          </div>
        </div>
      </div>

      {/* two-column layout */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        {mode === "hide" ? <HideMessage /> : <RevealMessage />}
      </div>

      {/* footer */}
      <div className="stego-footer">
        <span><span className="k">ENGINE: </span><span className="v">LSB-CRYPTO-v2</span></span>
        <span><span className="k">FORMAT SUPPORT: </span><span className="v">PNG, BMP, TIFF</span></span>
        <span><span className="k">ENCODING: </span><span className="v">AES-256-GCM</span></span>
        <span><span className="k">INTEGRITY: </span><span className="v ok">SHA-512 VERIFIED</span></span>
      </div>
    </div>
  );
}
