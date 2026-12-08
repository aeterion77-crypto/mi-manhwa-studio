/* =====================================================================
   FICHAS Y GLOSARIO · IDEAS Y NOTAS · REFERENCIAS · METAS Y PROGRESO
   ===================================================================== */
VIEWS.fichas = () => {
  const b = cur(); const ents = b.entities || []; const types = KINDS[b.kind]?.ents || ['concepto'];
  const all = [...new Set([...types, ...ents.map(e => e.type)])];
  const f = Route.a || '';
  const list = ents.filter(e => !f || e.type === f).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return `<div class="head"><div><h1>🧩 Fichas y glosario</h1><p class="muted">Personajes, conceptos, lugares, fuentes… Claude los respeta al escribir, y con ellos se arma el glosario.</p></div>
    <div class="row"><button data-a="entAI">🤖 Sacar fichas del libro</button><button data-a="entGlos">📚 Crear capítulo de glosario</button><button class="pri" data-a="entNew">＋ Ficha</button></div></div>
    <div class="row" style="margin-bottom:14px;gap:6px"><button class="sm ${!f ? 'pri' : ''}" data-a="go" data-to="${blink(b, 'fichas')}">Todas (${ents.length})</button>${all.map(t => `<button class="sm ${f === t ? 'pri' : ''}" data-a="go" data-to="${blink(b, 'fichas', t)}">${ENT_ICON[t] || '🧩'} ${t} (${ents.filter(e => e.type === t).length})</button>`).join('')}</div>
    <div class="cards">${list.map(e => `<div class="card col" style="gap:8px"><div class="row between"><b>${ENT_ICON[e.type] || '🧩'} ${esc(e.name)}</b><span class="chip">${esc(e.type)}</span></div>
      <div class="small muted" style="white-space:pre-wrap">${esc(e.description || '')}</div>${e.source ? `<span class="tiny dim">Fuente: ${esc(e.source)}</span>` : ''}
      <div class="row" style="gap:6px"><button class="sm" data-a="entEdit" data-id="${e.id}">✏️ Editar</button><button class="sm danger" data-a="entDel" data-id="${e.id}">🗑</button></div></div>`).join('') || '<div class="empty" style="grid-column:1/-1">Aún no hay fichas aquí.</div>'}</div>`;
};
function entForm(b, e) {
  return new Promise(res => {
    const types = [...new Set([...(KINDS[b.kind]?.ents || []), ...Object.keys(ENT_ICON)])];
    const bg = modal(`<h2>${e ? '✏️ Editar ficha' : '＋ Nueva ficha'}</h2><div class="grid2"><label class="f">Nombre<input id="enN" autofocus value="${esc(e?.name || '')}"></label><label class="f">Tipo<select id="enT">${types.map(t => `<option value="${t}" ${(e?.type || Route.a || types[0]) === t ? 'selected' : ''}>${ENT_ICON[t] || ''} ${t}</option>`).join('')}</select></label></div>
      <label class="f">Descripción / definición<textarea id="enD" style="min-height:160px">${esc(e?.description || '')}</textarea></label><label class="f">Fuente (opcional)<input id="enS" value="${esc(e?.source || '')}"></label>
      <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Guardar</button></div>`, { onClose: () => res(null) });
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(null); };
    bg.querySelector('[data-x=ok]').onclick = () => { const n = bg.querySelector('#enN').value.trim(); if (!n) return toast('Escribe un nombre', 'err'); bg.remove(); res({ name: n, type: bg.querySelector('#enT').value, description: bg.querySelector('#enD').value.trim(), source: bg.querySelector('#enS').value.trim() }); };
  });
}
ACT.entNew = async () => { const b = cur(); const r = await entForm(b, null); if (!r) return; (b.entities ||= []).push({ id: uid('e_'), ...r }); touch(b); render(); };
ACT.entEdit = async el => { const b = cur(); const e = b.entities.find(x => x.id === el.dataset.id); const r = await entForm(b, e); if (!r) return; Object.assign(e, r); touch(b); render(); };
ACT.entDel = async el => { const b = cur(); if (!await confirmBox('¿Borrar esta ficha?', { ok: 'Borrar' })) return; b.entities = b.entities.filter(x => x.id !== el.dataset.id); touch(b); render(); };
ACT.entAI = el => busy(el, async () => {
  const b = cur(); const txt = readingOrder(b).map(c => htmlToText(c.html)).join('\n\n').slice(0, 140000);
  const ctx = await bookContext(b, { materials: 20000, chapters: 0 });
  const r = await aiJSON(`${ctx}\n\nTEXTO DEL LIBRO:\n${txt}\n\nExtrae las fichas importantes del libro (${(KINDS[b.kind]?.ents || []).join(', ')}): términos que el lector necesita entender, personas/personajes, lugares, fuentes citadas. JSON: [{"type":"","name":"","description":"definición clara de 1-3 oraciones, fiel al libro"}] (máximo 40, sin repetir las que ya existen).`, { title: 'Fichas del libro', max_tokens: 8000 });
  let n = 0; for (const e of Array.isArray(r) ? r : []) { if (!e.name || (b.entities || []).some(x => norm(x.name) === norm(e.name))) continue; (b.entities ||= []).push({ id: uid('e_'), type: ENT_ICON[e.type] ? e.type : 'concepto', name: String(e.name), description: String(e.description || '') }); n++; }
  touch(b); render(); toast(`${n} fichas nuevas ✔`, 'ok');
}, 'Claude leyendo tu libro…');
ACT.entGlos = () => {
  const b = cur(); const ents = [...(b.entities || [])].filter(e => e.description).sort((a, c) => a.name.localeCompare(c.name, 'es')); if (!ents.length) return toast('Primero crea fichas con definición', 'err');
  let c = b.chapters.find(x => x.role === 'glosario'); if (!c) { c = newChapter({ kind: 'back', role: 'glosario', title: 'Glosario' }); b.chapters.push(c); }
  c.html = ents.map(e => `<p><b>${esc(e.name)}.</b> ${esc(e.description)}</p>`).join(''); c.words = wordsOfHtml(c.html); c.status = 'final'; touch(b); go(blink(b, 'cap', c.id)); toast('Glosario creado en orden alfabético ✔', 'ok');
};

