// Public AIREA experience, synthesized entirely in the browser. It shares no code, DSP, presets or samples with the commercial plug-in.
import { $, $$, esc, range, seeded, store, save, toast, guide, calm } from '../lib/core.js';
import { wake, sleep, hz, impulse, transport, bounce, encodeMidi } from '../lib/audio.js';
export const SONGS = [
  ['Still Waters', 78, [['Fmaj9', 41, [57, 60, 64, 67]], ['Em7', 40, [55, 59, 62, 67]], ['Am9', 45, [55, 60, 64, 71]], ['G13sus', 43, [53, 57, 60, 64]]]],
  ['Afterglow', 92, [['Dm9', 38, [53, 57, 60, 64]], ['G13', 43, [53, 57, 59, 64]], ['Cmaj9', 36, [52, 55, 59, 62]], ['Am9', 45, [55, 59, 60, 64]]]],
  ['Blue Hour', 68, [['E♭maj9', 39, [55, 58, 62, 65]], ['Gm9', 43, [53, 58, 62, 69]], ['Cm9', 36, [51, 55, 58, 62]], ['F9sus', 41, [55, 58, 60, 63]]]],
  ['First Light', 84, [['Dmaj9', 38, [54, 57, 61, 64]], ['Bm9', 47, [54, 57, 61, 62]], ['Gmaj9', 43, [54, 57, 59, 62]], ['A13sus', 45, [54, 55, 59, 62]]]],
  ['Long Road', 72, [['Cadd9', 36, [55, 60, 62, 64]], ['Em7', 40, [55, 59, 62, 64]], ['Fmaj7', 41, [57, 60, 64, 65]], ['Fm6', 41, [56, 60, 62, 65]]]],
  ['Night Garden', 64, [['Fm9', 41, [56, 60, 63, 67]], ['D♭maj9', 37, [56, 60, 63, 65]], ['A♭maj9', 44, [55, 58, 60, 63]], ['E♭add9', 39, [55, 58, 65, 67]]]]
];
/* Each instrument is a recipe: [ratio, level] partials, attack, release, wave. */
export const LAYERS = [
  { n: 'Keys', gm: 4, t: { Glass: [[[1, 1], [2, .3], [5.01, .1]], .005, 1.5, 'sine'], Felt: [[[1, 1], [2.003, .2], [3, .05]], .014, 1.1, 'triangle'], Bell: [[[1, .8], [2.76, .35], [5.4, .13]], .003, 2.2, 'sine'] } },
  { n: 'Strings', gm: 50, t: { Warm: [[[.997, .5], [1.003, .5], [2, .14]], .5, 1.3, 'sawtooth'], Air: [[[.996, .8], [1.004, .8], [2.01, .3]], .75, 1.7, 'triangle'] } },
  { n: 'Pulse', gm: 11, t: { Pluck: [[[1, 1], [2, .4], [3, .15]], .004, .3, 'triangle'], Mallet: [[[1, 1], [3.93, .22]], .003, .45, 'sine'] } },
  { n: 'Bass', gm: 39, t: { Round: [[[1, 1], [2, .24]], .02, .3, 'sine'], Deep: [[[.5, .7], [1, .8], [3, .05]], .035, .4, 'sine'] } }
];
/* The same seed always writes the same four bars. */
export function compose(seed, layer) {
  const r = seeded(seed * 13 + layer * 977);
  if (layer === 0) { const s = [[0, 7], [0, 3, 6], [0, 2.5, 5], [0, 4]][Math.floor(r() * 4)], strum = r() * .06; return range(4, () => s.map((at, i) => ({ at, len: (s[i + 1] ?? 8) - at, pick: i && r() > .4 ? [1, 2, 3] : [0, 1, 2, 3], strum, v: i ? .62 : .9 }))); }
  if (layer === 1) return range(4, () => [{ at: 0, len: 7.8, pick: r() > .5 ? [0, 1, 2, 3] : [0, 2, 3], strum: 0, v: .8 }]);
  if (layer === 2) { const shape = range(8, () => r() > .28 ? Math.floor(r() * 4) : -1), oct = range(8, () => r() > .75 ? 24 : 12); return range(4, b => shape.flatMap((p, i) => p < 0 ? [] : [{ at: i, len: .9, pick: [b === 3 && i > 5 ? 3 - p : p], oct: oct[i], strum: 0, v: i % 2 ? .55 : .85 }])); }
  const s = [[0], [0, 6], [0, 3], [0, 5, 7]][Math.floor(r() * 4)]; return range(4, () => s.map((at, i) => ({ at, len: ((s[i + 1] ?? 8) - at) * .92, bass: true, strum: 0, v: i ? .65 : .9 })));
}
export function events(st, bar, only) { const [, root, ch] = SONGS[st.song][2][bar]; return LAYERS.flatMap((L, k) => only !== undefined && k !== only ? [] : compose(st.seeds[k], k)[bar].flatMap(e => (e.bass ? [root] : e.pick.map(i => ch[i] + (e.oct || 0))).map((n, i) => ({ k, note: n + st.key, at: e.at + i * e.strum, len: e.len, v: e.v })))); }
function tone(c, out, k, type, note, t, len, vel) {
  const [parts, a, rel, wave] = LAYERS[k].t[type], g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), pk = [.13, .042, .1, .3][k] * vel; if (pan.pan) pan.pan.value = k === 3 ? 0 : Math.sin(note * 9) * .4;
  const hold = Math.max(len, a + .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); if (k === 1 || k === 3) g.gain.setValueAtTime(pk, t + hold); else g.gain.exponentialRampToValueAtTime(pk * .16, t + hold); g.gain.exponentialRampToValueAtTime(.0001, t + hold + rel);
  g.connect(pan).connect(out); const o = parts.map(([r, v]) => { const x = c.createOscillator(), y = c.createGain(); x.type = wave; x.frequency.value = hz(note) * r; y.gain.setValueAtTime(v, t); if (r > 1.5 && k !== 1) y.gain.exponentialRampToValueAtTime(.002, t + Math.min(1.1, hold + .2)); x.connect(y).connect(g); x.start(t); x.stop(t + hold + rel + .05); return x; });
  return { stop(at) { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(0, at, .12); o.forEach(x => { try { x.stop(at + .9); } catch { /* already ended */ } }); } };
}
function rig(c, st) {
  const L = LAYERS.map(() => c.createGain()), sum = c.createGain(), lp = c.createBiquadFilter(), rv = c.createConvolver(), wet = c.createGain(), dry = c.createGain(), sway = c.createGain(), lfo = c.createOscillator(), amt = c.createGain(), lim = c.createDynamicsCompressor(), an = c.createAnalyser();
  L.forEach(g => g.connect(sum)); lp.type = 'lowpass'; lp.Q.value = .3; rv.buffer = impulse(c, 3.4); lim.threshold.value = -12; lim.ratio.value = 8; lfo.frequency.value = .22; lfo.connect(amt).connect(sway.gain); lfo.start(); an.fftSize = 512; an.smoothingTimeConstant = .86;
  sum.connect(lp).connect(sway); sway.connect(dry).connect(lim); sway.connect(rv).connect(wet).connect(lim); lim.connect(an).connect(c.destination);
  const set = s => { const t = c.currentTime, solo = s.lay.some(x => x.solo); s.lay.forEach((x, i) => L[i].gain.setTargetAtTime(x.mute || (solo && !x.solo) ? 0 : (x.vol / 100) ** 1.4 * 1.5, t, .02)); lp.frequency.setTargetAtTime(420 * 2 ** (s.mac.light / 100 * 4.6), t, .03); wet.gain.setTargetAtTime(s.mac.space / 100 * .95, t, .03); dry.gain.setTargetAtTime(1 - s.mac.space / 250, t, .03); const m = s.mac.drift / 100 * .42; amt.gain.setTargetAtTime(m, t, .05); sway.gain.setTargetAtTime(1 - m, t, .05); };
  set(st); return { L, set, an, bar(s, b, t) { const e8 = 30 / s.bpm; for (const e of events(s, b)) tone(c, L[e.k], e.k, s.lay[e.k].type, e.note, t + e.at * e8, e.len * e8, e.v); } };
}
const FIN = { Obsidian: 1, Verdant: 1, Opal: 1 };
const fresh = () => ({ song: 0, key: 0, bpm: 78, seeds: [4, 2, 7, 3], lay: [[78, 'Glass'], [52, 'Warm'], [55, 'Pluck'], [66, 'Round']].map(([vol, type]) => ({ vol, type, mute: false, solo: false, lock: false })), mac: { light: 58, space: 45, drift: 20 }, fin: 'Obsidian' });
const okState = s => s && SONGS[s.song] && FIN[s.fin] && s.lay?.length === 4 && s.lay.every((l, i) => l && LAYERS[i].t[l.type] && l.vol >= 0 && l.vol <= 100) && s.seeds?.length === 4 && s.seeds.every(Number.isInteger) && s.mac && ['light', 'space', 'drift'].every(k => s.mac[k] >= 0 && s.mac[k] <= 100) && s.bpm >= 50 && s.bpm <= 130 && Math.abs(s.key) <= 6;

