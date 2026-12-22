import { $, esc, range, guide, save, toast, fileDrop, plural, readText } from '../lib/core.js';
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
export const digest = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
export const compare = (a, b) => { const o = Object.keys(a), n = Object.keys(b), has = (x, k) => Object.hasOwn(x, k); return { added: n.filter(k => !has(a, k)).sort(), missing: o.filter(k => !has(b, k)).sort(), changed: o.filter(k => has(b, k) && (a[k].sha256 !== b[k].sha256 || a[k].bytes !== b[k].bytes)).sort() }; };
export function bits(a, b) { let n = 0; const m = []; for (let i = 0; i < 64; i++) { const x = parseInt(a[i], 16) ^ parseInt(b[i], 16); for (let k = 3; k >= 0; k--) { const v = x >> k & 1; m.push(v); n += v; } } return { n, m }; }
/* Draws the 32 bytes of a hash as four rings of eight radii. Same bytes, same drawing. */
const bytes = h => range(32, i => parseInt(h.slice(i * 2, i * 2 + 2), 16));
function glyphPaths(by) {
  const rings = range(4, k => { const p = range(8, i => { const r = 9 + k * 10 + by[k * 8 + i] / 255 * 11, a = i * Math.PI / 4 + k * .39; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; }), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map(v => v.toFixed(1)).join(' '); return `M${mid(p[7], p[0])}${p.map((q, i) => `Q${q.map(v => v.toFixed(1)).join(' ')} ${mid(q, p[(i + 1) % 8])}`).join('')}Z`; });
  return rings;
}
export const glyph = (h, cls = '') => `<svg class="glyph ${cls}" viewBox="0 0 100 100" aria-hidden="true">${glyphPaths(bytes(h)).map(d => `<path d="${d}"/>`).join('')}</svg>`;
/* Eases one drawing into another by moving all 32 radii to their new bytes. */
function morph(svgs, from, to) {
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const a = bytes(from), b = bytes(to), t0 = performance.now(), f = n => { const u = Math.min(1, (n - t0) / 650), e = 1 - (1 - u) ** 4, d = glyphPaths(a.map((x, i) => x + (b[i] - x) * e + Math.sin(u * 3.14) * Math.sin(u * 26 + i) * 26)); svgs.forEach(s => s?.querySelectorAll('path').forEach((p, i) => p.setAttribute('d', d[i]))); if (u < 1 && svgs[0]?.isConnected) requestAnimationFrame(f); }; f(t0);
}
const DOCS = { 'invoice-0412.txt': 'Invoice 0412\nPay Harbor Print Co. $1,250.00\nDue May 1, 2026\n', 'invoice-0412 (copy).txt': 'Invoice 0412\nPay Harbor Print Co. $1,250.00\nDue May 1, 2026\n', 'contract.txt': 'Term: twelve months from signature.\nEither party may leave with 30 days notice.\n', 'members.csv': 'id,name\n1,Ana\n2,Marcus\n3,Priya\n', 'readme.txt': 'Quarterly archive. Do not edit after sign-off.\n' };
const LIMIT = 200e6;