/* ---------------- IDEAS Y NOTAS ---------------- */
VIEWS.ideas = () => {
  const b = cur(); const ideas = b.ideas || []; const open = ideas.filter(i => !i.done), done = ideas.filter(i => i.done);
  const item = i => `<div class="idea ${i.done ? 'done' : ''}"><input type="checkbox" ${i.done ? 'checked' : ''} data-change="ideaDone" data-id="${i.id}"><div class="grow small" style="white-space:pre-wrap">${esc(i.text)}${i.cid ? `<div class="tiny dim">→ ${esc(chapterById(b, i.cid)?.title || '')}</div>` : ''}</div><button class="sm icon" data-a="ideaCap" data-id="${i.id}" title="Asignar a capítulo">📄</button><button class="sm icon danger" data-a="ideaDel" data-id="${i.id}">🗑</button></div>`;
  return `<div class="head"><div><h1>💡 Ideas y notas</h1><p class="muted">Apunta todo lo que se te ocurra; luego asígnalo a un capítulo o márcalo como hecho.</p></div><div class="row"><button data-a="ideasAI">🤖 Dame ideas para el libro</button></div></div>
    <div class="row nw" style="margin-bottom:14px"><textarea id="ideaIn" rows="2" placeholder="Nueva idea… (Enter para guardar)"></textarea><button class="pri" data-a="ideaAdd">Guardar</button><button class="icon" data-a="ideaMic" title="Dictar">🎙️</button></div>
    <div class="col" style="gap:8px">${open.map(item).join('') || '<div class="empty small">Sin ideas pendientes.</div>'}</div>
    ${done.length ? `<h3 style="margin:22px 0 10px">✔ Hechas (${done.length})</h3><div class="col" style="gap:8px">${done.map(item).join('')}</div>` : ''}`;
};
AFTER.ideas = () => { const i = $('#ideaIn'); if (i) i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACT.ideaAdd(); } }; };
ACT.ideaAdd = () => { const b = cur(); const t = $('#ideaIn').value.trim(); if (!t) return; (b.ideas ||= []).unshift({ id: uid('i_'), text: t, done: false, at: Date.now() }); touch(b); render(); setTimeout(() => $('#ideaIn')?.focus(), 30); };
ACT.ideaDone = el => { const b = cur(); const i = b.ideas.find(x => x.id === el.dataset.id); i.done = el.checked; touch(b); render(); };
ACT.ideaDel = el => { const b = cur(); b.ideas = b.ideas.filter(x => x.id !== el.dataset.id); touch(b); render(); };
ACT.ideaCap = async el => { const b = cur(); const i = b.ideas.find(x => x.id === el.dataset.id); const id = await choiceBox('¿Para qué capítulo es?', 'Se agrega a las notas de ese capítulo.', readingOrder(b).map(c => ({ label: esc(chapterLabel(b, c)), value: c.id }))); if (!id) return; const c = chapterById(b, id); c.notes = (c.notes ? c.notes + '\n\n' : '') + '💡 ' + i.text; i.cid = id; touch(b); render(); toast('Agregada a las notas del capítulo ✔', 'ok'); };
ACT.ideaMic = el => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Tu navegador no tiene dictado', 'err'); const r = new SR(); r.lang = 'es-MX'; el.classList.add('rec'); r.onresult = e => { $('#ideaIn').value = e.results[0][0].transcript; }; r.onend = () => el.classList.remove('rec'); r.start(); };
ACT.ideasAI = el => busy(el, async () => { const b = cur(); const ctx = await bookContext(b, { materials: 40000, chapters: 0 }); const r = await aiJSON(`${ctx}\n\nDame 12 ideas concretas para mejorar o enriquecer este libro: ejemplos, historias, ejercicios, gráficas, entrevistas, capítulos que faltan, ganchos para el inicio, etc. JSON: ["idea 1", "idea 2", …]`, { title: 'Ideas para tu libro', max_tokens: 3000 }); for (const t of (Array.isArray(r) ? r : []).reverse()) (b.ideas ||= []).unshift({ id: uid('i_'), text: '🤖 ' + String(t), done: false, at: Date.now() }); touch(b); render(); }, 'Claude pensando…');