export default function mount(root) {
  const ac = new AbortController(); let st = store.get('airea', null); if (!okState(st)) st = fresh(); let r = null, rc = null, oct = 0, prev = null, bar = -1, played = false, touched = false, varied = false, out = false, held = new Map(), raf = 0, phase = 0;
  const app = root.closest('.app'), keys = [['a', 0], ['w', 1], ['s', 2], ['e', 3], ['d', 4], ['f', 5], ['t', 6], ['g', 7], ['y', 8], ['h', 9], ['u', 10], ['j', 11], ['k', 12], ['o', 13], ['l', 14], ['p', 15], [';', 16]];
  root.innerHTML = `<div class="ai"><div class="ai-top"><div class="ai-logo"><h1>AIREA</h1><span>by NOVALEN†I</span></div><div class="ai-fin" role="group" aria-label="Finish">${Object.keys(FIN).map(f => `<button data-fin="${f}">${f}</button>`).join('')}</div></div>
  <div id="walk"></div>
  <div class="ai-sky"><canvas id="sky" aria-hidden="true"></canvas><div class="ai-song"><label for="song">Progression</label><select id="song">${SONGS.map((s, i) => `<option value="${i}">${s[0]}</option>`).join('')}</select></div><button id="play" class="ai-play" aria-pressed="false">Play</button><div class="ai-chords" id="chords"></div></div>
  <div class="ai-mid"><div class="ai-mac" id="mac"></div><div class="ai-set"><label>Tempo <output id="bv"></output><input type="range" id="bpm" aria-label="Tempo" min="50" max="130"></label><label>Key <select id="key">${range(13, i => `<option value="${i - 6}">${i === 6 ? 'Original' : (i > 6 ? '+' : '−') + Math.abs(i - 6)}</option>`).join('')}</select></label></div></div>
  <div class="ai-lay" id="lay"></div>
  <div class="ai-act"><button id="vary">New variation</button><button id="back" disabled>Previous</button><button class="go" id="wav">Export audio</button><button id="mid">Export MIDI</button></div><p class="err" id="err" role="alert"></p>
  <div class="ai-kb"><div class="ai-oct"><button id="dn" aria-label="Octave down">−</button><span id="ol"></span><button id="up" aria-label="Octave up">+</button></div><div class="ai-keys" id="kb"></div></div></div>
  <p class="ai-note">Play along on the keys, or with A to ; on a keyboard. Lock a layer to keep it while the others change. AIREA is a commercial instrument in development. This browser version was written separately with Web Audio, so it shows the idea and the interface, not the sound engine or library of the plug-in.</p>`;
  const q = s => $(s, root), keep = () => store.set('airea', st), engine = c => { if (rc !== c) { r = rig(c, st); rc = c; } return r; }, upd = () => { r?.set(st); keep(); };
  const tr = transport(() => 120 / st.bpm * 2, (c, i, t) => engine(c).bar(st, i % 4, t), i => { bar = i < 0 ? -1 : i % 4; $$('#chords button', root).forEach((b, j) => b.classList.toggle('on', j === bar)); });
  const skin = () => { app.dataset.finish = st.fin; $$('[data-fin]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.fin === st.fin)); sky(); };
  function draw() {
    q('#song').value = st.song; q('#key').value = st.key; q('#bpm').value = st.bpm; q('#bv').textContent = st.bpm; q('#chords').innerHTML = SONGS[st.song][2].map((c, i) => `<button data-ch="${i}" aria-label="Play ${c[0]}">${c[0]}</button>`).join('');
    q('#mac').innerHTML = [['light', 'Light'], ['space', 'Space'], ['drift', 'Drift']].map(([k, n]) => `<label class="ai-dial" style="--v:${st.mac[k]}"><span aria-hidden="true"><i></i></span>${n}<input type="range" min="0" max="100" value="${st.mac[k]}" data-mac="${k}"></label>`).join('');
    q('#lay').innerHTML = LAYERS.map((L, i) => { const l = st.lay[i]; return `<div class="${l.mute ? 'off' : ''}"><b>${L.n}</b><select data-ty="${i}" aria-label="${L.n} instrument">${Object.keys(L.t).map(t => `<option ${t === l.type ? 'selected' : ''}>${t}</option>`).join('')}</select><input type="range" min="0" max="100" value="${l.vol}" data-vol="${i}" aria-label="${L.n} volume"><div class="row">${[['mute', 'Mute'], ['solo', 'Solo'], ['lock', 'Lock']].map(([k, n]) => `<button data-l="${i}" data-k="${k}" aria-pressed="${l[k]}" aria-label="${n} ${L.n}">${n}</button>`).join('')}</div></div>`; }).join(''); q('#back').disabled = !prev; keep(); walk?.check();
  }
  function board() {
    const w = q('#kb').clientWidth || 700, whites = w < 560 ? 8 : w < 900 ? 11 : 15, W = [0, 2, 4, 5, 7, 9, 11], base = 60 + oct * 12; let h = '';
    for (let i = 0; i < whites; i++) { const n = base + W[i % 7] + 12 * Math.floor(i / 7); h += `<button class="w" data-n="${n}" aria-label="${'CDEFGAB'[i % 7]}${Math.floor(n / 12) - 1}">${i % 7 ? '' : 'C' + (Math.floor(n / 12) - 1)}</button>`; }
    for (let i = 0; i < whites - 1; i++) if (![2, 6].includes(i % 7)) { const n = base + W[i % 7] + 1 + 12 * Math.floor(i / 7); h += `<button class="b" data-n="${n}" style="left:${(i + 1) / whites * 100}%;width:${(whites < 9 ? 74 : 62) / whites}%" aria-label="${'CDEFGAB'[i % 7]} sharp ${Math.floor(n / 12) - 1}"></button>`; } q('#kb').innerHTML = h; q('#ol').textContent = `Octave ${4 + oct}`; q('#dn').disabled = oct <= -2; q('#up').disabled = oct >= 2;
  }
  async function down(id, n) { if (held.has(id)) return; const slot = { v: null, off: false }; held.set(id, slot); $$(`[data-n="${n}"]`, root).forEach(b => b.classList.add('hit')); try { const c = await wake(), g = engine(c); if (slot.off) { tone(c, g.L[0], 0, st.lay[0].type, n, c.currentTime, .3, .9); return; } slot.v = tone(c, g.L[0], 0, st.lay[0].type, n, c.currentTime + .002, 6, .95); slot.n = n; loop(); } catch (e) { q('#err').textContent = e.message; } }
  function up(id, n) { const s = held.get(id); if (!s) return; held.delete(id); s.off = true; if (s.v && rc) s.v.stop(rc.currentTime); $$(`[data-n="${n}"]`, root).forEach(b => b.classList.remove('hit')); }
  const kb = q('#kb'), on = new Map(); kb.addEventListener('pointerdown', e => { const n = +e.target.dataset.n; if (!n) return; e.preventDefault(); if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); on.set(e.pointerId, n); down('p' + e.pointerId + n, n); });
  kb.addEventListener('pointermove', e => { if (!on.has(e.pointerId)) return; const n = +document.elementFromPoint(e.clientX, e.clientY)?.dataset?.n, o = on.get(e.pointerId); if (n && n !== o) { up('p' + e.pointerId + o, o); on.set(e.pointerId, n); down('p' + e.pointerId + n, n); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { const n = on.get(e.pointerId); if (n) { up('p' + e.pointerId + n, n); on.delete(e.pointerId); } }, { signal: ac.signal });
  kb.addEventListener('click', e => { const n = +e.target.dataset.n; if (n && e.detail === 0) { down('c' + n, n); setTimeout(() => up('c' + n, n), 350); } });
  const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || document.querySelector('dialog[open]');
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing()) return; const k = keys.find(x => x[0] === e.key.toLowerCase()); if (k) down('k' + e.code, 60 + oct * 12 + k[1]); else if (e.code === 'Space' && !/BUTTON|A|SUMMARY/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); } }, { signal: ac.signal });
  addEventListener('keyup', e => { const s = held.get('k' + e.code); if (s) up('k' + e.code, s.n); }, { signal: ac.signal }); addEventListener('blur', () => [...held].forEach(([k, s]) => up(k, s.n)), { signal: ac.signal });
  async function toggle() { q('#err').textContent = ''; const b = q('#play'), lab = v => { b.textContent = v ? 'Stop' : 'Play'; b.setAttribute('aria-pressed', v); }; if (tr.on) { tr.stop(); lab(false); sleep(); r = rc = null; return; } lab(true); try { await tr.start(); played = true; loop(); walk.check(); } catch (e) { q('#err').textContent = e.message; lab(false); } }
  q('#play').onclick = toggle; document.addEventListener('visibilitychange', () => { if (document.hidden && tr.on) toggle(); }, { signal: ac.signal });
  const vary = () => { if (st.lay.every(l => l.lock)) return toast('Every layer is locked. Unlock one to change it.'); prev = [...st.seeds]; st.seeds = st.seeds.map((s, i) => st.lay[i].lock ? s : 1 + Math.floor(Math.random() * 9999)); varied = true; draw(); toast(tr.on ? 'New parts start with the next chord' : 'New parts written'); };
  q('#vary').onclick = vary; q('#back').onclick = () => { [st.seeds, prev] = [prev, st.seeds]; draw(); };
  q('#song').onchange = e => { st.song = +e.target.value; st.bpm = SONGS[st.song][1]; draw(); }; q('#key').onchange = e => { st.key = +e.target.value; keep(); }; q('#bpm').oninput = e => { st.bpm = +e.target.value; q('#bv').textContent = st.bpm; keep(); }; q('#dn').onclick = () => { oct--; board(); }; q('#up').onclick = () => { oct++; board(); };
  root.addEventListener('click', async e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.fin) { st.fin = d.fin; skin(); keep(); } if (d.k) { const l = st.lay[d.l]; l[d.k] = !l[d.k]; e.target.setAttribute('aria-pressed', l[d.k]); if (d.k === 'mute') e.target.closest('#lay>div').classList.toggle('off', l.mute); upd(); } if (d.ch) { try { const c = await wake(), g = engine(c), [, root0, ch] = SONGS[st.song][2][d.ch]; [root0, ...ch].forEach((n, i) => tone(c, g.L[i ? 0 : 3], i ? 0 : 3, st.lay[i ? 0 : 3].type, n + st.key, c.currentTime + i * .02, 1.6, .9)); loop(); } catch (x) { q('#err').textContent = x.message; } } }, { signal: ac.signal });
  root.addEventListener('input', e => { const d = e.target.dataset, v = +e.target.value; if (d.mac) { st.mac[d.mac] = v; e.target.parentNode.style.setProperty('--v', v); touched = true; walk.check(); } else if (d.vol) st.lay[d.vol].vol = v; else if (d.ty) st.lay[d.ty].type = e.target.value; else return; upd(); if (!tr.on) sky(); }, { signal: ac.signal });
  async function wav() { const b = q('#wav'), len = 960 / st.bpm; b.disabled = true; b.textContent = 'Rendering'; try { save(`airea-${SONGS[st.song][0].toLowerCase().replaceAll(' ', '-')}.wav`, await bounce(len + 4, c => { const g = rig(c, st); range(4, i => g.bar(st, i, .02 + i * len / 4)); })); out = true; walk.check(); } catch { q('#err').textContent = 'This browser could not render the audio. Try the MIDI export.'; } finally { b.disabled = false; b.textContent = 'Export audio'; } } q('#wav').onclick = wav;
  q('#mid').onclick = () => { const solo = st.lay.some(l => l.solo); save(`airea-${SONGS[st.song][0].toLowerCase().replaceAll(' ', '-')}.mid`, new Blob([encodeMidi(LAYERS.map((L, k) => ({ name: L.n, channel: k, notes: st.lay[k].mute || (solo && !st.lay[k].solo) ? [] : range(4, b => events(st, b, k).map(e => ({ at: b * 4 + e.at / 2, len: e.len / 2, note: e.note, vel: Math.round(e.v * 110) }))).flat() })), st.bpm)], { type: 'audio/midi' })); };
  /* Ribbon. The ridges are the live spectrum. It draws only while there is sound to show. */
  const cv = q('#sky'), g = cv.getContext('2d'); let data = new Uint8Array(256), lev = new Float32Array(48);
  function sky() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const css = getComputedStyle(app), a = css.getPropertyValue('--glow').trim(), b = css.getPropertyValue('--glow2').trim(), gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, b); gr.addColorStop(.5, a); gr.addColorStop(1, b); g.strokeStyle = gr; let sum = 0; lev.forEach(v => { sum += v; }); sum /= 48;
    for (let k = 0; k < 30; k++) { const v = k / 29; g.globalAlpha = .16 + .5 * v; g.lineWidth = k === 29 ? 2.2 : 1; g.beginPath(); for (let i = 0; i <= 64; i++) { const u = i / 64, e = Math.sin(Math.PI * u), l = lev[Math.floor(Math.abs(u - .5) * 2 * 40)], y = h * (.47 + .2 * v) + Math.sin(u * 5.2 + v * 1.9 + phase) * h * .14 * e + Math.sin(u * 11 - phase * 1.6 + v * 3) * h * .035 - l * h * .34 * e * (1 - v * .55); i ? g.lineTo(u * w, y) : g.moveTo(0, y); } g.stroke(); }
    const R = Math.min(h, w) * .1 * (1 + sum * .9), x = w * (w < 520 ? .34 : .7), y = h * (w < 520 ? .52 : .33), rg = g.createRadialGradient(x, y, 0, x, y, R * 2.6); rg.addColorStop(0, a); rg.addColorStop(1, a + '00'); g.globalAlpha = .28 + sum * .5; g.fillStyle = rg; g.beginPath(); g.arc(x, y, R * 2.6, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = a; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  }
  function loop() { if (raf || calm()) return; let quiet = 0; const f = () => { let s = 0; if (r) { r.an.getByteFrequencyData(data); } else data.fill(0); for (let i = 0; i < 48; i++) { const t = data[1 + i] / 255; lev[i] += (t - lev[i]) * .3; s += lev[i]; } phase += .004 + s / 48 * .02; sky(); quiet = s < .2 && !tr.on ? quiet + 1 : 0; raf = quiet > 40 || !cv.isConnected ? 0 : requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  const walk = guide(q('#walk'), [
    { title: 'Press Play.', text: 'Four layers play a chord progression together.', action: 'Play', run: () => { if (!tr.on) toggle(); }, done: () => played },
    { title: 'Turn a dial.', text: 'Light opens the tone, Space adds the room, Drift makes it breathe.', action: 'Open it up', run() { Object.assign(st.mac, { light: 80, space: 72, drift: 45 }); touched = true; upd(); draw(); }, done: () => touched },
    { title: 'Ask for a variation.', text: 'Lock the layers you like. The rest are rewritten in the same chords.', action: 'New variation', run: vary, done: () => varied },
    { title: 'Take it with you.', text: 'Export a stereo WAV or a four-track MIDI file.', action: 'Export audio', run: wav, done: () => out }
  ], { title: 'Now play over it.', text: 'The keys below follow the same sound.' });
  const ro = new ResizeObserver(() => { board(); sky(); }); ro.observe(root); draw(); board(); skin();
  return () => { tr.stop(); sleep(); ac.abort(); ro.disconnect(); cancelAnimationFrame(raf); };
}
