# Cryptography Security Toolkit

Client-side Cryptography Security Toolkit — React + TypeScript + Tailwind

Features
- File Encrypt / Decrypt (AES-256-GCM, PBKDF2 key derivation)
- Hash Collision Visualizer (MD5, SHA-1, SHA-256, SHA-512)
- LSB Steganography (PNG/BMP) with optional AES encryption of the payload

Security note
- All cryptographic operations run in the browser. No data is uploaded to any server.
- Keys and passphrases are never stored by this app — you are responsible for keeping them safe.

Quick start
1. Install dependencies:

```bash
npm install
```

2. Start dev server:

```bash
npm run dev
```

3. Open the URL reported by Vite (usually http://localhost:5173)

Notes
- This scaffold uses the Web Crypto API (`SubtleCrypto`) for AES and hashing where possible.
- Some features (MD5 demo pair) may require an internet connection to fetch large example files; the app is fully functional offline for typical workflows.

Project structure
```
crypto-toolkit/
├── src/
│   ├── components/
│   │   ├── FileEncryptor/
│   │   ├── HashVisualizer/
│   │   └── Steganography/
│   └── utils/
├── public/
├── package.json
└── README.md
```
