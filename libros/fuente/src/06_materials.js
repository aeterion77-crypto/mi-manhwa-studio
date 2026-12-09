/* =====================================================================
   MATERIALES — todo lo que juntas para el libro: PDFs, Word, EPUB,
   PowerPoint, Excel, textos, capturas, fotos, notas y enlaces.
   El texto se extrae en tu dispositivo (gratis) para buscar y dárselo a Claude.
   ===================================================================== */
const LIB = {
  pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
  tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'
};
async function pdfjs() { await loadScript(LIB.pdf); window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfWorker; return window.pdfjsLib; }
const MAT_KINDS = { pdf: ['📕', 'PDF'], doc: ['📄', 'Documento'], image: ['🖼️', 'Imagen'], text: ['📝', 'Texto'], note: ['🗒️', 'Nota'], link: ['🔗', 'Enlace'], slides: ['📊', 'Presentación'], sheet: ['📈', 'Hoja de cálculo'], ebook: ['📚', 'Libro'], audio: ['🎵', 'Audio'], video: ['🎬', 'Video'], other: ['📦', 'Archivo'] };
const matIcon = m => (MAT_KINDS[m.kind] || MAT_KINDS.other)[0];
function kindOf(f) {
  const n = (f.name || '').toLowerCase(), t = f.type || '';
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (/\.(docx|odt|rtf|doc)$/.test(n) || /wordprocessingml|msword|rtf|opendocument\.text/.test(t)) return 'doc';
  if (/\.(pptx)$/.test(n) || /presentationml/.test(t)) return 'slides';
  if (/\.(xlsx|csv|tsv)$/.test(n) || /spreadsheetml|csv/.test(t)) return 'sheet';
  if (/\.epub$/.test(n)) return 'ebook';
  if (/^image\//.test(t) || /\.(png|jpe?g|webp|gif|heic|bmp)$/.test(n)) return 'image';
  if (/^audio\//.test(t)) return 'audio'; if (/^video\//.test(t)) return 'video';
  if (/^text\//.test(t) || /\.(txt|md|markdown|json|html?|xml|srt|vtt)$/.test(n)) return 'text';
  return 'other';
}
/* ---------- extracción de texto ---------- */
async function extractText(file, kind, onProg = () => { }) {
  const n = (file.name || '').toLowerCase();
  if (kind === 'text') { const t = await file.text(); if (/\.html?$/.test(n) || /<\/(p|div|h1)>/i.test(t.slice(0, 5000))) return { text: htmlToText(cleanHtml(t)), html: cleanHtml(t) }; if (/\.(srt|vtt)$/.test(n)) return { text: t.replace(/^\d+\s*$|^[\d:.,]+ --> .*$|^WEBVTT.*$/gm, '').replace(/\n{2,}/g, '\n').trim() }; return { text: t }; }
  if (kind === 'pdf') {
    const lib = await pdfjs(); const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise; const pages = [];
    for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i); const tc = await p.getTextContent(); let last = null, s = ''; for (const it of tc.items) { if (last && Math.abs(it.transform[5] - last) > 2) s += '\n'; else if (s && !s.endsWith(' ') && !s.endsWith('-')) s += ' '; s += it.str; last = it.transform[5]; } pages.push(s.replace(/-\n(\p{Ll})/gu, '$1').replace(/[ \t]+/g, ' ').trim()); onProg(`página ${i}/${doc.numPages}`); }
    const text = pages.map((p, i) => `[Página ${i + 1}]\n${p}`).join('\n\n'); const scanned = pages.join('').replace(/\s/g, '').length < doc.numPages * 40;
    return { text: scanned ? '' : text, pages: doc.numPages, scanned };
  }
  if (kind === 'doc') {
    if (n.endsWith('.docx') || /wordprocessingml/.test(file.type)) { await loadScript(LIB.mammoth); const buf = await file.arrayBuffer(); const r = await window.mammoth.convertToHtml({ arrayBuffer: buf }); const html = cleanHtml(r.value); return { text: htmlToText(html), html }; }
    if (n.endsWith('.odt')) { const z = await JSZip.loadAsync(file); const x = await z.file('content.xml').async('string'); return { text: x.replace(/<text:p[^>]*>/g, '\n').replace(/<text:h[^>]*>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim() }; }
    if (n.endsWith('.rtf')) { const t = await file.text(); return { text: t.replace(/\\par[d]?/g, '\n').replace(/\{\*?\\[^{}]+}|[{}]|\\[a-z]+-?\d* ?/gi, '').replace(/\\'([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).trim() }; }
    throw new Error('Los .doc antiguos no se pueden leer aquí. Ábrelo en Word y guárdalo como .docx o PDF.');
  }
  if (kind === 'slides') { const z = await JSZip.loadAsync(file); const slides = Object.keys(z.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/))); const out = []; for (const [i, p] of slides.entries()) { const x = await z.file(p).async('string'); out.push(`[Diapositiva ${i + 1}]\n` + [...x.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).join(' ')); } return { text: decodeXml(out.join('\n\n')), pages: slides.length }; }
  if (kind === 'sheet') {
    if (/\.(csv|tsv)$/.test(n)) return { text: await file.text() };
    const z = await JSZip.loadAsync(file); const ssx = z.file('xl/sharedStrings.xml') ? await z.file('xl/sharedStrings.xml').async('string') : ''; const ss = [...ssx.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => decodeXml([...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map(x => x[1]).join('')));
    const sheets = Object.keys(z.files).filter(p => /^xl\/worksheets\/sheet\d+\.xml$/.test(p)); const out = [];
    for (const p of sheets) { const x = await z.file(p).async('string'); const rows = [...x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => [...r[1].matchAll(/<c([^>]*)>(?:<f>[^<]*<\/f>)?(?:<v>([^<]*)<\/v>|<is><t>([^<]*)<\/t><\/is>)?<\/c>/g)].map(c => /t="s"/.test(c[1]) ? ss[+c[2]] : (c[2] ?? c[3] ?? '')).join('\t')); out.push(rows.join('\n')); }
    return { text: out.join('\n\n') };
  }
  if (kind === 'ebook') {
    const z = await JSZip.loadAsync(file); const cont = await z.file('META-INF/container.xml').async('string'); const opfPath = cont.match(/full-path="([^"]+)"/)[1]; const opf = await z.file(opfPath).async('string'); const base = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
    const man = Object.fromEntries([...opf.matchAll(/<item [^>]*id="([^"]+)"[^>]*href="([^"]+)"/g)].map(m => [m[1], m[2]])); const spine = [...opf.matchAll(/<itemref [^>]*idref="([^"]+)"/g)].map(m => man[m[1]]).filter(Boolean);
    const parts = []; for (const h of spine) { const f = z.file(base + decodeURIComponent(h)); if (!f) continue; parts.push(htmlToText(cleanHtml((await f.async('string')).replace(/^[\s\S]*<body[^>]*>|<\/body>[\s\S]*$/gi, '')))); }
    return { text: parts.join('\n\n') };
  }
  return { text: '' };
}
const decodeXml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
/* OCR gratis en tu dispositivo (Tesseract) */
let OCR = null;
async function ocrBlob(blob, onProg = () => { }) {
  await loadScript(LIB.tesseract);
  if (!OCR) { onProg('preparando lector de texto (solo la primera vez)…'); OCR = await window.Tesseract.createWorker(['spa', 'eng'], 1, { logger: m => { if (m.status === 'recognizing text') onProg(Math.round(m.progress * 100) + '%'); } }); }
  const { data } = await OCR.recognize(blob); return (data.text || '').replace(/\n{3,}/g, '\n\n').trim();
}
async function ocrPdf(file, pages, onProg) {
  const lib = await pdfjs(); const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise; const out = [];
  for (let i = 1; i <= Math.min(doc.numPages, pages || doc.numPages); i++) { onProg(`OCR página ${i}/${doc.numPages}`); const p = await doc.getPage(i); const vp = p.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const blob = await new Promise(r => c.toBlob(r, 'image/png')); out.push(`[Página ${i}]\n` + await ocrBlob(blob, () => { })); }
  return out.join('\n\n');
}
/* ---------- agregar materiales ---------- */
const MATQ = []; let matBusy = false;
async function addMaterials(b, files, { chapterId = null } = {}) {
  if (!files.length) return;
  for (const f of files) {
    if (f.size > 48e6) toast(`${f.name}: pesa ${fmtBytes(f.size)}; se guarda en este dispositivo, pero la nube gratis acepta hasta 48 MB por archivo.`, 'err');
    const kind = kindOf(f);
    const fid = await addFile(b, f, { role: 'material', raw: kind !== 'image' });
    const m = { id: uid('m_'), name: f.name || 'archivo', kind, type: f.type, size: f.size, fileId: fid, createdAt: Date.now(), tags: [], note: '', useAI: true, status: 'pendiente', chars: 0, words: 0, excerpt: '', home: chapterId || null, chapterIds: chapterId ? [chapterId] : [] };
    (b.materials ||= []).unshift(m); MATQ.push([b.id, m.id]);
  }
  touch(b); if (Route.view === 'materiales' && !Route.a) render(); if (typeof brRefresh === 'function') brRefresh(); toast(`${plural(files.length, 'archivo agregado', 'archivos agregados')}. Leyendo su contenido…`, 'ok');
  runMatQueue();
}
async function runMatQueue() {
  if (matBusy) return; matBusy = true;
  try {
    while (MATQ.length) {
      const [bid, mid] = MATQ.shift(); const b = S.libros[bid]; const m = b?.materials?.find(x => x.id === mid); if (!m) continue;
      const prog = t => { m.progress = t; const el = $(`[data-mprog="${m.id}"]`); if (el) el.textContent = t; };
      try {
        m.status = 'leyendo'; prog('leyendo…');
        const blob = await getFileBlob(b, m.fileId); if (!blob) throw new Error('No encontré el archivo');
        const file = new File([blob], m.name, { type: m.type || blob.type });
        let r = { text: '' };
        if (m.kind === 'image') { r.text = await ocrBlob(blob, prog); m.ocr = true; }
        else if (m.kind === 'audio' || m.kind === 'video') { r.text = await transcribeBlob(blob, prog); m.source = 'voz transcrita'; }
        else if (m.kind !== 'other') r = await extractText(file, m.kind, prog);
        if (m.kind === 'pdf' && r.scanned) { m.scanned = true; if (r.pages <= 40) { r.text = await ocrPdf(file, r.pages, prog); m.ocr = true; } else m.note ||= 'PDF escaneado: usa “Leer texto (OCR)” para extraer su texto (puede tardar).'; }
        if (r.pages) m.pages = r.pages; if (r.html) await IDB.put('kv', 'mhtml:' + m.id, r.html);
        await setMatText(b, m, r.text || ''); m.status = 'listo';
      } catch (e) { m.status = 'error'; m.error = e.message; console.warn(e); }
      delete m.progress; touch(b);
      if (Route.view === 'materiales' && Route.bid === bid && !Route.a) render(); else if (typeof brRefresh === 'function') brRefresh();
    }
  } finally { matBusy = false; }
}
/* reanudar materiales que quedaron a medias */
function resumeMatQueue() { for (const b of Object.values(S.libros)) for (const m of b.materials || []) if (['pendiente', 'leyendo'].includes(m.status)) { if (m.url) continue; if (m.kind === 'research' || !m.fileId) { m.status = 'error'; m.error = 'Se interrumpió. Vuelve a pedirlo.'; continue; } MATQ.push([b.id, m.id]); } if (MATQ.length) runMatQueue(); }

/* ---------- vista de materiales ---------- */
let MATF = { kind: '', q: '', tag: '' };
VIEWS.materiales = () => {
  const b = cur(); if (Route.a) return matDetail(b, (b.materials || []).find(m => m.id === Route.a));
  const mats = (b.materials || []).filter(m => m.kind !== 'brain'); const tags = [...new Set(mats.flatMap(m => m.tags || []))].sort();
  const kinds = [...new Set(mats.map(m => m.kind))];
  const totalW = mats.reduce((a, m) => a + (m.words || 0), 0);
  return `<div class="head"><div><h1>🗃️ Materiales</h1><p class="muted">${plural(mats.length, 'material', 'materiales')} · ${fmtN(totalW)} palabras de investigación. Todo lo que marques con 🤖 lo puede leer Claude.</p></div>
    <div class="row"><button data-a="matNote">🗒️ Nota</button><button data-a="matLink">🔗 Link o video</button><button data-a="brResearch">🔎 Investigar</button><button data-a="matPaste">📋 Pegar captura</button><button class="pri" data-a="matUp">⬆️ Subir archivos</button></div></div>
    <div class="drop" id="matDrop"><b>Arrastra aquí lo que sea</b><span class="small muted">PDF, Word, EPUB, PowerPoint, Excel, textos, capturas, fotos, audios y videos. El texto se extrae solo (imágenes con OCR y la voz de audios/videos con Whisper, gratis).</span></div>
    ${mats.length ? `<div class="row" style="margin:14px 0 10px"><input id="matQ" placeholder="Buscar dentro de tus materiales…" value="${esc(MATF.q)}" style="max-width:360px">
      <div class="row" style="gap:6px"><button class="sm ${!MATF.kind ? 'pri' : ''}" data-a="matKind" data-k="">Todos</button>${kinds.map(k => `<button class="sm ${MATF.kind === k ? 'pri' : ''}" data-a="matKind" data-k="${k}">${MAT_KINDS[k][0]} ${MAT_KINDS[k][1]}</button>`).join('')}</div>
      ${tags.length ? `<select id="matTag" style="width:auto"><option value="">Todas las etiquetas</option>${tags.map(t => `<option ${MATF.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}</div>
    <div class="mgrid" id="matGrid"></div>` : ''}`;
};
AFTER.materiales = () => {
  const b = cur(); if (Route.a) return matDetailAfter(b);
  const drop = $('#matDrop');
  if (drop) { ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('on'); })); ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('on'))); drop.addEventListener('drop', ev => { ev.preventDefault(); addMaterials(b, [...ev.dataTransfer.files]); }); drop.onclick = () => ACT.matUp(); }
  const q = $('#matQ'); if (q) q.oninput = debounce(() => { MATF.q = q.value; matGrid(b); }, 250);
  const tg = $('#matTag'); if (tg) tg.onchange = () => { MATF.tag = tg.value; matGrid(b); };
  matGrid(b);
};
async function matGrid(b) {
  const g = $('#matGrid'); if (!g) return; const nq = norm(MATF.q);
  const list = []; for (const m of b.materials || []) { if (m.kind === 'brain') continue; if (MATF.kind && m.kind !== MATF.kind) continue; if (MATF.tag && !(m.tags || []).includes(MATF.tag)) continue; let snip = ''; if (nq) { const t = await getMatText(b, m); const nt = norm(t); const i = nt.indexOf(nq); if (i < 0 && !norm(m.name + ' ' + m.note).includes(nq)) continue; if (i >= 0) snip = t.slice(Math.max(0, i - 60), i + 160); } list.push({ m, snip }); }
  g.innerHTML = list.map(({ m, snip }) => `<div class="mcardm" data-a="go" data-to="${blink(b, 'materiales', m.id)}">
    ${m.kind === 'image' ? `<div class="mthumb" data-fid="${m.fileId}"></div>` : `<div class="mthumb ic">${matIcon(m)}</div>`}
    <div class="body"><b class="cl2">${esc(m.name)}</b>
      <span class="tiny dim">${MAT_KINDS[m.kind]?.[1] || ''}${m.platform ? ' · ' + esc(m.platform) : ''}${m.home ? ' · 🧠 ' + esc(chapterById(b, m.home)?.title || '') : ''}${m.pages ? ` · ${m.pages} pág.` : ''}${m.words ? ` · ${fmtN(m.words)} pal.` : ''}${m.size ? ` · ${fmtBytes(m.size)}` : ''}</span>
      ${m.status === 'leyendo' || m.status === 'pendiente' ? `<span class="tiny" style="color:var(--warn)"><span class="spin" style="width:11px;height:11px"></span> <span data-mprog="${m.id}">${esc(m.progress || 'en cola…')}</span></span>` : m.status === 'error' ? `<span class="tiny" style="color:var(--bad)">⚠️ ${esc(m.error || 'error')}</span>` : ''}
      <div class="tiny muted cl3">${esc(snip || m.note || m.excerpt || '')}</div>
      <div class="row" style="gap:4px">${(m.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}<button class="sm ${m.useAI ? 'ok' : ''}" style="margin-left:auto" data-a="matAI" data-id="${m.id}" title="${m.useAI ? 'Claude lo usa' : 'Claude no lo usa'}">🤖 ${m.useAI ? 'Sí' : 'No'}</button></div></div></div>`).join('') || '<div class="empty" style="grid-column:1/-1">Nada coincide con tu búsqueda.</div>';
  hydrateFiles(g, b);
}
ACT.matKind = el => { MATF.kind = el.dataset.k; render(); };
ACT.matAI = el => { const b = cur(); const m = b.materials.find(x => x.id === el.dataset.id); m.useAI = !m.useAI; touch(b); el.classList.toggle('ok', m.useAI); el.textContent = '🤖 ' + (m.useAI ? 'Sí' : 'No'); };
ACT.matUp = async () => { const fs = await pickFiles({ multiple: true, accept: '*/*' }); if (fs.length) addMaterials(cur(), fs); };
ACT.matPaste = async () => {
  try { const items = await navigator.clipboard.read(); const fs = []; for (const it of items) for (const t of it.types) if (t.startsWith('image/')) { const bl = await it.getType(t); fs.push(new File([bl], `captura_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`, { type: t })); } if (!fs.length) return toast('No hay ninguna imagen copiada. Toma la captura y vuelve a intentar.', 'err'); addMaterials(cur(), fs); }
  catch (e) { toast('Tu navegador no deja leer el portapapeles aquí. Usa Ctrl+V dentro de un capítulo o “Subir archivos”.', 'err'); }
};
document.addEventListener('paste', e => { if (Route.view !== 'materiales' || Route.a || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); addMaterials(cur(), fs.map((f, i) => f.name && f.name !== 'image.png' ? f : new File([f], `captura_${Date.now()}_${i}.png`, { type: f.type }))); } });
ACT.matNote = async () => { const b = cur(); const t = await promptBox('Nueva nota de investigación', '', { multiline: true, label: 'Pega o escribe cualquier texto: apuntes, una transcripción, datos, una entrevista…', ok: 'Guardar nota' }); if (!t) return; const name = await promptBox('Nombre de la nota', t.trim().split('\n')[0].slice(0, 60)) || 'Nota'; const m = { id: uid('m_'), name, kind: 'note', createdAt: Date.now(), tags: [], note: '', useAI: true, status: 'listo' }; (b.materials ||= []).unshift(m); await setMatText(b, m, t); render(); };
ACT.matLink = el => ACT.brAddLink(el);

