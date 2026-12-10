/* =====================================================================
   EDITOR DE CAPÍTULOS — hoja limpia, formato de libro, notas al pie,
   imágenes, versiones, buscar y reemplazar, dictado y Claude sobre la selección
   ===================================================================== */
let ED = { b: null, c: null, range: null, lastWords: 0, snapAt: 0, dirty: false };
const edEl = () => $('#ed');
VIEWS.cap = () => {
  const b = cur(); const c = chapterById(b, Route.a); if (!c) { setTimeout(() => go(blink(b, 'estructura')), 0); return ''; }
  const order = readingOrder(b); const i = order.indexOf(c); const prev = order[i - 1], next = order[i + 1];
  const es = S.settings.editor || {}; const n = chapterNumber(b, c);
  const tb = (a, t, label, extra = '') => `<button class="tbb" data-a="${a}" ${extra} title="${esc(label)}">${t}</button>`;
  return `<div class="edtop">
      <div class="row nw" style="gap:6px"><button class="sm" data-a="go" data-to="${blink(b, 'estructura')}">← Estructura</button>
        <button class="sm icon" data-a="go" data-to="${prev ? blink(b, 'cap', prev.id) : ''}" ${prev ? '' : 'disabled'} title="${esc(prev ? chapterLabel(b, prev) : '')}">‹</button>
        <button class="sm icon" data-a="go" data-to="${next ? blink(b, 'cap', next.id) : ''}" ${next ? '' : 'disabled'} title="${esc(next ? chapterLabel(b, next) : '')}">›</button>
        <span class="chip">${c.kind === 'front' ? 'Preliminar' : c.kind === 'back' ? 'Final' : 'Capítulo ' + n}</span>
        <select class="sm" ${bindAttr(c, 'status')} data-onchange="saveSoonR" style="width:auto;min-height:34px;padding:4px 8px">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${c.status === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select></div>
      <div class="row nw" style="gap:6px"><span class="small muted" id="edCount"></span>
        <button class="sm" data-a="kbToggle" title="Barra de acentos y símbolos">⌨️</button><button class="sm" data-a="edListen" title="Escuchar este capítulo">🎧</button><button class="sm" data-a="edFind" title="Buscar y reemplazar">🔎</button><button class="sm" data-a="edVersions" title="Versiones guardadas">🕘</button><button class="sm" data-a="edFocus" title="Modo enfoque">🎯</button><button class="sm" data-a="edSide" title="Panel lateral">◧</button></div>
    </div>
    <div class="edwrap">
      <div class="edmain">
        <div class="toolbar">
          ${tb('fmtBlock', '¶', 'Párrafo', 'data-v="p"')}${tb('fmtBlock', 'T1', 'Subtítulo', 'data-v="h2"')}${tb('fmtBlock', 'T2', 'Subtítulo menor', 'data-v="h3"')}<span class="tsep"></span>
          ${tb('fmt', '<b>N</b>', 'Negrita (Ctrl+B)', 'data-v="bold"')}${tb('fmt', '<i>C</i>', 'Cursiva (Ctrl+I)', 'data-v="italic"')}${tb('fmt', '<u>S</u>', 'Subrayado', 'data-v="underline"')}${tb('fmtMark', '🖍', 'Resaltar (nota para ti, no se exporta)')}<span class="tsep"></span>
          ${tb('fmtBlock', '❝', 'Cita', 'data-v="blockquote"')}${tb('fmt', '•', 'Lista', 'data-v="insertUnorderedList"')}${tb('fmt', '1.', 'Lista numerada', 'data-v="insertOrderedList"')}${tb('edCenter', '≡', 'Centrar párrafo')}${tb('edSep', '✦', 'Separador de escena')}<span class="tsep"></span>
          ${tb('edFootnote', '¹', 'Nota al pie')}${tb('edImage', '🖼', 'Imagen')}${tb('edLink', '🔗', 'Enlace')}${tb('edTable', '▦', 'Tabla')}${tb('fmt', '⌫', 'Quitar formato', 'data-v="removeFormat"')}<span class="tsep"></span>
          ${tb('fmt', '↶', 'Deshacer', 'data-v="undo"')}${tb('fmt', '↷', 'Rehacer', 'data-v="redo"')}${tb('edDictate', '🎙️', 'Dictar con tu voz')}
          <span class="grow"></span><button class="sm" data-a="cbFocus" title="Escribe los cambios que quieres y Claude trabaja sobre tu texto">✏️ Cambios</button><button class="sm pri" data-a="edAI">🤖 Claude</button>
        </div>
        <div class="paper ${esc(es.paper || 'oscuro')}" id="paper">
          <input class="edtitle" ${bindAttr(c, 'title')} data-onchange="edTitleCh" value="${esc(c.title)}" placeholder="Título del capítulo">
          <input class="edsub" ${bindAttr(c, 'subtitle')} value="${esc(c.subtitle || '')}" placeholder="Subtítulo o epígrafe (opcional)">
          <div id="ed" class="page" contenteditable="true" spellcheck="true" lang="${esc(b.meta?.language || 'es')}" style="font-family:'${esc(es.font || 'Literata')}',Georgia,serif;font-size:${es.size || 19}px;max-width:${es.width || 720}px" data-ph="Empieza a escribir… o pide a Claude un borrador con el botón 🤖 de arriba.">${c.html || ''}</div>
          ${cambiosHTML(c)}
        </div>
      </div>
      <aside class="edside" id="edSide">
        <div class="tabs" style="margin-bottom:10px"><button class="tab sm on" data-a="edTab" data-t="cerebro">🧠 Cerebro</button><button class="tab sm" data-a="edTab" data-t="notas">📝 Notas</button><button class="tab sm" data-a="edTab" data-t="mat">🗃️ Materiales</button><button class="tab sm" data-a="edTab" data-t="fichas">🧩 Fichas</button></div>
        <div id="edTabBody"></div>
      </aside>
    </div>`;
};
AFTER.cap = () => {
  const b = cur(); const c = chapterById(b, Route.a); if (!c) return;
  ED = { b, c, range: null, lastWords: c.words || wordsOfHtml(c.html), snapAt: Date.now(), dirty: false, startHtml: c.html };
  cambiosAfter(); const ed = edEl(); try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { } if (!ed.innerHTML.trim()) ed.innerHTML = '<p><br></p>'; hydrateFiles(ed); edCount(); edTab(S.settings.edTab || 'cerebro');
  if (S.settings.editor?.side === false) $('.edwrap')?.classList.add('noside');
  ed.addEventListener('input', () => { ED.dirty = true; edSaveSoon(); edCountSoon(); });
  ed.addEventListener('keyup', edRemember); ed.addEventListener('mouseup', edRemember);
  ed.addEventListener('paste', edPaste);
  ed.addEventListener('drop', edDrop);
  ed.addEventListener('click', e => { const fn = e.target.closest('sup.fn'); if (fn) edEditFootnote(fn); });
  ed.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); edSaveNow(); saveVersion(b, c, 'guardado manual'); toast('Guardado ✔'); }
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, ' '); }
  });
  if (!c.html && !c.synopsis && c.kind === 'chapter') setTimeout(() => ed.focus(), 60);
};
LEAVE.push(r => { if (ED.c && ED.dirty) { edSaveNow(); if (Math.abs((ED.c.words || 0) - wordsOfHtml(ED.startHtml || '')) > 40) saveVersion(ED.b, { ...ED.c, html: ED.startHtml }, 'al salir (versión anterior)'); } if (r.view !== 'cap') { document.body.classList.remove('focus'); ED.c = null; } });
window.addEventListener('beforeunload', () => { if (ED.c && ED.dirty) edSaveNow(); });
function edRemember() { const s = getSelection(); if (s.rangeCount && edEl()?.contains(s.anchorNode)) ED.range = s.getRangeAt(0).cloneRange(); }
function edRestore() { const ed = edEl(); if (!ed) return; ed.focus(); if (ED.range) { const s = getSelection(); s.removeAllRanges(); s.addRange(ED.range); } }
function edSaveNow() {
  const ed = edEl(); const { b, c } = ED; if (!ed || !c) return;
  { const t = document.createElement('div'); t.innerHTML = ed.innerHTML.replace(/<span[^>]*class="?dictando"?[^>]*>.*?<\/span>/g, ''); c.html = blockify(t).innerHTML; }
  const w = countWords(ed.innerText); const d = w - (ED.lastWords || 0);
  if (d > 0 && d < 5000) { b.stats ||= { daily: {} }; b.stats.daily ||= {}; b.stats.daily[today()] = (b.stats.daily[today()] || 0) + d; } if (typeof edCount === "function") setTimeout(edCount, 0);
  ED.lastWords = w; c.words = w; c.updatedAt = Date.now(); ED.dirty = false;
  if (b.sample) b.sampleTouched = true;
  touch(b);
  if (Date.now() - ED.snapAt > 10 * 60 * 1000) { ED.snapAt = Date.now(); saveVersion(b, c, 'automática'); }
}
const edSaveSoon = debounce(edSaveNow, 900);
function edCount() {
  const ed = edEl(); const el = $('#edCount'); if (!ed || !el) return; const c = ED.c;
  const w = countWords(ed.innerText); const g = c.goal || 0; const day = ED.b.stats?.daily?.[today()] || 0;
  el.innerHTML = `${fmtN(w)} pal.${g ? ` / ${fmtN(g)}` : ''} · ${readMin(w)} min${day ? ` · <span style="color:var(--ok)">+${fmtN(day)} hoy</span>` : ''}`;
}
const edCountSoon = debounce(edCount, 400);
ACT.saveSoonR = () => saveSoon(cur());
ACT.edTitleCh = () => { renderSide(); };
/* ---------- formato ---------- */
ACT.fmt = el => { edRestore(); document.execCommand(el.dataset.v, false, null); ED.dirty = true; edSaveSoon(); };
ACT.fmtBlock = el => { edRestore(); document.execCommand('formatBlock', false, el.dataset.v === 'p' ? 'P' : el.dataset.v.toUpperCase()); ED.dirty = true; edSaveSoon(); };
ACT.fmtMark = () => { edRestore(); const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return toast('Selecciona el texto que quieres resaltar'); const r = s.getRangeAt(0); const inMark = s.anchorNode.parentElement?.closest('mark'); if (inMark) { inMark.replaceWith(...inMark.childNodes); } else { const m = document.createElement('mark'); try { r.surroundContents(m); } catch (e) { m.appendChild(r.extractContents()); r.insertNode(m); } } ED.dirty = true; edSaveSoon(); };
ACT.edCenter = () => { edRestore(); const s = getSelection(); let n = s.anchorNode; while (n && n !== edEl() && !(n.nodeType === 1 && /^(P|H2|H3|BLOCKQUOTE)$/.test(n.tagName))) n = n.parentNode; if (n && n !== edEl()) { n.classList.toggle('centro'); if (!n.classList.length) n.removeAttribute('class'); ED.dirty = true; edSaveSoon(); } };
ACT.edSep = () => { edRestore(); document.execCommand('insertHTML', false, '<p class="centro sep">✦ ✦ ✦</p><p><br></p>'); ED.dirty = true; edSaveSoon(); };
ACT.edLink = async () => { const r = ED.range; const u = await promptBox('Enlace', 'https://', { label: 'Selecciona primero el texto que será el enlace.' }); if (!u) return; ED.range = r; edRestore(); document.execCommand('createLink', false, u); ED.dirty = true; edSaveSoon(); };
ACT.edTable = async () => { const r = ED.range; const v = await promptBox('Tabla', '3x3', { label: 'Columnas x filas (ej. 3x4)' }); if (!v) return; const [cols, rows] = v.toLowerCase().split('x').map(x => Math.min(12, Math.max(1, parseInt(x) || 2))); ED.range = r; edRestore(); document.execCommand('insertHTML', false, `<table><thead><tr>${'<th>Título</th>'.repeat(cols)}</tr></thead><tbody>${`<tr>${'<td>&nbsp;</td>'.repeat(cols)}</tr>`.repeat(rows - 1)}</tbody></table><p><br></p>`); ED.dirty = true; edSaveSoon(); };
ACT.edFootnote = async () => { const r = ED.range; const t = await promptBox('Nota al pie', '', { label: 'Aparece numerada al pie de página en el PDF, y al final del capítulo en EPUB y Word.', multiline: true, ok: 'Insertar nota' }); if (!t) return; ED.range = r; edRestore(); if (ED.range) { ED.range.collapse(false); } document.execCommand('insertHTML', false, `<sup class="fn" data-fn="${esc(t.trim())}" contenteditable="false">*</sup>&#8203;`); ED.dirty = true; edSaveSoon(); };
async function edEditFootnote(fn) { const t = await promptBox('Editar nota al pie', fn.dataset.fn, { multiline: true, ok: 'Guardar' }); if (t == null) return; if (!t.trim()) fn.remove(); else fn.dataset.fn = t.trim(); ED.dirty = true; edSaveNow(); }
ACT.edImage = async () => {
  const b = ED.b; const r = ED.range; const imgs = Object.values(b.files || {}).filter(f => /^image\//.test(f.type) && f.role !== 'cover');
  const bg = modal(`<h2>🖼 Insertar imagen</h2><div class="row"><button class="pri" data-x="up">⬆️ Subir imagen</button><span class="tiny dim">o elige una de tus materiales:</span></div>
    <div class="imgpick">${imgs.map(f => `<div class="ip" data-id="${f.id}" data-fid="${f.id}" title="${esc(f.name)}"></div>`).join('') || '<span class="tiny dim">Aún no hay imágenes en tus materiales.</span>'}</div>
    <label class="f">Pie de foto (opcional)<input id="ipCap" placeholder="Figura 1. …"></label><div class="acts"><button data-x="no">Cancelar</button></div>`, { wide: true });
  hydrateFiles(bg, b);
  const ins = id => { const cap = bg.querySelector('#ipCap').value.trim(); bg.remove(); ED.range = r; edRestore(); document.execCommand('insertHTML', false, `<figure><img data-fid="${id}" alt="${esc(cap)}">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure><p><br></p>`); hydrateFiles(edEl(), b); ED.dirty = true; edSaveNow(); };
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=up]').onclick = async () => { const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (!f) return; ins(await addFile(b, f, { role: 'figura' })); };
  $$('.ip', bg).forEach(x => x.onclick = () => ins(x.dataset.id));
};
async function edPaste(e) {
  const cd = e.clipboardData; if (!cd) return;
  const img = [...cd.items].find(i => i.kind === 'file' && /^image\//.test(i.type));
  if (img) { e.preventDefault(); const f = img.getAsFile(); const id = await addFile(ED.b, f, { role: 'figura', name: 'captura.png' }); edRestore(); document.execCommand('insertHTML', false, `<figure><img data-fid="${id}"></figure><p><br></p>`); hydrateFiles(edEl(), ED.b); ED.dirty = true; edSaveNow(); return; }
  const html = cd.getData('text/html'); const text = cd.getData('text/plain');
  e.preventDefault();
  const clean = html ? cleanHtml(html) : (text.includes('\n') ? textToHtml(text) : esc(text));
  document.execCommand('insertHTML', false, clean || esc(text)); ED.dirty = true; edSaveSoon();
}
async function edDrop(e) {
  const fs = [...(e.dataTransfer?.files || [])].filter(f => /^image\//.test(f.type)); if (!fs.length) return;
  e.preventDefault(); for (const f of fs) { const id = await addFile(ED.b, f, { role: 'figura' }); document.execCommand('insertHTML', false, `<figure><img data-fid="${id}"></figure><p><br></p>`); }
  hydrateFiles(edEl(), ED.b); ED.dirty = true; edSaveNow();
}
/* ---------- dictado por voz ---------- */
let DICT = null;
ACT.edDictate = el => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Tu navegador no tiene dictado. Usa Chrome o Edge (o el dictado del teclado de tu celular).', 'err');
  if (DICT) { DICT.stop(); return; }
  edRestore(); const r = new SR(); r.lang = ED.b.meta?.language === 'en' ? 'en-US' : 'es-MX'; r.interimResults = true; r.continuous = true; DICT = r;
  el.classList.add('rec'); toast('🎙️ Dictando… di “punto”, “coma”, “nuevo párrafo”. Toca 🎙️ para terminar.');
  const fix = t => t.replace(/\s*\bnuevo párrafo\b\s*/gi, '\n\n').replace(/\s*\bpunto y aparte\b\s*/gi, '.\n\n').replace(/\s*\bpunto y coma\b/gi, ';').replace(/\s*\bpunto\b/gi, '.').replace(/\s*\bcoma\b/gi, ',').replace(/\s*\bdos puntos\b/gi, ':').replace(/\s*\bsigno de interrogación\b/gi, '?').replace(/\s*\babre comillas\s*/gi, ' «').replace(/\s*\bcierra comillas\b/gi, '»');
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { let t = fix(e.results[i][0].transcript.trim()); t = t.charAt(0).toUpperCase() + t.slice(1); const parts = t.split('\n\n'); parts.forEach((p, j) => { if (j) document.execCommand('insertParagraph'); if (p) document.execCommand('insertText', false, (j ? '' : ' ') + p.trim()); }); ED.dirty = true; edSaveSoon(); edCountSoon(); } };
  r.onerror = e => { if (e.error === 'not-allowed') toast('Permite el micrófono para dictar.', 'err'); };
  r.onend = () => { DICT = null; el.classList.remove('rec'); };
  r.start();
};
/* ---------- vista ---------- */
ACT.edFocus = () => { document.body.classList.toggle('focus'); if (document.body.classList.contains('focus')) toast('Modo enfoque: toca 🎯 otra vez para salir'); };
ACT.edSide = () => { const w = $('.edwrap'); w.classList.toggle('noside'); S.settings.editor = { ...(S.settings.editor || {}), side: !w.classList.contains('noside') }; saveSettings(); };
ACT.edListen = () => { edSaveNow(); go(blink(ED.b, 'lector', ED.c.id)); };
ACT.edTab = el => { S.settings.edTab = el.dataset.t; saveSettings(); edTab(el.dataset.t); };
function edTab(t) {
  const b = ED.b, c = ED.c; const box = $('#edTabBody'); if (!box) return;
  $$('.edside .tab').forEach(x => x.classList.toggle('on', x.dataset.t === t));
  if (t === 'cerebro') return edBrainTab(box, b, c);
  if (t === 'notas') box.innerHTML = `<label class="f">Sinopsis del capítulo<textarea ${bindAttr(c, 'synopsis')} placeholder="De qué trata este capítulo en 2-4 líneas. Claude la usa para escribir y revisar.">${esc(c.synopsis || '')}</textarea></label>
    <label class="f">Notas para ti (no se exportan)<textarea ${bindAttr(c, 'notes')} style="min-height:200px" placeholder="Ideas, pendientes, datos por verificar…">${esc(c.notes || '')}</textarea></label>
    <label class="f">Meta de palabras<input type="number" min="0" step="100" ${bindAttr(c, 'goal', { num: true })} value="${c.goal || ''}"></label>
    <button class="sm" data-a="edSynAI">🤖 Escribir la sinopsis con Claude</button>`;
  if (t === 'mat') {
    const mats = (b.materials || []);
    box.innerHTML = `<input id="edMatQ" placeholder="Buscar en tus materiales…"><div id="edMatRes" class="col" style="gap:8px;margin-top:10px"></div>`;
    const show = async q => { const out = []; const nq = norm(q); for (const m of mats) { const tx = await getMatText(b, m); if (!nq) { if (out.length < 30) out.push({ m, s: m.excerpt || '' }); continue; } const nt = norm(tx); const i = nt.indexOf(nq); if (i >= 0 || norm(m.name).includes(nq)) out.push({ m, s: i >= 0 ? tx.slice(Math.max(0, i - 120), i + 260) : m.excerpt }); }
      $('#edMatRes').innerHTML = out.map(({ m, s }) => `<div class="res small"><b>${matIcon(m)} ${esc(m.name)}</b><div class="tiny muted" style="margin:4px 0">${esc((s || '').slice(0, 380))}</div><div class="row" style="gap:6px"><button class="sm" data-a="edQuote" data-t="${esc((s || '').slice(0, 1500))}" data-n="${esc(m.name)}">❝ Insertar como cita</button><button class="sm" data-a="go" data-to="${blink(b, 'materiales', m.id)}">Abrir</button></div></div>`).join('') || '<div class="tiny dim">Sin coincidencias.</div>'; };
    $('#edMatQ').oninput = debounce(e => show(e.target.value), 300); show('');
  }
  if (t === 'fichas') box.innerHTML = (b.entities || []).length ? (b.entities || []).map(e => `<div class="res small"><b>${ENT_ICON[e.type] || '🧩'} ${esc(e.name)}</b><div class="tiny muted">${esc((e.description || '').slice(0, 300))}</div></div>`).join('') : `<div class="tiny dim">Aún no tienes fichas. Créalas en <a data-a="go" data-to="${blink(b, 'fichas')}" style="cursor:pointer">Fichas y glosario</a>.</div>`;
}
ACT.edQuote = el => { edRestore(); document.execCommand('insertHTML', false, `<blockquote>${esc(el.dataset.t.trim())}</blockquote><p><br></p>`); ED.dirty = true; edSaveNow(); toast('Cita insertada. Agrega la referencia en 📑 Referencias.'); };
ACT.edSynAI = el => busy(el, async () => { edSaveNow(); const { b, c } = ED; const { text } = await ai(`${await bookContext(b, { materials: 0, chapters: 0 })}\n\nCAPÍTULO "${c.title}":\n${htmlToText(c.html).slice(0, 40000)}\n\nEscribe una sinopsis de 2 a 4 oraciones de este capítulo, en español, sin comillas ni encabezados.`, { title: 'Sinopsis del capítulo', max_tokens: 600 }); c.synopsis = text.trim(); touch(b); edTab('notas'); }, 'Claude…');