/* ---------------- REFERENCIAS ---------------- */
const REF_STYLES = { apa: 'APA 7', chicago: 'Chicago', mla: 'MLA' };
function fmtRef(r, st = 'apa') {
  const au = (r.authors || '').trim(); const yr = r.year || 's. f.'; const t = r.title || ''; const it = s => `<i>${esc(s)}</i>`;
  const where = r.type === 'articulo' ? `${it(r.container || '')}${r.volume ? `, ${it(r.volume)}` : ''}${r.issue ? `(${esc(r.issue)})` : ''}${r.pages ? `, ${esc(r.pages)}` : ''}` : r.type === 'web' ? esc(r.container || '') : esc(r.publisher || '');
  if (st === 'chicago') return `${esc(au)}. ${r.type === 'libro' ? it(t) : '“' + esc(t) + '.”'} ${where ? where + ', ' : ''}${esc(yr)}.${r.url ? ' ' + esc(r.url) + '.' : ''}`;
  if (st === 'mla') return `${esc(au)}. ${r.type === 'libro' ? it(t) : '“' + esc(t) + '.”'} ${where ? where + ', ' : ''}${esc(yr)}.${r.url ? ' ' + esc(r.url) + '.' : ''}`;
  return `${esc(au)} (${esc(yr)}). ${r.type === 'libro' ? it(t) : esc(t)}.${where ? ' ' + where + '.' : ''}${r.url ? ' ' + esc(r.url) : ''}`;
}
VIEWS.referencias = () => {
  const b = cur(); const st = b.refStyle || 'apa'; const refs = [...(b.refs || [])].sort((a, c) => (a.authors || '').localeCompare(c.authors || '', 'es'));
  return `<div class="head"><div><h1>📑 Referencias</h1><p class="muted">Tus fuentes, con formato automático. Se convierten en el capítulo de bibliografía.</p></div>
    <div class="row"><select data-change="refStyle" style="width:auto">${Object.entries(REF_STYLES).map(([k, v]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${v}</option>`).join('')}</select><button data-a="refAI">🤖 Detectar en mis materiales</button><button data-a="refBib">📚 Crear bibliografía</button><button class="pri" data-a="refNew">＋ Referencia</button></div></div>
    <div class="col" style="gap:8px">${refs.map(r => `<div class="res row nw" style="cursor:default"><div class="grow small hang">${fmtRef(r, st)}</div><button class="sm icon" data-a="refCite" data-id="${r.id}" title="Copiar cita corta">❝</button><button class="sm icon" data-a="refEdit" data-id="${r.id}">✏️</button><button class="sm icon danger" data-a="refDel" data-id="${r.id}">🗑</button></div>`).join('') || '<div class="empty">Aún no hay referencias.</div>'}</div>`;
};
ACT.refStyle = el => { const b = cur(); b.refStyle = el.value; touch(b); render(); };
function refForm(r) {
  return new Promise(res => {
    const v = k => esc(r?.[k] || '');
    const bg = modal(`<h2>📑 Referencia</h2><label class="f">Tipo<select id="rfT">${[['libro', 'Libro'], ['articulo', 'Artículo de revista'], ['web', 'Página web'], ['otro', 'Otro']].map(([k, l]) => `<option value="${k}" ${(r?.type || 'libro') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Autor(es) — “Apellido, N., y Apellido, N.”<input id="rfA" value="${v('authors')}"></label><div class="grid2"><label class="f">Año<input id="rfY" value="${v('year')}"></label><label class="f">Título<input id="rfTi" value="${v('title')}"></label></div>
      <div class="grid2"><label class="f">Editorial<input id="rfP" value="${v('publisher')}"></label><label class="f">Revista o sitio<input id="rfC" value="${v('container')}"></label></div>
      <div class="grid3"><label class="f">Volumen<input id="rfV" value="${v('volume')}"></label><label class="f">Número<input id="rfI" value="${v('issue')}"></label><label class="f">Páginas<input id="rfPg" value="${v('pages')}"></label></div>
      <label class="f">URL o DOI<input id="rfU" value="${v('url')}"></label><div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Guardar</button></div>`, { onClose: () => res(null) });
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(null); };
    bg.querySelector('[data-x=ok]').onclick = () => { const g = id => bg.querySelector(id).value.trim(); bg.remove(); res({ type: g('#rfT'), authors: g('#rfA'), year: g('#rfY'), title: g('#rfTi'), publisher: g('#rfP'), container: g('#rfC'), volume: g('#rfV'), issue: g('#rfI'), pages: g('#rfPg'), url: g('#rfU') }); };
  });
}
ACT.refNew = async () => { const b = cur(); const r = await refForm(null); if (!r) return; (b.refs ||= []).push({ id: uid('r_'), ...r }); touch(b); render(); };
ACT.refEdit = async el => { const b = cur(); const x = b.refs.find(r => r.id === el.dataset.id); const r = await refForm(x); if (!r) return; Object.assign(x, r); touch(b); render(); };
ACT.refDel = el => { const b = cur(); b.refs = b.refs.filter(r => r.id !== el.dataset.id); touch(b); render(); };
ACT.refCite = async el => { const r = cur().refs.find(x => x.id === el.dataset.id); const a = (r.authors || '').split(/,| y | & /)[0].trim(); const t = `(${a}${(r.authors || '').match(/ y | & |, .+,/) ? ' et al.' : ''}, ${r.year || 's. f.'})`; try { await navigator.clipboard.writeText(t); toast('Copiado: ' + t); } catch (e) { toast(t); } };
ACT.refBib = () => { const b = cur(); const st = b.refStyle || 'apa'; const refs = [...(b.refs || [])].sort((a, c) => (a.authors || '').localeCompare(c.authors || '', 'es')); if (!refs.length) return toast('Primero agrega referencias', 'err'); let c = b.chapters.find(x => x.role === 'bibliografia'); if (!c) { c = newChapter({ kind: 'back', role: 'bibliografia', title: 'Bibliografía' }); b.chapters.push(c); } c.html = refs.map(r => `<p class="sin-sangria">${fmtRef(r, st)}</p>`).join(''); c.words = wordsOfHtml(c.html); c.status = 'final'; touch(b); go(blink(b, 'cap', c.id)); toast('Bibliografía creada ✔', 'ok'); };
ACT.refAI = el => busy(el, async () => { const b = cur(); const ctx = await bookContext(b, { materials: 100000, chapters: 0 }); const r = await aiJSON(`${ctx}\n\nEncuentra en los materiales las fuentes bibliográficas reales que aparecen (libros, artículos, estudios, páginas web). No inventes nada: solo lo que esté escrito. JSON: [{"type":"libro|articulo|web|otro","authors":"","year":"","title":"","publisher":"","container":"","volume":"","issue":"","pages":"","url":""}]`, { title: 'Buscando referencias', max_tokens: 6000 }); let n = 0; for (const x of Array.isArray(r) ? r : []) { if (!x.title || (b.refs || []).some(y => norm(y.title) === norm(x.title))) continue; (b.refs ||= []).push({ id: uid('r_'), ...x }); n++; } touch(b); render(); toast(`${n} referencias encontradas ✔ Revísalas.`, 'ok'); }, 'Claude buscando…');

