import CryptoJS from 'crypto-js'

const enc = new TextEncoder()

export function md5Hex(text: string){
  return CryptoJS.MD5(text).toString(CryptoJS.enc.Hex)
}

async function subtleHash(name: AlgorithmIdentifier, message: string){
  const buf = enc.encode(message)
  const hash = await crypto.subtle.digest(name, buf)
  return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('')
}

export async function sha1Hex(text: string){ return subtleHash('SHA-1', text) }
export async function sha256Hex(text: string){ return subtleHash('SHA-256', text) }
export async function sha512Hex(text: string){ return subtleHash('SHA-512', text) }

export function hexToBin(hex: string){
  return hex.split('').reduce((acc, ch, idx) => {
    if(idx % 2 === 0) acc.push(hex.substr(idx, 2))
    return acc
  }, [] as string[]).map(h => parseInt(h, 16).toString(2).padStart(8,'0')).join('')
}

export function bitDiff(hexA: string, hexB: string){
  const a = hexToBin(hexA)
  const b = hexToBin(hexB)
  const len = Math.max(a.length, b.length)
  const out: {bit:string, eq:boolean}[] = []
  for(let i=0;i<len;i++){
    const ba = a[i] || '0'
    const bb = b[i] || '0'
    out.push({bit: ba === bb ? '0' : '1', eq: ba===bb})
  }
  return out
}
