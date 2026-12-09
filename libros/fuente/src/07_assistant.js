/* =====================================================================
   ASISTENTE CLAUDE — chat con todo tu libro y tus materiales,
   y herramientas grandes: estructura, escribir capítulos en lote,
   coherencia, contraportada, títulos, “¿qué falta?”
   ===================================================================== */
const AI_TOOLS = [
  ['acomodar', '🪄', 'Acomodar mi base', 'Sube o pega lo que ya tienes y Claude lo reparte: ficha, cerebro, capítulos y el cerebro de cada uno.'],
  ['advice', '💡', 'Consejos para el libro', 'Con todo tu cerebro y materiales: qué falta, qué mejorar y el siguiente paso.'],
  ['research', '🔎', 'Investigar en internet', 'Claude busca y lee fuentes; el informe con links queda en el cerebro.'],
  ['outline', '🗂️', 'Crear la estructura', 'Índice completo con partes, capítulos y sinopsis, a partir de tu ficha y tus materiales.'],
  ['batch', '✍️', 'Escribir capítulos vacíos', 'Claude redacta uno por uno los capítulos que aún no tienen texto.'],
  ['gaps', '🔍', '¿Qué le falta al libro?', 'Compara tus materiales con lo escrito: temas sin cubrir, capítulos flojos, datos por verificar.'],
  ['coherence', '🧐', 'Revisión de coherencia', 'Contradicciones, repeticiones entre capítulos, saltos de lógica y tono.'],
  ['blurb', '📣', 'Contraportada y descripción', 'Texto de contraportada, descripción para Amazon y biografía corta del autor.'],
  ['titles', '🏷️', 'Ideas de título', '10 títulos y subtítulos con distintos enfoques.'],
];
VIEWS.claude = () => {
  const b = cur(); const chat = b.chat || [];
  const nMat = (b.materials || []).filter(m => m.useAI && m.chars).length;
  return `<div class="head"><div><h1>🤖 Asistente Claude</h1><p class="muted">Conoce tu ficha, tu estructura, tus fichas y ${plural(nMat, 'material', 'materiales')}. Modo: <b>${usingCC() ? 'tu Claude Code (automático)' : isPremium() ? 'tu plan de Claude (copiar y pegar)' : 'API (automático, cobro por uso)'}</b></p></div><div class="row">${ccPill()}${chat.length ? '<button class="sm" data-a="chatClear">🧹 Nueva conversación</button>' : ''}</div></div>
  <div class="aitools">${AI_TOOLS.map(([k, i, t, d]) => `<div class="aitool" data-a="aiTool" data-k="${k}"><span class="ai-i">${i}</span><div><b>${t}</b><div class="tiny muted">${d}</div></div></div>`).join('')}</div>
  <div class="chat" id="chat">${chat.length ? chat.map((m, i) => chatMsg(m, i)).join('') : `<div class="empty small">Pregúntale lo que quieras sobre tu libro: “¿qué dicen mis materiales sobre X?”, “dame 5 ejemplos para el capítulo 3”, “escribe una introducción más impactante”, “¿está bien ordenado mi índice?”</div>`}</div>
  <div class="chatin"><textarea id="chatQ" placeholder="Escribe tu pregunta o petición… (Enter envía, Shift+Enter nueva línea)" rows="2"></textarea>
    <div class="col" style="gap:6px"><select id="chatCap" title="Capítulo de referencia" style="min-height:36px;padding:4px 8px;font-size:13px"><option value="">Sin capítulo en especial</option>${readingOrder(b).map(c => `<option value="${c.id}">${esc(chapterLabel(b, c).slice(0, 40))}</option>`).join('')}</select><button class="pri" data-a="chatSend">Enviar</button></div></div>`;
};
function chatMsg(m, i) {
  if (m.role === 'user') return `<div class="msg user"><div class="bub">${esc(m.text).replace(/\n/g, '<br>')}</div></div>`;
  return `<div class="msg ai"><div class="bub page preview">${textToHtml(m.text)}</div><div class="row msgacts"><button class="sm" data-a="chatCopy" data-i="${i}">📋 Copiar</button><button class="sm" data-a="chatIns" data-i="${i}">➕ Al capítulo…</button><button class="sm" data-a="chatNewCap" data-i="${i}">📄 Nuevo capítulo</button><button class="sm" data-a="chatNote" data-i="${i}">🗒️ Guardar como nota</button><button class="sm" data-a="chatIdea" data-i="${i}">💡 A ideas</button></div></div>`;
}
AFTER.claude = () => {
  const q = $('#chatQ'); if (q) q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACT.chatSend($('[data-a=chatSend]')); } };
  const ch = $('#chat'); if (ch) ch.scrollTop = ch.scrollHeight;
};
ACT.chatClear = async () => { const b = cur(); if (!await confirmBox('Se borra la conversación (tu libro no cambia).', { ok: 'Borrar conversación', danger: false })) return; b.chat = []; touch(b); render(); };
ACT.chatSend = el => {
  const b = cur(); const q = $('#chatQ').value.trim(); if (!q) return; const cid = $('#chatCap').value; const c = cid ? chapterById(b, cid) : null;
  return busy(el, async () => {
    (b.chat ||= []).push({ role: 'user', text: q, at: Date.now() }); touch(b);
    $('#chat').insertAdjacentHTML('beforeend', chatMsg(b.chat.at(-1), b.chat.length - 1)); $('#chatQ').value = '';
    const ctx = await bookContext(b, { materials: 60000, chapters: c ? 0 : 0, query: q, current: c });
    const hist = b.chat.slice(-12, -1).map(m => `${m.role === 'user' ? 'AUTOR' : 'CLAUDE'}: ${m.text.slice(0, 4000)}`).join('\n\n');
    const chText = c ? `\n\nCAPÍTULO DE REFERENCIA "${chapterLabel(b, c)}":\n${htmlToText(c.html).slice(0, 40000)}` : '';
    const { text } = await ai(`${ctx}${chText}\n\n${hist ? 'CONVERSACIÓN PREVIA:\n' + hist + '\n\n' : ''}PETICIÓN DEL AUTOR: ${q}\n\nResponde en español como coautor y editor experto. Usa los materiales cuando apliquen y dilo (“según tu material X…”). No inventes datos ni citas. Formato: párrafos, "## " para subtítulos y "- " para listas.`, { system: 'Eres el editor y coautor de un libro profesional. Eres claro, concreto y honesto.', title: 'Asistente: ' + q.slice(0, 40), max_tokens: 8000 });
    b.chat.push({ role: 'ai', text: text.trim(), at: Date.now() }); if (b.chat.length > 80) b.chat = b.chat.slice(-80); touch(b); render();
  }, 'Claude pensando…');
};
const chatText = el => cur().chat[+el.dataset.i]?.text || '';
ACT.chatCopy = async el => { try { await navigator.clipboard.writeText(chatText(el)); toast('Copiado'); } catch (e) { } };
ACT.chatIns = async el => { const b = cur(); const id = await choiceBox('¿A qué capítulo lo agrego?', 'Se agrega al final del capítulo.', readingOrder(b).map(c => ({ label: esc(chapterLabel(b, c)), value: c.id }))); if (!id) return; const c = chapterById(b, id); await saveVersion(b, c, 'antes de agregar del asistente'); c.html += textToHtml(chatText(el)); c.words = wordsOfHtml(c.html); touch(b); toast('Agregado ✔', 'ok'); };
ACT.chatNewCap = async el => { const b = cur(); const t = chatText(el); const title = await promptBox('Título del nuevo capítulo', (t.match(/^#{1,2}\s+(.+)$/m) || [])[1] || 'Nuevo capítulo'); if (!title) return; const c = newChapter({ title, html: textToHtml(t), status: 'borrador' }); c.words = wordsOfHtml(c.html); b.chapters.splice(b.chapters.map(x => x.kind).lastIndexOf('chapter') + 1 || b.chapters.length, 0, c); touch(b); go(blink(b, 'cap', c.id)); };
ACT.chatNote = async el => { const b = cur(); const t = chatText(el); const m = { id: uid('m_'), name: 'Del asistente · ' + t.replace(/[#*\n]/g, ' ').trim().slice(0, 50), kind: 'note', createdAt: Date.now(), tags: ['asistente'], note: '', useAI: true, status: 'listo' }; b.materials.unshift(m); await setMatText(b, m, t); toast('Guardado en Materiales ✔', 'ok'); };
ACT.chatIdea = el => { const b = cur(); (b.ideas ||= []).unshift({ id: uid('i_'), text: chatText(el).slice(0, 4000), done: false, at: Date.now() }); touch(b); toast('Guardado en Ideas ✔', 'ok'); };

/* ---------------- herramientas grandes ---------------- */
ACT.aiTool = el => { const k = el.dataset.k; ({ acomodar: () => ACT.acomodarOpen(), advice: () => ACT.brAdvice({ dataset: { c: '' } }), research: () => ACT.brResearch({ dataset: { c: '' } }), outline: () => ACT.aiOutline(el), batch: aiBatch, gaps: () => aiReport('gaps'), coherence: () => aiReport('coherence'), blurb: () => aiReport('blurb'), titles: () => aiReport('titles') })[k]?.(); };
ACT.aiOutline = async el => {
  const b = cur(); const has = b.chapters.some(c => (c.words || 0) > 30);
  const how = await promptBox('Estructura con Claude', '', { multiline: true, label: 'Opcional: cuántos capítulos, partes, enfoque (ej. “12 capítulos en 3 partes, de lo básico a lo avanzado”). Usará tu ficha y materiales.', ok: 'Crear estructura' });
  if (how == null) return;
  const ctx = await bookContext(b, { materials: 90000, chapters: 0, query: how + ' ' + (b.meta?.synopsis || '') });
  const r = await aiJSON(`${ctx}\n\nTAREA: Diseña la mejor estructura para este libro (como un editor profesional). ${how}\n${has ? 'Ya hay capítulos escritos: respétalos y ubícalos (usa su título exacto en "keep").' : ''}\nJSON: {"parts":[{"title":"Parte I: …"}],"front":[{"role":"introduccion|prologo|prefacio|dedicatoria|epigrafe","title":"","synopsis":""}],"chapters":[{"title":"","subtitle":"","synopsis":"2-3 oraciones","part":0,"goal":3000,"keep":"título exacto de un capítulo existente o vacío","materials":["nombre de material relevante"]}],"back":[{"role":"conclusion|epilogo|glosario|bibliografia|agradecimientos|autor|apendice","title":"","synopsis":""}]}`, { title: 'Diseñando la estructura', max_tokens: 10000 });
  const bg = modal(`<h2>🗂️ Estructura propuesta</h2><div class="outline">${(r.front || []).map(x => `<div class="ol fm">📜 ${esc(x.title)}</div>`).join('')}
    ${(r.chapters || []).map((x, i) => { const p = (r.parts || [])[x.part]; const showP = p && (i === 0 || r.chapters[i - 1].part !== x.part); return `${showP ? `<div class="ol pt">${esc(p.title)}</div>` : ''}<div class="ol"><b>${i + 1}. ${esc(x.title)}</b>${x.keep ? ' <span class="chip ok">ya escrito</span>' : ''}<div class="tiny muted">${esc(x.subtitle ? x.subtitle + ' — ' : '')}${esc(x.synopsis || '')}</div></div>`; }).join('')}
    ${(r.back || []).map(x => `<div class="ol fm">📚 ${esc(x.title)}</div>`).join('')}</div>
    <div class="alert info small">“Aplicar” reorganiza tu libro: los capítulos escritos se conservan (los que no aparezcan quedan al final del cuerpo), y los nuevos se crean vacíos con su sinopsis listos para escribir.</div>
    <div class="acts"><button data-x="no">Descartar</button><button class="pri" data-x="ok">Aplicar estructura</button></div>`, { wide: true });
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=ok]').onclick = () => {
    const old = [...b.chapters]; const used = new Set(); const take = t => { const c = old.find(x => !used.has(x) && t && norm(x.title) === norm(t)); if (c) used.add(c); return c; };
    const parts = (r.parts || []).map(p => ({ id: uid('p_'), title: String(p.title || 'Parte') }));
    const mk = (x, kind) => { const ex = take(x.keep) || (kind !== 'chapter' ? old.find(o => !used.has(o) && o.kind === kind && o.role && o.role === x.role) : null); if (ex) used.add(ex); const c = ex || newChapter({ title: x.title, kind, role: x.role || '' }); c.kind = kind; if (!ex || !c.synopsis) c.synopsis = x.synopsis || c.synopsis; if (x.subtitle && !c.subtitle) c.subtitle = x.subtitle; if (!ex) c.title = x.title || c.title; if (x.goal && !c.goal) c.goal = +x.goal || 0; c.partId = kind === 'chapter' && parts[x.part] ? parts[x.part].id : null;
      for (const mn of x.materials || []) { const mt = (b.materials || []).find(m => norm(m.name).includes(norm(mn)) || norm(mn).includes(norm(m.name))); if (mt) { mt.chapterIds ||= []; if (!mt.chapterIds.includes(c.id)) mt.chapterIds.push(c.id); } } return c; };
    const front = [...old.filter(c => c.kind === 'front' && c.role === 'dedicatoria'), ...(r.front || []).map(x => mk(x, 'front'))].filter((c, i, a) => a.indexOf(c) === i);
    const body = (r.chapters || []).map(x => mk(x, 'chapter')); const back = (r.back || []).map(x => mk(x, 'back'));
    const rest = old.filter(c => !used.has(c) && !front.includes(c) && (c.words || 0) > 0);
    b.parts = parts; b.chapters = [...front, ...body, ...rest.map(c => ({ ...c, kind: c.kind === 'back' ? 'back' : 'chapter', partId: null })), ...back];
    touch(b); bg.remove(); go(blink(b, 'estructura')); render(); toast('Estructura aplicada ✔ Ahora puedes escribir cada capítulo con 🤖.', 'ok');
  };
};
let BATCH = null;
async function aiBatch() {
  const b = cur(); const empty = readingOrder(b).filter(c => (c.words || 0) < 50 && !['indice', 'dedicatoria', 'creditos', 'epigrafe', 'portadilla', 'bibliografia', 'glosario'].includes(c.role));
  if (!empty.length) return toast('Todos los capítulos ya tienen texto ✔', 'ok');
  const bg = modal(`<h2>✍️ Escribir capítulos vacíos</h2><p class="small muted">Claude escribirá ${plural(empty.length, 'capítulo', 'capítulos')}, uno por uno, con tu ficha, estructura, sinopsis y materiales. Puedes seguir trabajando mientras tanto.</p>
    <div class="col" style="gap:6px;max-height:40vh;overflow:auto">${empty.map(c => `<label class="row nw small" style="gap:8px"><input type="checkbox" checked data-c="${c.id}"> ${esc(chapterLabel(b, c))} <span class="tiny dim">${c.synopsis ? '' : '(sin sinopsis)'}</span></label>`).join('')}</div>
    <label class="f">Extensión por capítulo (palabras)<input id="btW" type="number" value="2500" step="250"></label>
    ${isPremium() && !usingCC() ? '<div class="alert warn small">Estás en modo copiar y pegar: tendrás que pegar cada capítulo en Claude. Conecta tu Claude Code o el modo API para que sea automático.</div>' : ''}
    <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Empezar</button></div>`);
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=ok]').onclick = async () => {
    const ids = $$('[data-c]:checked', bg).map(x => x.dataset.c); const goal = +bg.querySelector('#btW').value || 2500; bg.remove();
    BATCH = { stop: false }; let n = 0;
    for (const id of ids) {
      if (BATCH.stop) break; const c = chapterById(b, id); if (!c) continue;
      const ctx = await bookContext(b, { materials: 60000, chapters: 8000, query: c.title + ' ' + (c.synopsis || ''), current: c, neighbors: true });
      try {
        const { text } = await ai(`${ctx}\n\nTAREA: Escribe el texto completo del capítulo "${c.title}"${c.subtitle ? ` (${c.subtitle})` : ''}. Sinopsis: ${c.synopsis || '(dedúcela de la estructura)'}. Notas: ${c.notes || '(ninguna)'}. Extensión: unas ${c.goal || goal} palabras. Usa los materiales; no inventes datos ni citas (si falta, escribe [VERIFICAR: …]). Respeta la guía de estilo. Formato: párrafos, "## " subtítulos, "- " listas; sin repetir el título.`, { title: `Escribiendo ${chapterLabel(b, c)} (${++n}/${ids.length})`, max_tokens: Math.min(48000, Math.round((c.goal || goal) * 2.2) + 2000), temperature: 0.8, job: { kind: 'draft', key: 'draft:' + c.id, meta: { bid: b.id, cid: c.id, link: blink(b, 'cap', c.id) }, link: blink(b, 'cap', c.id) } });
        await JOB_DONE.draft(b, { cid: c.id }, text);
      } catch (e) { if (e.message === 'Cancelado') break; toast(chapterLabel(b, c) + ': ' + e.message, 'err'); }
    }
    BATCH = null; toast('Escritura en lote terminada ✔', 'ok'); if (Route.view === 'estructura') render();
  };
}
async function aiReport(kind) {
  const b = cur();
  const all = readingOrder(b).map(c => `### ${chapterLabel(b, c)}\n${htmlToText(c.html)}`).join('\n\n');
  const P = {
    gaps: ['¿Qué le falta al libro?', 80000, `TEXTO ACTUAL DEL LIBRO:\n${all.slice(0, 120000)}\n\nTAREA: Como editor, compara lo que dicen los materiales con lo que ya está escrito. Lista con "## ": 1) Temas importantes de los materiales que aún no están en el libro (y en qué capítulo irían), 2) Capítulos flojos o cortos y qué agregarles, 3) Datos o afirmaciones que conviene verificar o citar, 4) Siguientes 5 pasos concretos.`],
    coherence: ['Revisión de coherencia', 20000, `TEXTO DEL LIBRO:\n${all.slice(0, 160000)}\n\nTAREA: Revisa la coherencia de todo el libro. Con "## " y viñetas: contradicciones (cita los capítulos), ideas repetidas entre capítulos, saltos de lógica u orden, cambios de tono o de voz, términos usados de forma distinta, y recomendaciones de reordenamiento. Sé específico.`],
    blurb: ['Contraportada y descripción', 20000, `INICIO DEL LIBRO:\n${all.slice(0, 30000)}\n\nTAREA: Escribe con "## " estas secciones: Contraportada (120-180 palabras, atrapante), Descripción para Amazon/tiendas (250-350 palabras con viñetas de beneficios), Frase gancho (1 línea), 7 palabras clave para tiendas, Biografía corta del autor (60 palabras, con [COMPLETAR] donde falten datos).`],
    titles: ['Ideas de título', 15000, `TAREA: Propón 10 títulos con subtítulo para este libro, con enfoques distintos (directo, provocador, de beneficio, poético, de pregunta…). Para cada uno: título, subtítulo y por qué funciona (1 línea). Marca tu favorito con ⭐.`],
  }[kind];
  const ctx = await bookContext(b, { materials: P[1], chapters: 0, query: b.meta?.synopsis || '' });
  const { text } = await ai(`${ctx}\n\n${P[2]}`, { title: P[0], max_tokens: 8000 });
  (b.chat ||= []).push({ role: 'user', text: '🧰 ' + P[0], at: Date.now() }, { role: 'ai', text: text.trim(), at: Date.now() }); touch(b);
  if (Route.view === 'claude') render(); else go(blink(b, 'claude'));
}
