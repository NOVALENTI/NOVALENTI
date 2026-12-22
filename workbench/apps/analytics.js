import { $, $$, esc, seeded, range, guide, save, readText, fileDrop, toast, reportPage, plural } from '../lib/core.js';
import { parseCSV, toCSV, validDate, median, mean, quantile, robustZ, decompose, project } from '../lib/data.js';

const DAY = 864e5, day = s => Date.parse(s + 'T00:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
const nice = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const hrs = v => v === null || v === undefined ? 'none' : v.toFixed(1) + ' h';
const LINES = ['#0057b8', '#d6001c', '#00843d', '#7a3e9d', '#c45500', '#00778b', '#8c6900', '#5b5b5b'];

/* A fictional support desk. The slowdown is planted in the data, and the analysis has to find it. */
export function sampleRows() {
  const r = seeded(2026), rows = [], start = day('2026-06-29'); let id = 1000;
  const base = { Billing: [6, 10], Accounts: [6, 8], Technical: [5, 21], Returns: [4, 11] };
  for (let w = 0; w < 24; w++) for (const [team, [vol, h]] of Object.entries(base)) {
    const slow = team === 'Returns' && w >= 16, n = Math.round(vol * (slow ? 2.1 : 1) + r() * 3 - 1);
    for (let k = 0; k < n; k++) {
      const u = r(), channel = slow ? (u < .62 ? 'Email' : u < .85 ? 'Chat' : 'Phone') : u < .4 ? 'Email' : u < .7 ? 'Chat' : 'Phone';
      const spread = Math.exp((r() + r() + r() - 1.5) * .9), f = (slow && channel === 'Email' ? 3.6 : 1) * (team === 'Technical' && w === 9 ? 3.4 : 1);
      const open = w >= 22 && r() < (w === 23 ? .45 : .15);
      rows.push({ id: String(++id), category: team, channel, opened_date: iso(start + (w * 7 + Math.floor(r() * 5)) * DAY), resolution_hours: open ? '' : (h * spread * f).toFixed(1), resolved: open ? '0' : '1' });
    }
  }
  return rows;
}
export function check(headers, rows) {
  for (const k of ['id', 'category', 'opened_date', 'resolution_hours', 'resolved']) if (!headers.includes(k)) throw Error(`The file needs a column named ${k}.`);
  const seen = new Set();
  return rows.map(r => {
    const at = `Request ${r.id || '(no id)'}`; r = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.trim()]));
    if (!r.id) throw Error('Every request needs an id.'); if (seen.has(r.id)) throw Error(`${at} appears twice.`); seen.add(r.id);
    if (!r.category) throw Error(`${at} has no category.`); if (!validDate(r.opened_date)) throw Error(`${at}: write the date as YYYY-MM-DD.`);
    if (!['0', '1'].includes(r.resolved)) throw Error(`${at}: resolved must be 0 or 1.`);
    const h = r.resolution_hours === '' ? null : Number(r.resolution_hours);
    if (r.resolved === '1' ? h === null || !(h >= 0) || !isFinite(h) : h !== null) throw Error(`${at}: closed requests need hours, and open ones must leave hours blank.`);
    return { id: r.id, team: r.category, channel: r.channel || '', t: day(r.opened_date), date: r.opened_date, h, open: r.resolved === '0' };
  });
}

