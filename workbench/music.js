// The listening section. One audio element is shared, so starting a track stops the last one. Waveforms were measured from the files.
import { $, $$, esc } from './lib/core.js';
import { t } from './lib/i18n.js';
const TRACKS = [
  { id: 'whats-my-purpose', name: 'What’s My Purpose', bg: '#1d1f4e', fg: '#c3c9ff', kind: 'Ambient', sec: 225, w: '517866684650515466637757454850587365595153716170685146818385808080837886887690828084899487868272807887778491808382809299808785909799968949616350524747525881616051757177907980827681948484757589758373857978747888878376799089869184847588877479927483879698849084838690918387431212070909120709121307030100' },
  { id: 'el-padrino', name: 'El Padrino', bg: '#5b0e1c', fg: '#ffc98f', kind: 'House', sec: 328, w: '595574787466737991999096919395959895999699959793969898949797969595999589899489919090899377879378918693979293949397949398939794969698929595615155636561576183949396909292959896999296949693969894939492989594989290889190918693898685909185928993979894949094949698959594979596949890707077775658617349130400' },
  { id: 'forgiveness', name: 'Forgiveness', bg: '#cfdfd6', fg: '#17362b', kind: 'Ambient', sec: 214, w: '513020665355381748312250775027235455412582706241675441689068342754705947867499805171524396866461417159518086827054736742848673484257513120555345234047274360663527345343416454625241714645587353515071624959808374546956447988714841677054469889876360705150848561564858362353485136195335205262502617100200' },
  { id: 'descend', name: 'Descend', bg: '#05303a', fg: '#79e0dc', kind: 'House', sec: 160, w: '142427313031253231312723232934362329313642969096909989979096899990949196919492978895919587959296919391929690939194929490948894572933283327233431353895879486938794919487968896909691969197909592929391969192929591948995919594959095869789948694899887959096876745444536485842474152475039483516172219140700' }
];
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, ICON = { play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/>' };
const wave = w => { let a = ''; for (let i = 0; i < w.length; i += 2) { const v = Math.max(3, +w.slice(i, i + 2)); a += `M${i * 2 + 2} ${(50 - v / 2).toFixed(1)}v${v}`; } return a; };
export function music(root) {
  const au = new Audio(); au.preload = 'none'; let cur = null;
  root.innerHTML = TRACKS.map((k, i) => `<article class="trk" style="--bg:${k.bg};--fg:${k.fg}" data-i="${i}"><div class="trk-top"><h3 translate="no">${esc(k.name)}</h3><button class="trk-play"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.play}</svg></button></div><p>${k.kind}</p><div class="trk-wave"><svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="c-${k.id}"><rect width="0" height="100"/></clipPath></defs><path class="all" d="${wave(k.w)}"/><path class="done" clip-path="url(#c-${k.id})" d="${wave(k.w)}"/></svg><input type="range" min="0" max="${k.sec}" step="1" value="0"></div><p class="trk-time" translate="no"><span>0:00</span><span>${clock(k.sec)}</span></p></article>`).join('');
  const el = i => $(`[data-i="${i}"]`, root);
  function draw() {
    TRACKS.forEach((k, i) => { const n = el(i), on = cur === i, go = on && !au.paused, at = on ? au.currentTime : 0, b = $('button', n), r = $('input', n); $('svg', b).innerHTML = go ? ICON.pause : ICON.play; b.setAttribute('aria-label', `${t(go ? 'Pause' : 'Play')} ${k.name}`); r.setAttribute('aria-label', `${t('Position in')} ${k.name}`); r.setAttribute('aria-valuetext', `${clock(at)} / ${clock(k.sec)}`); r.value = at; $('clipPath rect', n).setAttribute('width', at / k.sec * 600); $('.trk-time span', n).textContent = clock(at); n.classList.toggle('on', on); });
  }
  async function start(i, at) {
    if (cur !== i) { cur = i; au.src = `music/${TRACKS[i].id}.mp3`; if ('mediaSession' in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS[i].name, artist: 'NOVALENTI' }); } }
    if (at != null) { if (au.readyState) au.currentTime = at; else au.addEventListener('loadedmetadata', () => { au.currentTime = at; }, { once: true }); }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; await au.play(); } catch (e) { if (e.name !== 'AbortError') { $('#toast').textContent = t('This track couldn’t play. Check your connection and try again.'); $('#toast').classList.add('show'); setTimeout(() => $('#toast').classList.remove('show'), 3600); } } draw();
  }
  root.addEventListener('click', e => { const b = e.target.closest('.trk-play'); if (!b) return; const i = +b.closest('[data-i]').dataset.i; cur === i && !au.paused ? au.pause() : start(i); });
  root.addEventListener('input', e => { const i = +e.target.closest('[data-i]').dataset.i, v = +e.target.value; if (cur === i) { au.currentTime = v; draw(); } else start(i, v); });
  for (const ev of ['play', 'pause', 'timeupdate', 'seeked']) au.addEventListener(ev, draw);
  au.addEventListener('ended', () => { au.currentTime = 0; draw(); });
  addEventListener('lang', draw); draw();
  return { stop: () => au.pause() };
}
