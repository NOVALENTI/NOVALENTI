import test from 'node:test'; import assert from 'node:assert/strict';
import { parseCSV, toCSV, readDate, decompose, robustZ, project, quantile, mean } from '../lib/data.js';
import { encodeMidi } from '../lib/audio.js'; import { seeded, range } from '../lib/core.js';
import * as an from '../apps/analytics.js'; import * as au from '../apps/audit.js'; import * as ae from '../apps/aetheris.js'; import * as va from '../apps/vault.js'; import * as sq from '../apps/sequencer.js'; import * as ai from '../apps/airea.js'; import { Session } from '../apps/world.js'; import { contrast } from '../apps/qa.js';

test('CSV survives quotes, commas, newlines and CRLF', () => { const h = ['a', 'b'], r = [{ a: 'x,"y"', b: 'two\nlines' }, { a: '', b: ' z ' }]; assert.deepEqual(parseCSV(toCSV(h, r)).rows, r); assert.equal(parseCSV('a;b\n1;2').rows[0].b, '2'); });
test('CSV errors name the line', () => { assert.throws(() => parseCSV('a,b\n1,2\n3'), /Line 3/); assert.throws(() => parseCSV('a,a\n1,2'), /same name/); assert.throws(() => parseCSV('a\n"x'), /never closed/); });
test('dates: safe, ambiguous, impossible', () => { assert.equal(readDate('03/14/2026').iso, '2026-03-14'); assert.equal(readDate('March 9 2026').iso, '2026-03-09'); assert.equal(readDate('9 Mar 2026').iso, '2026-03-09'); assert.deepEqual(readDate('03/04/2026').options, ['2026-03-04', '2026-04-03']); assert.equal(readDate('05/05/2026').iso, '2026-05-05'); assert.equal(readDate('2026-02-30'), null); });
test('decomposition adds up exactly, including new and vanished groups', () => { const r = seeded(3); for (let k = 0; k < 200; k++) { const mk = g => range(5 + Math.floor(r() * 30), () => ({ g: g[Math.floor(r() * g.length)], h: r() * 50 })), a = mk('abc'), b = mk('bcd'), d = decompose(a, b, x => x.g, x => x.h); assert.ok(Math.abs(d.groups.reduce((s, x) => s + x.total, 0) - d.change) < 1e-9); } });
test('statistics', () => { assert.equal(quantile([1, 2, 3, 4], .5), 2.5); assert.ok(robustZ(50, [9, 10, 11, 10, 9, 12]) > 3.5); assert.equal(project([1, 2], 2), null); const p = project(range(12, i => 5 + 2 * i), 2); assert.ok(Math.abs(p.points[0].mid - 29) < 1e-9); });
test('analytics sample: valid, and the planted cause is the top driver', () => { const raw = an.sampleRows(), rows = an.check(Object.keys(raw[0]), raw), t = rows.map(r => r.t).sort((a, b) => a - b), w = r => Math.floor((r.t - t[0]) / 6048e5), c = rows.filter(r => !r.open), d = decompose(c.filter(r => w(r) >= 8 && w(r) < 16), c.filter(r => w(r) >= 16), r => r.team, r => r.h); assert.equal(d.groups[0].name, 'Returns'); assert.ok(d.change > 3); assert.throws(() => an.check(Object.keys(raw[0]), [raw[0], raw[0]]), /twice/); });
test('audit: every planted problem is found, and safe fixes are safe', () => {
  const { headers: H, rows: R } = parseCSV(au.SAMPLE), rows = R.map((r, i) => ({ ...r, __: i })), T = au.guessTypes(H, rows); assert.deepEqual(T, { customer_id: 'key', name: 'text', email: 'email', signup_date: 'date', state: 'state', plan: 'category' });
  const is = au.inspect(H, rows, T), n = k => is.filter(x => x.kind === k).length; assert.deepEqual(['dup', 'clash', 'missing', 'email', 'date'].map(n), [1, 1, 3, 3, 2]); assert.ok(n('format') >= 9);
  let a = rows; for (const x of is.filter(x => x.fix)) if (x.fix.drop) a = a.filter(r => r.__ !== x.uid); else a.find(r => r.__ === x.uid)[x.h] = x.fix.set;
  const left = au.inspect(H, a, T); assert.ok(left.every(x => !x.fix)); assert.ok(au.score(H, a, left).pct > au.score(H, rows, is).pct);
});
test('vault: digest, comparison and bit count', async () => { const e = new TextEncoder(), a = await va.digest(e.encode('abc')), b = await va.digest(e.encode('abd')); assert.equal(a, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'); assert.ok(va.bits(a, b).n > 90 && va.bits(a, a).n === 0); assert.deepEqual(va.compare({ x: { sha256: a, bytes: 3 }, y: { sha256: a, bytes: 3 } }, { x: { sha256: b, bytes: 3 }, z: { sha256: a, bytes: 3 } }), { added: ['z'], missing: ['y'], changed: ['x'] }); });
test('sequencer: presets are valid, bad files are refused, old files open, swing keeps bar length', () => { for (const k in sq.PRESETS) assert.ok(sq.valid(JSON.parse(JSON.stringify(sq.fresh(k))))); assert.throws(() => sq.valid({ version: 2 })); assert.throws(() => sq.valid(null)); const st = sq.fresh('Block party'); assert.ok(Math.abs(range(16, i => sq.stepAt(st, i)).reduce((a, b) => a + b) - 240 / st.bpm) < 1e-9); assert.equal(sq.valid({ version: 1, notes: Array(16).fill(60), on: Array(16).fill(true), bpm: 120, drums: Array(48).fill(false) }).pats[0].m[3].length, 1); });
test('airea: a seed always writes the same part, and parts stay inside the bar', () => { for (let s = 1; s < 300; s++) for (let k = 0; k < 4; k++) { assert.deepEqual(ai.compose(s, k), ai.compose(s, k)); for (const e of ai.compose(s, k).flat()) assert.ok(e.at >= 0 && e.at + e.len <= 8.001); } });
test('MIDI file structure', () => { const b = encodeMidi([{ name: 'A', channel: 0, notes: [{ at: 0, len: 1, note: 60, vel: 100 }, { at: 1, len: 1, note: 60, vel: 100 }] }], 120); const s = String.fromCharCode(...b); assert.equal(s.slice(0, 4), 'MThd'); assert.equal(s.split('MTrk').length, 3); let o = 14, v = new DataView(b.buffer); while (o < b.length) o += 8 + v.getUint32(o + 4); assert.equal(o, b.length); });
test('world: rules hold through 20,000 random events', () => { const r = seeded(8), s = new Session(30); s.open(); for (let i = 0; i < 20000; i++) { const g = [...s.guests.keys()], u = r(); try { if (u < .45) s.join(); else if (u < .8 && g.length) s.leave(g[Math.floor(r() * g.length)]); else if (u < .85) s.setCap(20 + Math.floor(r() * 20)); else if (u < .88) s.startPoll(); else if (u < .97 && g.length) s.vote(g[0], 'Garden'); else s.endPoll(); } catch (e) { assert.ok(e.message.endsWith('.')); } assert.ok(s.guests.size <= s.cap); assert.ok(!s.wait.length || s.guests.size === s.cap); } s.close(); assert.throws(() => s.join()); });
test('contrast matches WCAG reference values', () => { assert.ok(Math.abs(contrast([0, 0, 0], [255, 255, 255]) - 21) < .001); assert.ok(Math.abs(contrast([119, 119, 119], [255, 255, 255]) - 4.48) < .01); });

import { MACHINES } from '../apps/machines.js';
test('hub: every machine boots into a valid, savable state', () => { for (const id in MACHINES) { const s = JSON.parse(JSON.stringify(sq.boot(id))), v = sq.valid(s); assert.equal(v.machine, id); assert.ok(v.pats[0].m.some(a => a.length)); assert.equal(MACHINES[id].chars.length, 4); } assert.equal(sq.valid({ ...sq.boot('acid'), machine: 'constructor' }).machine, 'stock'); });
import * as rs from '../resume-data.js';
test('résumé: private details stay out, both languages are complete, matching shows its evidence', () => {
  for (const L of ['en', 'es']) for (const m of [false, true]) assert.ok(!/undefined|\[object|\(?\d{3}\)?[ .-]?\d{3}[ .-]\d{4}/.test(rs.printHTML(L, m)));
  const listed = new Set(rs.skills.flatMap(g => g.s)); for (const l of [...rs.jobs.flatMap(j => j.lines), ...rs.projects]) for (const s of l.sk) assert.ok(listed.has(s), s); assert.equal(rs.levelOf('Logistics operations'), 'work'); assert.equal(rs.levelOf('SQL'), 'built'); assert.equal(rs.levelOf('Trello'), 'listed');
  for (const s of ['SQL', 'Python', 'Excel']) assert.ok(!rs.evidence(s).work.length, s + ' is not tied to an employer');
});
import { Sha256 } from '../lib/sha256.js'; import { createHash, randomBytes } from 'node:crypto'; import { serialDate } from '../lib/xlsx.js';
test('streaming SHA-256 matches the platform at every block boundary and in uneven pieces', () => { for (let n = 0; n < 200; n++) { const b = randomBytes(n), h = new Sha256(); for (let o = 0; o < n; o += 7) h.update(b.subarray(o, Math.min(n, o + 7))); assert.equal(h.hex(), createHash('sha256').update(b).digest('hex')); } const big = randomBytes(5e6 + 3); assert.equal(new Sha256().update(big).hex(), createHash('sha256').update(big).digest('hex')); });
test('Excel serial dates', () => { assert.equal(serialDate(46023), '2026-01-01'); assert.equal(serialDate(44561, true), '2026-01-01'); });
test('aetheris: all attacks stop with guards on, and each guard matters', async () => { const run = async g => { let n = 0; for (const [, url, token] of ae.ATTACKS) if ((await ae.handle({ url, topic: 'x', token }, { token: 'demo-token', hosts: new Set(['docs.example.com']), guards: g }, async () => 'text')).status === 200) n++; return n; }, on = { token: true, host: true, ip: true, extras: true, https: true }; assert.equal(await run(on), 0); assert.ok(await run({ ...on, token: false }) >= 1); assert.ok(await run({ ...on, host: false }) >= 2); assert.ok(await run({ token: false, host: false, ip: false, extras: false, https: false }) >= 8); });

/* Postings are read clause by clause. Each case lists every keyword expected and how the posting asks for it. */
const POSTINGS = [['No SQL required.','SQL:excluded'],
  ['No SQL required, but Python is a must.','SQL:excluded|Python:required'],
  ['SQL is not required.','SQL:excluded'],
  ['SQL isn’t necessary. Python required.','SQL:excluded|Python:required'],
  ['Not required: SQL','SQL:excluded'],
  ['You don’t need SQL or Python.','SQL:excluded|Python:excluded'],
  ['Excel required, no SQL needed','Excel:required|SQL:excluded'],
  ['Python required, SQL a plus','Python:required|SQL:preferred'],
  ['SQL, Python and Excel are required.','SQL:required|Python:required|Excel:required'],
  ['Required: SQL, Python','SQL:required|Python:required'],
  ['Applicants without SQL will not be considered.','SQL:required'],
  ['Not only SQL but also Python is required','SQL:said|Python:required'],
  ['NoSQL experience required (MongoDB)',''],
  ['No-SQL databases','Database management:said'],
  ['Tableau optional; Power BI mandatory','Tableau:preferred|Power BI:required'],
  ['Requirements:\n- SQL\n- Excel\nNice to have:\n- Tableau\nBenefits:\n- Python training','SQL:required|Excel:required|Tableau:preferred|Python:said'],
  ['No prior Python experience is required.','Python:excluded'],
  ['No se requiere SQL. Excel indispensable.','SQL:excluded|Excel:required'],
  ['SQL no es necesario, Python es deseable','SQL:excluded|Python:preferred'],
  ['Sin SQL. Se requiere Excel.','SQL:excluded|Excel:required'],
  ['We use SQL daily.','SQL:said'],
  ['You will excel in a fast paced team and react quickly. Reports to the manager. Drug test. Security clearance. Rest of the team.',''],
  ['No SQL experience? No problem! Must know Excel','SQL:excluded|Excel:required'],
  ['Python with no SQL required','Python:said|SQL:excluded'],
  ['Java is required. We require SQL. No Java, please.','Java:said|SQL:required'],
  ['Bilingual English/French required',''],
  ['Bilingual Spanish required','English and Spanish:required'],
  ['Spanish not required','English and Spanish:excluded'],
  ['This is not a SQL role','SQL:excluded'],
  ['SQL and Excel required but Tableau is not required','SQL:required|Excel:required|Tableau:excluded'],
  ['Neither SQL nor Python is required','SQL:excluded|Python:excluded'],
  ['Must have SQL, no exceptions.','SQL:required'],
  ['Experience with SQL preferred but not required','SQL:preferred'],
  ['SQL preferred, not required','SQL:preferred'],
  ['Experience with SQL is required; experience with Java is not','SQL:required|Java:excluded'],
  ['No coding required',''],
  ['Python is a must; SQL would be nice to have','Python:required|SQL:preferred'],
  ['SQL is not a requirement','SQL:excluded'],
  ['SQL not needed but helpful','SQL:excluded'],
  ['No degree required','Bachelor’s degree:excluded'],
  ['Bachelor’s degree not required','Bachelor’s degree:excluded'],
  ['You will not need Java.','Java:excluded'],
  ['We do not use Java here.','Java:excluded'],
  ['This role does not involve SQL.','SQL:excluded'],
  ['Power BI or Tableau required','Power BI:required|Tableau:required'],
  ['Preferred qualifications\n• SQL\n• Python\nResponsibilities\n• Build reports','SQL:preferred|Python:preferred|Reporting:said'],
  ['Not required:\n- SQL\nRequired:\n- Excel','SQL:excluded|Excel:required'],
  ['Python, SQL (not required), Excel','Python:said|SQL:excluded|Excel:said'],
  ['Don’t worry if you don’t know SQL.','SQL:excluded'],
  ['Python required, SQL not required, Tableau preferred','Python:required|SQL:excluded|Tableau:preferred'],
  ['No experience with Salesforce necessary','Salesforce:excluded'],
  ['Conocimiento de SQL no requerido; Python obligatorio','SQL:excluded|Python:required'],
  ['No es necesario saber SQL.','SQL:excluded'],
  ['At least 3 years of SQL experience.','SQL:required'],
  ['SQL (preferred), Python (required)','SQL:preferred|Python:required'],
  ['A degree is required.','Bachelor’s degree:required'],
  ['Must have SQL. This job can’t be done without Python.','SQL:required|Python:required'],
  ['It is not true that SQL is required','SQL:said'],
  ['Never used SQL? Fine.','SQL:excluded']];
test('job postings: required, preferred, excluded and unclear are told apart', () => { for (const [text, want] of POSTINGS) assert.deepEqual(rs.match(text).all.map(m => `${m.s}:${m.kind}`).sort(), want ? want.split('|').sort() : [], text); });
test('job postings: location, eligibility and years stay out of the skills', () => {
  const a = rs.match('Rhode Island residents only. Must be authorized to work in the US without sponsorship. Hybrid, 2 days on-site.\nMust be 18 years of age. We have 20 years in business. 3+ years of experience with SQL.');
  assert.equal(a.place.length, 2); assert.match(a.place[0], /Rhode Island residents only/); assert.equal(a.elig.length, 2); assert.deepEqual(a.years.map(y => y.n), [3]); assert.deepEqual(a.all.map(m => m.s), ['SQL']); assert.ok(!('score' in a));
});