/* ---------- versiones ---------- */
async function saveVersion(b, c, label = '') {
  if (!c?.html) return; const key = b.id + ':' + c.id;
  const list = (await IDB.get('versions', key).catch(() => null)) || [];
  if (list[0]?.html === c.html) return;
  list.unshift({ at: Date.now(), html: c.html, words: c.words || wordsOfHtml(c.html), label, title: c.title });
  await IDB.put('versions', key, list.slice(0, 40)).catch(() => { });
}
ACT.edVersions = async () => {
  edSaveNow(); const { b, c } = ED; const list = (await IDB.get('versions', b.id + ':' + c.id).catch(() => null)) || [];
  const bg = modal(`<div class="row between"><h2>🕘 Versiones de “${esc(c.title)}”</h2><button class="sm pri" data-x="snap">＋ Guardar versión ahora</button></div>
    <p class="tiny dim">Se guardan solas cada 10 minutos de trabajo, antes de cada cambio de Claude y al salir del capítulo. Viven en este dispositivo (y en tu copia de seguridad).</p>
    <div class="col" style="gap:8px">${list.map((v, i) => `<div class="res"><div class="row between"><b>${fmtDateTime(v.at)}</b><span class="tiny dim">${fmtN(v.words)} pal. · ${esc(v.label || '')}</span></div><div class="tiny muted cl2">${esc(htmlToText(v.html).slice(0, 240))}</div><div class="row" style="gap:6px;margin-top:6px"><button class="sm" data-x="see" data-i="${i}">Ver</button><button class="sm" data-x="res" data-i="${i}">↩ Restaurar</button></div></div>`).join('') || '<div class="empty">Aún no hay versiones guardadas.</div>'}</div>
    <div class="acts"><button data-x="close">Cerrar</button></div>`, { wide: true });
  bg.querySelector('[data-x=close]').onclick = () => bg.close();
  bg.querySelector('[data-x=snap]').onclick = async () => { const l = await promptBox('Nombre de esta versión', 'Antes de revisar'); if (l == null) return; await saveVersion(b, c, l); bg.close(); ACT.edVersions(); };
  $$('[data-x=see]', bg).forEach(x => x.onclick = () => { const v = list[+x.dataset.i]; modal(`<h2>${fmtDateTime(v.at)}</h2><div class="page preview">${v.html}</div><div class="acts"><button onclick="this.closest('.modal-bg').remove()">Cerrar</button></div>`, { wide: true }); });
  $$('[data-x=res]', bg).forEach(x => x.onclick = async () => { const v = list[+x.dataset.i]; if (!await confirmBox('El texto actual se guarda como versión y se reemplaza por esta.', { ok: 'Restaurar', danger: false })) return; await saveVersion(b, c, 'antes de restaurar'); c.html = v.html; c.words = v.words; touch(b); bg.close(); render(); toast('Versión restaurada', 'ok'); });
};

