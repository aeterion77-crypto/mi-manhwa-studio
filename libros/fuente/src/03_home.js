/* =====================================================================
   MIS LIBROS — biblioteca, crear libro, búsqueda global
   ===================================================================== */
const COVER_TONES = ['#3b2a14,#a8742b', '#1d2b3a,#3f7fb0', '#2c1d33,#8b4f9e', '#1f3326,#4f9b6b', '#3a1d1d,#b4503f', '#262626,#8a8a8a'];
function coverHTML(b, cls = 'bcover') {
  const tone = COVER_TONES[parseInt(hash(b.id), 36) % COVER_TONES.length].split(',');
  if (b.coverImg) return `<div class="${cls}" data-fid="${b.coverImg}" data-bid="${b.id}"></div>`;
  return `<div class="${cls} gen" style="background:linear-gradient(160deg,${tone[0]},${tone[1]})"><div class="ct">${esc(b.name)}</div>${b.subtitle ? `<div class="cs">${esc(b.subtitle)}</div>` : ''}<div class="ca">${esc(b.author || '')}</div></div>`;
}
VIEWS.home = () => {
  const all = Object.values(S.libros).sort((a, b) => b.updatedAt - a.updatedAt);
  const list = all.filter(b => S.showArchived ? b.archived : !b.archived);
  const arch = all.filter(b => b.archived).length;
  const totalW = all.reduce((a, b) => a + bookWords(b), 0);
  return `<div class="head"><div><h1>📚 Mis libros</h1><p class="muted">${plural(all.length, 'libro', 'libros')} · ${fmtN(totalW)} palabras escritas en total</p></div>
    <div class="row">${arch ? `<button class="sm" data-a="toggleArch">${S.showArchived ? '← Ver activos' : `🗄️ Archivados (${arch})`}</button>` : ''}<button data-a="importMs">📥 Importar manuscrito</button><button data-a="acomodarOpen">🪄 Acomodar mi base con Claude</button><button class="pri" data-a="newBook">＋ Nuevo libro</button></div></div>
    ${!S.user ? `<div class="alert info small" style="margin-bottom:16px;display:block">💾 Estás en modo local. <a data-a="go" data-to="#/config" style="cursor:pointer">Entra con tu cuenta del Manhwa Studio</a> para guardar en la nube y usar tus llaves de Claude.</div>` : ''}
    <div class="bcards">
      ${S.showArchived ? '' : `<div class="newcard" data-a="newBook"><div class="plus">＋</div><div>Nuevo libro</div><div class="tiny dim" style="font-weight:500">Novela, no ficción, manual, tesis…</div></div>`}
      ${list.map(b => { const w = bookWords(b); const g = b.stats?.goalTotal || 0; const caps = (b.chapters || []).filter(c => c.kind === 'chapter'); const fin = caps.filter(c => c.status === 'final').length;
        return `<div class="bcard" data-a="go" data-to="${blink(b, 'estructura')}">${coverHTML(b)}
        <div class="body"><b class="bt">${esc(b.name)}</b><span class="tiny dim">${KINDS[b.kind]?.icon || '📘'} ${esc(KINDS[b.kind]?.label || '')} · ${fmtDate(b.updatedAt)}</span>
          <span class="small muted">${fmtN(w)} palabras · ${plural(caps.length, 'capítulo', 'capítulos')}${caps.length ? ` · ${fin} terminados` : ''}</span>
          ${g ? `<div class="bar"><i style="width:${Math.min(100, w / g * 100)}%"></i></div><span class="tiny dim">${Math.round(w / g * 100)}% de tu meta de ${fmtN(g)}</span>` : ''}
          <div class="row" style="gap:6px"><button class="sm" data-a="go" data-to="${blink(b, 'lector')}">🎧</button><button class="sm" data-a="archBook" data-id="${b.id}">${b.archived ? '↩ Activar' : '🗄️'}</button><button class="sm danger" data-a="delBook" data-id="${b.id}">🗑</button></div></div></div>`; }).join('')}
    </div>
    ${!list.length && S.showArchived ? '<div class="empty">No hay libros archivados.</div>' : ''}`;
};
ACT.toggleArch = () => { S.showArchived = !S.showArchived; render(); };
ACT.archBook = el => { const b = S.libros[el.dataset.id]; b.archived = !b.archived; touch(b); render(); };
ACT.delBook = async el => {
  const b = S.libros[el.dataset.id];
  if (!await confirmBox(`Se borrará <b>${esc(b.name)}</b> con todos sus capítulos y materiales, en este dispositivo y en la nube. No se puede deshacer.`, { ok: 'Borrar libro' })) return;
  delete S.libros[b.id]; await IDB.del('libros', b.id);
  if (S.user) { await sb.from('libros').update({ deleted: true, updated_at: new Date().toISOString() }).eq('id', b.id); const paths = Object.values(b.files || {}).map(f => f.path).concat((b.materials || []).map(m => m.textPath)).filter(Boolean); if (paths.length) sb.storage.from(BUCKET).remove(paths).catch(() => { }); }
  toast('Libro borrado'); render();
};
ACT.newBook = () => {
  const bg = modal(`<h2>📖 Nuevo libro</h2>
    <label class="f">Título<input id="nbT" autofocus placeholder="El título de tu libro"></label>
    <label class="f">Subtítulo (opcional)<input id="nbS"></label>
    <label class="f">Autor<input id="nbA" value="${esc(Object.values(S.libros).find(b => b.author)?.author || '')}"></label>
    <label class="f">¿Qué tipo de libro es?</label>
    <div class="kinds">${Object.entries(KINDS).map(([k, v], i) => `<label class="kind"><input type="radio" name="nbK" value="${k}" ${i === 1 ? 'checked' : ''}><span>${v.icon}</span>${esc(v.label)}</label>`).join('')}</div>
    <label class="row nw small" style="gap:8px"><input type="checkbox" id="nbSeed" checked> Empezar con una estructura base (preliminares, capítulos y finales)</label>
    <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Crear libro</button></div>`);
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=ok]').onclick = () => {
    const t = bg.querySelector('#nbT').value.trim() || 'Mi libro';
    const b = newBook(t, bg.querySelector('[name=nbK]:checked').value);
    b.subtitle = bg.querySelector('#nbS').value.trim(); b.author = bg.querySelector('#nbA').value.trim();
    if (bg.querySelector('#nbSeed').checked) seedStructure(b);
    S.libros[b.id] = b; touch(b); bg.remove(); go(blink(b, 'ficha')); toast('Libro creado ✔ Empieza por su ficha o sube tus materiales.', 'ok');
  };
};

