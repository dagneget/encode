/* LSB steganography utilities
- encodePayloadIntoImage(imageData, payloadUint8Array)
- decodePayloadFromImage(imageData) => Uint8Array

Format embedded: [4 bytes big-endian length][payload bytes]
We use 1 LSB per color channel (R, G, B) and skip alpha.
*/

export function capacityBytesFromImageData(imageData: ImageData) {
  const pixels = imageData.data.length / 4;
  const usableChannels = pixels * 3;
  const bytes = Math.floor(usableChannels / 8);
  // reserve 4 bytes for length header
  return Math.max(0, bytes - 4);
}

function getWritableIndices(length: number) {
  // not used
  return [];
}

export function encodePayloadIntoImageData(
  imageData: ImageData,
  payload: Uint8Array,
) {
  const capacity = capacityBytesFromImageData(imageData);
  if (payload.byteLength > capacity)
    throw new Error("Payload too large for this image");
  const totalBits = (payload.byteLength + 4) * 8;
  const out = new Uint8ClampedArray(imageData.data);
  // build bytes array with 4-byte length header
  const header = new Uint8Array(4);
  const len = payload.byteLength;
  header[0] = (len >>> 24) & 0xff;
  header[1] = (len >>> 16) & 0xff;
  header[2] = (len >>> 8) & 0xff;
  header[3] = len & 0xff;
  const full = new Uint8Array(4 + payload.byteLength);
  full.set(header, 0);
  full.set(payload, 4);

  // iterate bits and write into R,G,B channels LSB
  let bitIndex = 0;
  for (let i = 0; i < out.length && bitIndex < totalBits; i++) {
    const channel = i % 4;
    if (channel === 3) continue; // skip alpha
    const byteIndex = Math.floor(bitIndex / 8);
    const bitInByte = 7 - (bitIndex % 8);
    const bit = (full[byteIndex] >> bitInByte) & 1;
    out[i] = (out[i] & 0xfe) | bit;
    bitIndex++;
  }

  return new ImageData(out, imageData.width, imageData.height);
}

export function decodePayloadFromImageData(imageData: ImageData) {
  const data = imageData.data;
  // decode all bits into bytes
  const usableBits: number[] = [];
  for (let i = 0; i < data.length; i++) {
    const channel = i % 4;
    if (channel === 3) continue;
    usableBits.push(data[i] & 1);
  }
  if (usableBits.length < 32) throw new Error("Image too small or corrupt");

  // reconstruct length
  const lenBytes = new Uint8Array(4);
  for (let b = 0; b < 4; b++) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) {
      const bitVal = usableBits[b * 8 + bit];
      byte = (byte << 1) | bitVal;
    }
    lenBytes[b] = byte;
  }

  // reconstruct payload length as unsigned 32-bit to avoid negative values from bitwise shifts
  const payloadLen =
    lenBytes[0] * 0x1000000 +
    (lenBytes[1] << 16) +
    (lenBytes[2] << 8) +
    lenBytes[3];
  if (payloadLen <= 0 || payloadLen > 20_000_000)
    throw new Error("Unreasonable payload length");
  const totalBitsNeeded = (4 + payloadLen) * 8;
  if (usableBits.length < totalBitsNeeded)
    throw new Error("Image does not contain full payload");
  const out = new Uint8Array(payloadLen);
  for (let i = 0; i < payloadLen; i++) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) {
      const bitVal = usableBits[4 * 8 + i * 8 + bit];
      byte = (byte << 1) | bitVal;
    }
    out[i] = byte;
  }
  return out;
}

export function readEmbeddedLength(imageData: ImageData) {
  // returns parsed length and some helpful metrics
  const data = imageData.data;
  const usableBits: number[] = [];
  for (let i = 0; i < data.length; i++) {
    const channel = i % 4;
    if (channel === 3) continue;
    usableBits.push(data[i] & 1);
  }
  if (usableBits.length < 32)
    return {
      payloadLen: null,
      capacityBytes: capacityBytesFromImageData(imageData),
      rawLenBytes: null,
    };
  const lenBytes = new Uint8Array(4);
  for (let b = 0; b < 4; b++) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) {
      const bitVal = usableBits[b * 8 + bit];
      byte = (byte << 1) | bitVal;
    }
    lenBytes[b] = byte;
  }
  const payloadLen =
    lenBytes[0] * 0x1000000 +
    (lenBytes[1] << 16) +
    (lenBytes[2] << 8) +
    lenBytes[3];
  const capacity = capacityBytesFromImageData(imageData);
  return { payloadLen, capacityBytes: capacity, rawLenBytes: lenBytes };
}
