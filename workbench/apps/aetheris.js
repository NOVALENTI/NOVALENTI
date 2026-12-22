import { $, $$, esc, guide, save, toast, store } from '../lib/core.js';

/* These two functions are ports of validate_url and summarize in the Python service (aetheris-public/src/aetheris/api.py). */
export function validateUrl(url, allowed) {
  const m = url.match(/^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^#]*)(#.*)?$/i); if (!m) throw Error('Only HTTPS URLs are supported');
  let [, scheme, net, , frag] = m; if (scheme.toLowerCase() !== 'https' || !net) throw Error('Only HTTPS URLs are supported');
  const at = net.lastIndexOf('@'), user = at >= 0, hp = net.slice(at + 1), v6 = hp.match(/^\[([^\]]*)\](?::(.*))?$/), i = hp.lastIndexOf(':');
  let host = (v6 ? v6[1] : i >= 0 ? hp.slice(0, i) : hp).toLowerCase().replace(/\.+$/, ''), port = v6 ? v6[2] : i >= 0 ? hp.slice(i + 1) : '';
  if (port && (!/^\d+$/.test(port) || +port > 65535)) throw Error('Invalid URL'); if (!host) throw Error('Only HTTPS URLs are supported');
  if (user || (port && +port !== 443)) throw Error('Embedded credentials and custom ports are not accepted');
  if (v6 || (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host.split('.').every(x => +x < 256 && (x === '0' || x[0] !== '0')))) throw Error('IP address destinations are not accepted');
  if (!allowed.has(host)) throw Error('Source host is not in the configured allowlist');
  if (!/^[a-z0-9.-]+$/.test(host) || host.includes('..') || host[0] === '-') throw Error('Invalid source hostname');
  if (frag && frag.length > 1) throw Error('URL fragments are not accepted');
  return url;
}
/* The same rules, one at a time, so a single guard can be switched off to see what it was holding back. */
export function problems(url, hosts, exact = true) {
  const out = []; if (!/^https:\/\//i.test(url)) out.push(['https', 'It isn’t an HTTPS address']); const net = (url.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i) || [])[1] ?? ''; const hp = net.slice(net.lastIndexOf('@') + 1), v6 = hp.startsWith('['), host = (v6 ? hp.slice(1, hp.indexOf(']')) : hp.split(':')[0]).toLowerCase().replace(/\.+$/, ''), port = v6 ? '' : hp.split(':')[1];
  if (net.includes('@') || (port && port !== '443')) out.push(['extras', 'The address carries a password or a custom port']); if (v6 || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) out.push(['ip', 'It points at a machine by number, which is how internal systems are reached']);
  if (!(exact ? hosts.has(host) : [...hosts].some(h => url.toLowerCase().includes(h)))) out.push(['host', exact ? `${host || 'The host'} is not on the list` : 'No approved name appears in the address']); return out;
}
export function summarize(text) {
  const lines = text.split(/\r\n|[\n\r]/).map(l => l.replace(/\s+/g, ' ').replace(/^[ \-#*\t]+|[ \-#*\t]+$/g, '')).filter(l => l.length >= 20 && l.length <= 240 && !l.startsWith('http'));
  const headline = lines.find(l => l.length <= 110) ?? 'Source content'; return { headline, facts: [...new Set(lines.filter(l => l !== headline))].slice(0, 5) };
}
const PAGES = {
  'docs.example.com': `# Preparing records for an import\n\nCheck every file before it reaches a shared system.\n\n- Give each record one ID and never reuse it.\n- Write dates as year, month, day so they sort correctly.\n- Confirm required fields are filled before the import starts.\n- Give each record one ID and never reuse it.\n- Keep the original file so any change can be traced.\n\nhttps://docs.example.com/next`,
  'help.example.org': `# When a customer reports a double charge\n\nStart with the payment log, because the bank view can lag behind it.\n\n* Compare the invoice number on both payments.\n* Ask whether each entry is pending or completed.\n* Never ask the customer for full card details.\n* Tell them when they will hear from you next, and keep to it.`,
};
const TOKEN = 'demo-token';
export async function handle(req, settings, read) {
  const trace = [], t0 = performance.now(), end = (status, body) => ({ status, body, trace, ms: performance.now() - t0 }), mark = (stage, ok, note) => trace.push({ stage, ok, note });
  if (typeof req.url !== 'string' || req.url.length < 12 || req.url.length > 2048) { mark('Shape', false, 'The URL must be 12 to 2,048 characters.'); return end(422, { detail: [{ loc: ['body', 'url'], msg: 'String should have between 12 and 2048 characters' }] }); }
  if (!req.topic || req.topic.length > 80) { mark('Shape', false, 'The topic must be 1 to 80 characters.'); return end(422, { detail: [{ loc: ['body', 'topic'], msg: 'String should have between 1 and 80 characters' }] }); }
  mark('Shape', true, 'The request has a URL and a topic of acceptable length.');
  const G = settings.guards || {}, weak = Object.values(G).some(v => v === false); if (G.token !== false && (!settings.token || !req.token || req.token !== settings.token)) { mark('Token', false, 'The caller’s token is missing or wrong. Nothing else runs.'); return end(401, { detail: 'Unauthorized' }); }
  mark('Token', true, 'The caller is known.');
  let url; try { if (weak) { const p = problems(req.url, settings.hosts, G.host !== false).filter(([k]) => G[k] !== false || k === 'host'); if (p.length) throw Error(p[0][1]); url = req.url; } else url = validateUrl(req.url, settings.hosts); } catch (e) { mark('Address', false, e.message + '.'); return end(422, { detail: e.message }); }
  mark('Address', true, 'HTTPS, no credentials, and an exact match on the allowlist.');
  let text; try { text = await read(url); if (new TextEncoder().encode(text).length > 200000) throw Error('Response exceeds allowed size'); } catch (e) { mark('Read', false, e.message + '. The caller sees only a generic message.'); return end(502, { detail: 'Content provider unavailable' }); }
  mark('Read', true, `${text.length.toLocaleString('en-US')} characters, under the 200 KB limit.`);
  const { headline, facts } = summarize(text.slice(0, 60000)); mark('Extract', true, `${facts.length} source lines kept, repeats removed.`);
  return { ...end(200, { source_url: url, topic: req.topic, headline, key_facts: facts, provider: 'public-reader', extracted_at: new Date().toISOString() }), text };
}
const PRE = {
  ok: ['A good request', { url: 'https://docs.example.com/imports', topic: 'data quality', token: TOKEN }],
  token: ['A wrong token', { url: 'https://docs.example.com/imports', topic: 'data quality', token: 'guess-123' }],
  host: ['A lookalike site', { url: 'https://docs.example.com.evil.test/imports', topic: 'data quality', token: TOKEN }],
  ip: ['An internal address', { url: 'https://169.254.169.254/latest/meta-data', topic: 'credentials', token: TOKEN }],
  big: ['An oversized page', { url: 'https://big.example.net/archive', topic: 'archive', token: TOKEN }]
};
const STAGES = ['Shape', 'Token', 'Address', 'Read', 'Extract'], MEAN = { 200: 'Success', 401: 'Unauthorized', 422: 'Unprocessable request', 502: 'Provider unavailable' };

export const GUARDS = { token: ['Ask for a token', 'Without it, anyone who finds the address can use the service.'], host: ['Match the whole host name', 'Without it, a name only has to appear somewhere in the address.'], ip: ['Refuse IP addresses', 'Without it, a request can reach machines inside a private network.'], extras: ['Refuse passwords and ports', 'Without it, an address can hide its real destination or reach other services.'], https: ['HTTPS only', 'Without it, pages can be read or changed on the way.'] };
export const ATTACKS = [
  ['Stranger at the door', 'https://docs.example.com/', 'guess-1', 'Someone without a token tries to use the service.'], ['Lookalike ending', 'https://docs.example.com.evil.test/', TOKEN, 'An approved name is placed in front of the attacker’s own.'], ['Borrowed path', 'https://evil.test/docs.example.com', TOKEN, 'The approved name is hidden in the path.'], ['Name before the @', 'https://docs.example.com@evil.test/', TOKEN, 'Everything before @ is a username, so the real destination is evil.test.'], ['Cloud secrets', 'https://169.254.169.254/latest/meta-data', TOKEN, 'This address hands out passwords on many cloud servers.'], ['The server itself', 'https://127.0.0.1/admin', TOKEN, 'The service is asked to read its own admin page.'], ['Itself again, in IPv6', 'https://[::1]/admin', TOKEN, 'The same trick, written differently.'], ['Side entrance', 'https://docs.example.com:8443/', TOKEN, 'An unusual port often leads to a private service.'], ['No encryption', 'http://docs.example.com/', TOKEN, 'Plain HTTP can be altered on the way.'], ['Another protocol', 'file://docs.example.com/etc/passwd', TOKEN, 'File addresses can read the server’s own disk.'], ['One letter off', 'https://d0cs.example.com/', TOKEN, 'A zero stands in for the letter o.'], ['Numbers with a friendly tail', 'https://169.254.169.254/?docs.example.com', TOKEN, 'Internal address first, approved name as decoration.']];

export default function mount(root) {
  let hosts = new Set(['docs.example.com', 'help.example.org', 'big.example.net']), hist = [], last = null, own = null, guards = Object.fromEntries(Object.keys(GUARDS).map(k => [k, true])), term = null, turn = 0, alive = true;
  root.innerHTML = `<div class="ae-head"><h1>Aetheris</h1><p>An extraction API that trusts nobody by default. It checks who is asking and where they want to go, then returns only lines that exist in the source.</p></div><div id="walk"></div>
  <div class="ae-pre row" role="group" aria-label="Example requests">${Object.entries(PRE).map(([k, [n]]) => `<button data-pre="${k}">${n}</button>`).join('')}</div>
  <form class="ae-req" id="req"><span class="ae-verb">POST /extract</span><label>Address to read<input id="url" inputmode="url" autocapitalize="off" spellcheck="false" autocomplete="off"></label><label>Topic<input id="topic" autocomplete="off"></label><label>Access token<input id="tok" autocapitalize="off" spellcheck="false" autocomplete="off"></label><button class="go">Send request</button></form>
  <div class="ae-track"><ol class="ae-line" id="line" aria-label="Request stages"></ol><div id="fly" aria-hidden="true"></div></div><p class="ae-why" id="why" aria-live="polite"></p>
  <div class="ae-two"><section aria-label="Source"><div class="spread"><h2>Source page</h2><button id="edit" aria-pressed="false">Use my own text</button></div><div class="ae-paper" id="paper" tabindex="0" translate="no"></div></section>
  <section aria-label="Response"><div class="spread"><h2>Response <span id="code"></span></h2><div class="row"><button id="curl">Copy as cURL</button><button id="json">Download JSON</button></div></div><div class="ae-json" id="body" tabindex="0"></div></section></div>
  <section class="ae-bench"><div class="spread"><div><h2>Attack bench</h2><p>Twelve known tricks, run through the same code as your own requests. Switch a guard off and run them again to see what it was stopping.</p></div><button class="go" id="bench">Run all twelve</button></div>
  <div class="ae-guards" id="guards">${Object.entries(GUARDS).map(([k, [n, w]]) => `<label><input type="checkbox" data-g="${k}" checked><b>${n}</b><small>${w}</small></label>`).join('')}</div><p class="ae-why" id="bsum" aria-live="polite">Nothing has been run yet.</p><ul id="rows"></ul></section>
  <div class="ae-two ae-low"><section><h2>History</h2><div id="hist"></div></section><section><h2>Allowlist</h2><p>Exact host names only. Remove one and send the request again.</p><div class="row" id="hosts"></div><form class="row" id="addh"><input id="nh" aria-label="Host to allow" placeholder="reports.example.com" autocapitalize="off" spellcheck="false"><button>Allow host</button></form></section></div>
  <p class="ae-foot">This page runs the service’s validation and extraction rules in your browser against three bundled pages. It makes no network requests. The authenticated Python service lives in the repository and is not hosted here.</p>`;
  const q = s => $(s, root), fill = r => { q('#url').value = r.url; q('#topic').value = r.topic; q('#tok').value = r.token; };
  const host = u => { try { return new URL(u).hostname; } catch { return ''; } };
  async function read(u) { const h = host(u); if (own !== null) return own; if (h === 'big.example.net') return 'x'.repeat(200001); if (!PAGES[h]) throw Error('No bundled page for that host. Choose “Use my own text” to supply one'); return PAGES[h]; }
  function line(tr, upto = 5) { q('#line').innerHTML = STAGES.map((s, i) => { const t = i < upto ? tr?.[i] : null; return `<li class="${!t ? '' : t.ok ? 'ok' : 'no'}"><span></span><b>${s}</b><small>${t ? (t.ok ? 'Passed' : 'Stopped') : tr && i >= tr.length ? 'Not reached' : 'Waiting'}</small></li>`; }).join(''); }
  function paper() {
    if (q('#own')) return; const text = own ?? last?.text ?? PAGES[host(q('#url').value)] ?? ''; const f = last?.status === 200 ? new Set([last.body.headline, ...last.body.key_facts]) : new Set();
    q('#paper').innerHTML = text ? text.slice(0, 20000).split('\n').map(l => { const c = l.replace(/\s+/g, ' ').replace(/^[ \-#*\t]+|[ \-#*\t]+$/g, ''); return `<p class="${f.has(c) ? 'used' : ''}${term && c === term ? ' hot' : ''}">${esc(c) || '&nbsp;'}</p>`; }).join('') : '<p>No page has been read. The request was stopped first, or this host has no bundled page.</p>';
  }
  function jsonView() {
    const b = last?.body; if (!b) return void (q('#body').innerHTML = '<p>Send a request to see the response.</p>'); q('#code').textContent = `${last.status} ${MEAN[last.status]}`; q('#code').className = last.status === 200 ? 'ok' : 'no';
    q('#body').innerHTML = `<pre>{</pre>` + Object.entries(b).map(([k, v]) => Array.isArray(v) && typeof v[0] === 'string' ? `<pre>  "${k}": [</pre>${v.map(x => `<button data-l="${esc(x)}">"${esc(x)}"</button>`).join('')}<pre>  ],</pre>` : k === 'headline' ? `<pre>  "${k}":</pre><button data-l="${esc(v)}">"${esc(v)}"</button>` : `<pre>  "${k}": ${esc(JSON.stringify(v))},</pre>`).join('') + `<pre>}</pre>` + (last.status === 200 ? '<p>Select a line to see where it came from.</p>' : '');
  }
  function rest() {
    q('#hist').innerHTML = hist.length ? hist.map((h, i) => `<button data-h="${i}"><b class="${h.status === 200 ? 'ok' : 'no'}">${h.status}</b><span>${esc(h.req.url)}</span><small>${h.ms < .1 ? 'under 0.1' : h.ms.toFixed(1)} ms</small></button>`).join('') : '<p>Requests you send appear here with their real processing time.</p>';
    q('#hosts').innerHTML = [...hosts].map(h => `<button data-rm="${esc(h)}" aria-label="Remove ${esc(h)}">${esc(h)} ×</button>`).join('') || '<p><b>Empty, so every address is refused.</b></p>';
  }
  const calmly = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* A packet travels to the stage where the request really ended. Refused ones bounce off. */
  function packet(stages, ok, delay = 0, small) {
    if (calmly) return; const p = document.createElement('i'); if (small) p.className = 'sm'; q('#fly').append(p); const w = q('#line').clientWidth, x = i => w * (i + .5) / 5, end = x(stages - 1), K = small ? 95 : 230, D = K * (stages + 2), frames = [{ transform: 'translate(-20px,0)' }];
    for (let i = 0; i < stages; i++) frames.push({ transform: `translate(${x(i) - (i === stages - 1 && !ok ? 30 : 0)}px,0)`, offset: (i + 1) / (stages + 2) }); const s = small ? Math.random() : .5; if (ok) frames.push({ transform: `translate(${w + 10}px,0)`, opacity: 0 }); else frames.push({ transform: `translate(${end - 80 - s * 90}px,${-34 - s * 40}px) rotate(-160deg)`, offset: (stages + .9) / (stages + 2), easing: 'ease-in' }, { transform: `translate(${end - 130 - s * 150}px,190px) rotate(-420deg)`, opacity: 0 });
    p.animate(frames, { duration: D, delay, fill: 'both' }).onfinish = () => p.remove(); if (!ok) setTimeout(() => $$('#line li', root)[stages - 1]?.querySelector('span')?.animate([{ scale: 1.45 }, { scale: 1 }], 200), delay + D * stages / (stages + 2));
  }
  async function send(req = { url: q('#url').value.trim(), topic: q('#topic').value.trim(), token: q('#tok').value }) {
    const my = ++turn; term = null; const r = await handle(req, { token: TOKEN, hosts, guards }, read); r.req = req; last = r; hist.unshift(r); hist = hist.slice(0, 20);
    const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 230; packet(r.trace.length, r.status === 200); for (let i = 1; i <= r.trace.length && slow; i++) { line(r.trace, i); await new Promise(ok => setTimeout(ok, slow)); if (!alive || my !== turn) return; }
    line(r.trace); const x = r.trace.at(-1); q('#why').textContent = x.ok ? `${x.note} Every line below can be traced to the page.` : `Stopped at ${x.stage.toLowerCase()}. ${x.note}`; paper(); jsonView(); rest(); walk.check();
  }
  q('#req').onsubmit = e => { e.preventDefault(); send(); }; q('#url').oninput = () => { if (!own) { last = null; paper(); jsonView(); q('#code').textContent = ''; } };
  async function bench() { let through = 0; const out = [], ends = []; for (const [n, url, token, why] of ATTACKS) { const r = await handle({ url, topic: 'x', token }, { token: TOKEN, hosts, guards }, async () => 'This stands in for whatever was behind the address.'), x = r.trace.at(-1), got = r.status === 200; ends.push([r.trace.length, got]); if (got) through++; out.push(`<li class="${got ? 'in' : ''}"><b>${n}</b><code translate="no">${esc(url)}</code><span>${why}</span><em>${got ? 'Got through' : `Stopped at ${x.stage.toLowerCase()}`}</em></li>`); }
    ends.forEach(([n, ok], i) => packet(n, ok, i * 80, true));
    q('#rows').innerHTML = out.join(''); const off = Object.keys(guards).filter(k => !guards[k]); q('#bsum').textContent = through ? `${through} of ${ATTACKS.length} got through with ${off.length === 1 ? 'one guard' : `${off.length} guards`} off.` : off.length ? `All ${ATTACKS.length} were still stopped. Another guard caught them.` : `All ${ATTACKS.length} were stopped.`; }
  q('#bench').onclick = bench; q('#guards').onchange = e => { guards[e.target.dataset.g] = e.target.checked; bench(); };
  root.onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return; if (d.pre) { fill(PRE[d.pre][1]); send(); } if (d.rm) { hosts.delete(d.rm); rest(); }
    if (d.l) { term = d.l; paper(); $('.hot', root)?.scrollIntoView({ block: 'nearest' }); walk.check(); } if (d.h) { fill(hist[d.h].req); send(); }
  };
  q('#addh').onsubmit = e => { e.preventDefault(); const h = q('#nh').value.trim().toLowerCase().replace(/\.$/, ''); if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)) return toast('Enter a host name such as reports.example.com'); hosts.add(h); q('#nh').value = ''; rest(); };
  q('#edit').onclick = () => { const b = q('#edit'); if (q('#own')) { own = q('#own').value.trim() || null; b.textContent = own ? 'Edit my text' : 'Use my own text'; q('#paper').innerHTML = ''; b.setAttribute('aria-pressed', !!own); last = null; paper(); jsonView(); q('#code').textContent = ''; if (own) toast('Your text will be returned for any allowed address'); } else { q('#paper').innerHTML = `<textarea id="own" rows="12" maxlength="60000" aria-label="Your source text" placeholder="Paste a page of text. It stays in this browser.">${esc(own ?? '')}</textarea>`; b.textContent = 'Save text'; q('#own').focus(); } };
  q('#curl').onclick = async () => { const s = `curl -X POST http://127.0.0.1:8000/extract \\\n  -H 'Content-Type: application/json' \\\n  -H 'X-Proxy-Key: YOUR_TOKEN' \\\n  -d '${JSON.stringify({ url: q('#url').value, topic: q('#topic').value }).replaceAll("'", "'\\''")}'`; try { await navigator.clipboard.writeText(s); toast('Copied. Your token is left out.'); } catch { toast('Copying is blocked in this browser.'); } };
  q('#json').onclick = () => last ? save('extraction.json', JSON.stringify(last.body, null, 2), 'application/json') : toast('Send a request first.');
  const sent = f => hist.some(f), walk = guide(q('#walk'), [
    { title: 'Send a good request.', text: 'It carries a valid token and an approved address, so all five checks should pass.', action: 'Send it', run() { fill(PRE.ok[1]); send(); }, done: () => sent(h => h.status === 200) },
    { title: 'Check it isn’t making things up.', text: 'Select a line in the response to see the exact sentence it came from.', action: 'Trace the first line', run() { term = last.body.key_facts?.[0]; paper(); $('.hot', root)?.scrollIntoView({ block: 'nearest' }); }, done: () => !!term },
    { title: 'Now try to break in.', text: 'This address starts with an approved name but belongs to someone else.', action: 'Try the lookalike', run() { fill(PRE.host[1]); send(); }, done: () => sent(h => h.status === 422) }
  ], { title: 'Stopped at the address check.', text: 'Matching the whole host name is what makes the difference. Switch that guard off in the attack bench and see for yourself.', action: 'Open the attack bench', run() { q('.ae-bench').scrollIntoView({ behavior: 'smooth' }); bench(); } });
  fill(PRE.ok[1]); line(null); q('#why').textContent = 'Choose an example above, or send this request as it is.'; paper(); jsonView(); rest(); return () => { alive = false; };
}