/* ---------- libro de ejemplo (solo la primera vez) ---------- */
function sampleBook() {
  const b = newBook('Cómo escribir tu primer libro', 'manual');
  b.sample = true; b.subtitle = 'Ejemplo: bórralo cuando quieras'; b.author = 'Mi Libro Studio';
  b.meta.synopsis = 'Una guía corta que muestra cómo se organiza un libro dentro de la app: capítulos, materiales, revisión y exportación.';
  b.meta.audience = 'Personas que quieren escribir su primer libro.'; b.meta.tone = 'Cercano, claro y motivador.';
  const p = (...t) => t.map(x => `<p>${x}</p>`).join('');
  b.chapters.push(newChapter({ kind: 'front', role: 'introduccion', title: 'Introducción', status: 'final', html: p('Escribir un libro es, sobre todo, ordenar ideas. Esta app te ayuda a juntar todo lo que sabes —notas, PDFs, capturas, fotos— y convertirlo en capítulos claros.', 'Toca <b>🎧 Lector con voz</b> para escucharlo, o abre un capítulo para editarlo.') }));
  b.chapters.push(newChapter({ title: 'Junta tus materiales', status: 'final', synopsis: 'Subir todo lo que tienes.', html: '<h2>Todo en un solo lugar</h2>' + p('En <b>Materiales</b> puedes subir PDFs, documentos de Word, imágenes, capturas de pantalla y notas. La app saca el texto para que Claude pueda leerlo y para que lo encuentres con el buscador.', 'Las capturas se leen con reconocimiento de texto (OCR) gratis, directamente en tu dispositivo.') }));
  b.chapters.push(newChapter({ title: 'Ordena con capítulos', status: 'borrador', synopsis: 'La estructura del libro.', html: p('En <b>Estructura</b> arrastras capítulos para cambiar el orden, los agrupas en partes y marcas su estado: idea, borrador, revisión o terminado.', 'Cada capítulo tiene una meta de palabras y una sinopsis corta que Claude usa para mantener todo coherente.') }));
  b.chapters.push(newChapter({ title: 'Pule y publica', status: 'idea', synopsis: 'Revisión y exportación.', html: p('La sección <b>Revisión</b> encuentra frases muy largas, palabras repetidas y muletillas. Después, en <b>Maquetar y exportar</b>, eliges el tamaño del libro y la tipografía y lo descargas en PDF listo para imprimir, EPUB o Word.') }));
  b.chapters.forEach(c => c.words = wordsOfHtml(c.html));
  b.stats.goalTotal = 2000;
  return b;
}

