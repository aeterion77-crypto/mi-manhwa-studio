/* =====================================================================
   ⌨️ BARRA DE ESCRITURA (acentos, signos y símbolos) + MENÚ AL SELECCIONAR
   - Barra fija abajo: inserta en el campo donde estés escribiendo (editor,
     cerebro, notas, ficha…) sin perder el cursor.
   - Mantén presionada una vocal (o n, ?, !, comillas) y salen sus variantes,
     como en el celular: eliges con el número o con clic.
   - Ctrl + ' y luego la vocal → vocal con acento (también ñ con la n).
   - Al seleccionar texto aparece un menú flotante: acentos para esa palabra,
     mayúsculas, comillas, formato y símbolos.
   ===================================================================== */
const KB = { target: null, upper: false, pop: null, hold: null, dead: false, lastMouse: null };
const KB_LETTERS = ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ'];
const KB_SIGNS = [['¿', 'Abre pregunta'], ['¡', 'Abre exclamación'], ['«', 'Comilla latina'], ['»', 'Comilla latina'], ['“', 'Comilla inglesa'], ['”', 'Comilla inglesa'], ['—', 'Raya (diálogos y aclaraciones)'], ['–', 'Guion medio (rangos: 1990–2000)'], ['…', 'Puntos suspensivos'], ['·', 'Punto medio']];
const KB_SYMBOLS = {
  'Letras': ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', 'Á', 'É', 'Í', 'Ó', 'Ú', 'Ü', 'Ñ', 'à', 'è', 'ò', 'ç', 'ä', 'ö', 'â', 'ê', 'ô', 'ß', 'œ', 'æ'],
  'Puntuación': ['¿', '?', '¡', '!', '«', '»', '“', '”', '‘', '’', '"', "'", '—', '–', '…', '·', '•', '¶', '§', '†', '‡', '‹', '›'],
  'Números y medidas': ['°', 'ª', 'º', '%', '‰', '½', '¼', '¾', '⅓', '⅔', '¹', '²', '³', '×', '÷', '±', '≈', '≠', '≤', '≥', '∞', 'µ', '√', 'π'],
  'Dinero y marcas': ['$', '€', '£', '¢', '¥', '©', '®', '™', '@', '#', '&'],
  'Flechas y adornos': ['→', '←', '↑', '↓', '↔', '⇒', '✓', '✗', '★', '☆', '♥', '✦', '✧', '❖', '◆', '●', '○', '■', '□', '▸', '☐', '☑'],
};
const KB_VARIANTS = { a: 'áàäâ', e: 'éèëê', i: 'íìïî', o: 'óòöô', u: 'úüùû', n: 'ñ', c: 'ç', A: 'ÁÀÄÂ', E: 'ÉÈËÊ', I: 'ÍÌÏÎ', O: 'ÓÒÖÔ', U: 'ÚÜÙÛ', N: 'Ñ', '?': '¿', '!': '¡', '"': '«»“”', "'": '‘’', '-': '—–', '.': '…·' };
const KB_DEAD = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', n: 'ñ', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', N: 'Ñ', '?': '¿', '!': '¡', ':': 'ü' };
const kbMode = () => S.settings?.kbar || (matchMedia('(pointer:coarse)').matches ? 'off' : 'auto');
const isEditable = el => !!el && el.isConnected && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|)$/.test(el.type || '')));
const inEditor = el => !!el && el.closest?.('#ed');

