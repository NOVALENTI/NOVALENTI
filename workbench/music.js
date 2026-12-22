// The listening section. The tracks were measured ahead of time (tools/analyze-music.py), so the picture follows the playhead exactly,
// works after a jump, and leaves the sound to the browser's own player. That keeps lock-screen controls working on phones.
import { $, $$, esc, clamp } from './lib/core.js';
import { t } from './lib/i18n.js';
import D from './music/index.js';
const TRACKS = [
  { id: 'whats-my-purpose', name: 'What’s My Purpose', kind: 'Ambient', scene: 'silk', bg: '#17184a', fg: '#eef0ff', c: ['#5a62ff', '#d487d8', '#ffffff'], at: 44 },
  { id: 'el-padrino', name: 'El Padrino', kind: 'House', scene: 'blinds', bg: '#2c060c', fg: '#ffe3c2', c: ['#c4182c', '#ff9d4a', '#fff1d6'], at: 60.1 },
  { id: 'forgiveness', name: 'Forgiveness', kind: 'Ambient', scene: 'water', bg: '#b9d3c7', fg: '#0c2a20', c: ['#2f6b55', '#0f3a2c', '#ffffff'], at: 78 },
  { id: 'descend', name: 'Descend', kind: 'House', scene: 'shaft', bg: '#03191f', fg: '#d8fffa', c: ['#0b7f8a', '#4fe0d6', '#ffffff'], at: 40.2 }
];
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, ICON = { play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>', full: '<path d="M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM4 15h2v3h3v2H4zM18 15h2v5h-5v-2h3z"/>' };
const bytes = h => Float32Array.from({ length: h.length / 2 }, (_, i) => parseInt(h.slice(i * 2, i * 2 + 2), 16) / 255), svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const mini = k => { const w = bytes(D[k.id].tri[0]), m = bytes(D[k.id].tri[1]); let d = ''; for (let i = 0; i < 240; i += 4) { const v = Math.max(3, Math.max(w[i], m[i]) * 40); d += `M${i + 1} ${(22 - v / 2).toFixed(1)}v${v.toFixed(1)}`; } return `<svg viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; };

export function music(root) {
  const au = new Audio(), still = matchMedia('(prefers-reduced-motion: reduce)'); au.preload = 'none';
  root.innerHTML = `<div class="ms"><canvas class="ms-cv" aria-hidden="true"></canvas><div class="ms-top"><h3 translate="no"></h3><p class="ms-kind"></p></div>
    <button class="ms-full">${svg(ICON.full)}</button>
    <div class="ms-bot"><div class="ms-row"><button class="ms-play">${svg(ICON.play)}</button><p class="ms-time" translate="no"><span>0:00</span> / <span></span></p><div class="ms-eq" aria-hidden="true">${['Low', 'Mid', 'High'].map(n => `<p><i></i><span>${n}</span></p>`).join('')}</div></div>
    <div class="ms-wave"><canvas aria-hidden="true"></canvas><input type="range" min="0" step="1" value="0"></div></div></div>
    <ol class="ms-list">${TRACKS.map((k, i) => `<li><button data-i="${i}" style="--bg:${k.bg};--fg:${k.fg};--c:${k.c[1]}"><b translate="no">${esc(k.name)}</b><span>${k.kind}</span> <span translate="no">${clock(D[k.id].sec)}</span>${mini(k)}</button></li>`).join('')}</ol>`;
  const q = s => $(s, root), box = q('.ms'), wc = q('.ms-wave canvas'), wg = wc.getContext('2d'), range = q('.ms-wave input'), ink = $$('.ms-eq i', root), playB = q('.ms-play');
  let cv = q('.ms-cv'), cur = 0, letters = [], tri = [], rest, data = {}, paint = null, lib = null, seen = false, raf = 0, last = 0, clk = 0, T = 0, calm = 0, stopAt = 0, res = 1, slow = 0, count = 0, W = 0, Hh = 0;
  const S = new Float32Array(16), A = new Float32Array(8).fill(99), N = new Float32Array(8), st = { px: .5, py: .5, T: 0, L: 0, M: 0, H: 0, K: 0, S, A, N }, aim = { x: .5, y: .5 };

  async function load(id) {
    if (data[id]) return; data[id] = { n: 0, on: [] }; // a placeholder, so the file is asked for once
    try { const r = await fetch(`music/${id}.bin`); if (!r.ok) throw 0; const v = new DataView(await r.arrayBuffer()), n = v.getUint16(0, true), m = v.getUint16(2, true); data[id] = { n, on: Array.from({ length: m }, (_, i) => v.getUint16(4 + i * 2, true)), v: new Uint8Array(v.buffer, 4 + m * 2) }; kick(); } catch { delete data[id]; }
  }
  function choose(i) {
    cur = i; const k = TRACKS[i]; tri = D[k.id].tri.map(bytes); rest = bytes(D[k.id].rest); for (const [n, v] of [['bg', k.bg], ['fg', k.fg]]) box.style.setProperty('--' + n, v);
    let n = -1; const all = k.name.replace(/\s/g, '').length; q('h3').setAttribute('aria-label', k.name); q('h3').innerHTML = `<span aria-hidden="true">${k.name.split(' ').map(w => `<span class="w">${[...w].map(c => { n++; return `<i data-b="${Math.round(n / (all - 1) * 14)}">${esc(c)}</i>`; }).join('')}</span>`).join(' ')}</span>`;
    letters = $$('h3 i', root); q('.ms-kind').textContent = k.kind; range.max = D[k.id].sec; q('.ms-time span:last-child').textContent = clock(D[k.id].sec); T = k.at * .8; clk = 0; A.fill(99); S.set(rest); $$('.ms-list button', root).forEach((b, j) => b.setAttribute('aria-current', j === i)); size(); draw(); kick();
  }
  /* Labels and the slider. Runs on player events, so it stays right even when the picture is off screen. */
  function draw() {
    const k = TRACKS[cur], go = !au.paused, at = au.src ? au.currentTime : 0; playB.innerHTML = svg(go ? ICON.pause : ICON.play); playB.setAttribute('aria-label', `${t(go ? 'Pause' : 'Play')} ${k.name}`); range.setAttribute('aria-label', `${t('Position in')} ${k.name}`); range.setAttribute('aria-valuetext', `${clock(at)} / ${clock(D[k.id].sec)}`); range.value = at; q('.ms-time span').textContent = clock(at);
    q('.ms-full').setAttribute('aria-label', t(document.fullscreenElement === box || box.classList.contains('wide') ? 'Exit full screen' : 'Full screen')); box.classList.toggle('going', go); if (!raf) wave(at, false);
  }
  /* The whole track in three colors: lows behind, mids in front, highs in the middle. */
  function wave(at, live) {
    if (!W) return; const k = TRACKS[cur], n = Math.min(240, Math.floor(W / 4)), step = W / n, g = wg, h = Hh, pos = at / D[k.id].sec * n; g.clearRect(0, 0, W, h);
    for (let b = 0; b < 3; b++) for (const past of [true, false]) { g.fillStyle = k.c[b]; g.globalAlpha = past ? 1 : .34; g.beginPath(); for (let i = past ? 0 : Math.ceil(pos); i < (past ? pos : n); i++) { const v = tri[b][Math.floor(i / n * 240)] * [1, .72, .34][b], d = i - pos, up = live ? [st.L, st.M, st.H][b] * .55 * Math.exp(-d * d / 26) : 0, y = clamp(v * (1 + up) + up * .12, .025, 1) * h * .5; g.rect(i * step, h / 2 - y, Math.max(1.5, step - 1.6), y * 2); } g.fill(); }
    g.globalAlpha = 1; g.fillStyle = k.fg; g.fillRect(clamp(pos * step - 1, 0, W - 2), 0, 2, h);
  }
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2), w = box.clientWidth, h = box.clientHeight, cap = Math.min(1, Math.sqrt((innerWidth < 700 ? 5e5 : 9e5) / (w * h * r * r || 1))); cv.width = Math.max(1, Math.round(w * r * cap * res)); cv.height = Math.max(1, Math.round(h * r * cap * res));
    W = wc.parentNode.clientWidth; Hh = wc.parentNode.clientHeight; wc.width = W * r; wc.height = Hh * r; wg.setTransform(r, 0, 0, r, 0, 0);
  }
  const avg = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += S[i]; return s / (b - a); };
  function frame(now) {
    raf = 0; if (now - last < 12) { raf = requestAnimationFrame(frame); return; } // 60 drawings a second are enough, also on 120 Hz screens
    const gap = now - last, dt = clamp(gap / 1000, .001, .1), go = !au.paused && !au.seeking && au.readyState > 2; last = now; const k = TRACKS[cur], d = data[k.id], real = au.src ? au.currentTime : 0;
    if (go) { clk += dt; const off = real - clk; clk += Math.abs(off) > .18 ? off : off * .06; calm = 0; stopAt = now; } else { clk = real; calm = (now - stopAt) / 1000; } // the player reports its time in steps, so it is smoothed here
    const f = clk * 30, i = Math.floor(f), fr = f - i, ready = d?.n && i + 1 < d.n;
    for (let b = 0; b < 16; b++) { const to = go && ready ? (d.v[i * 16 + b] * (1 - fr) + d.v[i * 16 + 16 + b] * fr) / 255 : au.paused && au.src ? rest[b] * .35 : rest[b] * .8; S[b] += (to - S[b]) * (1 - Math.exp(-dt * (to > S[b] ? 34 : 9))); }
    if (go && ready) { let j = d.on.findIndex(o => o > f); if (j < 0) j = d.on.length; for (let z = 0; z < 8; z++) { const x = j - 1 - z; A[z] = x >= 0 ? (f - d.on[x]) / 30 : 99; N[z] = x; } } else for (let z = 0; z < 8; z++) A[z] += dt;
    st.L = avg(0, 5); st.M = avg(5, 11); st.H = avg(11, 16); st.K = go ? Math.exp(-A[0] * 6.5) : 0; T += go ? dt * (.45 + 1.5 * st.L + .7 * st.K) : dt * .3 * Math.exp(-calm * 2); st.T = T; st.px += (aim.x - st.px) * dt * 3; st.py += (aim.y - st.py) * dt * 3;
    if (paint && !still.matches) { if (!paint(k.scene, st)) cv.hidden = true; }
    if (!still.matches) for (const l of letters) { const v = S[l.dataset.b] * (go ? 1 : Math.exp(-calm * 3)); l.style.transform = `translateY(${(-v * .1).toFixed(3)}em) scaleY(${(1 + v * .26).toFixed(3)})`; }
    ink.forEach((n, z) => n.style.transform = `scaleX(${clamp([st.L, st.M, st.H][z] * 1.25, .02, 1).toFixed(3)})`); wave(real, go && !still.matches);
    if (go && gap < 400) { slow += dt; if (++count === 24) { const a = slow / 24; if (a > .024) { if (res > .36) { res = Math.max(.35, res * clamp(.019 / a, .45, .85)); size(); } else if (a > .045 && !flat) still2d(); } slow = count = 0; } } // draws fewer pixels when a device can't keep up. Longer gaps mean the browser has slowed a hidden window, not that the device is slow.
    if (seen && !document.hidden && (go || calm < 1.6)) raf = requestAnimationFrame(frame); else letters.forEach(l => l.style.transform = '');
  }
  function kick() { stopAt = performance.now(); calm = 0; if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  async function start(at) {
    const k = TRACKS[cur], src = `music/${k.id}.mp3`; if (!au.src.endsWith(src)) { au.src = src; if ('mediaSession' in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: k.name, artist: 'NOVALENTI' }); try { navigator.mediaSession.setActionHandler('nexttrack', () => go(cur + 1)); navigator.mediaSession.setActionHandler('previoustrack', () => go(cur - 1)); } catch { /* older browsers */ } } }
    load(k.id); if (at != null) { if (au.readyState) au.currentTime = at; else au.addEventListener('loadedmetadata', () => { au.currentTime = at; }, { once: true }); }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; await au.play(); } catch (e) { if (e.name !== 'AbortError') { const n = $('#toast'); n.textContent = t('This track couldn’t play. Check your connection and try again.'); n.classList.add('show'); setTimeout(() => n.classList.remove('show'), 3600); } } draw();
  }
  function go(i, at) { i = (i + TRACKS.length) % TRACKS.length; if (i !== cur) { au.pause(); choose(i); if (!still.matches) cv.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' }); } return start(at); }
  playB.onclick = () => au.paused ? start() : au.pause();
  q('.ms-list').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); };
  range.oninput = () => { const v = +range.value; if (au.src) { au.currentTime = v; clk = v; draw(); kick(); } else start(v); };
  q('.ms-full').onclick = async () => { if (document.fullscreenElement) return document.exitFullscreen(); if (box.classList.contains('wide')) return wide(false); try { if (!box.requestFullscreen) throw 0; await box.requestFullscreen(); } catch { wide(true); } };
  function wide(v) { box.classList.toggle('wide', v); document.documentElement.style.overflow = v ? 'hidden' : ''; size(); draw(); kick(); } // iPhones only allow real full screen for video
  addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('wide')) wide(false); }); document.addEventListener('fullscreenchange', () => { draw(); kick(); });
  box.onpointermove = e => { const r = box.getBoundingClientRect(); aim.x = (e.clientX - r.left) / r.width; aim.y = 1 - (e.clientY - r.top) / r.height; if (au.paused) kick(); };
  for (const ev of ['play', 'pause', 'timeupdate', 'seeked', 'playing']) au.addEventListener(ev, () => { draw(); if (ev !== 'timeupdate') kick(); }); au.addEventListener('ended', () => go(cur + 1));
  new ResizeObserver(() => requestAnimationFrame(() => { size(); if (!raf) wave(au.src ? au.currentTime : 0, false); kick(); })).observe(box); document.addEventListener('visibilitychange', kick); addEventListener('lang', draw);
  /* The graphics code is fetched only when someone scrolls near the section. */
  /* Last resort for a graphics chip that can't manage even a small picture: swap in the moving stills. */
  const pics = id => `music/${TRACKS.find(k => k.scene === id).id}.jpg`; let flat = false;
  async function still2d() { flat = true; const m = await lib, n = cv.cloneNode(); cv.replaceWith(n); cv = n; res = 1; paint = m.stills(cv, pics); size(); }
  const wake = async () => { if (lib) return; lib = import('./scenes.js'); try { const m = await lib; paint = m.painter(cv) || (flat = true, m.stills(cv, pics)); } catch { paint = null; } cv.hidden = !paint; if (paint && still.matches) { S.set(rest); st.L = avg(0, 5); st.M = avg(5, 11); st.H = avg(11, 16); st.T = T; paint(TRACKS[cur].scene, st); } size(); kick(); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); paint = null; }); cv.addEventListener('webglcontextrestored', () => { lib = null; wake(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { wake(); kick(); } }, { rootMargin: '120px' }).observe(box);
  choose(0);
  return { stop() { au.pause(); if (box.classList.contains('wide')) wide(false); } };
}
