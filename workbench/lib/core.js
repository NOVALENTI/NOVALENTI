import { translateHTML } from './i18n.js';
// Shared utilities. Everything runs in the browser; nothing here sends data anywhere.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const range = (n, f = i => i) => Array.from({ length: n }, (_, i) => f(i));
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export function seeded(seed) { // mulberry32: small, fast, repeatable
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('vh:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vh:' + k, JSON.stringify(v)); } catch { /* private mode */ } }
};
export function save(name, data, type = 'text/plain') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: type + ';charset=utf-8' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.hidden = true; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // iOS Safari reads the blob after the prompt is accepted
  toast(`${name} is ready in your downloads`);
}
let toastTimer;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
}
export async function readText(file, max = 5e6) {
  if (file.size > max) throw Error(`That file is ${(file.size / 1e6).toFixed(1)} MB. The limit is ${max / 1e6} MB.`);
  return file.text();
}
/* A guided walkthrough. Each step runs the same code as the interface, and advances
   only when done() is true of the application's real state. */
export function guide(host, steps, finish) {
  let i = 0, hidden = false;
  const draw = () => {
    if (hidden) return void (host.innerHTML = '<button data-show>Show the walkthrough</button>');
    const s = steps[i];
    host.innerHTML = `<div class="g-track" aria-hidden="true">${steps.map((_, j) => `<i class="${j < i ? 'past' : j === i ? 'now' : ''}"></i>`).join('')}</div>
      <p aria-live="polite">${s ? `<b>${esc(s.title)}</b> ${esc(s.text)}` : `<b>${esc(finish.title)}</b> ${esc(finish.text)}`}</p>
      <div class="g-act">${s ? `<button data-do>${esc(s.action)}</button>` : finish.action ? `<button data-fin>${esc(finish.action)}</button>` : ''}<button data-hide class="quiet">${s ? 'Explore freely' : 'Close'}</button></div>`;
  };
  host.className = 'guide'; host.setAttribute('role', 'region'); host.setAttribute('aria-label', 'Walkthrough');
  const check = () => { const was = i; while (i < steps.length && steps[i].done()) i++; if (i !== was) draw(); };
  host.onclick = e => {
    if (e.target.matches('[data-do]')) { steps[i].run(); check(); }
    if (e.target.matches('[data-fin]')) finish.run();
    if (e.target.matches('[data-hide]')) { hidden = true; draw(); }
    if (e.target.matches('[data-show]')) { hidden = false; draw(); }
  };
  draw();
  return { check, reset() { i = 0; hidden = false; draw(); } };
}
export function fileDrop(zone, onFiles, signal) {
  const stop = e => { e.preventDefault(); };
  zone.addEventListener('dragover', e => { stop(e); zone.classList.add('over'); }, { signal });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'), { signal });
  zone.addEventListener('drop', e => { stop(e); zone.classList.remove('over'); if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); }, { signal });
}
export const reportPage = (title, body) => translateHTML(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:48px auto;padding:0 20px;color:#14171b}h1{font-size:32px;line-height:1.15;letter-spacing:-.02em}h2{margin-top:36px;font-size:20px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{text-align:left;padding:8px 10px 8px 0;border-bottom:1px solid #ccd1d8;vertical-align:top}code{font-size:13px;overflow-wrap:anywhere}small{color:#59616c}</style><h1>${esc(title)}</h1>${body}</html>`);
