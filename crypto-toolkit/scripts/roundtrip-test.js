// Round-trip test script for LSB encode/decode (non-encrypted and encrypted)
// Run with: node scripts/roundtrip-test.js

const { TextEncoder, TextDecoder, crypto } = globalThis;

function capacityBytesFromImageData(imageData){
  const pixels = imageData.data.length / 4;
  const usableChannels = pixels * 3;
  const bytes = Math.floor(usableChannels / 8);
  return Math.max(0, bytes - 4);
}

function encodePayloadIntoImageData(imageData, payload){
  const capacity = capacityBytesFromImageData(imageData);
  if(payload.byteLength > capacity) throw new Error('Payload too large for this image');
  const totalBits = (payload.byteLength + 4) * 8;
  const out = new Uint8ClampedArray(imageData.data);
  // header
  const header = new Uint8Array(4);
  const len = payload.byteLength;
  header[0] = (len >>> 24) & 0xff;
  header[1] = (len >>> 16) & 0xff;
  header[2] = (len >>> 8) & 0xff;
  header[3] = (len) & 0xff;
  const full = new Uint8Array(4 + payload.byteLength);
  full.set(header,0);
  full.set(payload,4);

  let bitIndex = 0;
  for(let i=0;i<out.length && bitIndex< totalBits;i++){
    const channel = i % 4;
    if(channel === 3) continue;
    const byteIndex = Math.floor(bitIndex / 8);
    const bitInByte = 7 - (bitIndex % 8);
    const bit = (full[byteIndex] >> bitInByte) & 1;
    out[i] = (out[i] & 0xFE) | bit;
    bitIndex++;
  }
  return { data: out, width: imageData.width, height: imageData.height };
}

function decodePayloadFromImageData(imageData){
  const data = imageData.data;
  const usableBits = [];
  for(let i=0;i<data.length;i++){
    const channel = i % 4;
    if(channel === 3) continue;
    usableBits.push(data[i] & 1);
  }
  if(usableBits.length < 32) throw new Error('Image too small or corrupt');
  const lenBytes = new Uint8Array(4);
  for(let b=0;b<4;b++){
    let byte = 0;
    for(let bit=0;bit<8;bit++){
      const bitVal = usableBits[b*8 + bit];
      byte = (byte << 1) | bitVal;
    }
    lenBytes[b] = byte;
  }
  const payloadLen = lenBytes[0]*0x1000000 + (lenBytes[1]<<16) + (lenBytes[2]<<8) + lenBytes[3];
  if(payloadLen <=0 || payloadLen > 20_000_000) throw new Error('Unreasonable payload length');
  const totalBitsNeeded = (4 + payloadLen) * 8;
  if(usableBits.length < totalBitsNeeded) throw new Error('Image does not contain full payload');
  const out = new Uint8Array(payloadLen);
  for(let i=0;i<payloadLen;i++){
    let byte = 0;
    for(let bit=0;bit<8;bit++){
      const bitVal = usableBits[(4*8) + (i*8) + bit];
      byte = (byte << 1) | bitVal;
    }
    out[i] = byte;
  }
  return out;
}

function readEmbeddedLength(imageData){
  const data = imageData.data;
  const usableBits = [];
  for(let i=0;i<data.length;i++){
    const channel = i%4; if(channel===3) continue; usableBits.push(data[i]&1);
  }
  if(usableBits.length < 32) return { payloadLen: null, capacityBytes: capacityBytesFromImageData(imageData), rawLenBytes: null };
  const lenBytes = new Uint8Array(4);
  for(let b=0;b<4;b++){
    let byte = 0;
    for(let bit=0;bit<8;bit++){
      const bitVal = usableBits[b*8 + bit];
      byte = (byte << 1) | bitVal;
    }
    lenBytes[b] = byte;
  }
  const payloadLen = lenBytes[0]*0x1000000 + (lenBytes[1]<<16) + (lenBytes[2]<<8) + lenBytes[3];
  return { payloadLen, capacityBytes: capacityBytesFromImageData(imageData), rawLenBytes: lenBytes };
}

async function encryptStringMessageLocal(message, password){
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name:'PBKDF2', salt: salt.buffer, iterations:100000, hash:'SHA-256'}, baseKey, {name:'AES-GCM', length:256}, false, ['encrypt']);
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, enc.encode(message));
  const magic = new TextEncoder().encode('CTK1');
  const out = new Uint8Array(magic.byteLength + salt.byteLength + iv.byteLength + cipher.byteLength);
  let offset = 0; out.set(magic, offset); offset += magic.byteLength; out.set(salt, offset); offset += salt.byteLength; out.set(iv, offset); offset += iv.byteLength; out.set(new Uint8Array(cipher), offset);
  return out;
}

async function decryptStringMessageLocal(buffer, password){
  const dec = new TextDecoder();
  const data = new Uint8Array(buffer);
  let shift = 0; try{ const h = dec.decode(data.slice(0,4)); if(h==='CTK1') shift=4 }catch(_){}
  const salt = data.slice(shift, shift+16);
  const iv = data.slice(shift+16, shift+16+12);
  const cipher = data.slice(shift+16+12);
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password),'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name:'PBKDF2', salt: salt.buffer, iterations:100000, hash:'SHA-256'}, baseKey, {name:'AES-GCM', length:256}, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv}, key, cipher);
  return new TextDecoder().decode(plain);
}

async function run(){
  console.log('Round-trip test start');
  const width = 64, height = 64;
  const pixels = width*height;
  const data = new Uint8ClampedArray(pixels*4);
  for(let i=0;i<data.length;i++) data[i] = Math.floor(Math.random()*256);
  const image = { data, width, height };
  const capacity = capacityBytesFromImageData(image);
  console.log('Image:', width+'x'+height, 'pixels', pixels, 'capacity bytes', capacity);

  const message = 'Hello — round-trip test at ' + new Date().toISOString();
  const payload = new TextEncoder().encode(message);
  console.log('Plain payload bytes:', payload.length, 'message:', message);

  // non-encrypted round-trip
  try{
    const stego = encodePayloadIntoImageData(image, payload);
    const info = readEmbeddedLength(stego);
    console.log('Embedded length info:', info);
    const decoded = decodePayloadFromImageData(stego);
    const decodedText = new TextDecoder().decode(decoded);
    console.log('Decoded text matches:', decodedText === message);
    console.log('Decoded text:', decodedText);
  }catch(e){
    console.error('Non-encrypted round-trip failed:', e);
  }

  // encrypted round-trip
  try{
    const pw = 's3cr3t-passphrase';
    const encryptedPayload = await encryptStringMessageLocal(message, pw);
    console.log('Encrypted payload bytes:', encryptedPayload.byteLength);
    // embed encrypted payload (as-is)
    const stego2 = encodePayloadIntoImageData(image, new Uint8Array(encryptedPayload));
    const info2 = readEmbeddedLength(stego2);
    console.log('Embedded (encrypted) length info:', info2);
    const decoded2 = decodePayloadFromImageData(stego2);
    console.log('Decoded encrypted bytes length:', decoded2.length);
    const decrypted = await decryptStringMessageLocal(decoded2.buffer, pw);
    console.log('Decrypted matches original:', decrypted === message);
    console.log('Decrypted text:', decrypted);
  }catch(e){
    console.error('Encrypted round-trip failed:', e);
  }

  console.log('Round-trip test end');
}

run().catch(e=>{ console.error('Fatal error', e) });
