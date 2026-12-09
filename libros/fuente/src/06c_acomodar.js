/* =====================================================================
   🪄 ACOMODAR MI BASE CON CLAUDE
   Subes o pegas la base del libro (uno o varios archivos, notas, todo junto)
   y Claude reparte cada parte donde va: ficha, cerebro general, partes,
   capítulos (texto ya escrito) y el cerebro de cada capítulo (notas, datos).
   No se pierde nada: lo que Claude no ubique va al cerebro general.
   ===================================================================== */
function htmlToMd(html) {
  const d = document.createElement('div'); d.innerHTML = cleanHtml(html); blockify(d); const out = [];
  const walk = el => { for (const n of el.children) { const t = n.tagName; const tx = n.textContent.replace(/\s+/g, ' ').trim();
    if (/^H[1-6]$/.test(t)) { if (tx) out.push('#'.repeat(Math.min(3, +t[1])) + ' ' + tx); }
    else if (t === 'UL' || t === 'OL') { let i = 0; out.push([...n.querySelectorAll(':scope>li')].map(li => (t === 'UL' ? '- ' : `${++i}. `) + li.textContent.replace(/\s+/g, ' ').trim()).join('\n')); }
    else if (t === 'BLOCKQUOTE') { if (tx) out.push('> ' + tx); }
    else if (t === 'TABLE') out.push([...n.querySelectorAll('tr')].map(r => [...r.children].map(c => c.textContent.trim()).join(' | ')).join('\n'));
    else if (t === 'DIV' || t === 'SECTION') walk(n);
    else if (tx) out.push(tx); } };
  walk(d); return out.join('\n\n');
}
/* parte el texto en bloques numerados (párrafos agrupados; los títulos van solos) */
function makeBlocks(sources) {
  const blocks = [];
  const totalParas = sources.reduce((a, s) => a + String(s.text || '').split(/\n\s*\n/).length, 0);
  const MAXB = totalParas > 1500 ? 1400 : totalParas > 700 ? 700 : 0; // libros enormes: agrupa párrafos para no pasarse
  const isHead = p => /^#{1,3}\s/.test(p) || (/^\s*(cap[ií]tulo|chapter|parte|secci[oó]n|pr[oó]logo|introducci[oó]n|ep[ií]logo|conclusi[oó]n)\b/i.test(p) && p.length < 140) || (p.length < 70 && !/[.,;:]$/.test(p) && p === p.toUpperCase() && /\p{L}{3}/u.test(p));
  for (const s of sources) {
    const paras = String(s.text || '').replace(/\r/g, '').split(/\n\s*\n|\n(?=#{1,3}\s)/).flatMap(p => p.length > 2500 ? p.split(/\n/) : [p]).map(p => p.trim()).filter(Boolean);
    let buf = [];
    const flush = () => { if (buf.length) { blocks.push({ src: s.name, text: buf.join('\n\n') }); buf = []; } };
    blocks.push({ src: s.name, text: `=== ${s.name} ===`, sep: true });
    for (const p of paras) {
      if (isHead(p)) { flush(); blocks.push({ src: s.name, text: p, head: true }); continue; }
      if (!MAXB || buf.join('\n\n').length + p.length > MAXB) flush();
      buf.push(p);
    }
    flush();
  }
  return blocks.map((x, i) => ({ ...x, n: i + 1 }));
}
function parseRefs(v, max) {
  const out = new Set(); const s = Array.isArray(v) ? v.join(',') : String(v || '');
  for (const part of s.split(/[,;\s]+/)) { const m = part.match(/^B?(\d+)(?:\s*[-–a]\s*B?(\d+))?$/i); if (!m) continue; const a = +m[1], z = m[2] ? +m[2] : a; for (let i = Math.max(1, Math.min(a, z)); i <= Math.min(max, Math.max(a, z)); i++) out.add(i); }
  return [...out].sort((a, b) => a - b);
}

ACT.acomodarOpen = async () => {
  const b0 = cur();
  const books = Object.values(S.libros).filter(x => !x.archived && !x.deleted);
  const bg = modal(`<h2>🪄 Acomodar mi base con Claude</h2>
    <p class="small muted" style="margin-top:0">Sube o pega <b>todo</b> lo que ya tienes (borradores, notas, índices, ideas, transcripciones…). Claude lo lee y lo acomoda solo: la ficha, el cerebro del libro, las partes, los capítulos con su texto y el cerebro de cada capítulo. <b>No se pierde nada</b>: lo que no sepa dónde va, queda en el cerebro general.</p>
    <label class="f">¿En qué libro?<select id="acB"><option value="">➕ Un libro nuevo</option>${books.map(x => `<option value="${x.id}" ${b0 && b0.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <div class="row" style="gap:8px;align-items:center"><button class="sm" id="acFiles">⬆️ Elegir archivos</button><span class="tiny dim" id="acFl">Word, PDF, TXT, EPUB, PowerPoint, fotos, audios…</span></div>
    <label class="f">…o pega aquí tu base<textarea id="acT" style="min-height:200px" placeholder="Pega lo que tengas, aunque esté desordenado."></textarea></label>
    <label class="f">Indicaciones para Claude (opcional)<input id="acI" placeholder="Ej. quiero 12 capítulos en 3 partes; lo de mi historia va en la introducción…"></label>
    <label class="row nw small" style="gap:8px"><input type="checkbox" id="acOver"> Reescribir también los datos de la ficha que ya tengas llenos</label>
    <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">🪄 Analizar con Claude</button></div>`, { wide: true });
  let files = [];
  bg.querySelector('#acFiles').onclick = async () => { const fs = await pickFiles({ multiple: true, accept: '*/*' }); if (fs.length) { files = fs; bg.querySelector('#acFl').textContent = fs.map(f => f.name).join(', '); } };
  bg.querySelector('[data-x=no]').onclick = () => bg.remove();
  bg.querySelector('[data-x=ok]').onclick = e => busy(e.target, async () => {
    const pasted = bg.querySelector('#acT').value.trim(); if (!files.length && !pasted) return toast('Sube un archivo o pega tu base', 'err');
    const opts = { bookId: bg.querySelector('#acB').value, extra: bg.querySelector('#acI').value.trim(), over: bg.querySelector('#acOver').checked };
    const sources = [];
    for (const f of files) {
      const kind = kindOf(f); e.target.innerHTML = `<span class="spin"></span> Leyendo ${esc(f.name)}…`;
      try {
        let text = '';
        if (kind === 'image') text = await ocrBlob(f);
        else if (kind === 'audio' || kind === 'video') text = await transcribeBlob(f, t => { e.target.innerHTML = `<span class="spin"></span> ${esc(f.name)}: ${esc(t)}`; });
        else { const r = await extractText(f, kind); text = r.html ? htmlToMd(r.html) : String(r.text || '').replace(/\[Página \d+\]\n?/g, ''); if (kind === 'pdf' && r.scanned) text = await ocrPdf(f, r.pages, () => { }); }
        if (text.trim()) sources.push({ name: f.name, text, file: f });
        else toast(`${f.name}: no encontré texto`, 'err');
      } catch (er) { toast(`${f.name}: ${er.message}`, 'err'); }
    }
    if (pasted) sources.push({ name: 'Texto pegado', text: pasted });
    if (!sources.length) return;
    bg.remove(); await acomodar(sources, opts);
  }, 'Leyendo…');
};

async function acomodar(sources, { bookId = '', extra = '', over = false } = {}) {
  let b = bookId ? S.libros[bookId] : null;
  const blocks = makeBlocks(sources); const N = blocks.length;
  const total = blocks.reduce((a, x) => a + x.text.length, 0); const big = total > 380000;
  const listing = blocks.map(x => x.sep ? `[B${x.n}] ${x.text}` : `[B${x.n}]${x.head ? ' (TÍTULO)' : ''} ${big && x.text.length > 600 ? x.text.slice(0, 600) + `… (${fmtN(countWords(x.text))} palabras)` : x.text}`).join('\n\n');
  const ctx = b ? await bookContext(b, { materials: 0, chapters: 0, brain: 8000, chapterBrain: 0 }) : '(Es un libro nuevo: todavía no tiene nada.)';
  const prompt = `Eres un editor de libros. El autor te da la BASE de su libro: material mezclado (texto ya escrito, notas, ideas, índices, datos, transcripciones…), partida en bloques numerados [B1]…[B${N}]. Tu trabajo: decidir DÓNDE VA cada bloque dentro de la app.

LO QUE YA EXISTE DEL LIBRO:
${ctx}

${extra ? `INDICACIONES DEL AUTOR: ${extra}\n` : ''}
BLOQUES:
${listing}

Responde SOLO con este JSON:
{
 "ficha": {"title":"","subtitle":"","author":"","genre":"","synopsis":"3-6 líneas","premise":"","goal":"qué se lleva el lector","audience":"","tone":"","voice":"","styleGuide":"reglas de estilo que se deducen","instructions":"instrucciones permanentes para quien escriba el libro, deducidas de lo que dice el autor"},
 "kind": "novela|noficcion|manual|academico|memorias|cuentos|poesia|infantil",
 "parts": [{"title":"Parte I: …"}],
 "front": [{"role":"dedicatoria|epigrafe|prologo|prefacio|introduccion","title":"","synopsis":"","text":"B3-B5","brain":"B6","instructions":""}],
 "chapters": [{"title":"","subtitle":"","synopsis":"2-4 líneas","part":0,"text":"B10-B18,B20","brain":"B19,B21","instructions":"lo que el autor pidió para ese capítulo"}],
 "back": [{"role":"epilogo|conclusion|agradecimientos|autor|apendice","title":"","synopsis":"","text":"","brain":"","instructions":""}],
 "general": "B1-B2,B40",
 "summary": "2-4 líneas: cómo lo acomodaste y qué falta"
}
REGLAS:
- "text" = bloques que YA son el texto escrito de ese capítulo (prosa lista para el lector). Van tal cual, en orden.
- "brain" = bloques que son notas, ideas, datos, apuntes, esquemas, fuentes o transcripciones para escribir ese capítulo.
- "general" = información de todo el libro (de qué trata, la historia del autor, público, ideas generales, índices…).
- Cada bloque va en UN solo lugar. Los bloques "=== archivo ===" y los TÍTULOS de capítulo no hace falta asignarlos. Si dudas, va a "general".
- Respeta el orden y los títulos que el autor ya trae; si no hay estructura clara, propón una buena con base en el contenido (crea capítulos aunque solo tengan "brain").
- "part" es el índice (0, 1, …) de "parts" o null. Si no hacen falta partes, deja "parts": [].
- En "ficha" deja "" lo que no se pueda deducir. No inventes datos.`;
  const plan = await aiJSON(prompt, { title: '🪄 Acomodando tu base', max_tokens: 16000 });
  if (!plan || typeof plan !== 'object') throw new Error('Claude no devolvió un plan');
  return acomodarPreview(b, plan, blocks, sources, { over });
}
function acomodarPreview(b, plan, blocks, sources, { over }) {
  const N = blocks.length; const used = new Set(); const words = refs => refs.reduce((a, i) => a + countWords(blocks[i - 1]?.text || ''), 0);
  const norm1 = x => ({ ...x, textR: parseRefs(x.text, N), brainR: parseRefs(x.brain, N) });
  const front = (plan.front || []).map(norm1), chs = (plan.chapters || []).map(norm1), back = (plan.back || []).map(norm1);
  for (const x of [...front, ...chs, ...back]) { x.textR = x.textR.filter(i => !used.has(i) && used.add(i)); x.brainR = x.brainR.filter(i => !used.has(i) && used.add(i)); }
  const gen = parseRefs(plan.general, N).filter(i => !used.has(i)); gen.forEach(i => used.add(i));
  const orphan = blocks.filter(x => !used.has(x.n) && !x.sep && !x.head).map(x => x.n); const general = [...gen, ...orphan].sort((a, c) => a - c);
  const row = (x, ic) => `<div class="crow"><div class="grow" style="min-width:0"><b class="ctitle">${ic} ${esc(x.title || FRONT[x.role] || BACK[x.role] || 'Sin título')}</b>${x.synopsis ? `<div class="tiny muted cl2">${esc(x.synopsis)}</div>` : ''}<div class="tiny dim">${x.textR.length ? `✍️ ${fmtN(words(x.textR))} palabras de texto` : 'sin texto aún'}${x.brainR.length ? ` · 🧠 ${fmtN(words(x.brainR))} palabras a su cerebro` : ''}${x.instructions ? ' · 📌 instrucciones' : ''}</div></div></div>`;
  const parts = plan.parts || [];
  const f = plan.ficha || {};
  const bg = modal(`<h2>🪄 Así lo acomodaría Claude</h2>
    ${plan.summary ? `<div class="alert info small">${esc(plan.summary)}</div>` : ''}
    <div class="grid2" style="margin-top:10px"><div class="col" style="max-height:52vh;overflow:auto">
      ${front.length ? `<h3>📜 Preliminares</h3>${front.map(x => row(x, '📜')).join('')}` : ''}
      ${parts.length ? parts.map((p, i) => `<h3>📚 ${esc(p.title)}</h3>${chs.filter(x => x.part === i).map(x => row(x, '📖')).join('')}`).join('') + (chs.some(x => x.part == null || !parts[x.part]) ? `<h3>📖 Capítulos</h3>${chs.filter(x => x.part == null || !parts[x.part]).map(x => row(x, '📖')).join('')}` : '') : `<h3>📖 Capítulos</h3>${chs.map(x => row(x, '📖')).join('')}`}
      ${back.length ? `<h3>🔚 Finales</h3>${back.map(x => row(x, '🔚')).join('')}` : ''}
    </div><div class="col">
      <div class="panelbox"><h3>🧠 Cerebro general</h3><div class="small">${fmtN(words(general))} palabras de información general${orphan.length ? ` (incluye ${orphan.length} bloques que Claude no ubicó)` : ''}.</div></div>
      <div class="panelbox"><h3>📖 Ficha</h3><div class="tiny muted">${['title', 'subtitle', 'author', 'genre', 'synopsis', 'audience', 'tone', 'styleGuide', 'instructions'].filter(k => f[k]).map(k => `<div><b>${{ title: 'Título', subtitle: 'Subtítulo', author: 'Autor', genre: 'Tema', synopsis: 'Sinopsis', audience: 'Lector', tone: 'Tono', styleGuide: 'Estilo', instructions: 'Instrucciones' }[k]}:</b> ${esc(String(f[k]).slice(0, 160))}</div>`).join('') || 'Sin datos nuevos'}</div><span class="tiny dim">${over ? 'Se reemplazan los datos que ya tengas.' : 'Solo se llenan los datos vacíos.'}</span></div>
      <div class="tiny dim">${b ? `Se agrega a “${esc(b.name)}”. Si un capítulo ya existe con el mismo título, se junta con él.` : 'Se crea un libro nuevo.'} Tus archivos originales se guardan en Materiales.</div>
    </div></div>
    <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">✔ Acomodar así</button></div>`, { wide: true });
  bg.querySelector('[data-x=no]').onclick = () => bg.remove();
  bg.querySelector('[data-x=ok]').onclick = e => busy(e.target, async () => { const nb = await acomodarApply(b, plan, blocks, sources, { front, chs, back, general, over }); bg.remove(); go(blink(nb, 'estructura')); toast('🪄 Listo: tu base quedó acomodada ✔', 'ok'); }, 'Acomodando…');
  return bg;
}
async function acomodarApply(b, plan, blocks, sources, { front, chs, back, general, over }) {
  const f = plan.ficha || {}; const isNew = !b;
  if (isNew) { b = newBook((f.title || '').trim() || sources[0]?.name?.replace(/\.\w+$/, '') || 'Mi libro', KINDS[plan.kind] ? plan.kind : 'noficcion'); S.libros[b.id] = b; }
  b.meta ||= {}; b.parts ||= []; b.chapters ||= []; b.materials ||= [];
  const put = (obj, k, v) => { v = String(v || '').trim(); if (v && (over || !String(obj[k] || '').trim())) obj[k] = v; };
  if (!isNew) put(b, 'name', f.title); put(b, 'subtitle', f.subtitle); put(b, 'author', f.author);
  for (const k of ['genre', 'synopsis', 'premise', 'goal', 'audience', 'tone', 'voice', 'styleGuide', 'instructions']) put(b.meta, k, f[k]);
  const txt = refs => refs.map(i => blocks[i - 1]?.text || '').filter(Boolean).join('\n\n');
  const partIds = (plan.parts || []).map(p => { const ex = b.parts.find(x => norm(x.title) === norm(p.title)); if (ex) return ex.id; const np = { id: uid('p_'), title: String(p.title || 'Parte') }; b.parts.push(np); return np.id; });
  const place = async (x, kind) => {
    const title = String(x.title || FRONT[x.role] || BACK[x.role] || 'Capítulo').trim();
    let c = b.chapters.find(y => y.kind === kind && norm(y.title) === norm(title)) || (x.role ? b.chapters.find(y => y.kind === kind && y.role === x.role && !(y.words > 0)) : null);
    if (!c) { c = newChapter({ title, kind, role: kind === 'chapter' ? undefined : (x.role || undefined) }); if (kind === 'front') b.chapters.splice(b.chapters.filter(y => y.kind === 'front').length ? b.chapters.map(y => y.kind).lastIndexOf('front') + 1 : 0, 0, c); else b.chapters.push(c); }
    if (x.subtitle && !c.subtitle) c.subtitle = x.subtitle; if (x.synopsis && (over || !c.synopsis)) c.synopsis = x.synopsis;
    if (x.instructions) c.instructions = (c.instructions ? c.instructions + '\n' : '') + x.instructions;
    if (kind === 'chapter' && x.part != null && partIds[x.part]) c.partId = partIds[x.part];
    const t = txt(x.textR); if (t) { const h = textToHtml(t.replace(/^#\s+.*\n+/, '')); c.html = (c.html && htmlToText(c.html).trim() ? c.html : '') + h; c.words = wordsOfHtml(c.html); if (c.status === 'idea') c.status = 'borrador'; }
    const br = txt(x.brainR); if (br) { const m = brainMat(b, c); const prev = await getMatText(b, m); await setMatText(b, m, (prev ? prev + '\n\n' : '') + br); }
  };
  for (const x of front) await place(x, 'front');
  for (const x of chs) await place(x, 'chapter');
  for (const x of back) await place(x, 'back');
  const g = txt(general); if (g) { const m = brainMat(b, null); const prev = await getMatText(b, m); await setMatText(b, m, (prev ? prev + '\n\n' : '') + `— Desde tu base (${new Date().toLocaleDateString('es-MX')}) —\n\n` + g); }
  for (const s of sources) {
    const m = { id: uid('m_'), name: '📥 Base: ' + s.name, kind: s.file ? kindOf(s.file) : 'note', createdAt: Date.now(), tags: ['base'], note: 'Archivo original de tu base (ya repartido en el libro; Claude no lo vuelve a leer para no duplicar).', useAI: false, status: 'listo', home: null, chapterIds: [] };
    if (s.file && s.file.size < 48e6) { m.fileId = await addFile(b, s.file, { role: 'material', raw: true }); m.type = s.file.type; m.size = s.file.size; }
    b.materials.push(m); await setMatText(b, m, s.text);
  }
  touch(b); renderSide(); return b;
}
