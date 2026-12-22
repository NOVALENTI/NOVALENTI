// Web Audio engine shared by FM-1 Polyseq and AIREA. All sound is synthesized here; no samples are used.
let ctx, session = 0;
/* One context, created inside a tap. "playback" tells iOS 17+ this is media, so the ring/silent switch doesn't mute it. */
export async function wake() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw Error('This browser has no Web Audio support. Try a current version of Safari, Chrome, Edge or Firefox.');
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
  if (!ctx || ctx.state === 'closed') ctx = new AC({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') {
    await Promise.race([ctx.resume(), new Promise((_, no) => setTimeout(() => no(Error('Audio is blocked. Tap Play once more.')), 1500))]);
  }
  return ctx;
}
export const sleep = () => { session++; if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {}); ctx = null; };
export const hz = m => 440 * 2 ** ((m - 69) / 12);

const noise = new WeakMap();
export function noiseBuffer(c) {
  if (!noise.has(c)) { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } noise.set(c, b); }
  return noise.get(c);
}
const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.7) / Math.tanh(1.7));
/* Gentle saturation, plus a slow two-tap chorus that spreads a mono voice across the stereo field. */
export function warm(c) { const w = c.createWaveShaper(); w.curve = curve; w.oversample = '2x'; return w; }
export function widen(c, from, to, depth = .32) { [[.011, .31, -1], [.017, .23, 1]].forEach(([d, r, p]) => { const l = c.createDelay(.05), o = c.createOscillator(), a = c.createGain(), g = c.createGain(); l.delayTime.value = d; o.frequency.value = r; a.gain.value = .0024; g.gain.value = depth; o.connect(a).connect(l.delayTime); o.start(); from.connect(l).connect(g); if (c.createStereoPanner) { const n = c.createStereoPanner(); n.pan.value = p * .85; g.connect(n).connect(to); } else g.connect(to); }); }
const rooms = new WeakMap();
export function room(c, s) { if (!rooms.has(c)) rooms.set(c, {}); return rooms.get(c)[s] ??= impulse(c, s); }
export function impulse(c, seconds, power = 3.2) {
  const n = Math.floor(c.sampleRate * seconds), b = c.createBuffer(2, n, c.sampleRate); let s = 7;
  for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * (1 - i / n) ** power; } }
  return b;
}
/* Look-ahead scheduler: a coarse timer queues notes slightly early on the sample-accurate audio clock. */
export function transport(stepLength, play, onStep, ready) {
  let timer = null, next = 0, step = 0, raf = 0, queue = [];
  const tick = () => {
    if (!ctx || ctx.state !== 'running') return;
    if (next < ctx.currentTime - .5) next = ctx.currentTime + .05; // returned from the background: start again from here
    while (next < ctx.currentTime - .01 && stepLength(step) < .5) { next += stepLength(step); step++; } // the computer fell behind: skip the missed steps and stay in time, instead of playing them all at once
    while (next < ctx.currentTime + .14) { play(ctx, step, next); queue.push([step, next]); next += stepLength(step); step++; }
  };
  const draw = () => { while (queue.length && queue[0][1] <= (ctx?.currentTime ?? 0)) onStep(queue.shift()[0]); raf = requestAnimationFrame(draw); };
  return {
    get on() { return timer !== null; },
    async start() { if (timer !== null) return; timer = 0; const s = ++session; try { await wake(); } catch (e) { timer = null; throw e; } if (s !== session) { timer = null; return; } step = 0; queue = []; ready?.(ctx); next = ctx.currentTime + .06; tick(); timer = setInterval(tick, 25); raf = requestAnimationFrame(draw); },
    stop() { session++; clearInterval(timer); timer = null; cancelAnimationFrame(raf); queue = []; onStep(-1); }
  };
}
export function encodeWav(buffer) {
  const n = buffer.length, rate = buffer.sampleRate, v = new DataView(new ArrayBuffer(44 + n * 4)), tag = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); tag(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, n * 4, true);
  for (let ch = 0; ch < 2; ch++) { const d = buffer.getChannelData(Math.min(ch, buffer.numberOfChannels - 1)); for (let i = 0; i < n; i++) v.setInt16(44 + i * 4 + ch * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true); }
  return new Blob([v], { type: 'audio/wav' });
}
export async function bounce(seconds, build) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OAC(2, Math.ceil(seconds * 44100), 44100);
  build(c); return encodeWav(await c.startRendering());
}
/* Standard MIDI file, format 1. tracks: [{name, channel, notes:[{at, len, note, vel}]}], times in quarter notes. */
export function encodeMidi(tracks, bpm, ppq = 480) {
  const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0) & 127);
  const vlq = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; };
  const chunk = d => [...str('MTrk'), ...u32(d.length), ...d], us = Math.round(6e7 / bpm), end = [0, 255, 47, 0];
  const out = [...str('MThd'), ...u32(6), 0, 1, 0, tracks.length + 1, ppq >> 8, ppq & 255, ...chunk([0, 255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255, ...end])];
  for (const t of tracks) {
    const ev = t.notes.flatMap(n => [[Math.round(n.at * ppq), 1, 0x90 | t.channel, n.note, n.vel], [Math.round((n.at + n.len) * ppq), 0, 0x80 | t.channel, n.note, 0]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let last = 0; const d = [0, 255, 3, t.name.length, ...str(t.name)];
    for (const [at, , ...bytes] of ev) { d.push(...vlq(at - last), ...bytes); last = at; }
    out.push(...chunk([...d, ...end]));
  }
  return new Uint8Array(out);
}
