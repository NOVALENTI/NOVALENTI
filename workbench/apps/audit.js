import { $, $$, esc, guide, save, readText, fileDrop, toast, reportPage, plural, clamp } from '../lib/core.js';
import { parseCSV, toCSV, validDate, readDate } from '../lib/data.js';
import { readXlsx } from '../lib/xlsx.js';

export const SAMPLE = `customer_id,name,email,signup_date,state,plan
1001,Ana Whitfield,ana.whitfield@example.com,2026-01-14,RI,Standard
1002,marcus bell,marcus.bell@example.com,2026-01-19,Rhode Island,Standard
1003,Priya Raman,priya.raman@exmaple.com,2026-02-02,MA,Plus
1004,Tom Okafor,tom.okafor at example.com,02/17/2026,MA,Standard
1005,Lucía Fernández,lucia.f@example.com,2026-02-21,ma,Plus
1006,Dana Cole,,2026-02-30,CT,Standard
1007,Hugo Brandt,hugo.brandt@example.com,2026-03-01,CT,
1007,Hugo Brandt,hugo.brandt@example.com,2026-03-01,CT,
1008,Mei Tanaka,mei.tanaka@example.com,March 9 2026,NY,Plus
1009, Sofia Rossi ,sofia.rossi@example.com,2026-03-12,ny,standard
1010,Ben Adler,BEN.ADLER@EXAMPLE.COM,03/04/2026,Conn.,Standard
1011,Grace Lin,grace.lin@example,2026-03-20,RI,Plus
1003,Omar Haddad,omar.haddad@example.com,2026-03-22,MA,Standard
1013,Elena Petrova,elena.petrova@example.com,2026/03/25,MA,plus
1014,Will Santos,will.santos@example.com,2026-04-01,RI,Standard
1015,Noor Rahman,noor.rahman@example.com,2026-04-06,NY,Plus
`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, FIXDOM = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'yaho.com': 'yahoo.com', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'exmaple.com': 'example.com' };
const STATES = Object.fromEntries('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,DC District of Columbia'.split(',').map(s => [s.slice(3).toLowerCase(), s.slice(0, 2)]));
const ABBR = { 'conn.': 'CT', 'mass.': 'MA', 'r.i.': 'RI', 'n.y.': 'NY', 'calif.': 'CA', 'fla.': 'FL' };
export const KINDS = {
  dup: ['Repeated record', 'The same record appears more than once, so this person would be counted twice.'],
  near: ['Possible duplicate', 'Two records share an email address but have different IDs. They may be one person.'],
  clash: ['ID used twice', 'Two different people share one ID. Only you can say which number is right.'],
  missing: ['Missing value', 'This cell is empty. Fill it in, or accept the blank if it isn’t known.'],
  email: ['Broken email', 'Mail sent to this address would not arrive.'],
  date: ['Unclear or impossible date', 'This date doesn’t exist, or it can be read two ways.'],
  format: ['Inconsistent format', 'The value is right but written differently from the rest, so filters and totals will miss it.']
};
export function guessTypes(headers, rows) {
  const t = {}; let key = false;
  for (const h of headers) { const n = h.toLowerCase(), v = rows.map(r => r[h].trim()).filter(Boolean), share = f => v.length ? v.filter(f).length / v.length : 0;
    const uniq = new Set(v.map(x => x.toLowerCase())).size;
    t[h] = !key && /(^|[_ ])id$|^id|number$|sku|key/.test(n) ? (key = true, 'key') : /e-?mail/.test(n) || share(x => EMAIL.test(x)) > .6 ? 'email' : /date|_at$|^dob$/.test(n) || share(x => !!readDate(x)) > .6 ? 'date' : /^state$|_state$/.test(n) ? 'state' : v.length > 7 && uniq <= Math.max(4, v.length * .3) && !v.every(x => !isNaN(x)) ? 'category' : 'text'; }
  return t;
}
/* Every issue carries row, column, kind, an explanation, and a fix only when one reading is safe. */
export function inspect(headers, rows, types, accepted = new Set(), optional = new Set()) {
  const out = [], mails = new Map(), key = headers.find(h => types[h] === 'key'), seen = new Map(), norm = r => headers.map(h => r[h].trim().toLowerCase()).join('\u0001');
  const common = {}; for (const h of headers) if (types[h] === 'category') { const c = {}; rows.forEach(r => { const v = r[h].trim(); if (v) ((c[v.toLowerCase()] ??= {})[v] = (c[v.toLowerCase()][v] || 0) + 1); }); common[h] = Object.fromEntries(Object.entries(c).map(([k, m]) => [k, Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]])); }
  rows.forEach((r, i) => {
    const add = (h, kind, fix, why, options) => { if (!accepted.has(`${r.__}|${h}|${kind}`)) out.push({ i, uid: r.__, h, kind, fix, why, options }); };
    if (key && r[key].trim()) { const k = r[key].trim(), was = seen.get(k); if (was !== undefined) norm(rows[was]) === norm(r) ? add(key, 'dup', { drop: true }, `Row ${i + 1} repeats row ${was + 1} exactly.`) : add(key, 'clash', null, `${k} already belongs to row ${was + 1}.`); else seen.set(k, i); }
    for (const h of headers) {
      const v = r[h], x = v.trim(), t = types[h];
      if (!x) { if (!optional.has(h)) add(h, 'missing', null, `${h} is empty.`); continue; }
      if (t === 'email') {
        const low = x.toLowerCase(); if (key && mails.has(low)) { const o = mails.get(low); if (r[key].trim() !== rows[o][key].trim()) { add(h, 'near', null, `Row ${o + 1} has the same address.`); continue; } } else mails.set(low, i); const at = low.replace(/\s+at\s+/, '@').replace(/\s/g, ''), [u, d] = at.split('@'), guess = d ? `${u}@${FIXDOM[d] || d}` : at;
        if (!EMAIL.test(x)) add(h, 'email', EMAIL.test(guess) ? { set: guess } : null, EMAIL.test(guess) ? 'The @ sign was written as a word.' : 'The address has no valid ending, such as .com.');
        else if (FIXDOM[d]) add(h, 'email', { set: guess }, `“${d}” looks like a typo for “${FIXDOM[d]}”.`);
        else if (v !== low) add(h, 'format', { set: low }, 'Addresses are easier to match in lower case.');
      } else if (t === 'date') {
        const d = readDate(x); if (!d) add(h, 'date', null, `${x} isn’t a real calendar date.`); else if (d.options) add(h, 'date', null, `${x} could be either of two dates.`, d.options); else if (d.iso !== v) add(h, 'format', { set: d.iso }, 'Dates should all read year, month, day.');
      } else if (t === 'state') {
        const s = /^[a-z]{2}$/i.test(x) ? x.toUpperCase() : STATES[x.toLowerCase()] || ABBR[x.toLowerCase()]; if (s && s !== v) add(h, 'format', { set: s }, 'The rest of the column uses two-letter codes.');
      } else if (t === 'category' && common[h][x.toLowerCase()] !== v) add(h, 'format', { set: common[h][x.toLowerCase()] }, `Most rows write this as “${common[h][x.toLowerCase()]}”.`);
      else if (v !== x || /\s{2,}/.test(v)) add(h, 'format', { set: x.replace(/\s{2,}/g, ' ') }, 'There are stray spaces.');
      else if (/name/i.test(h) && x === x.toLowerCase() && /[a-z]/.test(x)) add(h, 'format', { set: x.replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) }, 'Names elsewhere start with capitals.');
    }
  });
  return out;
}
/* Share of cells that pass every check, plus one uniqueness check per row. Nothing is weighted or estimated. */
export const score = (headers, rows, issues) => { const total = rows.length * (headers.length + 1), bad = new Set(issues.map(x => x.uid + '|' + (x.kind === 'dup' || x.kind === 'clash' ? '#row' : x.h))).size; return { total, passed: total - bad, pct: total ? 100 * (total - bad) / total : 100 }; };