/* ---------- búsqueda en todos tus libros y materiales ---------- */
VIEWS.buscar = () => `<div class="head"><div><h1>🔎 “${esc(Route.a || '')}”</h1><p class="muted" id="srN">Buscando…</p></div></div><div id="srRes" class="col"></div>`;
AFTER.buscar = async () => {
  const q = norm(Route.a || ''); if (!q) return; const words = q.split(' ');
  const res = [];
  const snip = (t, i) => { const a = Math.max(0, i - 80); return (a ? '…' : '') + t.slice(a, i + 160) + '…'; };
  const hl = s => { let h = esc(s); for (const w of words) if (w.length > 1) h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>'); return h; };
  for (const b of Object.values(S.libros)) {
    if (norm(b.name).includes(q)) res.push({ b, t: '📚 Libro', title: b.name, s: b.subtitle || '', to: blink(b, 'estructura') });
    for (const c of b.chapters || []) { const t = htmlToText(c.html); const nt = norm(t); const i = nt.indexOf(words[0]); if (words.every(w => nt.includes(w)) || norm(c.title).includes(q)) res.push({ b, t: '📄 Capítulo', title: chapterLabel(b, c), s: i >= 0 ? snip(t, i) : c.synopsis, to: blink(b, 'cap', c.id) + '?q=' }); }
    for (const m of b.materials || []) { const t = await getMatText(b, m); const nt = norm(t); if (words.every(w => nt.includes(w)) || norm(m.name).includes(q)) { const i = nt.indexOf(words[0]); res.push({ b, t: '🗃️ Material', title: m.name, s: i >= 0 ? snip(t, i) : m.excerpt, to: blink(b, 'materiales', m.id) }); } }
    for (const e of b.entities || []) if (norm(e.name + ' ' + e.description).includes(q)) res.push({ b, t: (ENT_ICON[e.type] || '🧩') + ' Ficha', title: e.name, s: e.description, to: blink(b, 'fichas') });
    for (const i of b.ideas || []) if (norm(i.text).includes(q)) res.push({ b, t: '💡 Idea', title: i.text.slice(0, 70), s: '', to: blink(b, 'ideas') });
  }
  $('#srN').textContent = plural(res.length, 'resultado', 'resultados');
  $('#srRes').innerHTML = res.length ? res.slice(0, 200).map(r => `<div class="res" data-a="go" data-to="${esc(r.to.replace('?q=', ''))}"><div class="row between"><b>${hl(r.title)}</b><span class="chip">${r.t} · ${esc(r.b.name)}</span></div>${r.s ? `<div class="small muted" style="margin-top:4px">${hl(r.s)}</div>` : ''}</div>`).join('') : '<div class="empty">Nada encontrado. Prueba con otra palabra.</div>';
};
