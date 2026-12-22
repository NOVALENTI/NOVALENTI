// CSV, dates and statistics. Pure functions, covered by tests/lib.test.mjs.
export function parseCSV(text, { maxRows = 15000, maxCols = 100 } = {}) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.slice(0, (text + '\n').indexOf('\n'));
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], field = '', quoted = false, closed = false, line = 1;
  const endField = () => { row.push(field); field = ''; closed = false; };
  const endRow = () => { endField(); if (row.some(x => x !== '')) rows.push({ row, line }); row = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else { quoted = false; closed = true; } }
      else { field += c; if (c === '\n') line++; }
    } else if (c === '"' && field === '' && !closed) quoted = true;
    else if (c === delim) endField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; endRow(); line++; }
    else if (closed) throw Error(`Line ${line}: unexpected text after a closing quote.`);
    else field += c;
  }
  if (quoted) throw Error('A quoted value is never closed. Check for a missing " mark.');
  if (field !== '' || row.length) endRow();
  if (rows.length < 2) throw Error('Add a header row and at least one record.');
  const headers = rows.shift().row.map(x => x.trim());
  if (headers.some(x => !x)) throw Error('Every column needs a name in the first row.');
  if (new Set(headers).size !== headers.length) throw Error('Two columns share the same name. Rename one and try again.');
  if (headers.length > maxCols || rows.length > maxRows) throw Error(`The limit is ${maxCols} columns and ${maxRows.toLocaleString('en-US')} records.`);
  return { headers, rows: rows.map(({ row: r, line: l }) => {
    if (r.length !== headers.length) throw Error(`Line ${l} has ${r.length} values, but there are ${headers.length} columns.`);
    return Object.fromEntries(headers.map((h, j) => [h, r[j]]));
  }) };
}
/* A cell such as =HYPERLINK(...) would run when the file is opened in a spreadsheet, so it is stored as text. Numbers and phone numbers are left alone. */
export const inert = v => typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && !/^[+-]?[\d\s().,/-]*%?$/.test(v) ? "'" + v : v;
export const toCSV = (headers, rows) => [headers, ...rows.map(r => headers.map(h => r[h] ?? ''))].map(r => r.map(inert).map(v => /[",\r\n;\t]/.test(v) ? '"' + String(v).replaceAll('"', '""') + '"' : v).join(',')).join('\r\n') + '\r\n';

export function validDate(x) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === x;
}
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
/* Returns {iso} when a date can only be read one way, {options} when it is ambiguous, or null. */
export function readDate(raw) {
  const x = raw.trim(), iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, one = s => validDate(s) ? { iso: s } : null;
  if (validDate(x)) return { iso: x };
  let m = x.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/); if (m) return one(iso(m[1], m[2], m[3]));
  m = x.match(/^(\d{1,2})[ -]([a-z]{3,9})\.?[ ,-]+(\d{4})$/i); if (m) { const k = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()); return k < 0 ? null : one(iso(m[3], k + 1, m[1])); }
  m = x.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/i); if (m) { const k = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()); return k < 0 ? null : one(iso(m[3], k + 1, m[2])); }
  m = x.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) { const o = [...new Set([iso(m[3], m[1], m[2]), iso(m[3], m[2], m[1])])].filter(validDate); return o.length === 1 ? { iso: o[0] } : o.length ? { options: o } : null; }
  return null;
}
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
export function quantile(a, q) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.ceil(i)] - s[l]) * (i - l); }
export const median = a => quantile(a, .5);
/* Robust z-score: how far x sits from the median, in units of typical spread (MAD). */
export function robustZ(x, base) { const m = median(base), mad = median(base.map(v => Math.abs(v - m))); return mad ? .6745 * (x - m) / mad : 0; }
/* Splits a change in a mean into each group's contribution. mix + pace over all groups equals the change exactly. */
export function decompose(before, after, key, val) {
  if (!before.length || !after.length) return null;
  const M0 = mean(before.map(val)), M1 = mean(after.map(val)), names = [...new Set([...before, ...after].map(key))];
  const groups = names.map(name => {
    const b = before.filter(r => key(r) === name).map(val), a = after.filter(r => key(r) === name).map(val);
    const w0 = b.length / before.length, w1 = a.length / after.length, m0 = b.length ? mean(b) : M0, m1 = a.length ? mean(a) : m0;
    const mix = (w1 - w0) * (m0 - M0), pace = w1 * (m1 - m0);
    return { name, n0: b.length, n1: a.length, m0: b.length ? m0 : null, m1: a.length ? m1 : null, mix, pace, total: mix + pace };
  }).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
  return { M0, M1, change: M1 - M0, groups };
}
/* Least-squares line with an 80% prediction interval for new observations. */
export function project(y, ahead) {
  const n = y.length; if (n < 10) return null;
  const xb = (n - 1) / 2, yb = mean(y); let sxx = 0, sxy = 0; y.forEach((v, i) => { sxx += (i - xb) ** 2; sxy += (i - xb) * (v - yb); });
  const b = sxy / sxx, a = yb - b * xb, s = Math.sqrt(y.reduce((t, v, i) => t + (v - a - b * i) ** 2, 0) / (n - 2));
  const z = 1.2816, t = z + (z ** 3 + z) / (4 * (n - 2)); // Cornish-Fisher approximation to Student's t
  return { slope: b, points: Array.from({ length: ahead }, (_, k) => { const x = n + k, mid = a + b * x, e = t * s * Math.sqrt(1 + 1 / n + (x - xb) ** 2 / sxx); return { mid, lo: Math.max(0, mid - e), hi: mid + e }; }) };
}
