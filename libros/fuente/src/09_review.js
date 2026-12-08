/* =====================================================================
   REVISIÓN — análisis de estilo gratis en tu dispositivo:
   legibilidad (INFLESZ), frases y párrafos largos, repeticiones, muletillas,
   adverbios en -mente, voz pasiva, ortotipografía con arreglo automático.
   ===================================================================== */
function syllablesEs(w) {
  w = w.toLowerCase().replace(/[^a-záéíóúüñ]/g, ''); if (!w) return 0;
  const g = w.replace(/[íú](?=[aeo])|(?<=[aeo])[íú]/g, '|$&|').match(/[aeiouáéíóúü]+/g) || [];
  let n = 0; for (const v of g) { let k = 1; for (let i = 1; i < v.length; i++) { const a = v[i - 1], b = v[i]; const strong = c => 'aeoáéó'.includes(c); if ((strong(a) && strong(b))) k++; } n += k; }
  return Math.max(1, n);
}
function inflesz(text) {
  const sents = text.split(/[.!?…]+(?:\s|$)/).filter(s => countWords(s) > 0); const words = text.match(/[\p{L}]+/gu) || [];
  if (!words.length || !sents.length) return null;
  const syl = words.reduce((a, w) => a + syllablesEs(w), 0);
  const v = 206.835 - 62.3 * (syl / words.length) - words.length / sents.length;
  return Math.round(v);
}
const inflLabel = v => v == null ? ['—', ''] : v >= 80 ? ['Muy fácil', 'ok'] : v >= 65 ? ['Bastante fácil', 'ok'] : v >= 55 ? ['Normal', 'info'] : v >= 40 ? ['Algo difícil', 'warn'] : ['Muy difícil', 'bad'];
const MULETILLAS = ['realmente', 'básicamente', 'obviamente', 'simplemente', 'literalmente', 'totalmente', 'de alguna manera', 'en realidad', 'cabe destacar', 'cabe mencionar', 'es importante mencionar', 'es importante destacar', 'es importante señalar', 'hay que tener en cuenta', 'a nivel de', 'en lo que respecta a', 'por otro lado', 'sin lugar a dudas', 'súper', 'de hecho', 'digamos', 'o sea', 'es decir', 'en este sentido', 'por supuesto', 'claramente'];
const RSTOP = new Set([...STOP, 'esta', 'este', 'estos', 'estas', 'cada', 'puede', 'pueden', 'hacer', 'tiene', 'tienen', 'sobre', 'entre', 'donde', 'cuando', 'porque', 'aunque', 'mismo', 'misma', 'tambien', 'siempre', 'nunca', 'parte', 'forma', 'manera']);
function analyzeChapter(c) {
  const text = htmlToText(c.html); const issues = [];
  const add = (type, snip, msg, fix) => issues.push({ type, snip: snip.trim().slice(0, 160), msg, fix });
  // frases largas
  for (const s of text.split(/(?<=[.!?…])\s+/)) { const n = countWords(s); if (n > 38) add('larga', s.slice(0, 120) + '…', `Frase de ${n} palabras. Divídela en dos o tres.`); }
  // párrafos largos
  for (const p of text.split('\n').filter(Boolean)) { const n = countWords(p); if (n > 190) add('parrafo', p.slice(0, 100) + '…', `Párrafo de ${n} palabras. Partirlo ayuda a leer.`); }
  // repeticiones cercanas
  const toks = [...text.matchAll(/[\p{L}]{5,}/gu)].map(m => ({ w: norm(m[0]), raw: m[0], i: m.index }));
  const seen = new Set();
  for (let i = 0; i < toks.length; i++) { const t = toks[i]; if (RSTOP.has(t.w)) continue; for (let j = i + 1; j < Math.min(toks.length, i + 22); j++) { if (toks[j].w === t.w && !seen.has(t.w + Math.floor(i / 60))) { seen.add(t.w + Math.floor(i / 60)); add('repe', text.slice(Math.max(0, t.i - 30), toks[j].i + toks[j].raw.length + 20), `“${t.raw}” se repite muy cerca. Busca un sinónimo o reestructura.`); break; } } }
  // muletillas
  const nt = ' ' + text.toLowerCase() + ' ';
  for (const m of MULETILLAS) { const re = new RegExp(`(?<![\\p{L}])${m}(?![\\p{L}])`, 'giu'); const k = (nt.match(re) || []).length; if (k >= (m.includes(' ') ? 2 : 2)) { const i = nt.search(re); add('muletilla', text.slice(Math.max(0, i - 50), i + 70), `“${m}” aparece ${k} veces. Suele sobrar.`); } }
  // -mente
  const mente = text.match(/[\p{L}]+mente\b/giu) || []; const w = countWords(text);
  if (w > 200 && mente.length / w * 1000 > 6) add('mente', mente.slice(0, 8).join(', '), `${mente.length} adverbios en -mente (${(mente.length / w * 1000).toFixed(1)} por cada mil palabras). Cambia algunos por verbos más precisos.`);
  // voz pasiva
  for (const m of text.matchAll(/\b(fue|fueron|es|son|ha sido|han sido|será|serán|era|eran)\s+[\p{L}]+(ado|ada|ados|adas|ido|ida|idos|idas)\s+por\b/giu)) add('pasiva', text.slice(Math.max(0, m.index - 40), m.index + 60), 'Voz pasiva. La activa suele ser más clara (“X hizo Y”).');
  // ortotipografía (con arreglo)
  const orto = [
    [/ {2,}/g, 'Dobles espacios', ' '],
    [/\.\.\./g, 'Puntos suspensivos con tres puntos: usa “…”', '…'],
    [/ +([,.;:!?…»”)])/g, 'Espacio antes de un signo de puntuación', '$1'],
    [/(^|\n)- ?(?=\p{Lu}|¿|¡)/gu, 'Diálogo con guion corto: usa raya (—)', '$1—'],
    [/"([^"\n]+)"/g, 'Comillas rectas: usa « » o “ ”', '«$1»'],
  ];
  for (const [re, msg, rep] of orto) { const ms = [...text.matchAll(re)]; if (ms.length) add('orto', text.slice(Math.max(0, ms[0].index - 25), ms[0].index + 35).replace(/\n/g, ' '), `${msg} (${ms.length})`, { re: re.source, flags: re.flags, rep }); }
  for (const s of text.split(/(?<=[.!?…])\s+|\n/)) { if (/\?\s*$/.test(s) && !s.includes('¿') && countWords(s) > 1) add('orto', s.slice(-90), 'Falta el signo de apertura “¿”.'); if (/!\s*$/.test(s) && !s.includes('¡') && countWords(s) > 1) add('orto', s.slice(-90), 'Falta el signo de apertura “¡”.'); }
  return { c, words: w, infl: inflesz(text), issues };
}
const RTYPES = { larga: '📏 Frases largas', parrafo: '🧱 Párrafos largos', repe: '🔁 Repeticiones', muletilla: '🗯️ Muletillas', mente: '〰️ -mente', pasiva: '🔄 Voz pasiva', orto: '✒️ Ortotipografía' };
let REV = null;
VIEWS.revision = () => {
  const b = cur(); const res = readingOrder(b).filter(c => (c.words || 0) > 0).map(analyzeChapter); REV = res;
  const tot = {}; res.forEach(r => r.issues.forEach(i => tot[i.type] = (tot[i.type] || 0) + 1));
  const allText = res.map(r => htmlToText(r.c.html)).join('\n'); const inf = inflesz(allText); const [il, ic] = inflLabel(inf);
  const f = Route.a || '';
  return `<div class="head"><div><h1>🔍 Revisión</h1><p class="muted">Análisis automático y gratis. Para una corrección profunda usa “Corregir ortografía con Claude” dentro de cada capítulo.</p></div>
    <div class="row"><button data-a="revFixAll">✒️ Arreglar ortotipografía en todo el libro</button></div></div>
    <div class="grid3" style="margin-bottom:14px"><div class="stat"><span class="tiny dim">Legibilidad (INFLESZ)</span><b>${inf ?? '—'}</b><span class="chip ${ic}">${il}</span></div>
      <div class="stat"><span class="tiny dim">Avisos</span><b>${fmtN(res.reduce((a, r) => a + r.issues.length, 0))}</b><span class="tiny dim">en ${plural(res.length, 'capítulo', 'capítulos')}</span></div>
      <div class="stat"><span class="tiny dim">Promedio por frase</span><b>${(() => { const s = allText.split(/[.!?…]+\s/).filter(x => countWords(x)); return s.length ? Math.round(countWords(allText) / s.length) : 0; })()} pal.</b><span class="tiny dim">ideal: 15 a 25</span></div></div>
    <div class="row" style="gap:6px;margin-bottom:12px"><button class="sm ${!f ? 'pri' : ''}" data-a="go" data-to="${blink(b, 'revision')}">Todo</button>${Object.entries(RTYPES).map(([k, l]) => `<button class="sm ${f === k ? 'pri' : ''}" data-a="go" data-to="${blink(b, 'revision', k)}">${l} (${tot[k] || 0})</button>`).join('')}</div>
    <div class="col" style="gap:12px">${res.map((r, ri) => { const iss = r.issues.filter(i => !f || i.type === f); const [l, cl] = inflLabel(r.infl);
      return `<div class="panelbox" style="gap:10px"><div class="row between"><b data-a="go" data-to="${blink(b, 'cap', r.c.id)}" style="cursor:pointer">${esc(chapterLabel(b, r.c))}</b><div class="row" style="gap:6px"><span class="tiny dim">${fmtN(r.words)} pal.</span><span class="chip ${cl}">${l} (${r.infl ?? '—'})</span><span class="chip">${iss.length} avisos</span></div></div>
      ${iss.slice(0, 40).map((i, k) => `<div class="issue"><div class="tiny"><b>${RTYPES[i.type]}</b> · ${esc(i.msg)}</div><div class="small muted">“${esc(i.snip)}”</div><div class="row" style="gap:6px"><button class="sm" data-a="revGo" data-r="${ri}" data-k="${r.issues.indexOf(i)}">Ir al texto</button>${i.fix ? `<button class="sm" data-a="revFix" data-r="${ri}" data-k="${r.issues.indexOf(i)}">Arreglar en este capítulo</button>` : ''}</div></div>`).join('')}${iss.length > 40 ? `<span class="tiny dim">…y ${iss.length - 40} más</span>` : ''}${!iss.length ? '<span class="tiny" style="color:var(--ok)">✔ Sin avisos</span>' : ''}</div>`; }).join('') || '<div class="empty">Aún no hay texto que revisar.</div>'}</div>`;
};
ACT.revGo = el => { const r = REV[+el.dataset.r]; const i = r.issues[+el.dataset.k]; sessionStorage.setItem('hl', i.snip.replace(/…$/, '').slice(0, 40)); go(blink(cur(), 'cap', r.c.id)); };
function fixOrto(html, fix) { const d = document.createElement('div'); d.innerHTML = html; const re = new RegExp(fix.re, fix.flags); const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) n.textContent = n.textContent.replace(re, fix.rep); if (/\(\^\|\\n\)/.test(fix.re)) d.querySelectorAll('p').forEach(p => { const t = p.firstChild; if (t?.nodeType === 3) t.textContent = t.textContent.replace(/^- ?(?=\p{Lu}|¿|¡)/u, '—'); }); return d.innerHTML; }
ACT.revFix = async el => { const b = cur(); const r = REV[+el.dataset.r]; const i = r.issues[+el.dataset.k]; await saveVersion(b, r.c, 'antes de arreglo automático'); r.c.html = fixOrto(r.c.html, i.fix); r.c.words = wordsOfHtml(r.c.html); touch(b); render(); toast('Arreglado ✔', 'ok'); };
ACT.revFixAll = async () => { const b = cur(); if (!await confirmBox('Se corrigen en todo el libro: dobles espacios, “...” → “…”, espacios antes de signos, guion de diálogo → raya y comillas rectas → « ». Queda una versión anterior de cada capítulo en 🕘.', { ok: 'Arreglar todo', danger: false, title: 'Arreglo automático' })) return; let n = 0; for (const c of b.chapters) { if (!c.html) continue; const r = analyzeChapter(c); const fixes = r.issues.filter(i => i.fix); if (!fixes.length) continue; await saveVersion(b, c, 'antes de arreglo automático'); for (const f of fixes) c.html = fixOrto(c.html, f.fix); c.words = wordsOfHtml(c.html); n++; } touch(b); render(); toast(`Ortotipografía arreglada en ${plural(n, 'capítulo', 'capítulos')} ✔`, 'ok'); };
// al abrir un capítulo desde la revisión, resaltar el fragmento
const _afterCap = AFTER.cap;
AFTER.cap = () => { _afterCap(); const hl = sessionStorage.getItem('hl'); if (!hl) return; sessionStorage.removeItem('hl'); setTimeout(() => { const ed = edEl(); if (!ed) return; ed.focus(); const sel = getSelection(); sel.removeAllRanges(); const r = document.createRange(); r.setStart(ed, 0); r.collapse(true); sel.addRange(r); if (window.find && window.find(hl.slice(0, 30), false, false, false, false, false, false)) { const rr = sel.getRangeAt(0); const rect = rr.getBoundingClientRect(); window.scrollBy({ top: rect.top - innerHeight / 3, behavior: 'smooth' }); } }, 120); };