export default function mount(root) {
  const ac = new AbortController();
  let raw = sampleRows(), rows = check(Object.keys(raw[0]), raw), sample = true, S, brushed = false, reported = false;
  const reset = () => { const n = weekCount(rows); S = { from: Math.max(0, n - 8), to: n - 1, team: '', channel: '', target: 24, trend: false, day: '', list: 'slow', whatif: 100 }; };
  const monday = t => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
  const weekCount = R => Math.floor((Math.max(...R.map(r => r.t)) - monday(Math.min(...R.map(r => r.t)))) / (7 * DAY)) + 1;
  reset();

  root.innerHTML = `<div class="oa-top"><div class="oa-find"><h1>Operations Analytics</h1><p class="oa-say" id="say" aria-live="polite"></p></div><dl class="oa-kpi" id="kpi"></dl></div>
  <div id="walk"></div>
  <section aria-label="Findings"><div class="spread"><h2>What the data says</h2><div class="row" id="chips"></div></div><ol class="oa-ins" id="ins"></ol></section>
  <section aria-label="Weekly trend"><div class="spread"><h2>Median hours to resolve, by week opened</h2><div class="row"><label for="fw">From</label><select id="fw"></select><label for="tw">to</label><select id="tw"></select><button id="proj" aria-pressed="false">Project volume</button><button id="replay" class="go" aria-pressed="false">Watch it happen</button></div></div>
  <div class="oa-chart"><svg id="chart" role="img"></svg></div><p class="oa-note" id="note"></p><div id="race" hidden><canvas id="lanes" role="img" aria-label="Requests moving through each team week by week"></canvas><p class="oa-note">Every dot is one request, and it crosses at the speed it was resolved. Red dots missed the target. Watch a lane fill up when the work slows down.</p></div></section>
  <div class="oa-two"><section aria-label="What changed"><h2>What moved the average</h2><p class="oa-note" id="why"></p><div id="drivers"></div></section>
  <section aria-label="Compare"><div class="spread"><h2>Who meets the target</h2><label class="oa-target">Resolve within <output id="tv"></output><input id="target" type="range" aria-label="Resolve within, in hours" min="2" max="96"></label></div><div id="board"></div></section></div>
  <div class="oa-two"><section aria-label="Weekdays"><h2>Which days run slow</h2><p class="oa-note">Median hours by the day a request was opened. Select a square to look at just that day.</p><div class="scroll"><table id="heat" class="oa-heat"></table></div></section>
  <section aria-label="What if" id="wi"><h2>What would fixing it do?</h2><p class="oa-note" id="wq"></p><label class="oa-what">How much of the slowdown is fixed <output id="wo"></output><input type="range" id="wr" min="0" max="100" step="5" aria-label="How much of the slowdown is fixed, in percent"></label><p class="oa-big" id="wa" aria-live="polite"></p></section></div>
  <section aria-label="Requests"><div class="spread"><h2 id="lh"></h2><div class="row"><select id="ls" aria-label="Which requests to list"><option value="slow">Slowest first</option><option value="open">Still open, oldest first</option></select><button id="csv">Export these rows</button><button id="report" class="go">Download report</button></div></div><div class="scroll" tabindex="0" aria-label="Slowest requests"><table id="list"></table></div></section>
  <details class="oa-data"><summary>Use your own data</summary><div class="oa-drop" id="drop"><p>Drop a CSV here or choose one. It needs the columns <code>id, category, opened_date, resolution_hours, resolved</code>. A <code>channel</code> column is optional. The file stays in this browser.</p><div class="row"><span class="filebtn btn">Choose a CSV<input type="file" id="file" accept=".csv,text/csv" aria-label="Choose a CSV"></span><button id="tmpl">Download the example data</button><button id="restore">Return to the example</button></div><p class="err" id="err" role="alert"></p></div></details>`;
  const q = s => $(s, root), W = r => Math.floor((r.t - monday(Math.min(...rows.map(x => x.t)))) / (7 * DAY));
  let weekOf = new Map(), first = 0;
  const index = () => { first = monday(Math.min(...rows.map(r => r.t))); weekOf = new Map(rows.map(r => [r, Math.floor((r.t - first) / (7 * DAY))])); };
  index();
  const pick = r => (!S.team || r.team === S.team) && (!S.channel || r.channel === S.channel) && (S.day === '' || (new Date(r.t).getUTCDay() + 6) % 7 === S.day);
  const inWeeks = (a, b) => rows.filter(r => pick(r) && weekOf.get(r) >= a && weekOf.get(r) <= b);

  function model() {
    const n = weekCount(rows), len = S.to - S.from + 1, now = inWeeks(S.from, S.to), before = S.from - len >= 0 ? inWeeks(S.from - len, S.from - 1) : [];
    const closed = a => a.filter(r => !r.open), byKey = S.team ? (S.channel || !rows.some(r => r.channel) ? null : 'channel') : 'team';
    const weeks = range(n, w => { const a = rows.filter(r => pick(r) && weekOf.get(r) === w), c = a.filter(r => !r.open).map(r => r.h); return { w, n: a.length, med: median(c), c: c.length }; });
    weeks.forEach((x, i) => { const base = weeks.slice(0, i).map(y => y.med).filter(v => v !== null); x.z = base.length >= 6 && x.c >= 3 ? robustZ(x.med, base) : 0; x.odd = x.z > 3.5; });
    return { n, len, now, before, cN: closed(now), cB: closed(before), byKey, weeks, dec: byKey ? decompose(closed(before), closed(now), r => r[byKey], r => r.h) : null };
  }
  const color = name => LINES[[...new Set(rows.map(r => r.team))].indexOf(name) % LINES.length] || '#111';
  function sentence(M) {
    const scope = [S.team, S.channel && `by ${S.channel.toLowerCase()}`].filter(Boolean).join(' ') || 'All requests';
    if (!M.cN.length) return `No closed requests for ${scope} in these weeks.`;
    const a = mean(M.cN.map(r => r.h)); if (!M.cB.length) return `${scope} took ${hrs(a)} on average. Pick a later start week to compare with an earlier period.`;
    const b = mean(M.cB.map(r => r.h)), d = a - b, top = M.dec?.groups.find(g => Math.sign(g.total) === Math.sign(d));
    if (Math.abs(d) < Math.max(.5, b * .05)) return `${scope} held steady at about ${hrs(a)} on average.`;
    return `${scope} went from ${hrs(b)} to ${hrs(a)} on average.` + (top && M.dec.groups.length > 1 ? (Math.abs(top.total) > Math.abs(d) * 1.02 ? ` ${top.name} alone ${d > 0 ? 'added' : 'removed'} ${Math.abs(top.total).toFixed(1)} h, and the rest partly offset it.` : ` ${top.name} accounts for ${Math.abs(top.total).toFixed(1)} of those ${Math.abs(d).toFixed(1)} hours.`) : '');
  }
  function draw() {
    const M = model(), within = a => a.length ? 100 * a.filter(r => r.h <= S.target).length / a.length : null, wl = w => nice(first + w * 7 * DAY);
    q('#say').textContent = sentence(M);
    const kp = [['Requests', M.now.length, M.before.length, v => v, 0], ['Average time', mean(M.cN.map(r => r.h)), mean(M.cB.map(r => r.h)), hrs, 1], [`Within ${S.target} h`, within(M.cN), within(M.cB), v => v === null ? 'none' : Math.round(v) + '%', -1], ['Still open', M.now.filter(r => r.open).length, M.before.filter(r => r.open).length, v => v, 1]];
    q('#kpi').innerHTML = kp.map(([k, v, b, f]) => `<div><dt>${k}</dt><dd>${f(v)}</dd><dd class="was">${M.before.length && b !== null ? `was ${f(b)}` : 'no earlier period'}</dd></div>`).join('');
    const opts = sel => range(M.n, w => `<option value="${w}" ${w === sel ? 'selected' : ''}>${wl(w)}</option>`).join(''); q('#fw').innerHTML = opts(S.from); q('#tw').innerHTML = opts(S.to);
    chart(M, wl);
    q('#why').textContent = !M.byKey ? 'This is the finest breakdown available.' : !M.dec ? 'There is no earlier period of the same length to compare with.' : `Compared with the ${plural(M.len, 'week')} before. Bars add up to the full change of ${M.dec.change >= 0 ? '+' : '−'}${Math.abs(M.dec.change).toFixed(1)} hours. Select one to look inside it.`;
    const mx = M.dec ? Math.max(...M.dec.groups.map(g => Math.abs(g.total)), .1) : 1;
    q('#drivers').innerHTML = (S.team || S.channel ? `<button class="oa-back" data-up>Back to ${S.channel ? esc(S.team || 'all requests') : 'all teams'}</button>` : '') + (M.dec ? M.dec.groups.map(g => `<button class="oa-dr" data-g="${esc(g.name)}"><b>${esc(g.name || 'No channel')}</b><span class="oa-bar"><i style="${g.total < 0 ? 'right' : 'left'}:50%;width:${50 * Math.abs(g.total) / mx}%;background:${M.byKey === 'team' ? color(g.name) : '#111'}"></i></span><em>${g.total >= 0 ? '+' : '−'}${Math.abs(g.total).toFixed(1)} h</em><small>${g.n0} to ${g.n1} requests, ${g.m0 === null ? 'new' : hrs(g.m0)} to ${g.m1 === null ? 'none' : hrs(g.m1)}</small></button>`).join('') : '');
    const key = S.team && rows.some(r => r.channel) ? 'channel' : 'team', names = [...new Set(M.now.map(r => r[key]))].sort();
    q('#target').value = S.target; q('#tv').textContent = S.target + ' h';
    q('#board').innerHTML = names.map(n => { const a = M.cN.filter(r => r[key] === n), p = within(a); return `<div class="oa-row"><b>${esc(n || 'No channel')}</b><span class="oa-meter"><i style="width:${p ?? 0}%;background:${key === 'team' ? color(n) : '#111'}"></i></span><em>${p === null ? 'none' : Math.round(p) + '%'}</em><small>median ${hrs(median(a.map(r => r.h)))}, slowest tenth over ${hrs(quantile(a.map(r => r.h), .9))}</small></div>`; }).join('') || '<p>No requests in this selection.</p>';
    extras(M, wl); const end = Math.max(...rows.map(r => r.t)), list = S.list === 'open' ? M.now.filter(r => r.open).sort((a, b) => a.t - b.t).slice(0, 8) : [...M.cN].sort((a, b) => b.h - a.h).slice(0, 8);
    q('#lh').textContent = 'Requests to look at'; q('#ls').value = S.list;
    q('#list').innerHTML = `<thead><tr><th>Request</th><th>Team</th><th>Channel</th><th>Opened</th><th>${S.list === 'open' ? 'Days waiting' : 'Hours'}</th></tr></thead><tbody>${list.map(r => `<tr><td>${esc(r.id)}</td><td>${esc(r.team)}</td><td>${esc(r.channel || 'none')}</td><td>${nice(r.t)}</td><td>${r.open ? Math.round((end - r.t) / DAY) : r.h}</td></tr>`).join('')}</tbody>`;
    q('#csv').disabled = !M.now.length; q('#proj').setAttribute('aria-pressed', S.trend); walk?.check();
    return M;
  }
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], dow = r => (new Date(r.t).getUTCDay() + 6) % 7;
  function extras(M, wl) {
    /* Findings are computed from the current selection. Each one says what to do next. */
    const F = [], up = M.dec?.groups.filter(g => g.total > .3) || [], g = up[0]; q('#chips').innerHTML = [S.team && ['team', S.team], S.channel && ['channel', S.channel], S.day !== '' && ['day', DAYS[S.day]]].filter(Boolean).map(([k, v]) => `<button data-x="${k}">${esc(v)} ×</button>`).join('');
    if (g) F.push([Math.abs(g.pace) >= Math.abs(g.mix) ? `${g.name} is taking longer on each request: ${hrs(g.m0)} before, ${hrs(g.m1)} now.` : `${g.name} is a bigger share of the work than before, and it is slower than average.`, `Look inside ${g.name}`, { g: g.name }]);
    const vol = M.dec?.groups.map(x => ({ ...x, r: x.n0 ? x.n1 / x.n0 : 0 })).filter(x => x.n1 >= 10).sort((a, b) => b.r - a.r)[0]; if (vol && vol.r >= 1.3) F.push([`${vol.name} receives ${Math.round((vol.r - 1) * 100)}% more requests than in the earlier period.`, S.trend ? '' : 'Project the volume', { trend: 1 }]);
    const odd = M.weeks.find(k => k.odd && k.w >= S.from) || M.weeks.find(k => k.odd); if (odd) F.push([`The week of ${wl(odd.w)} was far outside the usual range, at ${hrs(odd.med)}.`, 'Start from that week', { w: odd.w }]);
    const open = M.now.filter(r => r.open).sort((a, b) => a.t - b.t); if (open.length) F.push([`${plural(open.length, 'request')} still open. ${(w => w > 1 ? `The oldest has waited ${w} days, and none of them are in the averages yet.` : 'Their final times are not in the averages yet.')(Math.round((Math.max(...rows.map(r => r.t)) - open[0].t) / DAY))}`, 'List them', { open: 1 }]);
    q('#ins').innerHTML = F.slice(0, 4).map(([t, b, d]) => `<li><p>${esc(t)}</p>${b ? `<button data-in="${esc(JSON.stringify(d))}">${esc(b)}</button>` : ''}</li>`).join('') || '<li><p>Nothing stands out in this selection.</p></li>';
    const key = S.team && rows.some(r => r.channel) ? 'channel' : 'team', cols = [...new Set(M.cN.map(r => r[key]))].sort(), used = [0, 1, 2, 3, 4, 5, 6].filter(d => rows.some(r => dow(r) === d)), cell = (d, c) => { const a = M.cN.filter(r => dow(r) === d && r[key] === c).map(r => r.h); return a.length >= 3 ? median(a) : null; }, mx = Math.max(1, ...used.flatMap(d => cols.map(c => cell(d, c) || 0)));
    q('#heat').innerHTML = `<thead><tr><th></th>${cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${used.map(d => `<tr><th scope="row">${DAYS[d]}</th>${cols.map(c => { const v = cell(d, c), k = v === null ? 0 : v / mx; return `<td><button data-d="${d}" data-c="${esc(c)}" ${v === null ? 'disabled' : ''} aria-label="${DAYS[d]}, ${esc(c)}: ${v === null ? 'too few requests' : hrs(v)}" style="background:color-mix(in srgb,#111 ${Math.round(k * 100)}%,#ffe9ad);color:${k > .48 ? '#fff' : '#111'}">${v === null ? 'few' : v.toFixed(0)}</button></td>`; }).join('')}</tr>`).join('')}</tbody>`;
    const wi = q('#wi'), ok = g && g.pace > .3 && g.m0 !== null; q('.oa-what').hidden = q('#wa').hidden = !ok; if (!ok) q('#wq').textContent = 'Nothing in this selection has slowed down enough to test. Choose a different period or go back a level.'; else { const now = M.dec.M1, to = now - g.pace * S.whatif / 100, late = M.cN.filter(r => r.h > S.target).length, saved = g.pace * S.whatif / 100 * M.cN.length; q('#wq').textContent = `Suppose ${g.name} got back to the pace it had before.`; q('#wr').value = S.whatif; q('#wo').textContent = S.whatif + '%'; q('#wa').textContent = `The average falls from ${hrs(now)} to ${hrs(to)}, about ${Math.round(saved).toLocaleString('en-US')} fewer hours of waiting in this period.`; }
  }
  function chart(M, wl) {
    const el = q('#chart'), w = Math.max(280, el.parentNode.clientWidth), h = w < 600 ? 270 : 330, P = S.trend ? project(M.weeks.map(x => x.n), 4) : null, slots = M.n + (P ? 4 : 0), L = 34, R = 8, T = 26, B = 30, sw = (w - L - R) / slots, x = i => L + (i + .5) * sw;
    const my = Math.max(...M.weeks.map(k => k.med || 0), 1) * 1.12, mv = Math.max(...M.weeks.map(k => k.n), ...(P ? P.points.map(p => p.hi) : [0]), 1) * (P ? 1.1 : 2.6), y = v => T + (h - T - B) * (1 - v / my), yv = v => T + (h - T - B) * (1 - v / mv), base = h - B;
    let s = `<rect x="${L + S.from * sw}" y="0" width="${(S.to - S.from + 1) * sw}" height="${base}" fill="#ffc629"/>`;
    for (const v of [0, .5, 1].map(f => Math.round(my / 1.12 * f))) s += `<path d="M${L} ${y(v)}H${w - R}" stroke="#111" opacity=".16"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    s += M.weeks.map(k => `<rect x="${x(k.w) - sw * .34}" y="${yv(k.n)}" width="${sw * .68}" height="${base - yv(k.n)}" fill="#111" opacity="${k.w >= S.from && k.w <= S.to ? .3 : .14}"/>`).join('');
    if (P) s += P.points.map((p, i) => `<rect x="${x(M.n + i) - sw * .34}" y="${yv(p.hi)}" width="${sw * .68}" height="${Math.max(1, yv(p.lo) - yv(p.hi))}" fill="none" stroke="#111" stroke-dasharray="3 3"/><path d="M${x(M.n + i) - sw * .34} ${yv(Math.max(0, p.mid))}h${sw * .68}" stroke="#111" stroke-width="3"/>`).join('');
    const pts = M.weeks.filter(k => k.med !== null); s += `<polyline points="${pts.map(k => `${x(k.w)},${y(k.med)}`).join(' ')}" fill="none" stroke="#111" stroke-width="3.5" stroke-linejoin="round"/>`;
    s += pts.map(k => k.odd ? `<circle cx="${x(k.w)}" cy="${y(k.med)}" r="7.5" fill="#fff" stroke="#d6001c" stroke-width="4"/>` : `<circle cx="${x(k.w)}" cy="${y(k.med)}" r="3" fill="#111"/>`).join('');
    const every = Math.ceil(slots / (w / 78)); for (let i = 0; i < M.n; i += every) s += `<text x="${x(i)}" y="${h - 9}" text-anchor="middle">${wl(i)}</text>`;
    el.setAttribute('viewBox', `0 0 ${w} ${h}`); el.style.height = h + 'px'; el.innerHTML = s; el._geo = { L, sw };
    const odd = pts.filter(k => k.odd); el.setAttribute('aria-label', `Weekly median hours to resolve. ${pts.map(k => `${wl(k.w)}: ${k.med.toFixed(1)} hours, ${k.n} requests`).join('. ')}`);
    q('#note').textContent = P ? `Bars show weekly volume. The dashed boxes are where the next four weeks would land 80% of the time if the straight-line trend held. A recent jump makes that range wide, so treat it as a planning range.` : (odd.length ? `Red rings mark ${odd.length === 1 ? 'a week' : 'weeks'} far outside the usual range of the weeks before: ${odd.map(k => wl(k.w)).join(', ')}. ` : 'No week stands far outside its usual range. ') + 'Drag across the chart to choose the weeks you want to examine. Bars show volume.';
  }
  /* Drag to select weeks. Horizontal drags select, vertical drags still scroll the page on touch screens. */
  /* Replay: every request crosses its team's lane at a pace set by its own resolution time. */
  let race = 0; const halt = () => { cancelAnimationFrame(race); race = 0; q('#replay').textContent = 'Watch it happen'; q('#replay').setAttribute('aria-pressed', false); };
  function replay() {
    if (race) return halt(); const R = rows.filter(pick).sort((x, y) => x.t - y.t); if (!R.length) return; q('#race').hidden = false; const cv = q('#lanes'), key = S.team && rows.some(r => r.channel) ? 'channel' : 'team', names = [...new Set(R.map(r => r[key]))].sort().slice(0, 8), t0 = R[0].t, span = Math.max(DAY, R.at(-1).t - t0), secs = 20, rnd = seeded(5); q('#replay').textContent = 'Stop'; q('#replay').setAttribute('aria-pressed', true); cv.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const dots = R.map(r => ({ r, at: (r.t - t0) / span * secs + rnd() * .5, life: r.open ? 1e9 : .5 + Math.min(6, r.h / 24 * .95), y: rnd(), k: names.indexOf(r[key]) })).filter(d => d.k >= 0), start = performance.now(), W = cv.clientWidth, H = names.length * 58 + 34, dpr = Math.min(2, devicePixelRatio || 1); cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d');
    const f = now => { const T = (now - start) / 1000, wk = Math.min(weekCount(rows) - 1, Math.floor((t0 + Math.min(1, T / secs) * span - first) / (7 * DAY))), n = names.map(() => 0); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.font = '600 14px Text,sans-serif'; names.forEach((x, i) => { g.fillStyle = i % 2 ? '#fff' : '#f4f1e6'; g.fillRect(0, 30 + i * 58, W, 58); });
      for (const d of dots) { const u = (T - d.at) / d.life; if (u < 0 || u > 1) continue; n[d.k]++; const late = d.r.h > S.target || d.r.open; g.fillStyle = late ? '#d6001c' : '#111'; g.beginPath(); g.arc(104 + u * (W - 118), 41 + d.k * 58 + d.y * 36, late ? 5 : 4, 0, 7); g.fill(); }
      names.forEach((x, i) => { g.fillStyle = '#111'; g.fillText(x || 'None', 8, 55 + i * 58); g.font = '700 20px Cond,sans-serif'; g.fillText(n[i], 8, 77 + i * 58); g.font = '600 14px Text,sans-serif'; }); g.fillStyle = '#111'; g.fillText('Week of ' + nice(first + wk * 7 * DAY), 104, 20); g.fillStyle = '#ffc629'; g.fillRect(250, 10, (W - 264) * Math.min(1, T / secs), 10); if (T < secs + 7 && cv.isConnected) race = requestAnimationFrame(f); else halt(); };
    race = requestAnimationFrame(f);
  }
  q('#replay').onclick = replay;
  const el = q('#chart'); let a0 = null; const wk = e => { const g = el._geo, b = el.getBoundingClientRect(); return Math.max(0, Math.min(weekCount(rows) - 1, Math.floor((e.clientX - b.left - g.L) / g.sw))); };
  el.onpointerdown = e => { a0 = wk(e); el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (a0 === null) return; const b = wk(e), f = Math.min(a0, b), t = Math.max(a0, b); if (f !== S.from || t !== S.to) { S.from = f; S.to = t; brushed = true; draw(); } };
  el.onpointerup = el.onpointercancel = () => { a0 = null; };
  q('#fw').onchange = e => { S.from = +e.target.value; S.to = Math.max(S.to, S.from); draw(); }; q('#tw').onchange = e => { S.to = +e.target.value; S.from = Math.min(S.from, S.to); draw(); };
  q('#target').oninput = e => { S.target = +e.target.value; draw(); }; q('#proj').onclick = () => { S.trend = !S.trend; if (S.trend && weekCount(rows) < 10) { S.trend = false; toast('A projection needs at least ten weeks of data.'); } draw(); };
  q('#ls').onchange = e => { S.list = e.target.value; draw(); }; q('#wr').oninput = e => { S.whatif = +e.target.value; draw(); };
  q('#chips').onclick = e => { const k = e.target.dataset.x; if (!k) return; S[k] = ''; if (k === 'team') S.channel = ''; draw(); };
  q('#heat').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.day = +b.dataset.d; if (S.team) S.channel = b.dataset.c; else S.team = b.dataset.c; draw(); };
  q('#ins').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = JSON.parse(b.dataset.in); if (d.g) { if (S.team) S.channel = d.g; else S.team = d.g; } if (d.trend) { S.trend = true; q('#chart').scrollIntoView({ block: 'center', behavior: 'smooth' }); } if (d.w !== undefined) { S.from = d.w; S.to = weekCount(rows) - 1; brushed = true; } if (d.open) { S.list = 'open'; q('#list').scrollIntoView({ block: 'center', behavior: 'smooth' }); } draw(); };
  q('#drivers').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('up' in b.dataset) { if (S.channel) S.channel = ''; else S.team = ''; } else if (S.team) S.channel = b.dataset.g; else S.team = b.dataset.g; draw(); };
  const plain = a => a.map(r => ({ id: r.id, category: r.team, channel: r.channel, opened_date: r.date, resolution_hours: r.h === null ? '' : String(r.h), resolved: r.open ? '0' : '1' })), H = ['id', 'category', 'channel', 'opened_date', 'resolution_hours', 'resolved'];
  q('#csv').onclick = () => save('selected-requests.csv', toCSV(H, plain(model().now)), 'text/csv');
  q('#tmpl').onclick = () => save('example-requests.csv', toCSV(H, sampleRows()), 'text/csv');
  function report() {
    const M = model(), wl = w => iso(first + w * 7 * DAY), g = M.dec?.groups || []; reported = true;
    save('operations-report.html', reportPage('Why resolution times changed', `<p><strong>${esc(sentence(M))}</strong></p><p>Weeks starting ${wl(S.from)} to ${wl(S.to)}${M.before.length ? `, compared with the ${plural(M.len, 'week')} before` : ''}. ${sample ? 'This is fictional example data.' : 'Source: a CSV supplied by the user.'}</p>
    ${g.length ? `<h2>What moved the average</h2><table><tr><th>${S.team ? 'Channel' : 'Team'}</th><th>Requests</th><th>Average hours</th><th>From volume</th><th>From speed</th><th>Total</th></tr>${g.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n0} to ${x.n1}</td><td>${hrs(x.m0)} to ${hrs(x.m1)}</td><td>${x.mix.toFixed(2)}</td><td>${x.pace.toFixed(2)}</td><td>${x.total.toFixed(2)}</td></tr>`).join('')}</table>` : ''}
    <h2>Findings</h2><ul>${$$('#ins p', root).map(p => `<li>${esc(p.textContent)}</li>`).join('')}</ul><h2>Worth checking next</h2><ul>${g[0] && g[0].total > 0 ? `<li>${esc(g[0].name)}: ${Math.abs(g[0].pace) > Math.abs(g[0].mix) ? 'each request is taking longer. Look at staffing, handoffs and what changed in the process.' : 'more requests are arriving. Look at what is driving the volume.'}</li>` : ''}<li>${plural(M.now.filter(r => r.open).length, 'request')} still open. Their final times are not in the averages yet.</li></ul>
    <h2>How this was calculated</h2><p>Averages use closed requests only, grouped by the week they were opened. The change in the average is split exactly into a volume effect (more or fewer requests from slower groups) and a speed effect (the same group getting slower or faster). The data shows where the change happened. It does not prove why.</p>`), 'text/html'); walk.check();
  }
  q('#report').onclick = report;
  async function load(f) { try { q('#err').textContent = ''; const d = parseCSV(await readText(f)); rows = check(d.headers, d.rows); if (weekCount(rows) > 520) throw Error('Use up to ten years of data.'); sample = false; index(); reset(); draw(); q('#walk').hidden = true; toast(`${plural(rows.length, 'request')} loaded from ${f.name}`); scrollTo({ top: 0 }); } catch (e) { q('#err').textContent = e.message; } }
  q('#file').onchange = e => { if (e.target.files[0]) load(e.target.files[0]); e.target.value = ''; }; fileDrop(q('#drop'), f => load(f[0]), ac.signal);
  q('#restore').onclick = () => { raw = sampleRows(); rows = check(Object.keys(raw[0]), raw); sample = true; index(); reset(); q('#walk').hidden = false; reported = false; walk.reset(); draw(); };
  let walk = guide(q('#walk'), [
    { title: 'Requests are slower than they were in summer.', text: 'This fictional support desk wants to know why. Start with the team that moved the average most.', action: 'Look inside Returns', run() { S.team = 'Returns'; draw(); }, done: () => !!S.team },
    { title: 'Now find the channel.', text: 'Within that team, compare how email, chat and phone changed.', action: 'Look at email', run() { S.team = 'Returns'; S.channel = 'Email'; draw(); }, done: () => !!S.channel },
    { title: 'Find when it began.', text: 'The red ring marks the first week outside the usual range. Select from there to the end.', action: 'Select those weeks', run() { const o = model().weeks.find(x => x.odd); S.from = o ? o.w : S.from; S.to = weekCount(rows) - 1; brushed = true; draw(); }, done: () => brushed },
    { title: 'Write it up.', text: 'The report is built from exactly what you have selected.', action: 'Download report', run: report, done: () => reported }
  ], { title: 'Case closed.', text: 'You went from a vague complaint to a team, a channel, a start date and a written report.', action: 'Start over', run() { reset(); brushed = reported = false; walk.reset(); draw(); } });
  draw(); let seenW = q('.oa-chart').clientWidth; const ro = new ResizeObserver(() => { const w = q('.oa-chart').clientWidth; if (w && w !== seenW) { seenW = w; requestAnimationFrame(draw); } }); ro.observe(q('.oa-chart'));
  return () => { halt(); ac.abort(); ro.disconnect(); };
}
