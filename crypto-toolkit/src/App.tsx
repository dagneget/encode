import React, { useEffect, useState } from "react";
import EncryptPanel from "./components/FileEncryptor/EncryptPanel";
import DecryptPanel from "./components/FileEncryptor/DecryptPanel";
import HashVisualizer from "./components/HashVisualizer/HashVisualizer";
import StegoPanel from "./components/Steganography/StegoPanel";
import { ToastProvider } from "./components/ToastProvider";

type TabId = "encrypt" | "hash" | "stego";

const tabs: { id: TabId; label: string }[] = [
  { id: "encrypt", label: "ENCRYPT" },
  { id: "hash",    label: "HASH"    },
  { id: "stego",   label: "STEGO"   },
];

/* ── sidebar nav items ── */
type SideItem = { id: string; label: string; icon: React.ReactNode };

function IconGrid() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="1" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="8" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="1" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <rect x="8" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2"/>
    </svg>
  );
}
function IconLock() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="3" y="6" width="8" height="7" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.2"/>
    </svg>
  );
}
function IconKey() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="5.5" cy="5.5" r="3" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M7.5 7.5L12 12M9.5 9.5L11 11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}
function IconList() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M2 4h10M2 7h10M2 10h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}

const sideItems: SideItem[] = [
  { id: "dashboard", label: "DASHBOARD", icon: <IconGrid /> },
  { id: "vault",     label: "VAULT",     icon: <IconLock /> },
  { id: "keygen",    label: "KEYGEN",    icon: <IconKey />  },
  { id: "logs",      label: "LOGS",      icon: <IconList /> },
];

/* ── tab → sidebar mapping ── */
const tabToSide: Record<TabId, string> = {
  encrypt: "vault",
  hash:    "dashboard",
  stego:   "dashboard",
};

export default function App() {
  const [tab, setTab] = useState<TabId>("encrypt");
  const [sideActive, setSideActive] = useState("vault");
  const [clock, setClock] = useState(() => new Date().toTimeString().slice(0,8));

  /* sync sidebar highlight with tab */
  useEffect(() => {
    setSideActive(tabToSide[tab]);
  }, [tab]);

  /* live clock */
  useEffect(() => {
    const id = setInterval(() => setClock(new Date().toTimeString().slice(0,8)), 1000);
    return () => clearInterval(id);
  }, []);

  /* keyboard shortcuts */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
      if (e.key === "1") setTab("encrypt");
      if (e.key === "2") setTab("hash");
      if (e.key === "3") setTab("stego");
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  /* sidebar only shown on encrypt / stego */
  const hasSidebar = tab !== "hash";

  return (
    <ToastProvider>
      <div className="app-shell">

        {/* ── top nav ── */}
        <header className="top-nav">
          <span className="logo-mark">[CRYPTOVAULT]</span>

          <nav className="nav-tabs" aria-label="Main navigation">
            {tabs.map(t => (
              <button
                key={t.id}
                className={"nav-tab " + (tab === t.id ? "active" : "")}
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="nav-icons">
            {/* terminal icon */}
            <button className="nav-icon-btn" aria-label="Terminal" title="Terminal">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="1" y="1" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M4 5l2 2-2 2M7.5 9h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            {/* settings icon */}
            <button className="nav-icon-btn" aria-label="Settings" title="Settings">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.93 2.93l1.06 1.06M10.01 10.01l1.06 1.06M2.93 11.07l1.06-1.06M10.01 3.99l1.06-1.06" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </header>

        {/* ── body ── */}
        <div className="body-layout">

          {/* sidebar — only on encrypt & stego tabs */}
          {hasSidebar && (
            <aside className="sidebar" aria-label="Sidebar navigation">
              <div className="sidebar-user">
                <div className="sidebar-user-name">OPERATOR_01</div>
                <div className="sidebar-user-status">● SECURE_SESSION_ACTIVE</div>
              </div>

              <nav className="sidebar-nav">
                {sideItems.map(item => (
                  <button
                    key={item.id}
                    className={"sidebar-item " + (sideActive === item.id ? "active" : "")}
                    onClick={() => setSideActive(item.id)}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </nav>

              <div className="sidebar-footer">
                <button className="wipe-btn">[INIT_WIPE]</button>
              </div>
            </aside>
          )}

          {/* main content */}
          <main className="main-content" key={tab}>
            {tab === "encrypt" && (
              <div className="fade-up">
                <div className="page-header">
                  <div className="page-tag">MODULE_01: FILE_ENCRYPTOR</div>
                  <h1 className="page-title">OPERATION:<br/>SECURE_ENC</h1>
                  <div className="page-subtitle">
                    AES-256-GCM / 96-BIT NONCE / PBKDF2 DERIVATION ACTIVE
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <EncryptPanel />
                  <DecryptPanel />
                </div>

                <div className="enc-footer">
                  <span><span className="k">CPU_USAGE: </span><span className="v">■■ 14.2%</span></span>
                  <span><span className="k">MEM_FREE: </span><span className="v">4.2GB / 16GB</span></span>
                  <span style={{ marginLeft: "auto" }}>
                    <span className="k">● SYSTEM_IDLE </span>
                    <span className="v">*TIMESTAMP: {new Date().toISOString().replace("T"," ").slice(0,19)}_UTC</span>
                  </span>
                  <span><span className="v accent" style={{ color: "var(--accent-2)" }}>v4.2.0-STABLE</span></span>
                </div>
              </div>
            )}

            {tab === "hash" && (
              <div className="fade-up hash-page">
                <HashVisualizer />
              </div>
            )}

            {tab === "stego" && (
              <div className="fade-up">
                <StegoPanel />
              </div>
            )}
          </main>
        </div>

        {/* ── status bar ── */}
        <footer className="status-bar" aria-label="System status">
          <span className="status-bar-item">
            <span className="k">SYSTEM_CLK:</span>
            <span className="v">{clock}</span>
          </span>
          <span className="status-bar-item">
            <span className="k">LATENCY:</span>
            <span className="v">12MS</span>
          </span>
          <span className="status-bar-item" style={{ marginLeft: "auto" }}>
            <span className="k">ENCRYPTION:</span>
            <span className="v accent" style={{ color: "var(--accent)" }}>AES-256-GCM</span>
          </span>
          <span className="status-bar-item">
            <span className="k">STATUS:</span>
            <span className="v ok">LISTENING_FOR_INPUT...</span>
          </span>
        </footer>

      </div>
    </ToastProvider>
  );
}
