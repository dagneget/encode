/* AES helpers using Web Crypto API
- PBKDF2 for key derivation
- AES-GCM for encryption (12-byte IV)
- The .enc format used by the app: [magic(4)]['CTK1'][salt(16)][iv(12)][ciphertext]
*/

export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const PBKDF2_ITER = 100000;
export const MAGIC_HEADER = "CTK1";

const enc = new TextEncoder();
const dec = new TextDecoder();

function bufToHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function hex(bytes: Uint8Array) {
  // bytes.buffer can be ArrayBufferLike in some lib typings; cast to ArrayBuffer for TS
  return bufToHex(bytes.buffer as ArrayBuffer);
}

export function randomBytes(len: number) {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return b;
}

async function getKeyFromPassword(password: string, salt: Uint8Array) {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITER,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptArrayBuffer(
  buffer: ArrayBuffer,
  password: string,
) {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await getKeyFromPassword(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    buffer,
  );
  // output format: magic(4) + salt + iv + ciphertext
  const magic = enc.encode(MAGIC_HEADER);
  const out = new Uint8Array(
    magic.byteLength + salt.byteLength + iv.byteLength + cipher.byteLength,
  );
  let offset = 0;
  out.set(magic, offset);
  offset += magic.byteLength;
  out.set(salt, offset);
  offset += salt.byteLength;
  out.set(iv, offset);
  offset += iv.byteLength;
  out.set(new Uint8Array(cipher), offset);
  return {
    data: out.buffer,
    saltHex: hex(salt),
    ivHex: hex(iv),
  };
}

export async function decryptArrayBuffer(
  encrypted: ArrayBuffer,
  password: string,
) {
  const data = new Uint8Array(encrypted);
  // support both new format (with magic header) and old format (salt at 0)
  let shift = 0;
  if (data.byteLength >= 4) {
    try {
      const h = dec.decode(data.slice(0, 4));
      if (h === MAGIC_HEADER) shift = 4;
    } catch (_) {
      /* ignore decode problems */
    }
  }
  if (data.byteLength < shift + SALT_BYTES + IV_BYTES)
    throw new Error("File too small or corrupt");
  const salt = data.slice(shift, shift + SALT_BYTES);
  const iv = data.slice(shift + SALT_BYTES, shift + SALT_BYTES + IV_BYTES);
  const cipher = data.slice(shift + SALT_BYTES + IV_BYTES);
  const key = await getKeyFromPassword(password, salt);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    cipher,
  );
  return plain;
}

// Helpers for messages (strings)
export async function encryptStringMessage(message: string, password: string) {
  const buffer = enc.encode(message);
  return encryptArrayBuffer(buffer.buffer as ArrayBuffer, password);
}

export async function decryptStringMessage(
  encryptedBuffer: ArrayBuffer,
  password: string,
) {
  const plain = await decryptArrayBuffer(encryptedBuffer, password);
  return dec.decode(plain);
}

export function isWeakPassword(password: string) {
  return !password || password.length < 8;
}