/* ---------- buscar y reemplazar ---------- */
ACT.edFind = () => {
  edSaveNow(); const { b, c } = ED;
  const bg = modal(`<h2>🔎 Buscar y reemplazar</h2><div class="grid2"><label class="f">Buscar<input id="frQ" autofocus></label><label class="f">Reemplazar por<input id="frR"></label></div>
    <div class="row small"><label class="row nw" style="gap:6px"><input type="checkbox" id="frCase"> Mayúsculas exactas</label><label class="row nw" style="gap:6px"><input type="checkbox" id="frWord" checked> Palabra completa</label><label class="row nw" style="gap:6px"><input type="checkbox" id="frAll"> En todo el libro</label></div>
    <div id="frN" class="small muted"></div><div class="acts"><button data-x="no">Cerrar</button><button data-x="count">Contar</button><button class="pri" data-x="rep">Reemplazar todo</button></div>`);
  const rx = () => { const q = bg.querySelector('#frQ').value; if (!q) return null; const e = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const w = bg.querySelector('#frWord').checked; return new RegExp(w ? `(?<![\\p{L}\\p{N}])${e}(?![\\p{L}\\p{N}])` : e, 'gu' + (bg.querySelector('#frCase').checked ? '' : 'i')); };
  const targets = () => bg.querySelector('#frAll').checked ? b.chapters : [c];
  const walkText = (html, fn) => { const d = document.createElement('div'); d.innerHTML = html; const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let n, k = 0; while ((n = tw.nextNode())) k += fn(n); return { html: d.innerHTML, k }; };
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=count]').onclick = () => { const r = rx(); if (!r) return; let k = 0; targets().forEach(ch => { k += walkText(ch.html, n => (n.textContent.match(r) || []).length).k; }); bg.querySelector('#frN').textContent = plural(k, 'coincidencia', 'coincidencias'); };
  bg.querySelector('[data-x=rep]').onclick = async () => { const r = rx(); if (!r) return; const rep = bg.querySelector('#frR').value; let total = 0;
    for (const ch of targets()) { const res = walkText(ch.html, n => { const m = (n.textContent.match(r) || []).length; if (m) n.textContent = n.textContent.replace(r, rep); return m; }); if (res.k) { await saveVersion(b, ch, 'antes de reemplazar'); ch.html = res.html; ch.words = wordsOfHtml(ch.html); total += res.k; } }
    touch(b); bg.close(); render(); toast(`${plural(total, 'reemplazo', 'reemplazos')} hechos ✔ (puedes volver atrás en 🕘 Versiones)`, 'ok'); };
};