/* ---------------- METAS Y PROGRESO ---------------- */
VIEWS.metas = () => {
  const b = cur(); const s = (b.stats ||= { daily: {}, goalTotal: 0, goalDaily: 500, deadline: '' }); s.daily ||= {};
  const w = bookWords(b); const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA'); days.push([d, s.daily[d] || 0]); }
  const max = Math.max(s.goalDaily || 1, ...days.map(d => d[1]));
  let streak = 0; for (let i = days.length - 1; i >= 0; i--) { if (days[i][1] > 0) streak++; else if (i === days.length - 1) continue; else break; }
  const last7 = days.slice(-7).reduce((a, d) => a + d[1], 0);
  const left = Math.max(0, (s.goalTotal || 0) - w); const dl = s.deadline ? Math.ceil((new Date(s.deadline + 'T23:59') - Date.now()) / 864e5) : 0;
  const caps = readingOrder(b);
  return `<div class="head"><div><h1>🎯 Metas y progreso</h1><p class="muted">Escribir un poco cada día es la forma más segura de terminar un libro.</p></div></div>
    <div class="grid3" style="margin-bottom:14px">
      <div class="stat"><span class="tiny dim">Palabras del libro</span><b>${fmtN(w)}</b><span class="tiny dim">≈ ${fmtN(Math.max(1, Math.round(w / 260)))} páginas · ${readMin(w)} min de lectura</span></div>
      <div class="stat"><span class="tiny dim">Hoy</span><b style="color:${(s.daily[today()] || 0) >= (s.goalDaily || 1) ? 'var(--ok)' : 'var(--neon)'}">${fmtN(s.daily[today()] || 0)}</b><span class="tiny dim">meta diaria ${fmtN(s.goalDaily || 0)}</span></div>
      <div class="stat"><span class="tiny dim">Racha</span><b>🔥 ${streak} ${streak === 1 ? 'día' : 'días'}</b><span class="tiny dim">${fmtN(last7)} palabras en 7 días</span></div>
    </div>
    <div class="panelbox" style="margin-bottom:14px"><h2>Últimos 30 días</h2><div class="chart">${days.map(([d, n]) => `<div class="cbar" title="${d}: ${fmtN(n)} palabras"><i style="height:${Math.round(n / max * 100)}%;${n >= (s.goalDaily || Infinity) ? 'background:var(--ok)' : ''}"></i><span>${d.slice(8)}</span></div>`).join('')}</div></div>
    <div class="grid2">
      <div class="panelbox"><h2>Tus metas</h2>
        <label class="f">Meta total del libro (palabras)<input type="number" step="1000" min="0" ${bindAttr(s, 'goalTotal', { num: true })} value="${s.goalTotal || ''}" placeholder="Ej. 50000"></label>
        <label class="f">Meta diaria<input type="number" step="50" min="0" ${bindAttr(s, 'goalDaily', { num: true })} value="${s.goalDaily || ''}"></label>
        <label class="f">Fecha para terminar<input type="date" ${bindAttr(s, 'deadline')} value="${esc(s.deadline || '')}"></label>
        ${s.goalTotal ? `<div class="bar"><i style="width:${Math.min(100, w / s.goalTotal * 100)}%"></i></div><div class="small">${Math.round(w / s.goalTotal * 100)}% · faltan ${fmtN(left)} palabras${dl > 0 && left ? ` · necesitas <b>${fmtN(Math.ceil(left / dl))} al día</b> para terminar en ${dl} días` : ''}${last7 && left ? ` · a tu ritmo actual terminas en ≈ ${Math.ceil(left / (last7 / 7))} días` : ''}</div>` : ''}
      </div>
      <div class="panelbox"><h2>Por capítulo</h2><div class="col" style="gap:6px">${caps.map(c => `<div class="row nw small" style="gap:8px"><span class="grow cl1" data-a="go" data-to="${blink(b, 'cap', c.id)}" style="cursor:pointer">${esc(chapterLabel(b, c))}</span><span class="chip ${STATUS[c.status]?.c || ''}">${STATUS[c.status]?.l || ''}</span><span class="mono" style="width:60px;text-align:right">${fmtN(c.words || 0)}</span></div>`).join('')}</div></div>
    </div>`;
};
