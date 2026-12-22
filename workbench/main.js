import { music } from './music.js';
import { $, $$, esc, store, toast, calm, range, seeded } from './lib/core.js';
import { apps, art, extra } from './catalog.js';
import { heroField } from './hero.js';
import { lang, setLang, t, startI18n } from './lib/i18n.js';
import site from './site.config.js';

/* Landing page */
$('#wall').innerHTML = apps.map(a => `<a class="tile t-${a.id}${a.w > 6 ? ' wide' : ''}" href="#${a.id}" data-kind="${a.kind}" style="--bg:${a.bg};--fg:${a.fg};--w:${a.w}"><div class="art" aria-hidden="true">${art[a.id]()}</div><div><h3>${esc(a.name)}</h3><p>${esc(a.line)}</p></div><span class="open">${esc(a.verb)}</span></a>`).join('');
const live = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)), { threshold: .15 }); $$('.tile').forEach(t => live.observe(t));
$('.filters').onclick = e => {
  const f = e.target.dataset?.f; if (!f) return; flip(() => {
  $$('.filters button').forEach(b => b.setAttribute('aria-pressed', b === e.target));
  $$('.tile').forEach(t => { t.hidden = f !== 'all' && t.dataset.kind !== f; t.style.setProperty('--w', f === 'all' ? apps.find(a => '#' + a.id === t.hash).w : 6); }); });
};
const mail = (subject, body) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
$('#paths').innerHTML = [
  ['A role on your team', 'Full-time or part-time, remote.', mail('A role for you', 'Hi Valentino,\n\nCompany and role:\nWhat the first few months would involve:\nLink to the posting, if there is one:\n')],
  ['Contract work', 'Ongoing hours or a fixed term with your team.', mail('Contract work', 'Hi Valentino,\n\nWhat the team needs help with:\nHours and length:\nStart date:\n')],
  ['A freelance project', 'A tool, a cleanup, a report or an automation.', mail('A project to discuss', 'Hi Valentino,\n\nWhat we do by hand today:\nWhat should happen instead:\nTiming and budget, if known:\n')],
  ['A question about the work', 'Code, design decisions or licensing.', mail('A question about your work', 'Hi Valentino,\n\n')]
].map(([t, d, h]) => `<a href="${h}"><b>${t}</b>${d}</a>`).join('');
$('#addr').textContent = site.email;
$('#links').innerHTML = [[site.github, 'GitHub'], [site.himalayas, 'Himalayas profile'], ['#resume', 'Interactive résumé'], [site.resume, 'Résumé in English (PDF)'], [site.resumeEs, 'Currículum en español (PDF)'], [site.booking, 'Book a conversation']].filter(x => x[0]).map(([u, t]) => `<a href="${esc(u)}">${t}</a>`).join('');
$('#copy').onclick = async () => { try { await navigator.clipboard.writeText(site.email); toast('Address copied'); } catch { getSelection().selectAllChildren($('#addr')); toast('Address selected. Copy it from here.'); } };
const isDark = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
const hero = heroField($('#records'), $('#tally'), $('#straighten'));
$('#theme').onclick = () => { const t = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); hero.paint(); };

/* Command palette */
const pal = $('#palette'), q = $('#q'); let sel = 0;
const entries = [{ h: '#resume', t: 'Interactive résumé', d: 'Check a job posting, switch language, download the PDF', k: 'resume cv curriculum pdf hire job' }, ...apps.map(a => ({ h: '#' + a.id, t: a.name, d: a.line, k: a.words })), { h: '#listen', t: 'Music', d: 'Ambient and house by NOVALENTI', k: 'songs tracks listen producer ambient house beats audio' }, { h: '#about', t: 'Background', d: 'Experience, languages and education', k: 'resume cv job history about' }, { h: '#contact', t: 'Contact', d: 'Roles, projects and questions', k: 'email hire contract freelance' }];
function hits() {
  const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean), m = entries.filter(e => terms.every(t => (e.t + e.d + e.k).toLowerCase().includes(t))); sel = Math.max(0, Math.min(sel, m.length - 1));
  $('#hits').innerHTML = m.map((e, i) => `<a href="${e.h}" class="${i === sel ? 'on' : ''}">${esc(e.t)}<small>${esc(e.d)}</small></a>`).join('') || '<p>Nothing matches. Try “spreadsheet”, “music” or “API”.</p>';
}
const openPal = () => { q.value = ''; sel = 0; hits(); pal.showModal(); q.focus(); };
$('#find').onclick = openPal; q.oninput = () => { sel = 0; hits(); };
pal.onclick = e => { if (e.target === pal || e.target.closest('a')) pal.close(); };
pal.onkeydown = e => { const n = $$('#hits a').length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % (n || 1); hits(); $('#hits .on')?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); $('#hits .on')?.click(); } };
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.open ? pal.close() : openPal(); } });