/* ---------- Claude sobre la selección o el capítulo ---------- */
const ED_AI = [
  ['mejorar', '✨ Mejorar redacción', 'Mejora la redacción: más clara, fluida y precisa, sin cambiar el significado ni el estilo del autor.'],
  ['corregir', '✅ Corregir ortografía y gramática', 'Corrige SOLO ortografía, acentos, puntuación, concordancia y gramática. No cambies el estilo ni las palabras si son correctas.'],
  ['corto', '✂️ Hacerlo más corto', 'Reduce la extensión a la mitad aproximadamente, conservando las ideas importantes.'],
  ['largo', '➕ Desarrollar más', 'Desarrolla y amplía el texto con más detalle, explicación y ejemplos, al doble de extensión aproximadamente, sin relleno.'],
  ['simple', '🧒 Más sencillo', 'Reescríbelo para que lo entienda cualquier persona: frases cortas, palabras comunes, sin tecnicismos (o explícalos).'],
  ['formal', '🎩 Más formal', 'Reescríbelo con un tono más formal y profesional.'],
  ['cercano', '🤝 Más cercano', 'Reescríbelo con un tono más cercano y cálido, hablándole al lector.'],
  ['ejemplo', '💬 Agregar un ejemplo', 'Agrega al final un ejemplo concreto y realista que ilustre la idea. Devuelve el texto original seguido del ejemplo.'],
  ['lista', '📋 Convertir en lista', 'Convierte el contenido en una lista clara de puntos (usa "- " al inicio de cada punto).'],
  ['titulos', '🏷️ Sugerir subtítulos', 'Divide el texto en secciones y agrega subtítulos claros (líneas que empiecen con "## "). No cambies el resto del texto.'],
  ['dialogo', '🗣️ Pulir diálogos', 'Pule los diálogos: naturales, con raya de diálogo (—) correcta según la ortografía española y acotaciones claras.'],
];
ACT.edAI = async () => {
  edRemember(); edSaveNow(); const { b, c } = ED;
  const sel = (() => { const s = getSelection(); return s.rangeCount && !s.isCollapsed && edEl().contains(s.anchorNode) ? s.toString() : ''; })();
  const hasText = (c.words || 0) > 20;
  const opts = [
    ...(sel ? ED_AI.map(([k, l]) => ({ label: `${l} <span class="tiny dim">(lo seleccionado)</span>`, value: 'sel:' + k })) : []),
    ...(!sel && hasText ? [{ label: '✏️ Pedir cambios con mis palabras (trabaja sobre tu texto)', value: 'cambios' }, { label: '✨ Mejorar todo el capítulo', value: 'all:mejorar' }, { label: '✅ Corregir ortografía de todo el capítulo (te muestro cada cambio)', value: 'proof' }] : []),
    { label: hasText ? '✍️ Continuar escribiendo desde donde va' : '✍️ Escribir el borrador de este capítulo', value: hasText ? 'continue' : 'draft' },
    ...(hasText ? [{ label: '🔁 Reescribir el capítulo completo desde la sinopsis y materiales', value: 'draft' }] : []),
    { label: '💡 Consejos para este capítulo (con su cerebro)', value: 'advice' },
    { label: '🔎 Investigar algo en internet para este capítulo', value: 'research' },
    { label: '💬 Pedirle algo con tus palabras', value: 'free' },
  ];
  const v = await choiceBox('🤖 ¿Qué hago con Claude?', sel ? `Seleccionaste ${plural(countWords(sel), 'palabra', 'palabras')}.` : 'Tip: selecciona un párrafo para mejorarlo, acortarlo, corregirlo…', opts);
  if (!v) return;
  if (v === 'cambios') return ACT.cbFocus();
  if (v === 'proof') return proofChapter(b, c);
  if (v === 'advice') return ACT.brAdvice({ dataset: { c: c.id } });
  if (v === 'research') return ACT.brResearch({ dataset: { c: c.id } });
  if (v === 'draft') return draftChapter(b, c);
  if (v === 'continue') return continueChapter(b, c);
  let instr, text = sel;
  if (v === 'free') { instr = await promptBox('¿Qué quieres que haga?', '', { multiline: true, label: sel ? 'Se aplicará a lo que seleccionaste.' : 'Se aplicará a todo el capítulo (o pídele algo nuevo).', ok: 'Pedir' }); if (!instr) return; if (!sel) text = htmlToText(c.html); }
  else { const [scope, k] = v.split(':'); instr = ED_AI.find(x => x[0] === k)[2]; if (scope === 'all') text = htmlToText(c.html); }
  const whole = !sel;
  const ctx = await bookContext(b, { materials: 12000, chapters: 0, current: whole ? null : c });
  const { text: out } = await ai(`${ctx}\n\nINSTRUCCIÓN: ${instr}\n\nTEXTO:\n<<<\n${text}\n>>>\n\nDevuelve SOLO el texto resultante (puedes usar ## para subtítulos, - para listas y **negritas**), sin explicaciones ni comillas.`, { title: 'Claude editando', max_tokens: Math.min(32000, Math.max(2000, Math.round(countWords(text) * 4))) });
  reviewResult(b, c, text, out.trim(), { whole });
};
function reviewResult(b, c, before, after, { whole = false } = {}) {
  const bg = modal(`<h2>🤖 Propuesta de Claude</h2>
    <div class="grid2 cmp"><div><div class="tiny dim">Antes · ${fmtN(countWords(before))} pal.</div><div class="cmpbox">${esc(before.slice(0, 20000))}</div></div><div><div class="tiny dim">Propuesta · ${fmtN(countWords(after))} pal.</div><div class="cmpbox page" contenteditable="true" id="rvOut">${textToHtml(after)}</div></div></div>
    <div class="tiny dim">Puedes editar la propuesta antes de aplicarla. Siempre queda una versión anterior en 🕘.</div>
    <div class="acts"><button data-x="no">Descartar</button><button data-x="copy">📋 Copiar</button>${whole ? '' : '<button data-x="below">Insertar debajo</button>'}<button class="pri" data-x="rep">${whole ? 'Reemplazar el capítulo' : 'Reemplazar selección'}</button></div>`, { wide: true });
  const outHtml = () => cleanHtml(bg.querySelector('#rvOut').innerHTML);
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText(bg.querySelector('#rvOut').innerText); toast('Copiado'); } catch (e) { } };
  bg.querySelector('[data-x=rep]').onclick = async () => { await saveVersion(b, c, 'antes de Claude'); const h = outHtml(); bg.remove(); if (whole) { c.html = h; c.words = wordsOfHtml(h); touch(b); render(); } else { edRestore(); document.execCommand('insertHTML', false, h); ED.dirty = true; edSaveNow(); } toast('Aplicado ✔ (puedes volver atrás en 🕘)', 'ok'); };
  const bl = bg.querySelector('[data-x=below]'); if (bl) bl.onclick = async () => { await saveVersion(b, c, 'antes de Claude'); const h = outHtml(); bg.remove(); edRestore(); if (ED.range) ED.range.collapse(false); document.execCommand('insertHTML', false, h); ED.dirty = true; edSaveNow(); };
}
async function draftChapter(b, c) {
  const extra = await promptBox('Borrador del capítulo', '', { multiline: true, label: 'Opcional: dile qué debe incluir, el enfoque o la extensión (ej. “3,000 palabras, con 2 casos reales y un resumen al final”). Claude usará la ficha, la estructura, la sinopsis y tus materiales.', ok: 'Escribir borrador' });
  if (extra == null) return;
  const ctx = await bookContext(b, { materials: 60000, chapters: 8000, query: c.title + ' ' + (c.synopsis || '') + ' ' + extra, current: c, neighbors: true });
  const goal = c.goal || 2500;
  const prompt = `${ctx}\n\nTAREA: Escribe el texto completo del capítulo "${c.title}"${c.subtitle ? ` (${c.subtitle})` : ''}.\nSinopsis del capítulo: ${c.synopsis || '(no hay; dedúcela de la estructura)'}\nNotas del autor: ${c.notes || '(ninguna)'}\nIndicaciones extra: ${extra || '(ninguna)'}\nExtensión aproximada: ${goal} palabras.\nUsa la información de los materiales cuando aplique y no inventes datos, cifras ni citas que no estén ahí (si falta un dato, escribe [VERIFICAR: …]). Respeta la guía de estilo, el tono y la voz.\nFormato: texto corrido en párrafos; subtítulos con "## "; listas con "- "; sin repetir el título del capítulo.`;
  const { text } = await ai(prompt, { title: `Borrador: ${c.title}`, max_tokens: Math.min(48000, Math.round(goal * 2.2) + 2000), temperature: 0.8, job: { kind: 'draft', key: 'draft:' + c.id, meta: { bid: b.id, cid: c.id, link: blink(b, 'cap', c.id) }, link: blink(b, 'cap', c.id) } });
  JOB_DONE.draft(b, { cid: c.id }, text);
}
JOB_DONE.draft = async (b, meta, text) => { const c = chapterById(b, meta.cid); if (!c) return; await saveVersion(b, c, 'antes del borrador de Claude'); c.html = textToHtml(String(text).replace(/^#\s+.*\n/, '')); c.words = wordsOfHtml(c.html); if (c.status === 'idea') c.status = 'borrador'; touch(b); if (Route.view === 'cap' && Route.a === c.id) render(); toast(`Borrador listo: ${fmtN(c.words)} palabras ✔`, 'ok'); };
async function continueChapter(b, c) {
  const extra = await promptBox('Continuar escribiendo', '', { multiline: true, label: 'Opcional: hacia dónde debe ir (ej. “cierra con un resumen práctico”).', ok: 'Continuar' }); if (extra == null) return;
  const ctx = await bookContext(b, { materials: 30000, chapters: 4000, query: c.title + ' ' + (c.synopsis || '') + ' ' + extra, current: c });
  const { text } = await ai(`${ctx}\n\nTEXTO DEL CAPÍTULO HASTA AHORA:\n${htmlToText(c.html).slice(-30000)}\n\nTAREA: Continúa el capítulo "${c.title}" exactamente desde donde termina, con el mismo estilo, entre 600 y 1,200 palabras. ${extra}\nDevuelve SOLO el texto nuevo (párrafos; ## para subtítulos).`, { title: 'Continuar: ' + c.title, max_tokens: 6000, temperature: 0.8 });
  await saveVersion(b, c, 'antes de continuar con Claude'); c.html += textToHtml(text); c.words = wordsOfHtml(c.html); touch(b); render(); toast('Texto agregado al final ✔', 'ok');
}
async function proofChapter(b, c) {
  const txt = htmlToText(c.html); if (!txt) return;
  const chunks = []; let buf = ''; for (const p of txt.split('\n')) { if ((buf + p).length > 12000 && buf) { chunks.push(buf); buf = ''; } buf += p + '\n'; } if (buf.trim()) chunks.push(buf);
  let fixes = [];
  for (const [i, ch] of chunks.entries()) {
    const r = await aiJSON(`Eres corrector profesional de estilo y ortotipografía del español${b.meta?.styleGuide ? ` (guía del autor: ${b.meta.styleGuide})` : ''}. Revisa el texto y lista SOLO errores reales: ortografía, acentos, puntuación, concordancia, palabras repetidas muy cerca, rayas de diálogo, comillas, mayúsculas. No reescribas por gusto.\n\nTEXTO:\n${ch}\n\nDevuelve un arreglo JSON: [{"original":"fragmento exacto tal cual aparece (5 a 15 palabras)","correccion":"el mismo fragmento corregido","motivo":"explicación breve"}]`, { title: `Corrección ortográfica ${chunks.length > 1 ? `(${i + 1}/${chunks.length})` : ''}`, max_tokens: 6000 });
    fixes = fixes.concat(Array.isArray(r) ? r : []);
  }
  fixes = fixes.filter(f => f.original && f.correccion && f.original !== f.correccion);
  if (!fixes.length) return toast('Claude no encontró errores ✔', 'ok');
  const bg = modal(`<h2>✅ ${plural(fixes.length, 'corrección', 'correcciones')}</h2><p class="tiny dim">Marca las que aceptas.</p>
    <div class="col" style="gap:8px">${fixes.map((f, i) => `<label class="res row nw" style="align-items:flex-start;gap:10px"><input type="checkbox" checked data-i="${i}"><div class="small"><div><s style="color:var(--bad)">${esc(f.original)}</s></div><div style="color:var(--ok)">${esc(f.correccion)}</div><div class="tiny dim">${esc(f.motivo || '')}</div></div></label>`).join('')}</div>
    <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Aplicar las marcadas</button></div>`, { wide: true });
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=ok]').onclick = async () => {
    await saveVersion(b, c, 'antes de la corrección'); let html = c.html, ok = 0, miss = 0;
    for (const x of $$('[data-i]:checked', bg)) { const f = fixes[+x.dataset.i]; const r = replaceInHtml(html, f.original, f.correccion); if (r.ok) { html = r.html; ok++; } else miss++; }
    c.html = html; c.words = wordsOfHtml(html); touch(b); bg.remove(); render(); toast(`${ok} correcciones aplicadas${miss ? `, ${miss} no se encontraron (corrígelas a mano)` : ''}`, ok ? 'ok' : 'err');
  };
}
// reemplaza un fragmento de texto aunque cruce etiquetas simples dentro de un mismo párrafo
function replaceInHtml(html, find, rep) {
  const d = document.createElement('div'); d.innerHTML = html;
  for (const blk of d.querySelectorAll('p,li,h2,h3,h4,blockquote,td,figcaption')) {
    const t = blk.textContent; const i = t.indexOf(find); if (i < 0) continue;
    const tw = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT); const nodes = []; let n, pos = 0; while ((n = tw.nextNode())) { nodes.push({ n, a: pos, b: pos + n.textContent.length }); pos += n.textContent.length; }
    const end = i + find.length; const first = nodes.find(x => x.b > i), last = nodes.find(x => x.b >= end); if (!first || !last) continue;
    if (first === last) { first.n.textContent = first.n.textContent.slice(0, i - first.a) + rep + first.n.textContent.slice(end - first.a); }
    else { first.n.textContent = first.n.textContent.slice(0, i - first.a) + rep; for (const x of nodes) if (x.a > first.a && x.b < last.b) x.n.textContent = ''; last.n.textContent = last.n.textContent.slice(end - last.a); }
    return { ok: true, html: d.innerHTML };
  }
  return { ok: false, html };
}
