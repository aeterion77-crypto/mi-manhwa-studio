/* =====================================================================
   MAQUETAR Y EXPORTAR — PDF para imprimir (paginado real con Paged.js:
   índice con números de página, cabeceras, notas al pie, capitulares),
   EPUB 3, Word (.docx con notas al pie reales), Markdown y TXT.
   ===================================================================== */
const TRIMS = { '6x9': ['15.24cm', '22.86cm', '6 × 9 in (estándar KDP/Amazon)'], '5.5x8.5': ['13.97cm', '21.59cm', '5.5 × 8.5 in'], '5x8': ['12.7cm', '20.32cm', '5 × 8 in (novela de bolsillo)'], 'A5': ['14.8cm', '21cm', 'A5 (14.8 × 21 cm)'], '17x24': ['17cm', '24cm', '17 × 24 cm (ensayo, manual)'], 'carta': ['21.59cm', '27.94cm', 'Carta (8.5 × 11 in)'], 'A4': ['21cm', '29.7cm', 'A4'] };
const BFONTS = ['EB Garamond', 'Literata', 'Crimson Pro', 'Libre Baskerville', 'Merriweather', 'Inter'];
const CH_STYLES = { clasico: 'Clásico (número romano + título centrado)', moderno: 'Moderno (número grande a la izquierda)', minimal: 'Minimalista (solo título)' };
function layoutOf(b) { return b.layout = Object.assign({ trim: '6x9', font: 'EB Garamond', size: 11.5, leading: 1.45, mIn: 2.0, mOut: 1.6, mTop: 1.9, mBot: 2.1, indent: true, justify: true, dropcap: true, rightStart: true, headers: true, numbers: true, toc: true, titlePage: true, copyright: true, chStyle: 'clasico', headFont: 'Playfair Display' }, b.layout || {}); }
const roman = n => { const r = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]; let s = ''; for (const [l, v] of r) while (n >= v) { s += l; n -= v; } return s; };
VIEWS.maquetar = () => {
  const b = cur(); const L = layoutOf(b); const w = bookWords(b);
  const sel = (k, opts) => `<select ${bindAttr(L, k)} data-onchange="lyCh">${Object.entries(opts).map(([v, l]) => `<option value="${v}" ${String(L[k]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const chk = (k, l) => `<label class="row nw small" style="gap:8px"><input type="checkbox" ${bindAttr(L, k)} ${L[k] ? 'checked' : ''} data-onchange="lyCh"> ${l}</label>`;
  const pages = Math.max(4, Math.round(w / ({ '6x9': 300, '5.5x8.5': 270, '5x8': 250, 'A5': 280, '17x24': 380, 'carta': 520, 'A4': 540 }[L.trim] || 300) * (11.5 / L.size) ** 2));
  return `<div class="head"><div><h1>🖨️ Maquetar y exportar</h1><p class="muted">≈ ${fmtN(pages)} páginas en ${esc(TRIMS[L.trim][2])}. Elige el diseño y descarga.</p></div></div>
  <div class="grid2">
    <div class="col">
      <div class="panelbox"><h2>📐 Diseño del libro</h2>
        <label class="f">Tamaño de página${sel('trim', Object.fromEntries(Object.entries(TRIMS).map(([k, v]) => [k, v[2]])))}</label>
        <div class="grid2"><label class="f">Tipografía del texto${sel('font', Object.fromEntries(BFONTS.map(f => [f, f])))}</label><label class="f">Tipografía de títulos${sel('headFont', Object.fromEntries(['Playfair Display', ...BFONTS].map(f => [f, f])))}</label></div>
        <div class="grid2"><label class="f">Tamaño de letra (pt)<input type="number" step="0.5" min="8" max="16" ${bindAttr(L, 'size', { num: true })} value="${L.size}" data-onchange="lyCh"></label><label class="f">Interlineado<input type="number" step="0.05" min="1.1" max="2" ${bindAttr(L, 'leading', { num: true })} value="${L.leading}" data-onchange="lyCh"></label></div>
        <label class="f">Márgenes (cm): interior · exterior · superior · inferior</label>
        <div class="grid3" style="grid-template-columns:repeat(4,1fr)">${['mIn', 'mOut', 'mTop', 'mBot'].map(k => `<input type="number" step="0.1" min="0.8" max="4" ${bindAttr(L, k, { num: true })} value="${L[k]}" data-onchange="lyCh">`).join('')}</div>
        <label class="f">Estilo de inicio de capítulo${sel('chStyle', CH_STYLES)}</label>
        ${chk('justify', 'Texto justificado con separación silábica')}${chk('indent', 'Sangría en la primera línea de cada párrafo')}${chk('dropcap', 'Letra capital al inicio de cada capítulo')}${chk('rightStart', 'Capítulos empiezan en página derecha (impar)')}${chk('headers', 'Cabeceras con el título del libro y del capítulo')}${chk('numbers', 'Números de página')}
      </div>
      <div class="panelbox"><h2>📜 Páginas que se generan solas</h2>${chk('titlePage', 'Portadilla (título, subtítulo y autor)')}${chk('copyright', 'Página de créditos y derechos (si no escribiste una)')}${chk('toc', 'Índice con números de página')}</div>
    </div>
    <div class="col">
      <div class="panelbox"><h2>⬇️ Exportar</h2>
        <div class="expbtn" data-a="expPDF"><span>📕</span><div><b>PDF para imprimir</b><div class="tiny muted">Paginado profesional listo para imprenta o Amazon KDP. Se abre la vista previa y eliges “Guardar como PDF”.</div></div></div>
        <div class="expbtn" data-a="expEPUB"><span>📱</span><div><b>EPUB (libro electrónico)</b><div class="tiny muted">Para Kindle, Apple Books, Google Play Libros y Kobo. Incluye portada, índice navegable y notas.</div></div></div>
        <div class="expbtn" data-a="expDOCX"><span>📝</span><div><b>Word (.docx)</b><div class="tiny muted">Para enviar a una editorial o corrector. Con estilos de título y notas al pie reales.</div></div></div>
        <div class="row"><button data-a="expMD">Markdown (.md)</button><button data-a="expTXT">Texto (.txt)</button><button data-a="expHTML">Página web (.html)</button></div>
        <label class="row nw small" style="gap:8px"><input type="checkbox" id="expDrafts" ${S.settings.expDrafts !== false ? 'checked' : ''} data-change="expDraftsCh"> Incluir capítulos que aún son “idea” o están vacíos</label>
      </div>
      <div class="panelbox"><h2>👀 Vista previa rápida</h2><div class="lyprev" id="lyPrev"></div></div>
    </div>
  </div>`;
};
AFTER.maquetar = () => lyPreview();
ACT.lyCh = () => { saveSoon(cur()); lyPreview(); };
ACT.expDraftsCh = el => { S.settings.expDrafts = el.checked; saveSettings(); };
function lyPreview() {
  const b = cur(); const L = layoutOf(b); const box = $('#lyPrev'); if (!box) return;
  const c = readingOrder(b).find(x => x.kind === 'chapter' && x.html) || readingOrder(b).find(x => x.html);
  const [w, h] = TRIMS[L.trim]; const ratio = parseFloat(h) / parseFloat(w);
  box.innerHTML = `<div class="pv" style="aspect-ratio:1/${ratio};font-family:'${L.font}',serif;font-size:${L.size * 0.62}pt;line-height:${L.leading};padding:${L.mTop * 7}% ${L.mOut * 9}% ${L.mBot * 7}% ${L.mIn * 9}%">${c ? `<div class="pvch ${L.chStyle}" style="font-family:'${L.headFont}',serif">${L.chStyle === 'clasico' ? `<div class="pvn">${roman(chapterNumber(b, c) || 1)}</div>` : L.chStyle === 'moderno' ? `<div class="pvn big">${chapterNumber(b, c) || 1}</div>` : ''}<div class="pvt">${esc(c.title)}</div></div><div class="pvtx ${L.justify ? 'just' : ''} ${L.indent ? 'ind' : ''} ${L.dropcap ? 'drop' : ''}">${c.html.slice(0, 2600)}</div>` : '<div class="tiny dim">Escribe algo para ver la vista previa.</div>'}</div>`;
  hydrateFiles(box, b);
}

/* ---------- contenido común ---------- */
function exportChapters(b) { const inc = S.settings.expDrafts !== false; return readingOrder(b).filter(c => inc || ((c.words || 0) > 0 && c.status !== 'idea') || c.role === 'indice'); }
async function inlineImages(b, html, mode = 'blob') {
  const d = document.createElement('div'); d.innerHTML = html; blockify(d);
  for (const img of d.querySelectorAll('img[data-fid]')) { const id = img.dataset.fid; if (mode === 'blob') { const u = await fileURL(b, id); if (u) img.src = u; else img.closest('figure')?.remove() || img.remove(); } }
  d.querySelectorAll('mark').forEach(m => m.replaceWith(...m.childNodes));
  return d.innerHTML;
}
function bookCSS(b, L, forPrint) {
  const [W, H] = TRIMS[L.trim];
  return `@page{size:${W} ${H};margin:${L.mTop}cm ${L.mOut}cm ${L.mBot}cm ${L.mIn}cm;${L.numbers ? '@bottom-center{content:counter(page);font-family:\'' + L.font + '\',serif;font-size:9pt;color:#444}' : ''}}
@page:left{margin-left:${L.mOut}cm;margin-right:${L.mIn}cm;${L.headers ? `@top-left{content:string(libro);font-family:'${L.font}',serif;font-size:8.5pt;font-style:italic;color:#555}` : ''}}
@page:right{margin-left:${L.mIn}cm;margin-right:${L.mOut}cm;${L.headers ? `@top-right{content:string(cap);font-family:'${L.font}',serif;font-size:8.5pt;font-style:italic;color:#555}` : ''}}
@page:blank{@top-left{content:none}@top-right{content:none}@bottom-center{content:none}}
@page portada{@top-left{content:none}@top-right{content:none}@bottom-center{content:none}}
@page:first{@top-left{content:none}@top-right{content:none}}
html{font-family:'${L.font}',Georgia,serif;font-size:${L.size}pt;line-height:${L.leading};color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0}
.libro-t{string-set:libro content(text)}
.ch{break-before:${L.rightStart ? 'right' : 'page'}}
.ch .cab{string-set:cap content(text)}
.ch-head{margin:18% 0 12%;text-align:center;font-family:'${L.headFont}',serif;break-after:avoid}
.ch-head .n{font-size:1.15em;letter-spacing:.25em;color:#555;margin-bottom:.6em}
.ch-head .t{font-size:2em;line-height:1.15;font-weight:600}
.ch-head .s{font-style:italic;color:#555;margin-top:.7em;font-family:'${L.font}',serif}
.moderno .ch-head{text-align:left}.moderno .ch-head .n{font-size:4.2em;letter-spacing:0;color:#999;line-height:1;margin-bottom:.15em;font-weight:700}
.minimal .ch-head .n{display:none}
.ch-front .ch-head .n{display:none}
p{margin:0;orphans:2;widows:2;${L.justify ? 'text-align:justify;hyphens:auto;-webkit-hyphens:auto' : ''}}
${L.indent ? 'p+p{text-indent:1.4em}' : 'p+p{margin-top:.6em}'}
p.centro,p.sep{text-align:center;text-indent:0!important}
p.sep{margin:1em 0;letter-spacing:.5em;color:#666}
p.sin-sangria{text-indent:0!important;padding-left:1.4em;text-indent:-1.4em!important;text-align:left}
p.nota{display:none}
${L.dropcap ? `.ch-body>p:first-of-type::first-letter{float:left;font-family:'${L.headFont}',serif;font-size:3.6em;line-height:.85;padding:.06em .08em 0 0;color:#222}` : ''}
.ch-body>p:first-of-type{text-indent:0}
h2{font-family:'${L.headFont}',serif;font-size:1.3em;margin:1.4em 0 .6em;break-after:avoid;font-weight:600}
h3{font-size:1.1em;margin:1.2em 0 .5em;break-after:avoid;font-style:italic;font-weight:600}
h4{font-size:1em;margin:1em 0 .4em;break-after:avoid}
h2+p,h3+p,h4+p,blockquote+p,ul+p,ol+p,figure+p,table+p,hr+p{text-indent:0}
blockquote{margin:1em 1.6em;font-style:italic;color:#333}
blockquote p{text-indent:0!important}
ul,ol{margin:.6em 0 .6em 1.4em;padding:0}li{margin:.2em 0}
figure{margin:1.2em 0;text-align:center;break-inside:avoid}figure img{max-width:100%;max-height:60vh}figcaption{font-size:.85em;color:#555;margin-top:.4em;font-style:italic}
table{border-collapse:collapse;width:100%;margin:1em 0;font-size:.9em;break-inside:avoid}td,th{border:1px solid #999;padding:.3em .5em;text-align:left}th{background:#eee}
hr{border:0;text-align:center;margin:1.2em 0}hr::after{content:'✦ ✦ ✦';color:#666;letter-spacing:.5em}
a{color:inherit;text-decoration:none}
.fn{float:footnote;font-size:.82em;line-height:1.35;text-align:left;text-indent:0}
::footnote-call{content:counter(footnote);vertical-align:super;font-size:.65em;line-height:0}
::footnote-marker{content:counter(footnote) '. '}
@page{@footnote{border-top:.5pt solid #999;padding-top:.4em;margin-top:.8em}}
.portadilla{page:portada;break-after:page;text-align:center;padding-top:28%}
.portadilla .t{font-family:'${L.headFont}',serif;font-size:2.5em;line-height:1.1;font-weight:600}
.portadilla .s{font-style:italic;font-size:1.2em;margin-top:.8em;color:#444}
.portadilla .a{margin-top:3.5em;font-size:1.15em;letter-spacing:.12em;text-transform:uppercase}
.portadilla .e{margin-top:30%;font-size:.85em;color:#555;letter-spacing:.15em;text-transform:uppercase}
.creditos{page:portada;break-before:page;display:flex;flex-direction:column;justify-content:flex-end;min-height:90%;font-size:.8em;color:#333}
.creditos p{text-align:left!important;text-indent:0!important;margin:.45em 0}
.cubierta{page:portada;break-after:page;text-align:center}.cubierta img{max-width:100%;max-height:100%}
.toc{break-before:${L.rightStart ? 'right' : 'page'}}
.toc h2{text-align:center;font-size:1.6em;margin:15% 0 2em}
.toc ol{list-style:none;margin:0;padding:0}
.toc li{display:flex;gap:.4em;margin:.45em 0;align-items:baseline}
.toc li.fm{font-style:italic}.toc li.pt{font-family:'${L.headFont}',serif;font-weight:600;margin-top:1.2em;text-transform:uppercase;letter-spacing:.08em;font-size:.9em}
.toc li a{flex:1;display:flex;gap:.4em}.toc li a .dots{flex:1;border-bottom:1px dotted #999;transform:translateY(-.3em)}
.toc li a::after{content:target-counter(attr(href),page)}
.toc li.pt a::after{content:''}
.parte{break-before:right;page:portada;text-align:center;padding-top:35%;font-family:'${L.headFont}',serif}.parte .t{font-size:2em}
.dedica{page:portada;break-before:right;text-align:right;font-style:italic;padding-top:30%}.dedica p{text-align:right!important;text-indent:0!important}
${forPrint ? '' : 'body{background:#eee}'}`;
}
async function bookBodyHTML(b, L, { cover = false } = {}) {
  const parts = []; const chs = exportChapters(b); const m = b.meta || {};
  if (cover && b.coverImg) { const u = await fileURL(b, b.coverImg); if (u) parts.push(`<section class="cubierta"><img src="${u}" alt="Portada"></section>`); }
  if (L.titlePage) parts.push(`<section class="portadilla"><div class="t libro-t">${esc(b.name)}</div>${b.subtitle ? `<div class="s">${esc(b.subtitle)}</div>` : ''}${b.author ? `<div class="a">${esc(b.author)}</div>` : ''}${m.publisher ? `<div class="e">${esc(m.publisher)}</div>` : ''}</section>`);
  else parts.push(`<span class="libro-t" style="display:none">${esc(b.name)}</span>`);
  const hasCred = chs.some(c => c.role === 'creditos');
  if (L.copyright && !hasCred) parts.push(`<section class="creditos">${creditsHTML(b).replace(/class="centro"/g, '')}</section>`);
  const tocHTML = () => { let last = null; const items = []; for (const c of chs) { if (['indice', 'portadilla', 'creditos', 'dedicatoria', 'epigrafe'].includes(c.role)) continue; const p = partOf(b, c); if (p && p !== last) { items.push(`<li class="pt"><a href="#pt-${p.id}">${esc(p.title)}</a></li>`); last = p; } const n = chapterNumber(b, c); items.push(`<li class="${c.kind !== 'chapter' ? 'fm' : ''}"><a href="#ch-${c.id}"><span>${n ? n + '. ' : ''}${esc(c.title)}</span><span class="dots"></span></a></li>`); } return `<nav class="toc"><h2>Índice</h2><ol>${items.join('')}</ol></nav>`; };
  let tocDone = false; let lastPart = null;
  const putToc = () => { if (L.toc && !tocDone) { parts.push(tocHTML()); tocDone = true; } };
  for (const c of chs) {
    if (c.role === 'indice') { putToc(); continue; }
    if (c.kind === 'chapter' && !tocDone && !chs.some(x => x.role === 'indice')) putToc();
    const p = c.kind === 'chapter' ? partOf(b, c) : null; if (p && p !== lastPart) { const pi = (b.parts || []).indexOf(p) + 1; parts.push(`<section class="parte" id="pt-${p.id}"><div class="n">Parte ${roman(pi)}</div><div class="t">${esc(p.title.replace(/^parte\s+[\divxlc]+\s*[:.-]\s*/i, ''))}</div></section>`); lastPart = p; }
    let body = await inlineImages(b, c.html || '');
    body = body.replace(/<sup class="fn" data-fn="([^"]*)"[^>]*>[^<]*<\/sup>/g, (_, t) => `<span class="fn">${t}</span>`);
    if (c.role === 'dedicatoria' || c.role === 'epigrafe') { parts.push(`<section class="dedica" id="ch-${c.id}">${body}</section>`); continue; }
    if (c.role === 'creditos') { parts.push(`<section class="creditos" id="ch-${c.id}">${body}</section>`); continue; }
    const n = chapterNumber(b, c);
    const num = c.kind !== 'chapter' ? '' : L.chStyle === 'clasico' ? roman(n) : String(n);
    parts.push(`<section class="ch ch-${c.kind} ${L.chStyle}" id="ch-${c.id}"><header class="ch-head">${num ? `<div class="n">${num}</div>` : ''}<div class="t cab">${esc(c.title)}</div>${c.subtitle ? `<div class="s">${esc(c.subtitle)}</div>` : ''}</header><div class="ch-body">${body}</div></section>`);
  }
  putToc();
  return parts.join('\n');
}
ACT.expPDF = el => busy(el, async () => {
  const b = cur(); const L = layoutOf(b);
  const html = `<!DOCTYPE html><html lang="${esc(b.meta?.language || 'es')}"><head><meta charset="utf-8"><title>${esc(b.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Crimson+Pro:ital,wght@0,400;0,600;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;600&family=Playfair+Display:wght@600;800&display=block" rel="stylesheet">
<style>${bookCSS(b, L, true)}</style>
<script>window.PagedConfig={auto:false};<\/script>
<script src="https://cdn.jsdelivr.net/npm/pagedjs@0.4.3/dist/paged.polyfill.min.js"><\/script>
<style>@media screen{.pagedjs_pages{display:flex;flex-direction:column;align-items:center;gap:18px;padding:18px 0}.pagedjs_page{background:#fff;box-shadow:0 2px 14px rgba(0,0,0,.25)}}</style>
</head><body>${await bookBodyHTML(b, L)}<script>document.fonts.ready.then(()=>window.PagedPolyfill.preview()).then(()=>parent.postMessage({paged:'ok',pages:document.querySelectorAll('.pagedjs_page').length},'*')).catch(e=>parent.postMessage({paged:'err',msg:String(e)},'*'))<\/script></body></html>`;
  const bg = modal(`<div class="row between"><h2>📕 PDF de “${esc(b.name)}”</h2><div class="row"><span class="small muted" id="pdfSt"><span class="spin"></span> Paginando…</span><button data-x="no">Cerrar</button><button class="pri" data-x="print" disabled>🖨️ Guardar como PDF</button></div></div>
    <div class="tiny dim">En la ventana de impresión elige <b>Destino: Guardar como PDF</b>, márgenes <b>Ninguno</b> y activa <b>Gráficos de fondo</b>. En el celular usa una computadora para mejor resultado.</div>
    <iframe id="pdfFrame" class="pdfframe"></iframe>`, { full: true });
  const fr = bg.querySelector('#pdfFrame');
  const onMsg = e => { if (e.data?.paged === 'err') bg.querySelector('#pdfSt').textContent = 'Error al paginar: ' + e.data.msg; if (e.data?.paged === 'ok') { bg.querySelector('#pdfSt').textContent = `${e.data.pages} páginas`; bg.querySelector('[data-x=print]').disabled = false; } };
  window.addEventListener('message', onMsg);
  bg.querySelector('[data-x=no]').onclick = () => { window.removeEventListener('message', onMsg); bg.remove(); };
  bg.querySelector('[data-x=print]').onclick = () => fr.contentWindow.print();
  fr.srcdoc = html;
}, 'Preparando…');

/* ---------- EPUB 3 ---------- */
function xhtml(html) { const d = document.implementation.createHTMLDocument(''); d.body.innerHTML = html; return [...d.body.childNodes].map(n => n.nodeType === 1 ? new XMLSerializer().serializeToString(n).replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '') : esc(n.textContent)).join(''); }
ACT.expEPUB = el => busy(el, async () => {
  const b = cur(); const z = new JSZip(); const id = 'urn:uuid:' + (b.epubId ||= crypto.randomUUID()); touch(b);
  const lang = b.meta?.language || 'es'; const chs = exportChapters(b).filter(c => c.role !== 'indice');
  z.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  z.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  z.file('OEBPS/styles.css', `body{font-family:serif;line-height:1.5;margin:0 4%}h1{text-align:center;font-size:1.6em;margin:2.5em 0 .3em}.n{text-align:center;letter-spacing:.2em;color:#666;margin-top:3em}.sub{text-align:center;font-style:italic;color:#555;margin-bottom:2em}p{margin:0;text-indent:1.3em;text-align:justify}h2+p,h3+p,h1+p,.sub+p,blockquote+p,figure+p,p.first{text-indent:0}p.centro,p.sep{text-align:center;text-indent:0}p.nota{display:none}blockquote{margin:1em 1.5em;font-style:italic}figure{margin:1em 0;text-align:center}img{max-width:100%}figcaption{font-size:.85em;font-style:italic}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:.2em .4em}aside.fn{font-size:.85em;margin-top:.4em}hr{border:0;text-align:center}hr:after{content:"* * *"}.tp{text-align:center;margin-top:30%}.tp .t{font-size:2em}.tp .a{margin-top:2em;text-transform:uppercase;letter-spacing:.1em}`);
  const man = [], spine = [], nav = []; let imgN = 0;
  const addImg = async (fid) => { const x = await getFileBlob(b, fid); if (!x) return null; const ext = (x.type || '').includes('png') ? 'png' : (x.type || '').includes('webp') ? 'webp' : (x.type || '').includes('gif') ? 'gif' : 'jpg'; const name = `img/i${++imgN}.${ext}`; z.file('OEBPS/' + name, x); man.push(`<item id="i${imgN}" href="${name}" media-type="image/${ext === 'jpg' ? 'jpeg' : ext}"/>`); return name; };
  const page = (title, body) => `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}"><head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" href="styles.css"/></head><body>${body}</body></html>`;
  if (b.coverImg) { const x = await getFileBlob(b, b.coverImg); if (x) { const ext = (x.type || '').includes('png') ? 'png' : 'jpg'; z.file(`OEBPS/cover.${ext}`, x); man.push(`<item id="cover-img" href="cover.${ext}" media-type="image/${ext === 'png' ? 'png' : 'jpeg'}" properties="cover-image"/>`); z.file('OEBPS/cover.xhtml', page('Portada', `<div style="text-align:center"><img src="cover.${ext}" alt="Portada"/></div>`)); man.push('<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>'); spine.push('<itemref idref="cover" linear="yes"/>'); } }
  z.file('OEBPS/titulo.xhtml', page(b.name, `<div class="tp"><div class="t">${esc(b.name)}</div>${b.subtitle ? `<div class="sub">${esc(b.subtitle)}</div>` : ''}<div class="a">${esc(b.author || '')}</div></div>${chs.some(c => c.role === 'creditos') ? '' : `<div style="margin-top:4em;font-size:.8em">${xhtml(creditsHTML(b))}</div>`}`));
  man.push('<item id="titulo" href="titulo.xhtml" media-type="application/xhtml+xml"/>'); spine.push('<itemref idref="titulo"/>');
  man.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'); spine.push('<itemref idref="nav"/>');
  let k = 0;
  for (const c of chs) {
    k++; const d = document.createElement('div'); d.innerHTML = c.html || '';
    d.querySelectorAll('mark').forEach(m => m.replaceWith(...m.childNodes));
    for (const img of d.querySelectorAll('img[data-fid]')) { const src = await addImg(img.dataset.fid); if (src) { img.setAttribute('src', src); img.removeAttribute('data-fid'); img.setAttribute('alt', img.getAttribute('alt') || ''); } else img.remove(); }
    const notes = []; d.querySelectorAll('sup.fn').forEach((s, i) => { notes.push(s.dataset.fn); const a = document.createElement('a'); a.setAttribute('href', `#n${i + 1}`); a.id = `r${i + 1}`; a.setAttribute('epub:type', 'noteref'); a.innerHTML = `<sup>${i + 1}</sup>`; s.replaceWith(a); });
    const n = chapterNumber(b, c);
    const body = `<section epub:type="${c.kind === 'chapter' ? 'chapter' : c.kind === 'front' ? 'frontmatter' : 'backmatter'}">${n ? `<div class="n">${n}</div>` : ''}<h1>${esc(c.title)}</h1>${c.subtitle ? `<div class="sub">${esc(c.subtitle)}</div>` : ''}${xhtml(d.innerHTML)}${notes.length ? `<hr/>${notes.map((t, i) => `<aside class="fn" epub:type="footnote" id="n${i + 1}"><p><a href="#r${i + 1}">${i + 1}.</a> ${esc(t)}</p></aside>`).join('')}` : ''}</section>`;
    z.file(`OEBPS/c${k}.xhtml`, page(c.title, body)); man.push(`<item id="c${k}" href="c${k}.xhtml" media-type="application/xhtml+xml"/>`); spine.push(`<itemref idref="c${k}"/>`); nav.push(`<li><a href="c${k}.xhtml">${n ? n + '. ' : ''}${esc(c.title)}</a></li>`);
  }
  z.file('OEBPS/nav.xhtml', page('Índice', `<nav epub:type="toc" id="toc"><h1>Índice</h1><ol>${nav.join('')}</ol></nav>`));
  const m = b.meta || {};
  z.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${id}</dc:identifier><dc:title>${esc(b.name)}</dc:title>${b.subtitle ? `<meta property="title-type">main</meta>` : ''}<dc:creator>${esc(b.author || 'Autor')}</dc:creator><dc:language>${lang}</dc:language>${m.publisher ? `<dc:publisher>${esc(m.publisher)}</dc:publisher>` : ''}${m.synopsis ? `<dc:description>${esc(m.synopsis)}</dc:description>` : ''}${m.isbn ? `<dc:source>urn:isbn:${esc(m.isbn)}</dc:source>` : ''}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>${b.coverImg ? '<meta name="cover" content="cover-img"/>' : ''}</metadata><manifest><item id="css" href="styles.css" media-type="text/css"/>${man.join('')}</manifest><spine>${spine.join('')}</spine></package>`);
  downloadBlob(await z.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' }), safeName(b.name) + '.epub'); toast('EPUB listo ✔', 'ok');
}, 'Armando EPUB…');

/* ---------- Word (.docx) ---------- */
const xe = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
ACT.expDOCX = el => busy(el, async () => {
  const b = cur(); const L = layoutOf(b); const z = new JSZip(); const chs = exportChapters(b).filter(c => c.role !== 'indice');
  const notes = []; const rels = []; let relN = 10, imgN = 0; const body = [];
  const run = (t, f = {}) => t ? `<w:r>${f.b || f.i || f.u || f.sup ? `<w:rPr>${f.b ? '<w:b/>' : ''}${f.i ? '<w:i/>' : ''}${f.u ? '<w:u w:val="single"/>' : ''}${f.sup ? '<w:vertAlign w:val="superscript"/>' : ''}</w:rPr>` : ''}<w:t xml:space="preserve">${xe(t)}</w:t></w:r>` : '';
  const runs = async (node, f = {}) => { let out = ''; for (const n of node.childNodes) { if (n.nodeType === 3) out += run(n.textContent.replace(/​/g, ''), f); else if (n.nodeType === 1) { const t = n.tagName; if (t === 'BR') out += '<w:r><w:br/></w:r>'; else if (t === 'SUP' && n.classList.contains('fn')) { notes.push(n.dataset.fn); out += `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${notes.length}"/></w:r>`; } else if (t === 'IMG') out += await imgRun(n); else out += await runs(n, { ...f, b: f.b || /^(B|STRONG)$/.test(t), i: f.i || /^(I|EM)$/.test(t), u: f.u || t === 'U', sup: f.sup || t === 'SUP' }); } } return out; };
  const imgRun = async img => { const x = await getFileBlob(b, img.dataset.fid); if (!x) return ''; const ext = (x.type || '').includes('png') ? 'png' : 'jpeg'; const name = `image${++imgN}.${ext === 'jpeg' ? 'jpg' : 'png'}`; z.file('word/media/' + name, x); const rid = 'rId' + (++relN); rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`); let w = 1, h = 1; try { const bm = await createImageBitmap(x); w = bm.width; h = bm.height; } catch (e) { } const maxW = (parseFloat(TRIMS[L.trim][0]) - L.mIn - L.mOut) * 360000; const cx = Math.round(Math.min(maxW, w * 9525)), cy = Math.round(cx * h / w); return `<w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${imgN}" name="Imagen ${imgN}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${imgN}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };
  const para = (style, inner, extra = '') => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>${inner}</w:p>`;
  body.push(para('Title', run(b.name)), b.subtitle ? para('Subtitle', run(b.subtitle)) : '', b.author ? para('Subtitle', run(b.author)) : '');
  for (const c of chs) {
    const n = chapterNumber(b, c);
    body.push(para('Heading1', run((n ? n + '. ' : '') + c.title), '<w:pageBreakBefore/>'));
    if (c.subtitle) body.push(para('Subtitle', run(c.subtitle)));
    const d = document.createElement('div'); d.innerHTML = c.html || ''; blockify(d); d.querySelectorAll('mark').forEach(m => m.replaceWith(...m.childNodes));
    for (const el of d.children) {
      const t = el.tagName;
      if (t === 'H2') body.push(para('Heading2', await runs(el))); else if (t === 'H3') body.push(para('Heading3', await runs(el))); else if (t === 'H4') body.push(para('Heading4', await runs(el)));
      else if (t === 'BLOCKQUOTE') { for (const p of el.querySelectorAll('p').length ? el.querySelectorAll('p') : [el]) body.push(para('Quote', await runs(p))); }
      else if (t === 'UL' || t === 'OL') { let i = 0; for (const li of el.querySelectorAll(':scope>li')) body.push(para('ListParagraph', run(t === 'UL' ? '• ' : `${++i}. `) + await runs(li))); }
      else if (t === 'HR') body.push(para('Center', run('✦ ✦ ✦')));
      else if (t === 'FIGURE') { const img = el.querySelector('img'); body.push(para('Center', img ? await imgRun(img) : '')); const cap = el.querySelector('figcaption'); if (cap) body.push(para('Caption', await runs(cap))); }
      else if (t === 'TABLE') { const rows = [...el.querySelectorAll('tr')]; body.push(`<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr>${(await Promise.all(rows.map(async r => `<w:tr>${(await Promise.all([...r.children].map(async c => `<w:tc><w:p>${await runs(c, { b: c.tagName === 'TH' })}</w:p></w:tc>`))).join('')}</w:tr>`))).join('')}</w:tbl>`); }
      else if (t === 'P' && el.classList.contains('nota')) continue;
      else body.push(para(el.classList.contains('centro') || el.classList.contains('sep') ? 'Center' : '', await runs(el)));
    }
  }
  const [W, H] = TRIMS[L.trim].map(v => Math.round(parseFloat(v) / 2.54 * 1440)); const tw = cm => Math.round(cm / 2.54 * 1440);
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  z.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(b.name)}</dc:title><dc:creator>${xe(b.author || '')}</dc:creator><dc:language>${xe(b.meta?.language || 'es')}</dc:language></cp:coreProperties>`);
  z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>${rels.join('')}</Relationships>`);
  const fnx = notes.map((t, i) => `<w:footnote w:id="${i + 1}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> ${xe(t)}</w:t></w:r></w:p></w:footnote>`).join('');
  z.file('word/footnotes.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${fnx}</w:footnotes>`);
  const fontX = L.font === 'Inter' ? 'Calibri' : L.font.includes('Garamond') ? 'Garamond' : L.font === 'Libre Baskerville' ? 'Baskerville Old Face' : 'Georgia';
  const st = (id, name, ppr, rpr, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>${extra}<w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  z.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${fontX}" w:hAnsi="${fontX}" w:cs="${fontX}"/><w:sz w:val="${Math.round(L.size * 2)}"/><w:lang w:val="${xe(b.meta?.language || 'es')}-MX"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="${Math.round(L.leading * 240)}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr>${L.indent ? '<w:ind w:firstLine="400"/>' : '<w:spacing w:after="120"/>'}${L.justify ? '<w:jc w:val="both"/>' : ''}</w:pPr></w:style>
${st('Title', 'Title', '<w:jc w:val="center"/><w:spacing w:before="2400" w:after="240"/><w:ind w:firstLine="0"/>', '<w:b/><w:sz w:val="56"/>')}${st('Subtitle', 'Subtitle', '<w:jc w:val="center"/><w:spacing w:after="240"/><w:ind w:firstLine="0"/>', '<w:i/><w:sz w:val="28"/>')}
${st('Heading1', 'heading 1', '<w:keepNext/><w:jc w:val="center"/><w:spacing w:before="1800" w:after="600"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="40"/>')}${st('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="360" w:after="160"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="30"/>')}${st('Heading3', 'heading 3', '<w:keepNext/><w:spacing w:before="280" w:after="120"/><w:ind w:firstLine="0"/><w:outlineLvl w:val="2"/>', '<w:b/><w:i/><w:sz w:val="26"/>')}${st('Heading4', 'heading 4', '<w:keepNext/><w:spacing w:before="200" w:after="80"/><w:ind w:firstLine="0"/>', '<w:b/>')}
${st('Quote', 'Quote', '<w:ind w:left="720" w:right="720" w:firstLine="0"/><w:spacing w:before="120" w:after="120"/>', '<w:i/>')}${st('ListParagraph', 'List Paragraph', '<w:ind w:left="360" w:hanging="360" w:firstLine="0"/>', '')}${st('Center', 'Centrado', '<w:jc w:val="center"/><w:ind w:firstLine="0"/><w:spacing w:before="120" w:after="120"/>', '')}${st('Caption', 'caption', '<w:jc w:val="center"/><w:ind w:firstLine="0"/><w:spacing w:after="200"/>', '<w:i/><w:sz w:val="18"/>')}${st('FootnoteText', 'footnote text', '<w:ind w:firstLine="0"/><w:jc w:val="left"/>', '<w:sz w:val="18"/>')}
<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr></w:style></w:styles>`);
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body.join('')}<w:sectPr><w:footnotePr><w:numFmt w:val="decimal"/></w:footnotePr><w:pgSz w:w="${W}" w:h="${H}"/><w:pgMar w:top="${tw(L.mTop)}" w:right="${tw(L.mOut)}" w:bottom="${tw(L.mBot)}" w:left="${tw(L.mIn)}" w:header="500" w:footer="500" w:gutter="0"/><w:mirrorMargins/></w:sectPr></w:body></w:document>`);
  downloadBlob(await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), safeName(b.name) + '.docx'); toast('Word listo ✔', 'ok');
}, 'Armando Word…');

/* ---------- Markdown / TXT / HTML ---------- */
function htmlToMd(html) { const d = document.createElement('div'); d.innerHTML = html; const walk = n => [...n.childNodes].map(x => { if (x.nodeType === 3) return x.textContent; if (x.nodeType !== 1) return ''; const t = x.tagName, inner = walk(x); return ({ H2: `\n## ${inner}\n\n`, H3: `\n### ${inner}\n\n`, H4: `\n#### ${inner}\n\n`, P: `${inner}\n\n`, B: `**${inner}**`, STRONG: `**${inner}**`, I: `*${inner}*`, EM: `*${inner}*`, BLOCKQUOTE: inner.trim().split('\n').map(l => '> ' + l).join('\n') + '\n\n', LI: `- ${inner.trim()}\n`, UL: inner + '\n', OL: inner + '\n', BR: '  \n', HR: '\n* * *\n\n', A: `[${inner}](${x.getAttribute('href') || ''})`, SUP: x.dataset.fn ? `^[${x.dataset.fn}]` : inner, MARK: inner, FIGCAPTION: `*${inner}*\n\n` })[t] ?? inner; }).join(''); return walk(d).replace(/\n{3,}/g, '\n\n').trim(); }
ACT.expMD = () => { const b = cur(); const md = `# ${b.name}\n${b.subtitle ? `\n*${b.subtitle}*\n` : ''}${b.author ? `\n${b.author}\n` : ''}\n` + exportChapters(b).filter(c => c.role !== 'indice').map(c => `\n# ${chapterNumber(b, c) ? chapterNumber(b, c) + '. ' : ''}${c.title}\n\n${htmlToMd(c.html || '')}\n`).join(''); downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), safeName(b.name) + '.md'); };
ACT.expTXT = () => { const b = cur(); const t = `${b.name.toUpperCase()}\n${b.subtitle || ''}\n${b.author || ''}\n\n` + exportChapters(b).filter(c => c.role !== 'indice').map(c => `\n\n${(chapterNumber(b, c) ? chapterNumber(b, c) + '. ' : '') + c.title.toUpperCase()}\n\n${htmlToText(c.html || '')}`).join(''); downloadBlob(new Blob([t], { type: 'text/plain;charset=utf-8' }), safeName(b.name) + '.txt'); };
ACT.expHTML = async el => busy(el, async () => { const b = cur(); const L = layoutOf(b); const d = document.createElement('div'); d.innerHTML = await bookBodyHTML(b, { ...L, toc: true }); for (const img of d.querySelectorAll('img')) { if (!img.src.startsWith('blob:')) continue; const bl = await (await fetch(img.src)).blob(); img.src = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(bl); }); } d.querySelectorAll('.fn').forEach(s => { s.outerHTML = `<sup title="${esc(s.textContent)}">*</sup>`; }); const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(b.name)}</title><link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(L.font)}:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet"><style>body{max-width:42em;margin:0 auto;padding:2em 1.2em;font-family:'${L.font}',Georgia,serif;font-size:19px;line-height:1.65;color:#1d1d1d;background:#fbf8f2}section{margin:4em 0}.ch-head{text-align:center;margin:3em 0}.ch-head .t{font-size:2em}.n{letter-spacing:.2em;color:#777}p{margin:0 0 .9em}blockquote{font-style:italic;margin:1em 2em}img{max-width:100%}.toc a{color:inherit}.toc li a::after{content:''}.dots{display:none}.portadilla{text-align:center;margin:20vh 0}.portadilla .t{font-size:2.6em}</style></head><body>${d.innerHTML}</body></html>`; downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), safeName(b.name) + '.html'); }, 'Armando…');
