// Reads a job posting and reports the keywords in it, how the posting asks for each one, and the conditions it sets.
// It never decides whether someone qualifies. Anything it can't read with confidence is reported as "said".
const LANGS = 'french|german|portuguese|mandarin|cantonese|chinese|arabic|russian|japanese|korean|italian|vietnamese|creole|hindi|polish|tagalog|francés|alemán|portugués';
const NEG = String.raw`not|n['’]t|never`, NEED = String.raw`required?|needed|necessary|mandatory|essential|expected|a requirement|a must|a prerequisite`;
// "SQL is not required", "Not required: SQL"
const OFF_AFTER = new RegExp(String.raw`(?:\b(?:is|are|be|will be)?\s*|\b(?:is|are|do|does|would|need))(?:${NEG})\s+(?:be\s+|strictly\s+|a\s+)?(?:${NEED})\b|\bno (?:es|son|será|se considera)\s+(?:un\s+)?(?:necesari[oa]s?|requisitos?|obligatori[oa]s?|indispensables?|requerid[oa]s?)|\bno (?:necesari[oa]s?|requerid[oa]s?)\b|\b(?:is|are)(?: not|n['’]t)(?=\s*[.!]?$)|\bunnecessary\b|\binnecesari[oa]`, 'iu');
// "No SQL required", "without SQL", "you don't need SQL", "sin SQL"
const OFF_BEFORE = new RegExp(String.raw`\b(?:do(?:es)?|did|will|would)(?:\s+not|n['’]t)\s+(?:\w+\s+)?(?:need|require|have to|want|expect|use|involve)\b|\bneed(?:\s+not|n['’]t)\b|\b(?:don['’]t|do not) (?:worry|know)\b|\bnever\b|\bno need (?:for|to)\b|\bnot? (?:looking|asking) for\b|\bnot (?:an?|any)\b|\b(?:no|without|sin|zero|neither|nor|ni)\b|\bno (?:se )?(?:requiere|requerimos|necesita|necesitas|pedimos|hace falta)\w*`, 'iu');
// Phrases that contain a negative word but don't exclude anything.
const NOT_NEG = /\bnot (?:only|just|limited to)\b|\bno (?:less|fewer|later|more) than\b|\bno (?:exceptions?|excepciones)\b|\bno s[oó]lo\b|\bno (?:menos|más) de\b/giu;
// "Applicants without SQL will not be considered" means SQL is required.
const DOUBLE = /\bwithout\b.*\b(?:will|can)(?:not| not|['’]t| be)\b.*\b(?:consider|review|accept|reject|succeed)|\b(?:can(?:not|['’]t)|unable to)\b.*\bwithout\b|\bdo not apply\b.*\bwithout\b|\bsin\b.*\bno ser[áa]n?\b/iu;
const PREF = /\b(?:plus|preferred|preferably|prefer|nice[- ]to[- ]haves?|good to have|bonus|desir(?:ed|able)|ideally|optional|an asset|advantage(?:ous)?|a benefit|helpful|deseables?|se valora(?:rá)?|opcional(?:es)?|preferible(?:mente)?|preferentemente|(?:es )?un plus|ventaja)\b/iu;
const REQ = /\b(?:required?|requires|requirements?|must(?:[- ]haves?)?|mandatory|essential|necessary|needed|you(?:['’]ll| will)? need|we need|minimum|at least|proficien(?:t|cy) (?:in|with) .* (?:is )?expected|se requieren?|requerid[oa]s?|requisitos?|indispensables?|obligatori[oa]s?|necesari[oa]s?|imprescindibles?|debe[sn]? (?:tener|saber|dominar)|mínimo|necesitamos|necesitas)\b/iu;
const HEAD = [['excluded', /^(?:skills? |experience )?(?:not (?:required|needed|necessary)|no (?:se requiere|es necesario|requerido))/iu], ['preferred', /^(?:(?:preferred|desired|bonus|additional|optional)\b.*|nice[- ]to[- ]haves?.*|(?:it['’]s )?(?:a )?(?:bonus|plus)(?: points)?(?: if.*)?|(?:requisitos |habilidades |conocimientos )?(?:deseables?|opcionales|preferid[oa]s)|se valora(?:rá)?)$/iu], ['required', /^(?:(?:basic|minimum|required|job|key|position)?\s*(?:skills? )?requirements?(?: .{0,24})?|(?:minimum|required|basic|must[- ]have)\b.*|must[- ]haves?|what you(?:['’]ll| will)? need|you (?:must )?have|requisitos(?: (?:mínimos|indispensables|obligatorios|del puesto))?|indispensables?)$/iu], [null, /^(?:(?:key |main |your )?(?:responsibilities|duties)|about .*|who we are|the (?:role|team|company)|what you(?:['’]ll| will) (?:do|get)|what we offer|(?:our )?benefits|perks|compensation|salary|how to apply|qualifications|skills|tools|experience|location|responsabilidades|funciones|beneficios|(?:qué )?ofrecemos|sobre .*|habilidades|ubicación)$/iu]];
const STATES = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|United States|Canada|Mexico|México|Puerto Rico|Estados Unidos';
const PLACE = new RegExp(String.raw`\b(?:residents?|reside[sn]?|resid[ei]n?|relocat\w*|commut\w*|on[- ]?site|in[- ]person|in[- ]office|hybrid|remote(?:ly)?|work from home|telecommut\w*|time ?zones?|local candidates?|(?:based|located|living|live) in|within \d+ (?:miles|km)|location|(?:eastern|central|mountain|pacific) (?:time|hours)|remot[oa]s?|presencial(?:es)?|híbrid[oa]s?|vivir en|ubicad[oa]s?|ubicación|residentes?|radicar|zona horaria|${STATES})\b|\b(?:EST|EDT|CST|PST|MST)\b|\bU\.?S\.?[- ](?:based|only)\b`, 'iu');
const ELIG = /\b(?:authori[sz](?:ed|ation) to work|work authori[sz]ation|eligib(?:le|ility)(?: to work| for employment)?|work permit|visas?|sponsor(?:ship|ed)?|citizens?(?:hip)?|green card|permanent residents?|security clearance|clearance|background (?:check|screening)|drug (?:test|screen)\w*|e-?verify|i-9|w-?2|1099|h-?1b|(?:18|21) (?:years|or older)|years of age|driver['’]?s license|autorización (?:de trabajo|para trabajar)|permiso de trabajo|ciudadan\w+|patrocinio|antecedentes|licencia de conducir|mayor de edad|residencia permanente)\b/iu;
const rx = (src, f = 'iu') => new RegExp(`(?<![\\p{L}\\p{N}_+#.])(?:${src})(?![\\p{L}\\p{N}_+#])`, f), cut = s => s.length > 170 ? s.slice(0, 167) + '…' : s, blank = (s, r) => s.replace(r, m => ' '.repeat(m.length));

/* One clause: which skills it names, and how it asks for each. */
function clause(c, mode, dict) {
  const found = []; for (const [k, r] of dict) { const m = r.exec(c); if (m) found.push({ k, at: m.index }); } if (!found.length) return [];
  let t = blank(c, NOT_NEG); if (DOUBLE.test(t)) return found.map(f => ({ ...f, kind: 'required' }));
  const kinds = {}, after = OFF_AFTER.exec(t); if (after) { const pre = found.filter(f => f.at < after.index); (pre.length ? pre : found).forEach(f => kinds[f.k] = 'excluded'); t = blank(t, new RegExp(OFF_AFTER.source, 'giu')); }
  const off = OFF_BEFORE.exec(t); if (off) { found.filter(f => f.at > off.index).forEach(f => kinds[f.k] = 'excluded'); if (found.some(f => f.at > off.index)) t = t.slice(0, off.index); }
  const p = PREF.test(t), q = REQ.test(t), odd = /\b(?:not|no|never|without|cannot|nunca|sin)\b|n['’]t\b/iu.test(t), rest = p && q ? 'said' : p ? 'preferred' : odd ? 'said' : q ? 'required' : mode || 'said'; // an unexplained negative is never read as a requirement
  return found.map(f => ({ ...f, kind: kinds[f.k] || rest }));
}
/* A sentence can ask for one thing and rule out another: "Python required, SQL a plus", "Excel, no SQL required". */
function split(s) {
  const says = b => PREF.test(b) || REQ.test(b) || OFF_AFTER.test(b); s = s.replace(/([^,;()]+)\(([^()]*)\)/g, (m, a, b) => says(b) ? `;${a} ${b};` : m); // SQL (not required)
  const strong = s.split(/;|\s[–—-]\s|[()]|,?\s+\b(?:but|however|although|though|while|whereas|pero|aunque|mientras que)\b\s+|,?\s+(?:and|with|y|e|con)\s+(?=(?:no|without|not|sin)\b)|,\s*(?=(?:no|not|without|sin)\b)/iu).filter(Boolean), out = [];
  for (const part of strong) { const bits = part.split(/,\s+/); if (bits.filter(says).length < 2) { out.push(part); continue; } let hold = []; for (const b of bits) { hold.push(b); if (says(b)) { out.push(hold.join(', ')); hold = []; } } if (hold.length) out.push(...hold); }
  return out;
}
export function readPosting(text, skills, gaps) {
  const dict = Object.entries({ ...skills, ...gaps }).map(([k, v]) => [k, rx(v)]), hits = {}, place = [], elig = [], years = []; let mode = null;
  for (const raw of text.replace(/\r/g, '').replace(/\bno-sql\b/gi, 'NoSQL').split('\n')) {
    const line = raw.replace(/^[\s•●▪*·–—-]+/, '').trim(); if (!line) continue;
    const label = line.replace(/[:：]\s*$/, '').trim(), colon = label !== line; if (label.length < 60 && label.split(/\s+/).length < 9) { const h = HEAD.find(([, r]) => r.test(label)); if (h && (colon || !dict.some(([, r]) => r.test(label)))) { mode = h[0]; if (!PLACE.test(label) || /^(location|ubicación)$/i.test(label)) continue; } else if (colon) { mode = null; continue; } }
    let own = mode; const lead = line.match(/^([^:]{3,40}):\s+\S/); if (lead) { const h = HEAD.find(([, r]) => r.test(lead[1].trim())); if (h) own = h[0]; }
    for (const s of line.split(/(?<=[.!?])\s+(?=[\p{Lu}\d¿¡•*-])/u).map(x => x.trim()).filter(Boolean)) {
      const quote = cut(s), isE = ELIG.test(s), isP = PLACE.test(s.replace(/permanent residents?/ig, '')); if (isE) elig.push(quote); if (isP) place.push(quote);
      for (const c of split(s)) for (const f of clause(c, own, dict)) { if (f.k === 'English and Spanish' && /bilingual|bilingüe/i.test(c) && !/spanish|español/i.test(c) && new RegExp(LANGS, 'i').test(s)) continue; (hits[f.k] ??= []).push({ kind: f.kind, quote, alt: /\bor\b|\bo\b|\//i.test(c) && dict.filter(([, r]) => r.test(c)).length > 1 }); }
      if (/experien|background|\bexp\b|working (?:with|in)|trayectoria/i.test(s) && !/years (?:old|of age)|\b(?:we|our company|company) (?:have|has|bring)|founded|in business/i.test(s)) for (const m of s.matchAll(/(\d{1,2})\s*(?:\+|[-–]\s*\d{1,2}|to\s+\d{1,2}|or more|o más)?\s*(?:years?|yrs?|años?)/gi)) if (+m[1] <= 25) years.push({ n: +m[1], quote });
    }
  }
  const all = Object.entries(hits).map(([s, h]) => { const has = k => h.find(x => x.kind === k), want = has('required') || has('preferred'), no = has('excluded'); const top = no && want ? { ...want, kind: 'said', quote: want.quote === no.quote ? no.quote : `${want.quote} … ${no.quote}`, mixed: true } : no || want || h[0]; return { s, own: s in skills, ...top }; });
  return { all, place: [...new Set(place)], elig: [...new Set(elig)], years };
}
