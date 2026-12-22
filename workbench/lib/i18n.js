// Spanish for the whole site. Pages are written in English; when Spanish is on, text is swapped as it reaches the page.
// Anything typed or imported by the visitor sits inside translate="no" and is never touched.
import { store } from './core.js';
let cur = 'en', D = null, P = null; const from = new WeakMap(), SKIP = '[translate=no],script,style,textarea,noscript,code,pre'; export const missing = new Set();
export const lang = () => cur;
export function t(s) {
  if (cur !== 'es' || !D || typeof s !== 'string') return s; const k = s.replace(/\s+/g, ' ').trim(); if (!k || !/\p{L}/u.test(k)) return s; const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0]; let o = D.get(k);
  if (o === undefined) for (const [re, out] of P) { const m = k.match(re); if (m) { o = typeof out === 'function' ? out(m, t) : out.replace(/\$(\d)/g, (_, i) => t(m[i] ?? '')); break; } }
  if (o === undefined) { missing.add(k); return s; } return lead + o + tail;
}
function text(n) { const r = from.get(n); if (r && r.out === n.nodeValue) return; const out = t(n.nodeValue); if (out !== n.nodeValue) { from.set(n, { src: n.nodeValue, out }); n.nodeValue = out; } }
function attrs(e) { for (const a of ['aria-label', 'placeholder', 'title']) { const v = e.getAttribute(a); if (!v) continue; const r = from.get(e)?.[a]; if (r && r.out === v) continue; const out = t(v); if (out !== v) { from.set(e, { ...from.get(e), [a]: { src: v, out } }); e.setAttribute(a, out); } } }
function walk(n) { if (n.nodeType === 3) { if (!n.parentElement?.closest(SKIP)) text(n); return; } if (n.nodeType !== 1 || n.closest(SKIP)) return; attrs(n); const w = document.createTreeWalker(n, 5, { acceptNode: x => x.nodeType === 1 ? (x.matches(SKIP) ? 2 : 1) : 1 }); while (w.nextNode()) w.currentNode.nodeType === 3 ? text(w.currentNode) : attrs(w.currentNode); }
function restore(root) { const w = document.createTreeWalker(root, 5); while (w.nextNode()) { const n = w.currentNode, r = from.get(n); if (!r) continue; if (n.nodeType === 3) { if (r.out === n.nodeValue) n.nodeValue = r.src; } else for (const a in r) if (n.getAttribute(a) === r[a].out) n.setAttribute(a, r[a].src); from.delete(n); } }
const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(ms => { for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') walk(m.target); else if (!m.target.closest(SKIP)) attrs(m.target); } });
export async function setLang(l, keep = true) {
  if (l === 'es') { if (!D) { const m = await import('../es.js'); D = new Map(Object.entries(m.words)); P = m.patterns; } cur = 'es'; walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title'] }); }
  else { mo.disconnect(); cur = 'en'; restore(document.body); }
  document.documentElement.lang = l; if (keep) store.set('lang', l); dispatchEvent(new Event('lang'));
}
/* Reports are complete documents, so they are translated before they are saved. */
export function translateHTML(html) { if (cur !== 'es') return html; const d = new DOMParser().parseFromString(html, 'text/html'); d.documentElement.lang = 'es'; const w = d.createTreeWalker(d.body, 4); while (w.nextNode()) if (!w.currentNode.parentElement.closest(SKIP)) w.currentNode.nodeValue = t(w.currentNode.nodeValue); d.title = t(d.title); return '<!doctype html>' + d.documentElement.outerHTML; }
export async function startI18n() { const want = store.get('lang', (typeof navigator !== 'undefined' && navigator.language?.startsWith('es')) ? 'es' : 'en'); if (want === 'es') { try { await setLang('es', false); } catch (e) { console.error(e); cur = 'en'; } } if (location.search.includes('collect')) window.__missing = missing; }
