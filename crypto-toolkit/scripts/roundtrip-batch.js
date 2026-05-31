// Batch round-trip tests for LSB encode/decode across multiple image sizes and payloads
// Run with: node scripts/roundtrip-batch.js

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
  // header (4 bytes big-endian)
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

async function testImage(width, height){
  const pixels = width*height;
  const data = new Uint8ClampedArray(pixels*4);
  for(let i=0;i<data.length;i++) data[i] = Math.floor(Math.random()*256);
  const image = { data, width, height };
  const capacity = capacityBytesFromImageData(image);
  console.log('\n=== Image', width+'x'+height, 'pixels', pixels, 'capacity bytes', capacity);

  const smallMsg = 'hello';
  const smallPayload = new TextEncoder().encode(smallMsg);

  // non-encrypted small
  try{
    const stego = encodePayloadIntoImageData(image, smallPayload);
    const info = readEmbeddedLength(stego);
    const decoded = decodePayloadFromImageData(stego);
    const decodedText = new TextDecoder().decode(decoded);
    console.log('Small payload decode ok', decodedText === smallMsg, 'len', decoded.length);
  }catch(e){
    console.log('Small payload failed:', e.message);
  }

  // non-encrypted near-capacity (exact fit)
  try{
    const fitSize = capacity; // capacity is payload bytes available
    const fitPayload = new Uint8Array(fitSize);
    for(let i=0;i<fitSize;i++) fitPayload[i] = 65 + (i%26);
    const stego2 = encodePayloadIntoImageData(image, fitPayload);
    const info2 = readEmbeddedLength(stego2);
    const decoded2 = decodePayloadFromImageData(stego2);
    console.log('Exact-fit payload decode ok, len decoded', decoded2.length);
  }catch(e){
    console.log('Exact-fit payload failed:', e.message);
  }

  // payload exceeding capacity by 1 (should fail)
  try{
    const tooSize = Math.max(1, capacity + 1);
    const tooPayload = new Uint8Array(tooSize);
    encodePayloadIntoImageData(image, tooPayload);
    console.log('ERROR: Over-capacity payload unexpectedly succeeded');
  }catch(e){
    console.log('Over-capacity payload correctly failed:', e.message);
  }

  // encrypted small
  try{
    const pw = 'testpass';
    const encPayload = await encryptStringMessageLocal(smallMsg, pw);
    const stego3 = encodePayloadIntoImageData(image, new Uint8Array(encPayload));
    const decoded3 = decodePayloadFromImageData(stego3);
    const decText = await decryptStringMessageLocal(decoded3.buffer, pw);
    console.log('Encrypted small roundtrip ok, decrypted matches', decText === smallMsg);
  }catch(e){
    console.log('Encrypted small roundtrip failed:', e.message);
  }

  // encrypted near-capacity plaintext (compute max plaintext that can fit after encryption overhead)
  try{
    const overhead = 4 + 16 + 12 + 16; // magic + salt + iv + GCM tag
    const maxPlain = Math.max(0, capacity - overhead);
    if(maxPlain <= 0){
      console.log('No space for encrypted payload (maxPlain <= 0)');
    } else {
      const longMsg = 'A'.repeat(Math.min(maxPlain, 20000)); // limit to 20k so it doesn't take too long
      const encPayload2 = await encryptStringMessageLocal(longMsg, 'pw2');
      console.log('Encrypted payload length for longMsg:', encPayload2.byteLength, 'capacity', capacity);
      if(encPayload2.byteLength > capacity){
        console.log('Encrypted payload too large to embed, skipping');
      } else {
        const stego4 = encodePayloadIntoImageData(image, new Uint8Array(encPayload2));
        const decoded4 = decodePayloadFromImageData(stego4);
        const decText2 = await decryptStringMessageLocal(decoded4.buffer, 'pw2');
        console.log('Encrypted large roundtrip ok, decrypted matches', decText2 === longMsg, 'decoded len', decoded4.length);
      }
    }
  }catch(e){
    console.log('Encrypted near-capacity test failed:', e.message);
  }
}

async function runAll(){
  const sizes = [4,8,16,32,64,128,256];
  for(const n of sizes){
    await testImage(n,n);
  }
}

runAll().then(()=>console.log('\nBatch tests completed')).catch(e=>console.error('Fatal', e));