/* ---------- detalle de un material ---------- */
function matDetail(b, m) {
  if (!m) { setTimeout(() => go(blink(b, 'materiales')), 0); return ''; }
  if (m.kind === 'brain') { setTimeout(() => go(blink(b, 'cerebro', m.home || '')), 0); return ''; }
  const links = (b.chapters || []).filter(c => (m.chapterIds || []).includes(c.id));
  return `<div class="head"><div><button class="sm" data-a="go" data-to="${blink(b, 'materiales')}">← Materiales</button><h1 style="margin-top:10px">${matIcon(m)} ${esc(m.name)}</h1>
      <p class="muted small">${MAT_KINDS[m.kind]?.[1] || ''}${m.pages ? ` · ${m.pages} páginas` : ''}${m.words ? ` · ${fmtN(m.words)} palabras` : ''}${m.size ? ` · ${fmtBytes(m.size)}` : ''} · agregado ${fmtDate(m.createdAt)}${m.ocr ? ' · texto leído con OCR' : ''}</p></div>
    <div class="row"><button data-a="matRen">✏️ Renombrar</button>${m.fileId ? '<button data-a="matDl">⬇️ Descargar</button>' : ''}<button class="danger" data-a="matDel">🗑 Borrar</button></div></div>
  <div class="grid2 mdet">
    <div class="col">
      <div class="panelbox"><div class="row between"><h2>Contenido</h2><span class="row" style="gap:6px">${['image', 'pdf'].includes(m.kind) ? '<button class="sm" data-a="matOCR">🔤 Leer texto (OCR)</button>' : ''}${m.kind === 'image' ? '<button class="sm" data-a="matVision">👁️ Describir con Claude</button>' : ''}<button class="sm" data-a="matRead">🎧 Escuchar</button></span></div>
        <div id="matPrev" class="mprev"></div>
        <label class="f">Texto (puedes corregirlo; es lo que lee Claude y el buscador)<textarea id="matText" style="min-height:300px" placeholder="${m.status === 'listo' ? 'Sin texto. Usa OCR o escribe/pega el texto aquí.' : 'Leyendo…'}"></textarea></label>
        <div class="row"><button class="sm pri" data-a="matSaveText">Guardar texto</button><span class="tiny dim" id="matTextInfo"></span></div>
      </div>
    </div>
    <div class="col">
      <div class="panelbox"><h2>🤖 Usar con Claude</h2>
        <label class="row nw" style="gap:8px"><input type="checkbox" ${m.useAI ? 'checked' : ''} data-change="matUseAI"> Claude puede leer este material</label>
        <div class="row"><button data-a="matDo" data-k="resumen">📝 Resumir</button><button data-a="matDo" data-k="ideas">💡 Ideas clave y citas</button><button data-a="matDo" data-k="capitulo">📖 Convertir en capítulo</button><button data-a="matDo" data-k="fichas">🧩 Sacar fichas y glosario</button><button data-a="matDo" data-k="pregunta">❓ Preguntarle</button></div>
        ${m.summary ? `<div class="res small"><b>Resumen</b><div class="muted" style="white-space:pre-wrap;margin-top:4px">${esc(m.summary)}</div></div>` : ''}
      </div>
      <div class="panelbox"><h2>🏷️ Organizar</h2>
        <label class="f">Etiquetas (separadas por comas)<input id="matTags" value="${esc((m.tags || []).join(', '))}" placeholder="capítulo 3, estadísticas, entrevista…"></label>
        <label class="f">Tu nota<textarea ${bindAttr(m, 'note')} placeholder="Para qué te sirve, qué falta verificar…">${esc(m.note || '')}</textarea></label>
        ${m.url ? `<a class="btn sm" href="${esc(m.url)}" target="_blank" rel="noopener">↗ Abrir enlace</a>` : ''}
        <label class="f">Relacionado con capítulos</label>
        <div class="row" style="gap:6px">${(b.chapters || []).map(c => `<button class="sm ${(m.chapterIds || []).includes(c.id) ? 'pri' : ''}" data-a="matLinkCap" data-c="${c.id}">${esc(chapterLabel(b, c).slice(0, 34))}</button>`).join('')}</div>
        ${links.length ? `<span class="tiny dim">Cuando Claude escriba esos capítulos, le dará prioridad a este material.</span>` : ''}
      </div>
    </div>
  </div>`;
}
async function matDetailAfter(b) {
  const m = (b.materials || []).find(x => x.id === Route.a); if (!m) return;
  const t = await getMatText(b, m); const ta = $('#matText'); if (ta) ta.value = t; const inf = $('#matTextInfo'); if (inf) inf.textContent = t ? `${fmtN(countWords(t))} palabras` : '';
  const tags = $('#matTags'); if (tags) tags.onchange = () => { m.tags = tags.value.split(',').map(x => x.trim()).filter(Boolean); touch(b); };
  const pv = $('#matPrev'); if (!pv || !m.fileId) { if (pv) pv.remove(); return; }
  if (m.kind === 'image') { pv.innerHTML = `<img data-fid="${m.fileId}" style="max-width:100%;border-radius:10px">`; hydrateFiles(pv, b); return; }
  if (m.kind === 'pdf') {
    pv.innerHTML = '<div class="tiny dim">Cargando vista previa…</div>';
    try { const blob = await getFileBlob(b, m.fileId); const lib = await pdfjs(); const doc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise; pv.innerHTML = `<div class="pdfpages"></div><div class="tiny dim">${doc.numPages} páginas${doc.numPages > 6 ? ' · se muestran las primeras 6' : ''}</div>`;
      for (let i = 1; i <= Math.min(6, doc.numPages); i++) { const p = await doc.getPage(i); const vp = p.getViewport({ scale: 0.6 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; $('.pdfpages', pv)?.appendChild(c); await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } }
    catch (e) { pv.innerHTML = '<div class="tiny dim">No se pudo mostrar la vista previa.</div>'; }
    return;
  }
  const html = await IDB.get('kv', 'mhtml:' + m.id).catch(() => null); if (html) { pv.innerHTML = `<div class="page preview small">${html.slice(0, 60000)}</div>`; hydrateFiles(pv, b); return; }
  pv.remove();
}
const curMat = () => cur().materials.find(x => x.id === Route.a);
ACT.matUseAI = el => { const b = cur(); curMat().useAI = el.checked; touch(b); };
ACT.matRen = async () => { const b = cur(), m = curMat(); const t = await promptBox('Nombre', m.name); if (!t) return; m.name = t.trim(); touch(b); render(); };
ACT.matDl = async () => { const b = cur(), m = curMat(); const x = await getFileBlob(b, m.fileId); if (!x) return toast('El archivo no está en este dispositivo ni en la nube', 'err'); downloadBlob(x, m.name); };
ACT.matDel = async () => { const b = cur(), m = curMat(); if (!await confirmBox(`¿Borrar “${esc(m.name)}”?`, { ok: 'Borrar' })) return; if (m.fileId) await deleteFile(b, m.fileId); if (m.textPath && S.user) sb.storage.from(BUCKET).remove([m.textPath]).catch(() => { }); await IDB.del('texts', m.id).catch(() => { }); b.materials = b.materials.filter(x => x !== m); touch(b); go(blink(b, 'materiales')); };
ACT.matSaveText = async () => { const b = cur(), m = curMat(); await setMatText(b, m, $('#matText').value); toast('Texto guardado ✔', 'ok'); $('#matTextInfo').textContent = `${fmtN(m.words)} palabras`; };
ACT.matLinkCap = el => { const b = cur(), m = curMat(); m.chapterIds ||= []; const i = m.chapterIds.indexOf(el.dataset.c); if (i >= 0) m.chapterIds.splice(i, 1); else m.chapterIds.push(el.dataset.c); touch(b); el.classList.toggle('pri'); };
ACT.matOCR = el => busy(el, async () => { const b = cur(), m = curMat(); const blob = await getFileBlob(b, m.fileId); const prog = t => { el.innerHTML = `<span class="spin"></span> ${esc(t)}`; }; const text = m.kind === 'pdf' ? await ocrPdf(new File([blob], m.name, { type: 'application/pdf' }), m.pages, prog) : await ocrBlob(blob, prog); if (!text) return toast('No encontré texto legible en la imagen', 'err'); await setMatText(b, m, text); m.ocr = true; touch(b); render(); toast('Texto leído ✔ Revísalo: el OCR puede tener errores.', 'ok'); }, 'Leyendo…');
ACT.matVision = el => busy(el, async () => { const b = cur(), m = curMat(); const blob = await getFileBlob(b, m.fileId); const { blob: small } = await shrinkImage(new File([blob], m.name, { type: blob.type }), 1568); const data = await blobToB64(small); const { text } = await ai('Describe con detalle esta imagen para usarla como material de un libro. Si tiene texto, transcríbelo completo y fiel. Si es una gráfica o tabla, extrae los datos.', { title: 'Claude leyendo la imagen', max_tokens: 3000, images: [{ type: small.type || 'image/jpeg', data }] }); const prev = await getMatText(b, m); await setMatText(b, m, (prev ? prev + '\n\n' : '') + '[Descripción de Claude]\n' + text.trim()); render(); toast('Listo ✔', 'ok'); }, 'Claude mirando…');
function blobToB64(blob) { return new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); }); }
ACT.matRead = async () => { const b = cur(), m = curMat(); go(blink(b, 'lector', 'm:' + m.id)); };
ACT.matDo = el => busy(el, async () => {
  const b = cur(), m = curMat(); const text = await getMatText(b, m); if (!text.trim()) return toast('Este material aún no tiene texto. Usa OCR o pega su texto.', 'err');
  const head = `${await bookContext(b, { materials: 0, chapters: 0 })}\n\nMATERIAL: "${m.name}"\n<<<\n${text.slice(0, 180000)}\n>>>`;
  const k = el.dataset.k;
  if (k === 'resumen') { const { text: t } = await ai(head + '\n\nResume este material en español en 8 a 15 viñetas claras (las ideas más útiles para el libro), seguido de una línea "Útil para:" con los capítulos o temas donde serviría.', { title: 'Resumen: ' + m.name, max_tokens: 2500 }); m.summary = t.trim(); touch(b); render(); }
  if (k === 'ideas') { const { text: t } = await ai(head + '\n\nExtrae: 1) las ideas clave, 2) datos y cifras con su contexto, 3) citas textuales que valga la pena usar (entre comillas, exactas), 4) preguntas que deja abiertas. Usa encabezados "## " y viñetas "- ".', { title: 'Ideas clave: ' + m.name, max_tokens: 5000 }); const n = { id: uid('m_'), name: 'Ideas clave · ' + m.name, kind: 'note', createdAt: Date.now(), tags: ['ideas'], note: '', useAI: true, status: 'listo' }; b.materials.unshift(n); await setMatText(b, n, t); toast('Guardé las ideas clave como una nota nueva ✔', 'ok'); go(blink(b, 'materiales', n.id)); }
  if (k === 'capitulo') { const how = await promptBox('Convertir en capítulo', '', { multiline: true, label: 'Opcional: enfoque o extensión. Claude lo reescribe con la voz y el estilo de tu libro (no copia y pega).' }); if (how == null) return; const { text: t } = await ai(head + `\n\nEscribe un capítulo para este libro basado en el material (reescrito con la voz y estilo del libro, sin plagiar; cita textual solo entre comillas). ${how}\nPrimera línea: el título del capítulo con "# ". Luego el texto con "## " para subtítulos.`, { title: 'Capítulo desde ' + m.name, max_tokens: 16000, temperature: 0.8 }); const title = (t.match(/^#\s+(.+)$/m) || [])[1] || m.name; const c = newChapter({ title: title.trim(), html: textToHtml(t.replace(/^#\s+.+$/m, '').trim()), status: 'borrador' }); c.words = wordsOfHtml(c.html); b.chapters.splice(b.chapters.map(x => x.kind).lastIndexOf('chapter') + 1 || b.chapters.length, 0, c); (m.chapterIds ||= []).push(c.id); touch(b); go(blink(b, 'cap', c.id)); toast('Capítulo creado ✔', 'ok'); }
  if (k === 'fichas') { const r = await aiJSON(head + '\n\nExtrae del material las fichas útiles para el libro (conceptos, personas, lugares, fuentes, datos, herramientas…). JSON: [{"type":"concepto|persona|personaje|lugar|fuente|dato|herramienta|evento","name":"","description":"definición o descripción breve y fiel al material"}] (máximo 30).', { title: 'Fichas desde ' + m.name, max_tokens: 6000 }); let n = 0; for (const e of Array.isArray(r) ? r : []) { if (!e.name || (b.entities || []).some(x => norm(x.name) === norm(e.name))) continue; (b.entities ||= []).push({ id: uid('e_'), type: ENT_ICON[e.type] ? e.type : 'concepto', name: String(e.name), description: String(e.description || ''), source: m.name }); n++; } touch(b); toast(`${n} fichas nuevas ✔`, 'ok'); go(blink(b, 'fichas')); }
  if (k === 'pregunta') { const q = await promptBox('Pregúntale al material', '', { multiline: true, ok: 'Preguntar' }); if (!q) return; const { text: t } = await ai(head + `\n\nPregunta: ${q}\nResponde solo con lo que dice el material; si no lo dice, dilo. Cita la página si aparece.`, { title: 'Pregunta al material', max_tokens: 3000 }); modal(`<h2>❓ ${esc(q)}</h2><div class="page preview">${textToHtml(t)}</div><div class="acts"><button onclick="this.closest('.modal-bg').remove()">Cerrar</button></div>`, { wide: true }); }
}, 'Claude trabajando…');

/* ---------- contexto para Claude (solo de ESTE libro) ---------- */
function chunkText(t, size = 1800) { const out = []; const paras = String(t).split(/\n\s*\n/); let buf = ''; for (const p of paras) { if ((buf + p).length > size && buf) { out.push(buf); buf = ''; } if (p.length > size * 1.5) { for (let i = 0; i < p.length; i += size) out.push(p.slice(i, i + size)); continue; } buf += (buf ? '\n\n' : '') + p; } if (buf) out.push(buf); return out; }
const STOP = new Set('de la que el en y a los se del las un por con no una su para es al lo como mas o pero sus le ya fue este ha si porque esta son entre cuando muy sin sobre tambien me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto mi antes algunos que unos yo otro otras otra el tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros capitulo libro'.split(' '));
const terms = q => norm(q).split(' ').filter(w => w.length > 2 && !STOP.has(w));
async function bookContext(b, { materials = 40000, chapters = 10000, query = '', current = null, neighbors = false, brain = null, chapterBrain = null } = {}) {
  const m = b.meta || {}; const L = [];
  L.push(`LIBRO: "${b.name}"${b.subtitle ? ' — ' + b.subtitle : ''}${b.author ? ' · autor: ' + b.author : ''}`);
  L.push(`Tipo: ${KINDS[b.kind]?.label || b.kind}${m.genre ? ' · género/tema: ' + m.genre : ''} · idioma: ${m.language || 'es'}`);
  for (const [k, l] of [['synopsis', 'Sinopsis'], ['premise', 'Premisa'], ['goal', 'Objetivo para el lector'], ['audience', 'Lector ideal'], ['tone', 'Tono'], ['voice', 'Voz narrativa'], ['styleGuide', 'GUÍA DE ESTILO (obligatoria)']]) if (m[k]) L.push(`${l}: ${m[k]}`);
  const BR = await brainContext(b, { current, brain: brain ?? Math.max(30000, Math.min(150000, materials * 2)), chapterBrain: chapterBrain ?? Math.max(40000, Math.min(200000, materials * 3)) });
  if (BR.text) L.push(BR.text);
  const order = readingOrder(b);
  L.push('\nESTRUCTURA DEL LIBRO:');
  let lastPart = null;
  for (const c of order) { const p = partOf(b, c); if (p && p !== lastPart) { L.push(`  [${p.title}]`); lastPart = p; } L.push(`  - ${c.kind === 'front' ? '(preliminar) ' : c.kind === 'back' ? '(final) ' : ''}${chapterLabel(b, c)}${c.synopsis ? ': ' + c.synopsis : ''}${c.instructions && !(current && c.id === current.id) ? ' {instrucciones: ' + c.instructions.slice(0, 300) + '}' : ''} [${c.words || 0} pal., ${STATUS[c.status]?.l || ''}]${current && c.id === current.id ? '  ← CAPÍTULO ACTUAL' : ''}`); }
  if ((b.entities || []).length) { L.push('\nFICHAS / GLOSARIO:'); let s = 0; for (const e of b.entities) { const line = `  - ${e.name} (${e.type}): ${String(e.description || '').slice(0, 400)}`; s += line.length; if (s > 12000) break; L.push(line); } }
  if (chapters > 0) {
    let budget = chapters; const pick = neighbors && current ? [order[order.indexOf(current) - 1], order[order.indexOf(current) + 1]].filter(Boolean) : [];
    if (pick.length) { L.push('\nCAPÍTULOS VECINOS (para continuidad):'); for (const c of pick) { const t = htmlToText(c.html); const part = t.length > budget / 2 ? (c === pick[0] ? '…' + t.slice(-budget / 2) : t.slice(0, budget / 2) + '…') : t; budget -= part.length; L.push(`### ${chapterLabel(b, c)}\n${part}`); } }
  }
  if (materials > 0) {
    const mats = (b.materials || []).filter(x => x.useAI && x.chars && !BR.used.has(x.id) && x.kind !== 'brain');
    if (mats.length) {
      const q = terms(query + ' ' + (current ? current.title + ' ' + (current.synopsis || '') : '')); let chunks = [];
      for (const mt of mats) { const t = await getMatText(b, mt); const pri = current && (mt.chapterIds || []).includes(current.id) ? 3 : 1; chunkText(t).forEach((ch, i) => { const nt = norm(ch); let sc = 0; for (const w of q) { const k = nt.split(w).length - 1; if (k) sc += 1 + Math.log(k); } chunks.push({ mt, i, ch, sc: sc * pri + (i === 0 ? 0.2 : 0) + (pri > 1 ? 1 : 0) }); }); }
      const total = chunks.reduce((a, c) => a + c.ch.length, 0);
      let chosen;
      if (total <= materials) chosen = chunks; else { chunks.sort((a, b) => b.sc - a.sc); chosen = []; let s = 0; for (const c of chunks) { if (s + c.ch.length > materials) continue; chosen.push(c); s += c.ch.length; } chosen.sort((a, b) => a.mt === b.mt ? a.i - b.i : mats.indexOf(a.mt) - mats.indexOf(b.mt)); }
      L.push(`\nMATERIALES DE INVESTIGACIÓN DEL AUTOR (${chosen.length < chunks.length ? 'fragmentos más relevantes' : 'completos'}):`);
      let lastM = null; for (const c of chosen) { if (c.mt !== lastM) { L.push(`\n=== ${c.mt.name}${c.mt.note ? ' (nota del autor: ' + c.mt.note + ')' : ''} ===`); lastM = c.mt; } L.push(c.ch); }
    }
  }
  return L.join('\n');
}