/* ---------- insertar sin perder el cursor ---------- */
function kbInsert(text, { replace = null } = {}) {
  const el = KB.target; if (!isEditable(el)) return toast('Pon el cursor donde quieres escribir', 'err');
  if (document.activeElement !== el) { el.focus(); if (el.isContentEditable && inEditor(el) && typeof edRestore === 'function') edRestore(); }
  if (el.isContentEditable) {
    const s = getSelection(); if (replace != null && s.rangeCount) { s.collapseToEnd(); for (let i = 0; i < replace; i++) s.modify('extend', 'backward', 'character'); }
    document.execCommand('insertText', false, text);
  } else {
    let a = el.selectionStart, z = el.selectionEnd; if (replace != null) { a = Math.max(0, z - replace); }
    el.setSelectionRange(a, z);
    if (!document.execCommand('insertText', false, text)) { el.setRangeText(text, a, z, 'end'); el.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  if (inEditor(el) && typeof edRemember === 'function') edRemember();
}
function kbSelText() { const el = KB.target; if (!el) return ''; if (el.isContentEditable) return getSelection().toString(); return el.value.slice(el.selectionStart, el.selectionEnd); }
function kbReplaceSel(text) { kbInsert(text); }
function kbWrap(a, z) { const t = kbSelText(); kbInsert(a + t + z); if (!t && KB.target && !KB.target.isContentEditable) { const p = KB.target.selectionStart - z.length; KB.target.setSelectionRange(p, p); } }
function kbCase(mode) {
  const t = kbSelText(); if (!t) return toast('Selecciona el texto', 'err');
  const out = mode === 'up' ? t.toLocaleUpperCase('es') : mode === 'low' ? t.toLocaleLowerCase('es') : mode === 'title' ? t.toLocaleLowerCase('es').replace(/(^|[\s«“"¿¡(—-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('es')) : t.charAt(0).toLocaleUpperCase('es') + t.slice(1).toLocaleLowerCase('es');
  kbInsert(out); kbSelectBack(out.length);
}
function kbSelectBack(n) { const el = KB.target; if (!el) return; if (el.isContentEditable) { const s = getSelection(); for (let i = 0; i < n; i++) s.modify('extend', 'backward', 'character'); } else { const z = el.selectionEnd; el.setSelectionRange(z - n, z); } }

/* ---------- la barra fija ---------- */
function kbBarHTML() {
  const L = KB.upper ? KB_LETTERS.map(x => x.toLocaleUpperCase('es')) : KB_LETTERS;
  return `<div class="kbgroup">${L.map(x => `<button class="kbk" data-a="kbIns" data-t="${x}" title="${x}">${x}</button>`).join('')}<button class="kbk kbsm ${KB.upper ? 'on' : ''}" data-a="kbUpper" title="Mayúsculas">⇧</button></div>
    <span class="kbsep"></span><div class="kbgroup">${KB_SIGNS.map(([x, t]) => `<button class="kbk" data-a="kbIns" data-t="${esc(x)}" title="${esc(t)}">${x}</button>`).join('')}</div>
    <span class="kbsep"></span><div class="kbgroup"><button class="kbk kbw" data-a="kbWrapQ" title="Poner entre comillas «…» lo seleccionado">«Aa»</button><button class="kbk kbw" data-a="kbWrapPre" title="Poner entre ¿…? lo seleccionado">¿Aa?</button><button class="kbk kbw" data-a="kbCaseCycle" title="Cambiar MAYÚSCULAS / minúsculas / Tipo Título">Aa</button><button class="kbk kbw" data-a="kbDialog" title="Raya de diálogo al inicio">— Diálogo</button></div>
    <span class="kbsep"></span><button class="kbk kbw" data-a="kbMore" title="Más símbolos">Ω Más</button><button class="kbk kbw" data-a="kbHelp" title="Atajos para escribir más rápido">?</button>
    <span class="grow"></span><button class="kbk kbsm" data-a="kbHide" title="Ocultar la barra">✕</button>`;
}
function kbRender() {
  let bar = $('#kbar');
  const show = kbMode() === 'always' || (kbMode() === 'auto' && (Route.view === 'cap' || (isEditable(document.activeElement) && !document.activeElement.closest('.modal-bg,#kbar,.kbpop'))));
  if (!show) { bar?.classList.remove('on'); document.body.classList.remove('kbar-on'); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'kbar'; document.body.appendChild(bar); }
  bar.innerHTML = kbBarHTML(); bar.classList.add('on'); document.body.classList.add('kbar-on');
}
const kbRenderSoon = debounce(kbRender, 60);
ACT.kbIns = el => kbInsert(el.dataset.t);
ACT.kbUpper = () => { KB.upper = !KB.upper; kbRender(); };
ACT.kbWrapQ = () => kbWrap('«', '»');
ACT.kbWrapPre = () => kbWrap('¿', '?');
ACT.kbCaseCycle = () => { const t = kbSelText(); if (!t) return toast('Selecciona el texto', 'err'); const mode = t === t.toLocaleUpperCase('es') ? 'low' : t === t.toLocaleLowerCase('es') ? 'title' : 'up'; kbCase(mode); };
ACT.kbDialog = () => kbInsert('—');
ACT.kbHide = () => { S.settings.kbar = 'off'; saveSettings(); kbRender(); toast('Barra oculta. La vuelves a poner con ⌨️ en el editor o en Configuración.'); };
ACT.kbToggle = () => { S.settings.kbar = kbMode() === 'off' ? 'auto' : 'off'; saveSettings(); kbRender(); };
ACT.kbMore = el => kbSymbolsPop(el);
ACT.kbHelp = () => modal(`<h2>⌨️ Escribir acentos y símbolos</h2>
  <div class="col small" style="gap:10px">
    <div><b>1. Mantén presionada la letra</b> (a, e, i, o, u, n, ?, !, comillas, guion o punto) y salen sus variantes, como en el celular. Elige con el <b>número</b> o con clic.</div>
    <div><b>2. Ctrl + '</b> (comilla) y luego la letra: <span class="kbd">Ctrl+'</span> <span class="kbd">a</span> → á · <span class="kbd">n</span> → ñ · <span class="kbd">?</span> → ¿ · <span class="kbd">!</span> → ¡ · <span class="kbd">:</span> → ü</div>
    <div><b>3. La barra de abajo</b>: un clic y se escribe donde tienes el cursor.</div>
    <div><b>4. Selecciona una palabra</b> y sale un menú: sus versiones con acento, mayúsculas, comillas y formato.</div>
    <div class="tiny dim">En Windows también existen los códigos Alt (Alt+160 = á, Alt+130 = é, Alt+161 = í, Alt+162 = ó, Alt+163 = ú, Alt+164 = ñ, Alt+168 = ¿, Alt+173 = ¡), pero aquí no los necesitas.</div>
  </div><div class="acts"><button class="pri" data-x="ok">Entendido</button></div>`).querySelector('[data-x=ok]').onclick = e => e.target.closest('.modal-bg').remove();

/* ---------- ventanita de símbolos ---------- */
function kbClosePop() { KB.pop?.remove(); KB.pop = null; }
function kbPlace(pop, rect, above = true) {
  document.body.appendChild(pop); const w = pop.offsetWidth, h = pop.offsetHeight;
  let x = Math.min(innerWidth - w - 8, Math.max(8, rect.left + rect.width / 2 - w / 2));
  let y = above ? rect.top - h - 8 : rect.bottom + 8; if (y < 8) y = rect.bottom + 8; if (y + h > innerHeight - 8) y = Math.max(8, rect.top - h - 8);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
function kbSymbolsPop(anchor, { replaceSel = false } = {}) {
  kbClosePop(); const pop = document.createElement('div'); pop.className = 'kbpop kbsyms';
  pop.innerHTML = Object.entries(KB_SYMBOLS).map(([g, list]) => `<div class="tiny dim" style="margin:6px 2px 3px">${g}</div><div class="kbgrid">${list.map(x => `<button class="kbk" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>`).join('');
  pop.onmousedown = e => e.preventDefault();
  pop.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; const sel = kbSelText(); if (sel && sel.length > 2 && !replaceSel && KB.target) { if (KB.target.isContentEditable) getSelection().collapseToEnd(); else KB.target.setSelectionRange(KB.target.selectionEnd, KB.target.selectionEnd); } kbInsert(b.dataset.t); };
  KB.pop = pop; kbPlace(pop, anchor.getBoundingClientRect(), true);
}

/* ---------- mantener presionada una tecla → variantes ---------- */
function kbVariantsPop(key) {
  kbClosePop(); const vs = [...KB_VARIANTS[key]]; const el = KB.target;
  const pop = document.createElement('div'); pop.className = 'kbpop kbvars';
  pop.innerHTML = vs.map((v, i) => `<button class="kbk" data-t="${esc(v)}"><span>${esc(v)}</span><small>${i + 1}</small></button>`).join('');
  pop.onmousedown = e => e.preventDefault();
  pop.onclick = e => { const b = e.target.closest('[data-t]'); if (b) kbPickVariant(b.dataset.t); };
  KB.pop = pop; KB.hold = { key, vs };
  kbPlace(pop, kbCaretRect(el), true);
}
function kbPickVariant(v) { if (!KB.hold) return; kbInsert(v, { replace: 1 }); KB.hold = null; kbClosePop(); }
function kbCaretRect(el) {
  if (el.isContentEditable) { const s = getSelection(); if (s.rangeCount) { const r = s.getRangeAt(0).cloneRange(); r.collapse(false); const rs = r.getClientRects(); if (rs.length) return rs[rs.length - 1]; } }
  else if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') { // espejo para saber dónde está el cursor
    const cs = getComputedStyle(el); const m = document.createElement('div'); const r0 = el.getBoundingClientRect();
    for (const p of ['font', 'letterSpacing', 'padding', 'border', 'lineHeight', 'whiteSpace', 'wordWrap', 'boxSizing', 'textIndent']) m.style[p] = cs[p];
    Object.assign(m.style, { position: 'fixed', visibility: 'hidden', left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', whiteSpace: el.tagName === 'INPUT' ? 'pre' : 'pre-wrap', overflow: 'hidden' });
    m.textContent = el.value.slice(0, el.selectionEnd); const sp = document.createElement('span'); sp.textContent = '​'; m.appendChild(sp); document.body.appendChild(m);
    const r = sp.getBoundingClientRect(); m.remove(); const top = r.top - el.scrollTop, left = el.tagName === 'INPUT' ? Math.min(r.left - el.scrollLeft, r0.right - 10) : r.left;
    return { left, top, bottom: top + r.height, width: 1, height: r.height };
  }
  return el.getBoundingClientRect();
}
document.addEventListener('keydown', e => {
  const el = e.target; if (!isEditable(el) || el.closest('.kbpop')) return; KB.target = el;
  // eligiendo variante con número
  if (KB.hold && KB.pop) { const n = parseInt(e.key, 10); if (n >= 1 && n <= KB.hold.vs.length) { e.preventDefault(); return kbPickVariant(KB.hold.vs[n - 1]); } if (e.key === 'Escape') { e.preventDefault(); KB.hold = null; return kbClosePop(); } if (e.key === KB.hold.key && e.repeat) { e.preventDefault(); return; } if (!['Shift'].includes(e.key)) { KB.hold = null; kbClosePop(); } }
  // Ctrl + ' y luego la letra
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "'" || e.code === 'Quote' || e.key === '´')) { e.preventDefault(); KB.dead = true; toast("Ahora escribe la vocal (o n, ?, !, :)"); return; }
  if (KB.dead && !['Shift', 'Control', 'Meta'].includes(e.key)) { KB.dead = false; if (KB_DEAD[e.key]) { e.preventDefault(); return kbInsert(KB_DEAD[e.key]); } }
  // mantener presionada
  if (e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && KB_VARIANTS[e.key]) { e.preventDefault(); if (!KB.pop) kbVariantsPop(e.key); }
}, true);

/* ---------- menú flotante al seleccionar ---------- */
function kbAccentVariants(word) {
  const w = word.normalize('NFC'); const out = new Set(); const plain = w.normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (plain !== w) out.add(plain);
  const acc = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' };
  if (/cion$/i.test(plain)) out.add(plain.replace(/cion$/, 'ción').replace(/CION$/, 'CIÓN'));
  if (/sion$/i.test(plain)) out.add(plain.replace(/sion$/, 'sión').replace(/SION$/, 'SIÓN'));
  const vow = [...plain].map((ch, i) => acc[ch] ? i : -1).filter(i => i >= 0).reverse();
  for (const i of vow) out.add(plain.slice(0, i) + acc[plain[i]] + plain.slice(i + 1));
  [...plain].forEach((ch, i) => { if (ch === 'n' || ch === 'N') out.add(plain.slice(0, i) + (ch === 'n' ? 'ñ' : 'Ñ') + plain.slice(i + 1)); if (ch === 'u' && /[gG]u[eéiíEÉIÍ]/.test(plain.slice(i - 1, i + 2))) out.add(plain.slice(0, i) + 'ü' + plain.slice(i + 1)); });
  out.delete(w); return [...out].slice(0, 8);
}
function kbSelPop() {
  if (kbMode() === 'off' || !S.settings || KB.hold) return;
  const el = KB.target; if (!isEditable(el) || el.closest('.modal-bg')) return kbCloseSel();
  const t = kbSelText(); if (!t || !t.trim() || t.length > 4000) return kbCloseSel();
  let rect;
  if (el.isContentEditable) { const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return kbCloseSel(); rect = s.getRangeAt(0).getBoundingClientRect(); }
  else { const r0 = el.getBoundingClientRect(); const m = KB.lastMouse; rect = m && m.y > r0.top && m.y < r0.bottom ? { left: m.x - 1, top: m.y - 10, bottom: m.y + 10, width: 2 } : { left: r0.left + 20, top: r0.top, bottom: r0.top + 20, width: 2 }; }
  const word = /^[\p{L}]{2,30}$/u.test(t.trim()) ? t.trim() : '';
  const vars = word ? kbAccentVariants(word) : [];
  const ed = inEditor(el);
  const pop = $('#kbsel') || Object.assign(document.createElement('div'), { id: 'kbsel', className: 'kbpop kbsel' });
  pop.innerHTML = `${vars.length ? `<div class="kbrow"><span class="tiny dim">Acentos:</span>${vars.map(v => `<button class="kbk kbw" data-sx="rep" data-t="${esc(v)}" title="Cambiar por “${esc(v)}”">${esc(v)}</button>`).join('')}</div>` : ''}
    <div class="kbrow">${ed ? `<button class="kbk" data-sx="fmt" data-v="bold" title="Negrita"><b>N</b></button><button class="kbk" data-sx="fmt" data-v="italic" title="Cursiva"><i>C</i></button><button class="kbk" data-sx="fmt" data-v="underline" title="Subrayado"><u>S</u></button><button class="kbk" data-sx="mark" title="Resaltar (nota para ti)">🖍</button><span class="kbsep"></span>` : ''}
      <button class="kbk kbw" data-sx="case" data-v="up" title="MAYÚSCULAS">AA</button><button class="kbk kbw" data-sx="case" data-v="low" title="minúsculas">aa</button><button class="kbk kbw" data-sx="case" data-v="title" title="Tipo Título">Aa</button><span class="kbsep"></span>
      <button class="kbk" data-sx="wrap" data-v="«|»" title="Comillas latinas">«»</button><button class="kbk" data-sx="wrap" data-v="“|”" title="Comillas inglesas">“”</button><button class="kbk" data-sx="wrap" data-v="¿|?" title="Pregunta">¿?</button><button class="kbk" data-sx="wrap" data-v="¡|!" title="Exclamación">¡!</button><button class="kbk" data-sx="wrap" data-v="(|)" title="Paréntesis">( )</button><button class="kbk" data-sx="wrap" data-v="—|—" title="Entre rayas">—…—</button>
      <span class="kbsep"></span><button class="kbk kbw" data-sx="syms" title="Más símbolos">Ω</button>${ed ? `<button class="kbk kbw" data-sx="ai" title="Pedirle a Claude algo con esto">🤖</button>` : ''}</div>`;
  pop.onmousedown = e => e.preventDefault();
  pop.onclick = e => {
    const b = e.target.closest('[data-sx]'); if (!b) return; const k = b.dataset.sx;
    if (k === 'rep') { kbInsert(b.dataset.t); kbSelectBack(b.dataset.t.length); return setTimeout(kbSelPop, 0); }
    if (k === 'fmt') { document.execCommand(b.dataset.v, false, null); if (typeof ED !== 'undefined') { ED.dirty = true; edSaveSoon(); } return; }
    if (k === 'mark') return ACT.fmtMark();
    if (k === 'case') { kbCase(b.dataset.v); return setTimeout(kbSelPop, 0); }
    if (k === 'wrap') { const [a, z] = b.dataset.v.split('|'); kbCloseSel(); return kbWrap(a, z); }
    if (k === 'syms') return kbSymbolsPop(b, { replaceSel: (kbSelText() || '').length <= 2 });
    if (k === 'ai') { kbCloseSel(); edRemember(); return ACT.edAI(); }
  };
  if (!pop.isConnected) document.body.appendChild(pop);
  kbPlace(pop, rect, true);
}
function kbCloseSel() { $('#kbsel')?.remove(); }
const kbSelSoon = debounce(kbSelPop, 180);
document.addEventListener('selectionchange', () => {
  const a = document.activeElement; if (isEditable(a)) KB.target = a;
  if (a?.closest?.('.kbpop')) return;
  const t = kbSelText(); if (!t) { kbCloseSel(); if (!KB.hold) { /* deja abiertos símbolos */ } } else kbSelSoon();
});
document.addEventListener('mouseup', e => { KB.lastMouse = { x: e.clientX, y: e.clientY }; if (isEditable(e.target)) { KB.target = e.target.closest('[contenteditable=true]') || e.target; kbSelSoon(); } });
document.addEventListener('mousedown', e => { if (e.target.closest('#kbar,.kbpop')) { if (!e.target.closest('input,select,textarea')) e.preventDefault(); return; } kbClosePop(); });
document.addEventListener('focusin', e => { const el = e.target; if (isEditable(el) && !el.closest('#kbar,.kbpop')) { KB.target = el.closest('[contenteditable=true]') || el; } kbRenderSoon(); });
document.addEventListener('focusout', () => setTimeout(() => { if (!isEditable(document.activeElement)) kbCloseSel(); kbRenderSoon(); }, 150));
document.addEventListener('scroll', () => { kbCloseSel(); kbClosePop(); }, true);
window.addEventListener('resize', () => { kbCloseSel(); kbClosePop(); });
