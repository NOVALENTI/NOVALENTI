// The opening graphic: a field of records, a few out of line. Straightening them is the whole portfolio in one gesture.
import { calm, seeded, plural } from './lib/core.js';
export function heroField(cv, tally, btn) {
  const c = cv.getContext('2d'), rnd = seeded(41); let first = true, W = 0, H = 0, cols = 0, rows = 0, cell = 0, bars = [], raf = 0, fixed = 0, total = 0, hover = -1, round = 0;
  const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function lay() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === H)) return;
    W = w; H = h; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    cell = W < 560 ? 30 : 38; cols = Math.floor((W - 24) / cell); rows = Math.floor((H - 16) / (cell * 1.3)); deal();
  }
  function deal() {
    const n = cols * rows, bad = new Set(); total = W < 560 ? 5 : 7; fixed = 0;
    while (bad.size < Math.min(total, n)) { const i = Math.floor(rnd() * n), x = i % cols, y = Math.floor(i / cols); if (x && y && x < cols - 1 && y < rows - 1) bad.add(i); }
    bars = Array.from({ length: n }, (_, i) => { const a = bad.has(i) ? (rnd() > .5 ? 1 : -1) * (.3 + rnd() * .5) : 0; return { a: first && !calm() ? a + (rnd() - .5) * 5 : a, to: a, vel: 0, bad: bad.has(i), lit: 0, wait: first ? (i % cols) * 1.6 + Math.floor(i / cols) * 3 : 0 }; });
    say(); first ? (first = false, run()) : paint();
  }
  const left = () => bars.filter(b => b.bad).length;
  function say() {
    const l = left();
    tally.textContent = !l ? `All ${bars.length} records agree.` : !fixed ? `${plural(l, 'record')} out of ${bars.length} ${l === 1 ? 'is' : 'are'} out of line. Tap one to straighten it.` : `${plural(l, 'record')} left.`;
    btn.textContent = l ? 'Straighten one' : 'Try it on real data';
  }
  function paint() {
    if (!W) return; c.clearRect(0, 0, W, H);
    const hi = v('--hi'), lo = v('--lo'), metal = v('--metal'), ion = v('--ion'), bw = cell * .3, bh = cell * .92, ox = (W - cols * cell) / 2 + cell / 2, oy = (H - rows * cell * 1.3) / 2 + cell * .65;
    const g = c.createLinearGradient(-bw / 2, 0, bw / 2, 0); g.addColorStop(0, hi); g.addColorStop(.18, metal); g.addColorStop(.8, metal); g.addColorStop(1, lo);
    bars.forEach((b, i) => {
      c.save(); c.translate(ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell * 1.3); c.rotate(b.a);
      c.fillStyle = '#0b0d1026'; c.fillRect(-bw / 2 + 2, -bh / 2 + 3, bw, bh);
      c.fillStyle = b.bad || b.lit > 0 ? ion : g; c.globalAlpha = 1; c.fillRect(-bw / 2, -bh / 2, bw, bh);
      if (!b.bad && b.lit > 0) { c.globalAlpha = 1 - b.lit; c.fillStyle = g; c.fillRect(-bw / 2, -bh / 2, bw, bh); }
      if (i === hover) { c.globalAlpha = 1; c.strokeStyle = v('--ink'); c.lineWidth = 1.5; c.strokeRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8); }
      c.restore();
    });
  }
  function step() {
    let moving = false;
    for (const b of bars) { if (b.wait > 0) { b.wait--; moving = true; continue; } b.vel += (b.to - b.a) * .16; b.vel *= .72; b.a += b.vel; if (Math.abs(b.vel) > .0005 || Math.abs(b.to - b.a) > .001) moving = true; else { b.a = b.to; b.vel = 0; } if (b.lit > 0) { b.lit = Math.max(0, b.lit - .02); moving = true; } }
    paint(); raf = moving && cv.isConnected ? requestAnimationFrame(step) : 0;
  }
  const run = () => { if (calm()) { bars.forEach(b => { b.a = b.to; b.lit = 0; }); paint(); } else if (!raf) raf = requestAnimationFrame(step); };
  function fix(i) {
    const b = bars[i]; if (!b?.bad) return; b.bad = false; b.to = 0; b.lit = 1; fixed++;
    if (!left()) bars.forEach((o, j) => { const d = Math.abs(j % cols - i % cols) + Math.abs(Math.floor(j / cols) - Math.floor(i / cols)); o.lit = 1; o.wait = d * 1.7; if (!calm()) o.vel = .55; });
    say(); run();
  }
  function near(e, reach) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, ox = (W - cols * cell) / 2 + cell / 2, oy = (H - rows * cell * 1.3) / 2 + cell * .65; let best = -1, bd = reach;
    bars.forEach((b, i) => { if (!b.bad) return; const d = Math.hypot(ox + (i % cols) * cell - x, oy + Math.floor(i / cols) * cell * 1.3 - y); if (d < bd) { bd = d; best = i; } }); return best;
  }
  cv.onclick = e => fix(near(e, 34));
  cv.onpointermove = e => { if (e.pointerType !== 'mouse') return; const h = near(e, 24); if (!calm()) { const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, ox = (W - cols * cell) / 2 + cell / 2, oy = (H - rows * cell * 1.3) / 2 + cell * .65, k = Math.max(-14, Math.min(14, e.movementX || 0)); if (k) { bars.forEach((b, i) => { const d = Math.hypot(ox + (i % cols) * cell - px, oy + Math.floor(i / cols) * cell * 1.3 - py); if (d < 105) b.vel += k * .011 * (1 - d / 105); }); run(); } } if (h !== hover) { hover = h; cv.style.cursor = h < 0 ? 'crosshair' : 'pointer'; if (!raf) paint(); } };
  cv.onpointerleave = () => { hover = -1; if (!raf) paint(); };
  btn.onclick = () => { const i = bars.findIndex(b => b.bad); if (i < 0) location.hash = 'audit'; else fix(i); };
  new ResizeObserver(lay).observe(cv); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint); lay();
  return { paint, wake: () => { lay(); paint(); } };
}