/* Router. Each application is fetched the first time it is opened and torn down when it is left. */
let leave = null, token = 0, scrollBack = 0;
const siteEl = $('#site'), stage = $('#stage'), homeTitle = document.title;
async function route() {
  const id = location.hash.slice(1), app = [...apps, ...extra].find(a => a.id === id), my = ++token;
  $('#toast').classList.remove('show');
  if (leave) { try { leave(); } catch (e) { console.error(e); } leave = null; }
  if (!app) {
    const back = !stage.hidden; stage.hidden = true; stage.replaceChildren(); siteEl.hidden = false; document.title = t(homeTitle); hero.wake();
    if (!id || id === 'home') scrollTo(0, 0); else if (back || document.getElementById(id)) { if (back && id === 'work' && scrollBack) scrollTo({ top: scrollBack, behavior: 'instant' }); else document.getElementById(id)?.scrollIntoView({ behavior: back ? 'instant' : 'auto' }); }
    return;
  }
  if (!siteEl.hidden) scrollBack = scrollY;
  siteEl.hidden = true; stage.hidden = false; document.title = `${t(app.name)}, Valentino Herrera`;
  stage.innerHTML = `<div class="app app-${id}"><header class="apptop"><a href="#work">Valentino Herrera</a><button class="quiet" data-lang translate="no" lang="${lang() === 'es' ? 'en' : 'es'}">${lang() === 'es' ? 'English' : 'Español'}</button><select aria-label="Switch application">${[...apps, ...extra].map(a => `<option value="${a.id}" ${a.id === id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></header><main class="appbody" tabindex="-1"><p>Opening ${esc(app.name)}…</p></main></div>`;
  $('select', stage).onchange = e => { location.hash = e.target.value; };
  scrollTo({ top: 0, behavior: 'instant' });
  try {
    const [mod, cases] = await Promise.all([import(`./apps/${id}.js`), import('./cases.js'), css(id)]);
    if (my !== token) return;
    const main = $('.appbody', stage); main.innerHTML = '';
    const root = document.createElement('div'); main.append(root); leave = mod.default(root) || null;
    main.insertAdjacentHTML('beforeend', id === 'resume' ? '' : cases.render(id)); main.focus({ preventScroll: true });
  } catch (e) {
    console.error(e); if (my !== token) return;
    $('.appbody', stage).innerHTML = `<h1>${esc(app.name)} didn’t load</h1><p>Check your connection, then try again.</p><p><button onclick="location.reload()">Try again</button></p>`;
  }
}
const flip = document.startViewTransition && !calm() ? f => { const v = document.startViewTransition(f); v.ready.catch(() => {}); v.finished.catch(() => {}); return v; } : f => f();
const css = id => new Promise((ok, no) => { if ($(`link[data-app=${id}]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `apps/${id}.css`; l.dataset.app = id; l.onload = ok; l.onerror = () => { l.remove(); no(Error('Stylesheet failed')); }; document.head.append(l); });
/* Opening an application grows out of the cover that was chosen, where the browser supports it. */
addEventListener('hashchange', () => { const id = location.hash.slice(1), tile = $(`.tile[href="#${CSS.escape(id)}"]`), back = $('.app', stage)?.className.match(/app-(\w+)/)?.[1], was = back && $(`.tile[href="#${back}"]`); if (tile && !siteEl.hidden) tile.style.viewTransitionName = 'surface'; const v = flip(async () => { if (tile) tile.style.viewTransitionName = ''; await route(); if (was && !siteEl.hidden) { was.style.viewTransitionName = 'surface'; } }); v?.ready?.catch(() => {}); const done = () => { if (was) was.style.viewTransitionName = ''; }; v?.finished ? v.finished.then(done, done) : done(); });
const toggle = b => { b.textContent = lang() === 'es' ? 'English' : 'Español'; b.lang = lang() === 'es' ? 'en' : 'es'; };
document.addEventListener('click', async e => { const b = e.target.closest('[data-lang]'); if (!b) return; await setLang(lang() === 'es' ? 'en' : 'es'); $$('[data-lang]').forEach(toggle); if (!stage.hidden) route(); });
const player = music($('#tracks')); addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && !document.getElementById(id)) player.stop(); });
await startI18n(); $$('[data-lang]').forEach(toggle); route();
