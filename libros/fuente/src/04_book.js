/* =====================================================================
   FICHA Y CEREBRO DEL LIBRO + ESTRUCTURA (partes, capítulos, preliminares)
   ===================================================================== */
VIEWS.ficha = () => {
  const b = cur(); const m = b.meta;
  const f = (label, obj, path, ph = '', ta = false, help = '') => `<label class="f">${label}${ta ? `<textarea ${bindAttr(obj, path)} placeholder="${esc(ph)}">${esc(getPath(obj, path) || '')}</textarea>` : `<input ${bindAttr(obj, path)} value="${esc(getPath(obj, path) || '')}" placeholder="${esc(ph)}">`}${help ? `<span class="tiny dim" style="font-weight:400">${help}</span>` : ''}</label>`;
  return `<div class="head"><div><h1>📖 Ficha del libro</h1><p class="muted">Datos, esencia y estilo. Claude lo usa en todo el libro para que suene siempre igual. Lo demás (todo tu material e información) va en el <a data-a="go" data-to="${blink(b, 'cerebro')}" style="cursor:pointer">🧠 Cerebro del libro</a>.</p></div>
    <div class="row"><button data-a="aiFicha">🤖 Completar con Claude</button></div></div>
  <div class="grid2">
    <div class="col">
      <div class="panelbox"><h2>📖 Datos del libro</h2>
        ${f('Título', b, 'name')}${f('Subtítulo', b, 'subtitle')}${f('Autor', b, 'author')}
        <label class="f">Tipo de libro<select ${bindAttr(b, 'kind')} data-onchange="reR">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${b.kind === k ? 'selected' : ''}>${v.icon} ${esc(v.label)}</option>`).join('')}</select></label>
        <div class="grid2">${f('Género o tema', m, 'genre', 'Ej. salud, thriller, finanzas…')}${f('Idioma', m, 'language', 'es')}</div>
      </div>
      <div class="panelbox"><h2>🖼️ Portada</h2>
        <div class="row nw" style="align-items:flex-start;gap:16px"><div style="width:140px;flex:none">${coverHTML(b)}</div>
          <div class="col" style="gap:8px"><button data-a="coverUp">⬆️ Subir portada</button>${b.coverImg ? '<button class="danger sm" data-a="coverDel">Quitar portada</button>' : ''}<span class="tiny dim">Ideal 1600×2560 px (proporción 1:1.6). Se usa en el EPUB, el PDF y tu biblioteca. Si no subes una, se crea una portada tipográfica.</span></div></div>
      </div>
      <div class="panelbox"><h2>🏷️ Datos editoriales</h2>
        <div class="grid2">${f('Editorial / sello', m, 'publisher', 'Autopublicado')}${f('Año', m, 'year')}${f('Edición', m, 'edition')}${f('Ciudad', m, 'city')}</div>
        ${f('ISBN (opcional)', m, 'isbn', '978-…')}${f('Palabras clave (para tiendas)', m, 'keywords', 'separadas por comas')}
      </div>
    </div>
    <div class="col">
      <div class="panelbox"><h2>🧭 Esencia y estilo</h2>
        ${f('Sinopsis / de qué trata', m, 'synopsis', 'En 3 a 6 líneas…', true)}
        ${f('Premisa o idea central', m, 'premise', 'La idea que sostiene todo el libro', true)}
        ${f('Objetivo: qué se lleva el lector', m, 'goal', 'Al terminar, el lector podrá…', true)}
        ${f('Lector ideal', m, 'audience', '¿Para quién es? Edad, nivel, qué sabe ya…', true)}
        <div class="grid2">${f('Tono', m, 'tone', 'Cercano, académico, épico…')}${f('Voz narrativa', m, 'voice', 'Primera persona, tú, nosotros…')}</div>
        ${f('Guía de estilo', m, 'styleGuide', 'Reglas: usar “tú”, frases cortas, sin tecnicismos, español de México, comillas « »…', true, 'Claude la respeta siempre que escribe o corrige.')}
      </div>
    </div>
  </div>`;
};
ACT.reR = () => setTimeout(render, 30);
ACT.coverUp = async () => { const b = cur(); const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (!f) return; if (b.coverImg) await deleteFile(b, b.coverImg); b.coverImg = await addFile(b, f, { role: 'cover' }); touch(b); render(); };
ACT.coverDel = async () => { const b = cur(); await deleteFile(b, b.coverImg); b.coverImg = null; touch(b); render(); };
ACT.aiFicha = el => busy(el, async () => {
  const b = cur(); const ctx = await bookContext(b, { materials: 30000, chapters: 20000 });
  const r = await aiJSON(`${ctx}\n\nCompleta la ficha de este libro con base en lo anterior. Respeta lo que ya está escrito (mejóralo solo si está vacío o muy corto). Devuelve JSON: {"synopsis":"","premise":"","goal":"","audience":"","tone":"","voice":"","styleGuide":"","genre":"","keywords":"","subtitle":""}`, { title: 'Completar la ficha del libro', max_tokens: 3000 });
  const m = b.meta; for (const k of ['synopsis', 'premise', 'goal', 'audience', 'tone', 'voice', 'styleGuide', 'genre', 'keywords']) if (r[k] && String(m[k] || '').length < 20) m[k] = String(r[k]);
  if (r.subtitle && !b.subtitle) b.subtitle = r.subtitle;
  touch(b); render(); toast('Ficha completada ✔ Revísala y ajusta lo que quieras.', 'ok');
}, 'Claude pensando…');

/* ---------------- ESTRUCTURA ---------------- */
VIEWS.estructura = () => {
  const b = cur(); const ch = b.chapters || [];
  const body = ch.filter(c => c.kind === 'chapter'); const w = bookWords(b);
  const fin = body.filter(c => c.status === 'final').length;
  const row = c => { const n = chapterNumber(b, c); const st = STATUS[c.status] || STATUS.idea; const g = c.goal || 0;
    return `<div class="crow" data-id="${c.id}"><span class="drag" title="Arrastra para mover">⋮⋮</span>
      <div class="grow" data-a="go" data-to="${blink(b, 'cap', c.id)}" style="cursor:pointer;min-width:0">
        <div class="row nw" style="gap:8px"><b class="ctitle">${n ? `<span class="cnum">${n}</span>` : ''}${esc(c.title || 'Sin título')}</b>${c.subtitle ? `<span class="tiny dim" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.subtitle)}</span>` : ''}</div>
        ${c.synopsis ? `<div class="tiny muted cl1">${esc(c.synopsis)}</div>` : ''}
        <div class="row nw tiny dim" style="gap:10px;margin-top:3px"><span>${fmtN(c.words || 0)} pal.</span>${g ? `<span class="minibar"><i style="width:${Math.min(100, (c.words || 0) / g * 100)}%"></i></span><span>meta ${fmtN(g)}</span>` : ''}${(c.notes || '').trim() ? '<span>📝 notas</span>' : ''}${(() => { const w = brainWords(b, c); return w ? `<a class="brbadge" data-a="go" data-to="${blink(b, 'cerebro', c.id)}" title="Cerebro del capítulo">🧠 ${fmtN(w)}</a>` : ''; })()}</div>
      </div>
      <button class="sm chip-btn ${st.c}" data-a="cycleStatus" data-id="${c.id}" title="Cambiar estado">${st.l}</button>
      <button class="sm icon" data-a="capMenu" data-id="${c.id}" title="Opciones">⋯</button></div>`; };
  const parts = b.parts || [];
  const noPart = body.filter(c => !parts.some(p => p.id === c.partId));
  return `<div class="head"><div><h1>🗂️ Estructura</h1><p class="muted">${fmtN(w)} palabras · ${plural(body.length, 'capítulo', 'capítulos')} · ${fin} terminados · ≈ ${fmtN(Math.max(1, Math.round(w / 260)))} páginas · ${readMin(w)} min de lectura</p></div>
    <div class="row"><button data-a="acomodarOpen">🪄 Acomodar mi base</button><button data-a="aiOutline">🤖 Crear o mejorar estructura con Claude</button><button data-a="addPart">＋ Parte</button><button class="pri" data-a="addCap">＋ Capítulo</button></div></div>
    <div class="sgroup"><div class="row between"><h3>📜 Preliminares</h3><button class="sm" data-a="addMatter" data-k="front">＋ Agregar</button></div><div class="clist" data-group="front">${ch.filter(c => c.kind === 'front').map(row).join('') || '<div class="tiny dim empty-s">Dedicatoria, prólogo, introducción…</div>'}</div></div>
    ${parts.length ? '' : `<div class="sgroup"><h3>📖 Capítulos</h3><div class="clist" data-group="body" data-part="">${noPart.map(row).join('') || '<div class="tiny dim empty-s">Aún no hay capítulos.</div>'}</div></div>`}
    ${parts.length ? `${noPart.length ? `<div class="sgroup"><h3>📖 Sin parte</h3><div class="clist" data-group="body" data-part="">${noPart.map(row).join('')}</div></div>` : ''}
      ${parts.map((p, i) => { const pc = body.filter(c => c.partId === p.id); return `<div class="sgroup part"><div class="row between"><div class="row nw"><h3>Parte ${i + 1}: ${esc(p.title)}</h3><span class="tiny dim">${fmtN(pc.reduce((a, c) => a + (c.words || 0), 0))} pal.</span></div>
        <div class="row" style="gap:6px"><button class="sm" data-a="partUp" data-id="${p.id}" ${i ? '' : 'disabled'}>↑</button><button class="sm" data-a="partRen" data-id="${p.id}">✏️</button><button class="sm" data-a="addCap" data-part="${p.id}">＋ Capítulo</button><button class="sm danger" data-a="partDel" data-id="${p.id}">🗑</button></div></div>
        <div class="clist" data-group="body" data-part="${p.id}">${pc.map(row).join('') || '<div class="tiny dim empty-s">Arrastra capítulos aquí.</div>'}</div></div>`; }).join('')}` : ''}
    <div class="sgroup"><div class="row between"><h3>📚 Finales</h3><button class="sm" data-a="addMatter" data-k="back">＋ Agregar</button></div><div class="clist" data-group="back">${ch.filter(c => c.kind === 'back').map(row).join('') || '<div class="tiny dim empty-s">Epílogo, glosario, bibliografía, sobre el autor…</div>'}</div></div>
    <p class="tiny dim">Arrastra con ⋮⋮ para reordenar o mover capítulos entre partes. Toca el estado para cambiarlo.</p>`;
};
AFTER.estructura = () => {
  const b = cur(); if (!window.Sortable) return;
  $$('.clist').forEach(list => Sortable.create(list, { group: list.dataset.group === 'body' ? 'body' : list.dataset.group, handle: '.drag', animation: 150, filter: '.empty-s', onEnd: () => {
    const byId = Object.fromEntries(b.chapters.map(c => [c.id, c])); const out = [];
    for (const l of $$('.clist')) for (const r of $$('.crow', l)) { const c = byId[r.dataset.id]; if (!c) continue; if (l.dataset.group === 'body') { c.kind = 'chapter'; c.partId = l.dataset.part || null; } out.push(c); }
    b.chapters = out; touch(b); setTimeout(render, 60);
  } }));
};
ACT.addCap = el => { const b = cur(); const n = b.chapters.filter(c => c.kind === 'chapter').length + 1; const c = newChapter({ title: 'Capítulo ' + n, partId: el.dataset.part || null }); const lastBody = b.chapters.map(x => x.kind).lastIndexOf('chapter'); b.chapters.splice(lastBody >= 0 ? lastBody + 1 : b.chapters.filter(x => x.kind === 'front').length, 0, c); touch(b); go(blink(b, 'cap', c.id)); };
ACT.addPart = async () => { const b = cur(); const t = await promptBox('Nueva parte', '', { label: 'Ej. “Parte I: Los fundamentos”. Las partes agrupan capítulos.' }); if (!t) return; (b.parts ||= []).push({ id: uid('p_'), title: t.trim() }); touch(b); render(); };
ACT.partRen = async el => { const b = cur(); const p = b.parts.find(x => x.id === el.dataset.id); const t = await promptBox('Nombre de la parte', p.title); if (!t) return; p.title = t.trim(); touch(b); render(); };
ACT.partUp = el => { const b = cur(); const i = b.parts.findIndex(x => x.id === el.dataset.id); if (i > 0) { [b.parts[i - 1], b.parts[i]] = [b.parts[i], b.parts[i - 1]]; touch(b); render(); } };
ACT.partDel = async el => { const b = cur(); if (!await confirmBox('Se quita la parte; sus capítulos quedan “sin parte” (no se borran).', { ok: 'Quitar parte' })) return; b.parts = b.parts.filter(x => x.id !== el.dataset.id); b.chapters.forEach(c => { if (c.partId === el.dataset.id) c.partId = null; }); touch(b); render(); };
ACT.cycleStatus = el => { const b = cur(); const c = chapterById(b, el.dataset.id); const ks = Object.keys(STATUS); c.status = ks[(ks.indexOf(c.status) + 1) % ks.length]; touch(b); render(); };
ACT.addMatter = async el => {
  const b = cur(); const k = el.dataset.k; const opts = k === 'front' ? FRONT : BACK;
  const v = await choiceBox(k === 'front' ? 'Agregar preliminar' : 'Agregar sección final', '', Object.entries(opts).map(([role, l]) => ({ label: l, value: role })).concat([{ label: 'Otra (con el nombre que quieras)', value: '_otro' }]));
  if (!v) return; let title = opts[v];
  if (v === '_otro') { title = await promptBox('Nombre de la sección'); if (!title) return; }
  const c = newChapter({ kind: k, role: v === '_otro' ? '' : v, title });
  if (v === 'indice') c.html = '<p class="nota">El índice se genera solo al exportar.</p>';
  if (v === 'creditos') c.html = creditsHTML(b);
  if (k === 'front') b.chapters.splice(b.chapters.filter(x => x.kind === 'front').length, 0, c); else b.chapters.push(c);
  touch(b); go(blink(b, 'cap', c.id));
};
function creditsHTML(b) { const m = b.meta; return `<p class="centro">${esc(b.name)}${b.subtitle ? '<br>' + esc(b.subtitle) : ''}</p><p class="centro">© ${esc(m.year || new Date().getFullYear())} ${esc(b.author || '')}</p><p class="centro">${esc(m.edition || 'Primera edición')}${m.city ? ', ' + esc(m.city) : ''}${m.publisher ? '<br>' + esc(m.publisher) : ''}</p>${m.isbn ? `<p class="centro">ISBN: ${esc(m.isbn)}</p>` : ''}<p class="centro">Todos los derechos reservados. Queda prohibida la reproducción total o parcial de esta obra sin autorización escrita del autor.</p>`; }
ACT.capMenu = async el => {
  const b = cur(); const c = chapterById(b, el.dataset.id);
  const v = await choiceBox(c.title || 'Capítulo', '', [
    { label: '🧠 Abrir su cerebro (instrucciones, info, links, videos)', value: 'brain' },
    { label: '✏️ Renombrar', value: 'ren' }, { label: '📄 Duplicar', value: 'dup' },
    ...(c.kind === 'chapter' && b.parts?.length ? [{ label: '📚 Mover a otra parte', value: 'part' }] : []),
    { label: c.kind === 'chapter' ? '📜 Convertir en preliminar' : '📖 Convertir en capítulo', value: 'kind' },
    { label: '✂️ Dividir en dos (en el primer subtítulo de la mitad)', value: 'split' },
    { label: '🔗 Unir con el siguiente', value: 'merge' },
    { label: '🎯 Meta de palabras', value: 'goal' },
    { label: '🗑 Borrar', value: 'del', cls: 'danger' }]);
  if (v === 'brain') return go(blink(b, 'cerebro', c.id));
  if (!v) return;
  if (v === 'ren') { const t = await promptBox('Título del capítulo', c.title); if (t != null) c.title = t.trim(); }
  if (v === 'dup') { const d = { ...clone(c), id: uid('c_'), title: c.title + ' (copia)' }; b.chapters.splice(b.chapters.indexOf(c) + 1, 0, d); }
  if (v === 'part') { const p = await choiceBox('¿A qué parte?', '', [{ label: 'Sin parte', value: '-' }, ...b.parts.map(p => ({ label: p.title, value: p.id }))]); if (!p) return; c.partId = p === '-' ? null : p; }
  if (v === 'kind') { c.kind = c.kind === 'chapter' ? 'front' : 'chapter'; c.partId = null; }
  if (v === 'goal') { const g = await promptBox('Meta de palabras de este capítulo', String(c.goal || ''), { label: 'Un capítulo típico tiene entre 2,000 y 5,000 palabras.' }); if (g != null) c.goal = Math.max(0, parseInt(g) || 0); }
  if (v === 'split') { const d = document.createElement('div'); d.innerHTML = c.html; const kids = [...d.children]; if (kids.length < 2) return toast('El capítulo es muy corto para dividirlo', 'err'); let at = kids.findIndex((k, i) => i >= kids.length / 2 && /^H[23]$/.test(k.tagName)); if (at < 1) at = Math.ceil(kids.length / 2); const second = kids.slice(at).map(k => k.outerHTML).join(''); const first = kids.slice(0, at).map(k => k.outerHTML).join(''); const firstH = kids[at].tagName.match(/^H/) ? kids[at].textContent : c.title + ' (2)'; c.html = first; c.words = wordsOfHtml(first); const n = newChapter({ ...clone(c), id: uid('c_'), title: firstH, html: second, words: wordsOfHtml(second), synopsis: '', notes: '' }); b.chapters.splice(b.chapters.indexOf(c) + 1, 0, n); toast('Capítulo dividido en dos', 'ok'); }
  if (v === 'merge') { const i = b.chapters.indexOf(c); const nx = b.chapters[i + 1]; if (!nx) return toast('No hay un capítulo siguiente', 'err'); if (!await confirmBox(`Se une “${esc(nx.title)}” al final de “${esc(c.title)}”.`, { ok: 'Unir', danger: false })) return; await saveVersion(b, c, 'antes de unir'); c.html += `<h2>${esc(nx.title)}</h2>` + nx.html; c.words = wordsOfHtml(c.html); b.chapters.splice(i + 1, 1); }
  if (v === 'del') { if (!await confirmBox(`¿Borrar “${esc(c.title)}” y su texto (${fmtN(c.words)} palabras)?`, { ok: 'Borrar capítulo' })) return; await saveVersion(b, c, 'antes de borrar'); b.chapters = b.chapters.filter(x => x !== c); for (const m of b.materials || []) { if (m.home === c.id) { m.home = null; if (m.kind === 'brain') { m.kind = 'note'; m.name = 'Cerebro de “' + (c.title || 'capítulo') + '” (borrado)'; } } m.chapterIds = (m.chapterIds || []).filter(x => x !== c.id); } }
  touch(b); render();
};