export default function mount(root) {
  const ac = new AbortController(); let files = {}, base = null, was = null, sel = null, busy = false, demo = true, alive = true, text = { ...DOCS }, checked = false, dupes = false;
  root.innerHTML = `<div class="av-head"><h1>AstroVault</h1><p>Every file gets a drawing made from its contents. Change a single character and the drawing changes completely, so nothing slips by.</p></div><div id="walk"></div>
  <div class="av-bar row"><button class="go" id="seal">Record these as the originals</button><button id="exp">Export manifest</button><span class="filebtn btn">Open my files<input type="file" id="files" multiple aria-label="Open my files"></span><span class="filebtn btn">Compare with a manifest<input type="file" id="man" accept=".json,application/json" aria-label="Compare with a manifest"></span><button id="demo" hidden>Return to the example</button></div>
  <p id="state" class="av-state" aria-live="polite"></p><p class="err" id="err" role="alert"></p><div class="av-grid" id="grid"></div>
  <div class="av-detail" id="detail"></div>
  <p class="av-note">Hashing uses your browser’s built-in SHA-256. File contents stay on this device. A manifest lists file names, sizes and fingerprints, so keep it private if the names are sensitive. It proves a file changed. It can’t restore it.</p>`;
  const q = s => $(s, root), dupOf = () => { const m = {}; for (const [k, f] of Object.entries(files)) (m[f.sha256] ??= []).push(k); return Object.values(m).filter(a => a.length > 1); };
  async function hashText() { const out = {}; for (const [k, v] of Object.entries(text)) { const b = new TextEncoder().encode(v); out[k] = { bytes: b.length, sha256: await digest(b) }; } if (!alive) return; files = out; draw(); }
  async function hashFiles(list) {
    if (busy) return; q('#err').textContent = '';
    try {
      if (!crypto.subtle) throw Error('This browser only allows fingerprinting on secure (https) pages.'); const tot = list.reduce((s, f) => s + f.size, 0);
      if (list.length > 500) throw Error('Choose up to 500 files at a time.'); if (tot > LIMIT) throw Error(`Those files total ${(tot / 1e6).toFixed(0)} MB. The limit is 200 MB, because each file is held in memory while it is read.`);
      busy = true; const out = {}; for (const [i, f] of list.entries()) { const k = f.webkitRelativePath || f.name; q('#state').textContent = `Reading ${i + 1} of ${list.length}: ${k}`; let key = k, n = 2; while (Object.hasOwn(out, key)) key = `${k} (${n++})`; out[key] = { bytes: f.size, sha256: await digest(await f.arrayBuffer()) }; if (!alive) return; }
      const cmp = base && !demo; files = out; if (!cmp) base = was = null; demo = false; sel = null; q('#walk').hidden = true; q('#demo').hidden = false; busy = false; draw();
    } catch (e) { busy = false; q('#err').textContent = e.message; draw(); }
  }
  let last = {}; function draw() {
    const names = Object.keys(files), diff = base ? compare(base, files) : null, dup = dupOf(), twin = new Map(dup.flatMap(a => a.map(k => [k, a.filter(x => x !== k)])));
    q('#state').textContent = `${plural(names.length, 'file')}. ${dup.length ? `${plural(dup.length, 'set')} of identical contents. ` : ''}${!base ? 'No originals recorded yet.' : diff.changed.length + diff.added.length + diff.missing.length ? `Compared with the originals: ${diff.changed.length} changed, ${diff.added.length} added, ${diff.missing.length} missing.` : 'Everything matches the originals.'}`;
    const st = k => !base ? twin.has(k) ? ['twin', `Same contents as ${twin.get(k)[0]}`] : ['', ''] : diff.changed.includes(k) ? ['changed', 'Changed'] : diff.added.includes(k) ? ['added', 'Added'] : ['same', 'Matches the original'];
    q('#grid').innerHTML = names.map(k => { const [c, t] = st(k); return `<button class="av-file ${c}" data-f="${esc(k)}" aria-pressed="${sel === k}">${glyph(files[k].sha256)}<b>${esc(k)}</b><small>${files[k].bytes.toLocaleString('en-US')} bytes${t ? '. ' + esc(t) : ''}</small></button>`; }).join('') + (diff?.missing || []).map(k => `<div class="av-file missing"><div class="av-gap"></div><b>${esc(k)}</b><small>Missing</small></div>`).join('');
    detail(); walk?.check(); for (const k of names) if (last[k] && last[k] !== files[k].sha256) morph([$(`[data-f="${CSS.escape(k)}"] svg`, root), sel === k ? $('.av-pair figure:last-child svg', root) : null], last[k], files[k].sha256); last = Object.fromEntries(names.map(k => [k, files[k].sha256]));
  }
  function detail() {
    const f = sel && files[sel]; if (!f) return void (q('#detail').innerHTML = '<p>Select a file to see its fingerprint' + (demo ? ' and edit its contents.' : '.') + '</p>'); const o = base && Object.hasOwn(base, sel) ? base[sel] : null, d = o && o.sha256 !== f.sha256 ? bits(o.sha256, f.sha256) : null;
    q('#detail').innerHTML = `<div class="av-pair">${d ? `<figure>${glyph(o.sha256)}<figcaption>Original</figcaption></figure>` : ''}<figure>${glyph(f.sha256, d ? 'hot' : '')}<figcaption>${d ? 'Now' : esc(sel)}</figcaption></figure></div>
    <div><h2>${esc(sel)}</h2>${demo ? `<label for="tx">Contents. Change anything.</label><textarea id="tx" rows="4" spellcheck="false">${esc(text[sel])}</textarea>` : ''}<p class="av-hash"><b>SHA-256</b> ${f.sha256}</p>${d ? `<p><b>${d.n} of 256 bits flipped.</b> A good fingerprint changes about half of them, however small the edit.</p><svg class="av-bits" viewBox="0 0 640 40" aria-hidden="true">${d.m.map((v, i) => `<rect x="${i % 64 * 10}" y="${(i >> 6) * 10}" width="8" height="8" style="animation-delay:${(i % 64) * 6 + (i >> 6) * 40}ms" fill="${v ? '#ff9a4d' : '#5a3b2d'}"/>`).join('')}</svg>` : ''}</div>`;
    const tx = $('#tx', root); if (tx) tx.oninput = async () => { const k = sel; text[k] = tx.value; const b = new TextEncoder().encode(tx.value), s = await digest(b); if (!alive || sel !== k || tx.value !== text[k]) return; files[k] = { bytes: b.length, sha256: s }; const pos = tx.selectionStart; draw(); const n = $('#tx', root); n.focus(); n.setSelectionRange(pos, pos); };
  }
  const manifest = () => save('astrovault-manifest.json', JSON.stringify({ version: 1, files }, null, 2), 'application/json');
  root.addEventListener('click', e => { const k = e.target.closest('[data-f]')?.dataset.f; if (k) { sel = k; if (dupOf().some(a => a.includes(k))) dupes = true; draw(); if (matchMedia('(max-width:700px)').matches) q('#detail').scrollIntoView({ block: 'nearest' }); } }, { signal: ac.signal });
  const seal = () => { base = structuredClone(files); draw(); toast('Originals recorded. Any change will show from here on.'); }; q('#seal').onclick = seal; q('#exp').onclick = manifest;
  q('#files').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) hashFiles(l); }; fileDrop(root, hashFiles, ac.signal);
  q('#man').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { q('#err').textContent = ''; const m = JSON.parse(await readText(f)); if (m.version !== 1 || !m.files || typeof m.files !== 'object' || Array.isArray(m.files) || !Object.values(m.files).every(x => x && /^[0-9a-f]{64}$/.test(x.sha256) && Number.isFinite(x.bytes))) throw Error('That isn’t an AstroVault manifest.'); base = m.files; draw(); } catch (x) { q('#err').textContent = x instanceof SyntaxError ? 'That file isn’t valid JSON.' : x.message; } };
  const restart = () => { text = { ...DOCS }; base = null; sel = null; dupes = checked = false; demo = true; q('#demo').hidden = true; q('#walk').hidden = false; walk.reset(); hashText(); }; q('#demo').onclick = restart;
  const walk = guide(q('#walk'), [
    { title: 'Two of these drawings are the same.', text: 'The names differ, but the contents are identical, so one is a spare copy.', action: 'Show the pair', run() { sel = 'invoice-0412 (copy).txt'; dupes = true; draw(); }, done: () => dupes },
    { title: 'Record the originals.', text: 'This saves the fingerprints so later changes can be spotted.', action: 'Record them', run: seal, done: () => !!base },
    { title: 'Now tamper with an invoice.', text: 'Move one comma, and $1,250.00 becomes $12,50.00. Same characters, same file size.', action: 'Move the comma', run() { sel = 'invoice-0412.txt'; text[sel] = DOCS[sel].replace('$1,250.00', '$12,50.00'); hashText(); }, done: () => base && compare(base, files).changed.length > 0 }
  ], { title: 'Caught.', text: 'The size never changed, so a folder listing would have looked normal. The fingerprint gives it away.', action: 'Start over', run: restart });
  if (!crypto.subtle) q('#err').textContent = 'This browser only allows fingerprinting on secure (https) pages.'; else hashText();
  return () => { alive = false; ac.abort(); };
}
