import React, { useEffect, useState } from "react";
import { md5Hex, sha1Hex, sha256Hex, sha512Hex, bitDiff } from "../../utils/hash";
import CryptoJS from "crypto-js";
import { useToast } from "../ToastProvider";

/* ── status dots ── */
function StatusDots({ count, total, variant }: { count: number; total: number; variant: "danger" | "warn" | "ok" }) {
  return (
    <div className="status-dots" aria-label={`${count} of ${total} dots active`}>
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`status-dot ${i < count ? "on " + (variant === "ok" ? "" : variant) : ""}`} />
      ))}
    </div>
  );
}

/* ── copy icon ── */
function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <rect x="4" y="4" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M1 9V2a1 1 0 0 1 1-1h7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}

type HashEntry = {
  id: string;
  algo: string;
  value: string;
  status: "BROKEN" | "WEAK" | "SECURE";
  dots: number;
  dotTotal: number;
  dotVariant: "danger" | "warn" | "ok";
};

export default function HashVisualizer() {
  const { show } = useToast();
  const [text, setText]     = useState("Hello, world!");
  const [md5, setMd5]       = useState("");
  const [sha1, setSha1]     = useState("");
  const [sha256, setSha256] = useState("");
  const [sha512, setSha512] = useState("");

  /* debounced hashing */
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      if (!alive) return;
      setMd5(md5Hex(text));
      setSha1(await sha1Hex(text));
      setSha256(await sha256Hex(text));
      setSha512(await sha512Hex(text));
    }, 100);
    return () => { alive = false; clearTimeout(t); };
  }, [text]);

  /* avalanche */
  const [mutated, setMutated]   = useState("");
  const [mutSha, setMutSha]     = useState("");
  useEffect(() => {
    if (!text) { setMutated(""); return; }
    const i   = text.length - 1;
    const alt = text[i] === "a" ? "b" : "a";
    const m   = text.substring(0, i) + alt;
    setMutated(m);
    sha256Hex(m).then(setMutSha);
  }, [text]);

  const shaDiffBits   = bitDiff(sha256 || "", mutSha || "");
  const changedBits   = shaDiffBits.filter(b => !b.eq).length;
  const pctChanged    = shaDiffBits.length ? Math.round((changedBits / shaDiffBits.length) * 100) : 0;

  /* MD5 collision */
  const [coll1, setColl1]     = useState<string | null>(null);
  const [coll2, setColl2]     = useState<string | null>(null);
  const [collMd5, setCollMd5] = useState<string | null>(null);

  async function loadCollisionDemo() {
    try {
      const r  = await fetch("/md5_collision.json");
      const j  = await r.json();
      const c1 = (j.coll1_hex || "").replace(/\s+/g, "");
      const c2 = (j.coll2_hex || "").replace(/\s+/g, "");
      setColl1(c1);
      setColl2(c2);
      const m1 = CryptoJS.MD5(CryptoJS.enc.Hex.parse(c1)).toString(CryptoJS.enc.Hex);
      const m2 = CryptoJS.MD5(CryptoJS.enc.Hex.parse(c2)).toString(CryptoJS.enc.Hex);
      setCollMd5(m1 === m2 ? m1 : m1 + " / " + m2);
    } catch (e: any) {
      show("Failed to load collision demo", "error");
    }
  }

  function copyHex(val: string) {
    navigator.clipboard.writeText(val)
      .then(() => show("Copied to clipboard", "success"))
      .catch(() => show("Copy failed", "error"));
  }

  const hashes: HashEntry[] = [
    { id: "md5",    algo: "MD5",    value: md5,    status: "BROKEN", dots: 1, dotTotal: 4, dotVariant: "danger" },
    { id: "sha1",   algo: "SHA-1",  value: sha1,   status: "WEAK",   dots: 2, dotTotal: 4, dotVariant: "warn"   },
    { id: "sha256", algo: "SHA-256",value: sha256, status: "SECURE", dots: 3, dotTotal: 4, dotVariant: "ok"     },
    { id: "sha512", algo: "SHA-512",value: sha512, status: "SECURE", dots: 4, dotTotal: 4, dotVariant: "ok"     },
  ];

  const statusVariant = (s: HashEntry["status"]) =>
    s === "BROKEN" ? "broken" : s === "WEAK" ? "weak" : "secure";

  return (
    <div>
      {/* page header */}
      <div className="page-header">
        <div className="page-tag">MODULE_02: HASH_GENERATOR</div>
        <h1 className="page-title">CRYPTOGRAPHIC<br/>DIGEST</h1>
        <p style={{ fontSize: 12, color: "var(--muted-2)", margin: "8px 0 0", lineHeight: 1.6, maxWidth: 520 }}>
          Execute real-time message authentication codes and secure hashing algorithms. Monitor
          bit-level variance through the active avalanche monitor.
        </p>
      </div>

      {/* input buffer */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <div className="input-buffer-label">
            <div className="dot" />
            INPUT_BUFFER
          </div>
          <span className="byte-counter">BYTES: {new TextEncoder().encode(text).length.toLocaleString()} / ACTIVE_SESSION</span>
        </div>

        <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
          <div className="t-input-wrap">
            <textarea
              aria-label="Text to hash"
              rows={5}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Enter plaintext for real-time cryptographic analysis..."
              style={{ borderRadius: 0, border: "none", borderBottom: "1px solid var(--border)", resize: "none" }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "10px 12px" }}>
            <button className="btn-ghost" onClick={() => setText("")}>CLEAR_CACHE</button>
            <button className="btn-accent" onClick={() => {
              setMd5(md5Hex(text));
              sha1Hex(text).then(setSha1);
              sha256Hex(text).then(setSha256);
              sha512Hex(text).then(setSha512);
            }}>COMMIT_HASH</button>
          </div>
        </div>
      </div>

      {/* algorithm stack */}
      <div className="algo-stack-title">ALGORITHM_STACK</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {hashes.map(h => (
          <div key={h.id} className="hash-card">
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span className="hash-algo">{h.algo}</span>
                  <span className={"status-badge " + statusVariant(h.status)}>
                    STATUS: {h.status}
                  </span>
                </div>
                <div
                  className="hash-value"
                  onClick={() => copyHex(h.value)}
                  title="Click to copy"
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === "Enter" && copyHex(h.value)}
                  aria-label={`${h.algo} hash value, click to copy`}
                >
                  {h.value || "—"}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, flexShrink: 0 }}>
                <StatusDots count={h.dots} total={h.dotTotal} variant={h.dotVariant} />
                <button
                  className="btn-ghost"
                  style={{ padding: "4px 8px" }}
                  onClick={() => copyHex(h.value)}
                  aria-label={`Copy ${h.algo} hash`}
                >
                  <CopyIcon />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* avalanche monitor */}
      <div className="avalanche-panel">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
          <div>
            <div className="avalanche-title">AVALANCHE_MONITOR</div>
            <div className="avalanche-sub">Analyzing bit-level sensitivity between dual inputs</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 2 }}>VARIANCE_DETECTOR</div>
            <div className="avalanche-variance">{pctChanged}%<span>DIFF</span></div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {/* input A */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-2)" }} />
              <span style={{ fontSize: 10, color: "var(--muted-2)", letterSpacing: "0.08em" }}>
                INPUT_A: "{text.slice(0, 20)}{text.length > 20 ? "…" : ""}"
              </span>
            </div>
            <div className="hex-block" style={{ background: "rgba(0,0,0,0.2)", padding: "8px 10px", borderRadius: 4, border: "1px solid var(--border)" }}>
              {sha256.slice(0, 32) || "—"}
              <br />
              {sha256.slice(32) || ""}
            </div>
          </div>

          {/* input B */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-2)" }} />
              <span style={{ fontSize: 10, color: "var(--muted-2)", letterSpacing: "0.08em" }}>
                INPUT_B: "{mutated.slice(0, 20)}{mutated.length > 20 ? "…" : ""}"
              </span>
            </div>
            <div className="hex-block" style={{ background: "rgba(0,0,0,0.2)", padding: "8px 10px", borderRadius: 4, border: "1px solid var(--border)" }}>
              {mutSha.slice(0, 32) || "—"}
              <br />
              {mutSha.slice(32) || ""}
            </div>
          </div>
        </div>

        <div className="avalanche-meta">
          <div className="avalanche-meta-item">
            <div className="label">HAMMING_DISTANCE:</div>
            <div className="value">{changedBits} bits</div>
          </div>
          <div className="avalanche-meta-item">
            <div className="label">ENTROPY_LOSS:</div>
            <div className="value">{pctChanged < 45 ? "HIGH" : "0.00%"}</div>
          </div>
          <div className="avalanche-meta-item">
            <div className="label">BIT_CORRELATION:</div>
            <div className={"value " + (pctChanged < 40 ? "fail" : "ok")}>
              {pctChanged < 40 ? "FAILURE" : "PASS"}
            </div>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <button className="btn-ghost" onClick={() => {
              sha256Hex(text).then(setSha256);
              sha256Hex(mutated).then(setMutSha);
            }}>REFRESH_DELTA</button>
          </div>
        </div>
      </div>

      {/* MD5 collision */}
      <div className="panel" style={{ marginTop: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--danger)", letterSpacing: "0.06em" }}>
              COLLISION DETECTED — Two different inputs, identical hash
            </div>
            <div style={{ fontSize: 10, color: "var(--muted-2)", marginTop: 4 }}>
              MD5 is broken: collisions allow two different inputs to have the same hash; do not use MD5 for security.
            </div>
          </div>
          <button className="btn-ghost" onClick={loadCollisionDemo}>Load packaged demo</button>
        </div>

        {coll1 && coll2 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 8 }}>
            <div>
              <div style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 4 }}>BLOCK_A (HEX)</div>
              <div className="hex-block" style={{ background: "rgba(0,0,0,0.2)", padding: "8px 10px", borderRadius: 4, border: "1px solid var(--border)", maxHeight: 100, overflow: "auto" }}>
                {coll1}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 4 }}>BLOCK_B (HEX)</div>
              <div className="hex-block" style={{ background: "rgba(0,0,0,0.2)", padding: "8px 10px", borderRadius: 4, border: "1px solid var(--border)", maxHeight: 100, overflow: "auto" }}>
                {coll2}
              </div>
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <div style={{ fontSize: 9, letterSpacing: "0.1em", color: "var(--muted-2)", marginBottom: 4 }}>SHARED_MD5</div>
              <div className="hex-block" style={{ color: "var(--danger)" }}>{collMd5}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
