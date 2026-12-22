// Incremental SHA-256, so files of any size can be fingerprinted without loading them into memory.
// The browser's built-in hash needs the whole file at once. Checked against it in tests/.
const K = new Uint32Array(64); { let n = 0; const f = x => (x - Math.floor(x)) * 4294967296 | 0; for (let p = 2; n < 64; p++) { let ok = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { ok = false; break; } if (ok) K[n++] = f(Math.cbrt(p)); } }
export class Sha256 {
  constructor() { this.h = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]); this.b = new Uint8Array(64); this.n = 0; this.len = 0; this.w = new Int32Array(64); }
  block(u, o) {
    const w = this.w, h = this.h; for (let i = 0; i < 16; i++, o += 4) w[i] = u[o] << 24 | u[o + 1] << 16 | u[o + 2] << 8 | u[o + 3];
    for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0; }
    let [a, b, c, d, e, f, g, q] = h; for (let i = 0; i < 64; i++) { const t = q + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, s = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0; q = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + s | 0; }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
  }
  update(u) { this.len += u.length; let o = 0; if (this.n) { const k = Math.min(64 - this.n, u.length); this.b.set(u.subarray(0, k), this.n); this.n += k; o = k; if (this.n < 64) return this; this.block(this.b, 0); this.n = 0; } for (; o + 64 <= u.length; o += 64) this.block(u, o); this.b.set(u.subarray(o)); this.n = u.length - o; return this; }
  hex() { const bits = this.len * 8, pad = new Uint8Array((this.n < 56 ? 64 : 128) - this.n); pad[0] = 128; new DataView(pad.buffer).setUint32(pad.length - 8, Math.floor(bits / 4294967296)); new DataView(pad.buffer).setUint32(pad.length - 4, bits >>> 0); this.update(pad); return [...this.h].map(v => (v >>> 0).toString(16).padStart(8, '0')).join(''); }
}
/* Runs off the main thread so the page stays responsive. */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({ data: { file, id } }) => {
  try { const h = new Sha256(), S = 4 << 20; for (let o = 0; o < file.size; o += S) { h.update(new Uint8Array(await file.slice(o, o + S).arrayBuffer())); self.postMessage({ id, done: Math.min(file.size, o + S) }); } self.postMessage({ id, hex: h.hex() }); } catch (e) { self.postMessage({ id, error: String(e.message || e) }); }
};