export default function mount(root) {
  const ac = new AbortController(); let H, rows, types, orig, accepted, optional = new Set(), view = 'now', undo, redo, log, sel = null, startScore, exported = false, bulk = false, nm = 'customer-list', sample = true, page = 0, onlyBad = false, issues = [], shown = null; const PER = 60;
  const uid = r => r.map((x, i) => ({ ...x, __: i }));
  function open(text, name, isSample) { const d = typeof text === 'string' ? parseCSV(text) : text; H = d.headers; if (H.includes('__')) throw Error('Rename the column called “__”.'); rows = uid(d.rows); orig = rows.map(r => ({ ...r })); types = guessTypes(H, rows); accepted = new Set(); optional = new Set(); view = 'now'; undo = []; redo = []; log = []; sel = null; page = 0; onlyBad = false; exported = bulk = false; nm = name.replace(/\.[^.]+$/, ''); sample = isSample; issues = inspect(H, rows, types); startScore = score(H, rows, issues).pct; shown = null; }
  open(SAMPLE, 'customer-list.csv', true);
  root.innerHTML = `<div class="ra-head"><div><h1>Record Audit Kit</h1><p id="what"></p></div><div class="ra-score"><b id="pct"></b><span id="ptxt"></span><div class="ra-rule" id="rule"></div></div></div>
  <div id="walk"></div>
  <div class="ra-main"><div class="ra-sheet"><div class="ra-stamp" id="stamp" hidden aria-hidden="true">All clear</div><div class="spread ra-tools"><div class="row"><button id="undo">Undo</button><button id="redo">Redo</button><button id="only" aria-pressed="false">Problems only</button><select id="vw" aria-label="Compare"><option value="now">Now</option><option value="diff">Show what changed</option><option value="was">Original</option></select></div><div class="row" id="pager"></div></div><div class="scroll" tabindex="0" aria-label="Records"><table id="grid" translate="no"></table></div></div>
  <aside><div id="insp" aria-live="polite"></div><h2>What’s wrong</h2><div id="kinds"></div></aside></div>
  <div class="ra-out"><div><h2>Take it with you</h2><p>Your original file is never changed. Exports are made here in your browser.</p></div><div class="row"><button class="go" id="xcsv">Download corrected list</button><button id="xrep">Download audit report</button></div></div>
  <details class="ra-more" id="own"><summary>Audit your own spreadsheet</summary><div id="drop" class="ra-drop"><p>Drop an Excel workbook (.xlsx) or a CSV here, or choose one. The first sheet is used, up to 15,000 rows. Nothing is uploaded.</p><div class="row"><span class="filebtn btn">Choose a file<input id="file" type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv" aria-label="Choose a file"></span><button id="again">Reload the example</button></div><p class="err" id="err" role="alert"></p></div></details>
  <section class="ra-cols" aria-label="Column health"><h2>Column by column</h2><div id="cols"></div></section>
  <details class="ra-more"><summary>Column rules</summary><p>Each column was recognized from its name and contents. Change a rule if it guessed wrong.</p><div id="rules" class="ra-rules"></div></details>
  <details class="ra-more"><summary>Change history</summary><ol id="log" translate="no"></ol></details>`;
  const q = s => $(s, root), snap = () => ({ rows: rows.map(r => ({ ...r })), accepted: new Set(accepted), log: [...log] });
  function change(label, fn) { undo.push(snap()); if (undo.length > 100) undo.shift(); redo = []; fn(); log = [...log, label]; const k = sel && `${sel.uid}|${sel.h}`; draw(); if (k && !issues.some(x => `${x.uid}|${x.h}` === k)) { sel = issues[0] ? { uid: issues[0].uid, h: issues[0].h } : null; draw(); } }
  let tick = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* The score counts to its new value, repaired cells flash in turn, and a finished list gets stamped. */
  function celebrate(before, pct) {
    cancelAnimationFrame(tick); const el = q('#pct'), to = Math.floor(pct * 10) / 10, from = shown ?? to; shown = to; if (still || from === to) el.textContent = to.toFixed(1); else { const t0 = performance.now(), f = n => { const u = Math.min(1, (n - t0) / 700); el.textContent = (from + (to - from) * (1 - (1 - u) ** 3)).toFixed(1); if (u < 1) tick = requestAnimationFrame(f); }; el.textContent = to.toFixed(1); if (to < 100) tick = requestAnimationFrame(f); }
    const now = new Set(issues.map(x => x.uid + '|' + x.h)); if (!still && before) [...before].filter(k => !now.has(k)).slice(0, 40).forEach((k, i) => { const b = $(`[data-c="${CSS.escape(k)}"]`, root); b?.animate([{ background: '#fff27a', transform: 'scale(1.09) rotate(-1.5deg)' }, { transform: 'none' }], { duration: 620, delay: i * 65, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    const st = q('#stamp'), done = !issues.length; if (done && st.hidden) { st.hidden = false; if (!still) { st.animate([{ transform: 'rotate(8deg) scale(3.4)', opacity: 0 }, { transform: 'rotate(-11deg) scale(.94)', opacity: 1, offset: .7 }, { transform: 'rotate(-11deg) scale(1)' }], { duration: 480, easing: 'cubic-bezier(.5,0,.9,.4)' }); setTimeout(() => q('.ra-sheet')?.animate([{ transform: 'translateY(5px)' }, { transform: 'none' }], 150), 330); } } if (!done) st.hidden = true;
  }
  const applyFix = x => { if (x.fix?.drop) rows = rows.filter(r => r.__ !== x.uid); else rows.find(r => r.__ === x.uid)[x.h] = x.fix.set; };
  const go = x => { sel = { uid: x.uid, h: x.h }; const list = onlyBad ? badRows() : rows; page = Math.max(0, Math.floor(list.findIndex(r => r.__ === x.uid) / PER)); draw(); $(`td.sel`, root)?.scrollIntoView({ block: 'nearest', inline: 'center' }); };
  const badRows = () => { const s = new Set(issues.map(x => x.uid)); return rows.filter(r => s.has(r.__)); };
  function draw() {
    const before = issues && new Set(issues.map(x => x.uid + '|' + x.h)); issues = inspect(H, rows, types, accepted, optional); const sc = score(H, rows, issues), at = new Map(); issues.forEach(x => { const k = x.uid + '|' + x.h; at.has(k) || at.set(k, x); });
    q('#what').textContent = `${sample ? 'A fictional customer list' : nm}: ${plural(rows.length, 'record')}, ${issues.length ? plural(issues.length, 'problem') + ' left' : 'no problems left'}.`;
    q('#ptxt').textContent = `out of 100. ${sc.passed.toLocaleString('en-US')} of ${sc.total.toLocaleString('en-US')} checks pass. It started at ${(Math.floor(startScore * 10) / 10).toFixed(1)}.`; q('#rule').style.setProperty('--p', clamp((sc.pct - 50) * 2, 0, 100) + '%'); q('#rule').style.setProperty('--s', clamp((startScore - 50) * 2, 0, 100) + '%');
    const list = view === 'was' ? orig : onlyBad ? badRows() : rows, pages = Math.max(1, Math.ceil(list.length / PER)); page = clamp(page, 0, pages - 1);
    q('#pager').innerHTML = pages > 1 ? `<button data-p="-1" ${page ? '' : 'disabled'}>Previous</button><span>Page ${page + 1} of ${pages}</span><button data-p="1" ${page < pages - 1 ? '' : 'disabled'}>Next</button>` : '';
    const o = new Map(orig.map(r => [r.__, r]));
    q('#grid').innerHTML = `<thead><tr><th scope="col" translate="yes">Row</th>${H.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${list.slice(page * PER, page * PER + PER).map(r => `<tr><th scope="row">${(view === 'was' ? orig : rows).indexOf(r) + 1}</th>${H.map(h => { const x = at.get(r.__ + '|' + h), fixed = !x && o.get(r.__)[h] !== r[h], s = sel && sel.uid === r.__ && sel.h === h, was = o.get(r.__)[h]; if (view === 'was') return `<td><button disabled>${esc(was) || '<i translate="yes">empty</i>'}</button></td>`; if (view === 'diff') return `<td class="${was !== r[h] ? 'fixed' : ''}"><button data-c="${r.__}|${esc(h)}">${was !== r[h] ? `<del>${esc(was) || 'empty'}</del> ` : ''}${esc(r[h]) || '<i translate="yes">empty</i>'}</button></td>`; return `<td class="${x ? 'bad k-' + x.kind : ''}${fixed ? ' fixed' : ''}${s ? ' sel' : ''}"><button data-c="${r.__}|${esc(h)}" aria-label="Row ${rows.indexOf(r) + 1}, ${esc(h)}: ${esc(r[h] || 'empty')}${x ? '. ' + KINDS[x.kind][0] : ''}">${esc(r[h]) || '<i translate="yes">empty</i>'}</button></td>`; }).join('')}</tr>`).join('')}</tbody>`;
    q('#undo').disabled = !undo.length; q('#redo').disabled = !redo.length; q('#only').setAttribute('aria-pressed', onlyBad); q('#vw').value = view; health();
    q('#kinds').innerHTML = Object.entries(KINDS).map(([k, [t]]) => { const a = issues.filter(x => x.kind === k), safe = a.filter(x => x.fix).length; return a.length ? `<div class="ra-kind"><button class="quiet" data-k="${k}"><b>${a.length}</b> ${t}</button>${safe ? `<button data-fix="${k}">Fix ${safe === a.length ? (safe > 1 ? 'all ' + safe : 'it') : safe}</button>` : '<small>needs you</small>'}</div>` : ''; }).join('') || '<p class="ra-done">Every check passes.</p>';
    inspector(at); celebrate(before, sc.pct); q('#rules').innerHTML = H.map((h, i) => `<label>${esc(h)}<select data-t="${i}">${[['key', 'Unique ID'], ['email', 'Email'], ['date', 'Date'], ['state', 'US state'], ['category', 'Category'], ['text', 'Text']].map(([v, n]) => `<option value="${v}" ${types[h] === v ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="ra-req"><input type="checkbox" data-req="${i}" ${optional.has(h) ? '' : 'checked'}> Must be filled in</span></label>`).join('');
    q('#log').innerHTML = log.length ? log.slice(-200).map(l => `<li>${esc(l)}</li>`).join('') : '<li>No changes yet.</li>'; walk?.check();
  }
  /* Each column's share of filled, passing cells, with what's typical in it. */
  function health() { const bad = {}, W = view === 'was' ? orig : rows; issues.forEach(x => { bad[x.h] = (bad[x.h] || 0) + 1; }); q('#cols').innerHTML = H.map(h => { const v = W.map(r => r[h].trim()).filter(Boolean), c = {}; v.forEach(x => { c[x] = (c[x] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1]), n = rows.length || 1, b = bad[h] || 0; return `<div><b translate="no">${esc(h)}</b><span class="ra-bar"><i style="width:${100 * Math.max(0, n - b) / n}%"></i></span><p>${b ? plural(b, 'problem') : 'No problems'}. ${plural(top.length, 'different value')}${top[0] && top[0][1] > 1 ? `, most often <span translate="no">“${esc(top[0][0].slice(0, 24))}”</span>` : ''}.</p></div>`; }).join(''); }
  function inspector(at) {
    const x = sel && at.get(sel.uid + '|' + sel.h), r = sel && rows.find(r => r.__ === sel.uid);
    if (!r) return void (q('#insp').innerHTML = issues.length ? '<p class="ra-tip">Select a circled cell to see what’s wrong with it.</p>' : '<p class="ra-tip"><b>The list is clean.</b> Download it, or undo a change to compare.</p>');
    q('#insp').innerHTML = `<div class="ra-card"><p class="ra-where">Row ${rows.indexOf(r) + 1}, ${esc(sel.h)}</p>${x ? `<h2>${KINDS[x.kind][0]}</h2><p>${esc(x.why)} ${KINDS[x.kind][1]}</p>` : '<h2>Looks right</h2><p>This cell passes every check. You can still edit it.</p>'}
    ${x?.options ? `<div class="row">${x.options.map(o => `<button class="go" data-set="${o}">${new Date(o + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</button>`).join('')}</div>` : ''}
    ${x?.fix?.drop ? '<div class="row"><button class="go" data-one>Remove the repeat</button></div>' : `<form id="edit"><label for="val">${x?.fix ? 'Suggested value' : 'Value'}</label><input id="val" value="${esc(x?.fix?.set ?? r[sel.h])}" autocomplete="off" spellcheck="false"><div class="row"><button class="go">Save</button>${x && ['missing', 'clash', 'date', 'email'].includes(x.kind) ? '<button type="button" data-ok>Accept as is</button>' : ''}</div></form>`}
    ${issues.length ? '<button class="quiet" data-next>Next problem</button>' : ''}</div>`;
    $('#edit', root)?.addEventListener('submit', e => { e.preventDefault(); const v = $('#val', root).value, was = r[sel.h], h = sel.h, id = sel.uid; if (v === was) return toast('That is the value already there.'); change(`Row ${rows.indexOf(r) + 1}, ${h}: “${was || 'empty'}” became “${v || 'empty'}”`, () => { rows.find(z => z.__ === id)[h] = v; }); });
  }
  function fixAll(k) { const a = issues.filter(x => x.kind === k && x.fix); if (!a.length) return; bulk = true; change(`Fixed ${plural(a.length, KINDS[k][0].toLowerCase())}${a[0].fix.drop ? ' by removing the repeats' : ''}`, () => a.forEach(applyFix)); toast(`${plural(a.length, 'problem')} fixed`); }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.c) { const [u, ...h] = d.c.split('|'); sel = { uid: +u, h: h.join('|') }; draw(); if (matchMedia('(max-width:900px)').matches) q('#insp').scrollIntoView({ block: 'center' }); }
    if (d.k) go(issues.find(x => x.kind === d.k)); if (d.fix) fixAll(d.fix); if (d.p) { page += +d.p; draw(); }
    if ('one' in d) { const x = issues.find(x => x.uid === sel.uid && x.h === sel.h); change(`Removed row ${x.i + 1}, a repeat`, () => applyFix(x)); }
    if (d.set) { const { uid: u, h } = sel; change(`Row ${rows.findIndex(r => r.__ === u) + 1}, ${h}: read as ${d.set}`, () => { rows.find(r => r.__ === u)[h] = d.set; }); }
    if ('ok' in d) { const x = issues.find(x => x.uid === sel.uid && x.h === sel.h); change(`Row ${x.i + 1}, ${x.h}: accepted as is`, () => accepted.add(`${x.uid}|${x.h}|${x.kind}`)); }
    if ('next' in d) { const j = issues.findIndex(x => x.uid === sel.uid && x.h === sel.h); go(issues[(j + 1) % issues.length]); }
  }, { signal: ac.signal });
  const step = (a, b) => { if (!a.length) return; b.push(snap()); const s = a.pop(); rows = s.rows; accepted = s.accepted; log = s.log; draw(); };
  q('#undo').onclick = () => step(undo, redo); q('#redo').onclick = () => step(redo, undo); q('#only').onclick = () => { onlyBad = !onlyBad; page = 0; draw(); };
  addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); } }, { signal: ac.signal });
  q('#vw').onchange = e => { view = e.target.value; page = 0; draw(); };
  q('#rules').onchange = e => { if (e.target.dataset.req) { const h = H[e.target.dataset.req]; e.target.checked ? optional.delete(h) : optional.add(h); return draw(); } const h = H[e.target.dataset.t], v = e.target.value; if (v === 'key') H.forEach(x => { if (types[x] === 'key') types[x] = 'text'; }); types[h] = v; draw(); };
  const clean = () => rows.map(({ __, ...r }) => r), xcsv = () => { exported = true; save(`${nm}-corrected.csv`, toCSV(H, clean()), 'text/csv'); walk.check(); };
  q('#xcsv').onclick = xcsv;
  q('#xrep').onclick = () => { const sc = score(H, rows, issues); save(`${nm}-audit.html`, reportPage('Data quality audit', `<p><strong>${esc(nm)}</strong> moved from ${(Math.floor(startScore * 10) / 10).toFixed(1)} to ${(Math.floor(sc.pct * 10) / 10).toFixed(1)} out of 100. ${orig.length} records in, ${rows.length} out.</p><h2>Still open</h2>${issues.length ? `<table><tr><th>Row</th><th>Column</th><th>Problem</th></tr>${issues.slice(0, 500).map(x => `<tr><td>${x.i + 1}</td><td>${esc(x.h)}</td><td>${KINDS[x.kind][0]}</td></tr>`).join('')}</table>` : '<p>Nothing.</p>'}<h2>Accepted as is</h2><p>${plural(accepted.size, 'cell')}</p><h2>Changes made</h2><ol>${log.map(l => `<li>${esc(l)}</li>`).join('') || '<li>None</li>'}</ol><h2>How the score works</h2><p>Each cell counts as one check, and each row has one more for uniqueness. The score is the share of checks that pass. This report lists the values that were changed, so treat it with the same care as the data.</p>`), 'text/html'); };
  async function load(f) { try { q('#err').textContent = ''; if (/\.xlsx$/i.test(f.name)) { if (f.size > 15e6) throw Error('The limit for a workbook is 15 MB.'); const g = await readXlsx(await f.arrayBuffer()), h = (g.shift() || []).map(x => x.trim()); open(parseCSV(toCSV(h.map((_, i) => i), [Object.fromEntries(h.map((x, i) => [i, x])), ...g.map(r => Object.fromEntries(h.map((_, i) => [i, r[i] ?? ''])))]).replace(/^[^\n]*\n/, '')), f.name, false); } else open(await readText(f), f.name, false); q('#walk').hidden = true; draw(); scrollTo({ top: 0 }); toast(`${plural(rows.length, 'record')} checked`); } catch (e) { q('#err').textContent = e.message; } }
  q('#file').onchange = e => { if (e.target.files[0]) load(e.target.files[0]); e.target.value = ''; }; fileDrop(q('#drop'), f => load(f[0]), ac.signal);
  const restart = () => { open(SAMPLE, 'customer-list.csv', true); q('#walk').hidden = false; walk.reset(); draw(); }; q('#again').onclick = restart;
  let walk = guide(q('#walk'), [
    { title: 'Start with the easy wins.', text: 'Dates, states and capitals are written several ways. Each has one safe reading, so they can be fixed together.', action: 'Fix the formats', run: () => fixAll('format'), done: () => bulk && !issues.some(x => x.kind === 'format') },
    { title: 'Remove the repeat.', text: 'Hugo Brandt was entered twice with identical details.', action: 'Remove it', run: () => fixAll('dup'), done: () => !issues.some(x => x.kind === 'dup') },
    { title: 'Repair the addresses.', text: 'Two have an obvious correction. One is missing its ending, and that needs your judgement.', action: 'Fix the obvious ones', run: () => fixAll('email'), done: () => !issues.some(x => x.kind === 'email' && x.fix) },
    { title: 'The rest needs a person.', text: 'A date with two readings, an ID shared by two people. Select each one and decide.', action: 'Show me the first', run: () => go(issues.find(x => x.options) || issues[0]), done: () => !issues.length },
    { title: 'Everything passes.', text: 'Download the corrected list. The original is untouched.', action: 'Download corrected list', run: xcsv, done: () => exported }
  ], { title: 'Clean list delivered.', text: 'The audit report records every change you made.', action: 'Start over', run: restart });
  draw(); return () => ac.abort();
}
