/* =====================================================================
   ✏️ PEDIR CAMBIOS A UN CAPÍTULO
   Escribes lo que quieres cambiar y Claude trabaja SOBRE tu texto actual
   (no empieza de cero). Te muestra antes/después, puedes pedir otro ajuste
   a la propuesta, y al aplicar queda una versión anterior en 🕘.
   ===================================================================== */
const CB_CHIPS = [
  ['Más ameno', 'Hazlo más ameno y fácil de leer, con un tono más cercano.'],
  ['Más corto', 'Hazlo más corto y directo: quita lo repetido y lo que no aporta.'],
  ['Más largo', 'Amplíalo: desarrolla mejor las ideas con explicaciones y ejemplos.'],
  ['Ejemplos', 'Agrega ejemplos concretos y casos reales (de mis materiales si hay).'],
  ['Datos', 'Agrega datos, cifras y estudios de mis materiales y el cerebro donde ayuden.'],
  ['Mejor inicio', 'Haz un inicio más atrapante.'],
  ['Mejor cierre', 'Haz un cierre más fuerte, con una conclusión o pasos prácticos.'],
  ['Ordenar', 'Reorganízalo para que fluya mejor, con subtítulos claros.'],
  ['Mi voz', 'Que suene más a mí: usa el tono, la voz y la guía de estilo de la ficha.'],
];
const CB_LEVELS = { light: 'Cambios puntuales (lo demás queda igual)', mid: 'Cambios medianos (puede reescribir partes)', deep: 'A fondo (puede reorganizar y reescribir, sin perder tus ideas)' };
function cambiosHTML(c) {
  const hist = (c.changes || []).slice(-6).reverse();
  return `<div class="cambios" id="cambiosBox">
    <div class="row between nw"><b>✏️ Pedir cambios a este capítulo</b><span class="tiny dim">Claude trabaja sobre tu texto, no empieza de cero</span></div>
    <textarea id="cbIn" placeholder="Escribe lo que quieres cambiar. Ej.: “hazlo más ameno”, “agrega el ejemplo de mi papá después del segundo subtítulo”, “quita lo de la cafeína”, “cambia el final por 5 pasos prácticos”, “usa el video de TikTok que puse en el cerebro”…">${esc(c.cbDraft || '')}</textarea>
    <div class="row cbchips">${CB_CHIPS.map(([l, t]) => `<button class="chip sm" data-a="cbChip" data-t="${esc(t)}">${l}</button>`).join('')}</div>
    <div class="row between" style="gap:8px">
      <div class="row" style="gap:10px"><select id="cbLevel" style="width:auto">${Object.entries(CB_LEVELS).map(([k, l]) => `<option value="${k}" ${(S.settings.cbLevel || 'mid') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label class="row nw tiny" style="gap:6px"><input type="checkbox" id="cbBrain" ${S.settings.cbBrain === false ? '' : 'checked'}> Usar el cerebro y mis materiales</label></div>
      <button class="pri" data-a="cbGo">✏️ Hacer los cambios</button>
    </div>
    ${hist.length ? `<div class="tiny dim" style="margin-top:8px">Cambios que ya pediste (toca para reusar):</div><div class="col" style="gap:4px;margin-top:4px">${hist.map((h, i) => `<div class="cbhist" data-a="cbReuse" data-i="${(c.changes.length - 1) - i}"><span>${h.applied ? '✔' : '·'}</span> <span class="cl1">${esc(h.instr)}</span><span class="tiny dim" style="margin-left:auto;white-space:nowrap">${new Date(h.at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span></div>`).join('')}</div>` : ''}
  </div>`;
}
ACT.cbFocus = () => { const box = $('#cambiosBox'); if (!box) return; box.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#cbIn')?.focus(), 350); };
ACT.cbChip = el => { const ta = $('#cbIn'); if (!ta) return; const t = el.dataset.t; ta.value = ta.value.trim() ? ta.value.trim() + '\n' + t : t; ta.dispatchEvent(new Event('input')); ta.focus(); };
ACT.cbReuse = el => { const c = ED.c; const h = c.changes?.[+el.dataset.i]; if (!h) return; const ta = $('#cbIn'); ta.value = h.instr; ta.dispatchEvent(new Event('input')); ta.focus(); };
function cambiosAfter() {
  const ta = $('#cbIn'); if (!ta) return;
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(320, Math.max(90, ta.scrollHeight + 2)) + 'px'; };
  ta.oninput = () => { ED.c.cbDraft = ta.value; grow(); }; grow();
  ta.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); ACT.cbGo($('[data-a=cbGo]')); } };
  $('#cbLevel').onchange = e => { S.settings.cbLevel = e.target.value; saveSettings(); };
  $('#cbBrain').onchange = e => { S.settings.cbBrain = e.target.checked; saveSettings(); };
}

/* capítulo ⇄ texto con marcas (para que Claude no pierda imágenes, tablas ni notas al pie) */
function chapterToMd(html) {
  const d = document.createElement('div'); d.innerHTML = html || ''; blockify(d);
  const keep = { img: [], tab: [] }; const out = [];
  const inl = el => { let s = ''; for (const n of el.childNodes) { if (n.nodeType === 3) { s += n.textContent; continue; } if (n.nodeType !== 1) continue; const t = n.tagName;
    if (t === 'SUP' && n.classList.contains('fn')) s += `[[NOTA: ${n.dataset.fn || ''}]]`;
    else if (t === 'B' || t === 'STRONG') s += `**${inl(n)}**`; else if (t === 'I' || t === 'EM') s += `*${inl(n)}*`;
    else if (t === 'BR') s += ' '; else if (t === 'A') s += inl(n) + (n.getAttribute('href') ? ` (${n.getAttribute('href')})` : ''); else s += inl(n); }
    return s.replace(/​/g, ''); };
  for (const n of d.children) {
    const t = n.tagName;
    if (t === 'FIGURE' || (t === 'P' && n.querySelector('img') && !n.textContent.trim())) { keep.img.push(n.outerHTML); out.push(`[[IMAGEN ${keep.img.length}]]`); }
    else if (t === 'TABLE') { keep.tab.push(n.outerHTML); out.push(`[[TABLA ${keep.tab.length}]]`); }
    else if (t === 'H2' || t === 'H1') out.push('## ' + inl(n).trim()); else if (t === 'H3' || t === 'H4') out.push('### ' + inl(n).trim());
    else if (t === 'UL' || t === 'OL') { let i = 0; out.push([...n.children].map(li => (t === 'UL' ? '- ' : `${++i}. `) + inl(li).trim()).join('\n')); }
    else if (t === 'BLOCKQUOTE') out.push('> ' + inl(n).trim()); else if (t === 'HR' || n.classList.contains('sep')) out.push('* * *');
    else { const x = inl(n).trim(); if (x) out.push(x); }
  }
  return { md: out.join('\n\n'), keep };
}
function mdToChapterHtml(md, keep) {
  const body = String(md).replace(/\r/g, '').replace(/^(#{2,4})\s/gm, (m, h) => h.slice(1) + ' ').replace(/^\s*\*\s*\*\s*\*\s*$/gm, '[[SEP]]').replace(/^\s*(\d+)\.\s+/gm, '- ');
  let h = textToHtml(body);
  h = h.replace(/<p>\s*\[\[IMAGEN (\d+)\]\]\s*<\/p>/g, (m, n) => keep.img[+n - 1] || '').replace(/<p>\s*\[\[TABLA (\d+)\]\]\s*<\/p>/g, (m, n) => keep.tab[+n - 1] || '')
    .replace(/\[\[IMAGEN (\d+)\]\]/g, (m, n) => keep.img[+n - 1] || '').replace(/\[\[TABLA (\d+)\]\]/g, (m, n) => keep.tab[+n - 1] || '')
    .replace(/<p>\s*\[\[SEP\]\]\s*<\/p>/g, '<p class="centro sep">✦ ✦ ✦</p>')
    .replace(/\[\[NOTA:\s*([\s\S]*?)\]\]/g, (m, t) => `<sup class="fn" data-fn="${t.trim()}" contenteditable="false">*</sup>`);
  return h;
}

ACT.cbGo = el => {
  const ta = $('#cbIn'); const instr = (ta?.value || '').trim();
  if (!instr) { ta?.focus(); return toast('Escribe qué quieres cambiar', 'err'); }
  edRemember(); edSaveNow(); const { b, c } = ED;
  if ((c.words || 0) < 15) return toast('Este capítulo casi no tiene texto. Usa 🤖 Claude → Escribir el borrador.', 'err');
  return busy(el, () => cambiosRun(b, c, instr, { level: $('#cbLevel')?.value || 'mid', brain: $('#cbBrain')?.checked !== false }), 'Claude trabajando…');
};
async function cambiosRun(b, c, instr, { level = 'mid', brain = true, base = null, baseKeep = null, original = null, history = [] } = {}) {
  const orig = original || chapterToMd(c.html); const cur = base || orig.md; const words = countWords(cur);
  const ctx = await bookContext(b, brain ? { materials: 30000, chapters: 4000, query: c.title + ' ' + instr, current: c, neighbors: true, brain: 60000, chapterBrain: 100000 } : { materials: 0, chapters: 0, current: c, brain: 0, chapterBrain: 0 });
  const how = { light: '- Haz SOLO los cambios que pide. Todo lo demás se queda igual, palabra por palabra.', mid: '- Haz lo que pide reescribiendo las partes necesarias. Lo que no tenga que ver con el pedido se queda casi igual.', deep: '- Puedes reescribir, reordenar, ampliar o recortar lo que haga falta para lograrlo, pero CONSERVA las ideas, datos, ejemplos, historias y frases buenas del original que no pida quitar.' }[level];
  const prev = history.length ? `\n=== AJUSTES QUE YA SE HICIERON EN ESTA RONDA ===\n${history.map((h, i) => `${i + 1}. ${h}`).join('\n')}\n` : '';
  const prompt = `${ctx}

=== TEXTO ACTUAL DEL CAPÍTULO "${c.title}" (${fmtN(words)} palabras) — ES LA BASE ===
<<<
${cur}
>>>
${prev}
=== CAMBIOS QUE PIDE EL AUTOR ===
${instr}

=== CÓMO TRABAJAR ===
- Trabaja SOBRE el texto actual. No empieces de cero ni lo cambies por otro capítulo distinto.
${how}
- Mantén las marcas [[IMAGEN n]], [[TABLA n]] y [[NOTA: …]] (notas al pie) en su lugar, salvo que pida quitarlas.
- Respeta las instrucciones, la guía de estilo y la voz del libro.${brain ? ' Usa el cerebro y los materiales si sirven para lo que pide; no inventes datos, cifras ni citas (si falta algo, escribe [VERIFICAR: …]).' : ''}
- Formato: párrafos separados por una línea en blanco; "## " subtítulos; "- " listas; **negritas**; *cursivas*; "> " citas; "* * *" separador. Sin repetir el título del capítulo.

Devuelve el capítulo COMPLETO ya modificado. Al final, después de una línea que diga exactamente ===CAMBIOS===, pon una lista breve de lo que cambiaste.`;
  const { text } = await ai(prompt, { title: `✏️ Cambios: ${c.title}`, max_tokens: Math.min(64000, Math.round(words * 2.6) + 4000), temperature: 0.7 });
  let [body, notes = ''] = String(text).split(/^\s*={2,}\s*CAMBIOS\s*={2,}\s*$/m);
  body = body.replace(/^<<<\s*|\s*>>>\s*$/g, '').replace(/^#\s+.*\n+/, '').trim();
  if (countWords(body) < Math.min(40, words * 0.2)) throw new Error('Claude no devolvió el capítulo completo. Intenta de nuevo.');
  (c.changes ||= []); const last = c.changes[c.changes.length - 1];
  if (history.length && last && !last.applied) Object.assign(last, { at: Date.now(), instr: [...history, instr].join(' → ') });
  else c.changes.push({ at: Date.now(), instr, level, applied: false });
  c.changes = c.changes.slice(-30); touch(b);
  cambiosReview(b, c, { orig, keep: baseKeep || orig.keep, after: body, notes: notes.trim(), instr, level, brain, history: [...history, instr] });
}
function paraDiff(beforeHtml, afterHtml) {
  const key = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const split = h => { const d = document.createElement('div'); d.innerHTML = h; return [...d.children]; };
  const A = split(beforeHtml), B = split(afterHtml); const ka = new Set(A.map(x => key(x.outerHTML))), kb = new Set(B.map(x => key(x.outerHTML)));
  let changed = 0;
  A.forEach(x => { if (!kb.has(key(x.outerHTML))) x.classList.add('cb-del'); });
  B.forEach(x => { if (!ka.has(key(x.outerHTML))) { x.classList.add('cb-new'); changed++; } });
  return { before: A.map(x => x.outerHTML).join(''), after: B.map(x => x.outerHTML).join(''), changed, total: B.length };
}
function cambiosReview(b, c, st) {
  const beforeHtml = mdToChapterHtml(st.orig.md, st.orig.keep); const afterHtml = mdToChapterHtml(st.after, st.keep);
  const df = paraDiff(beforeHtml, afterHtml);
  const bg = modal(`<div class="row between"><h2>✏️ Cambios de Claude</h2><span class="tiny dim">${fmtN(countWords(st.orig.md))} → ${fmtN(countWords(st.after))} palabras · ${df.changed} de ${df.total} párrafos nuevos o cambiados</span></div>
    <div class="tiny muted" style="margin:-4px 0 8px">Pediste: “${esc(st.history.join(' → '))}”</div>
    ${st.notes ? `<details class="small" open><summary><b>Lo que cambió</b></summary><div class="small">${textToHtml(st.notes)}</div></details>` : ''}
    <div class="row" style="gap:6px;margin:8px 0"><button class="sm tab on" data-v="cmp">Antes / después</button><button class="sm tab" data-v="new">Solo la propuesta</button><span class="tiny dim" style="margin-left:auto"><span class="cbk cbk-new"></span> nuevo o cambiado <span class="cbk cbk-del"></span> quitado o cambiado</span></div>
    <div class="grid2 cmp" id="cbCmp"><div><div class="tiny dim">Antes</div><div class="cmpbox page cbdiff" id="cbA">${df.before}</div></div><div><div class="tiny dim">Propuesta (puedes editarla)</div><div class="cmpbox page cbdiff" contenteditable="true" id="cbB">${df.after}</div></div></div>
    <div class="cambios" style="margin-top:10px"><b class="small">¿Otro ajuste a esta propuesta?</b><div class="row nw" style="gap:8px;margin-top:6px"><input id="cbMore" placeholder="Ej. “el segundo ejemplo hazlo más corto”, “regresa el párrafo del inicio como estaba”…"><button data-x="more">🔁 Ajustar</button></div></div>
    <div class="acts"><button data-x="no">Descartar</button><button data-x="copy">📋 Copiar</button><button class="pri" data-x="ok">✔ Aplicar al capítulo</button></div>`, { wide: true });
  bg.classList.add('cbmodal');
  const tabs = bg.querySelectorAll('.tab[data-v]'); tabs.forEach(t => t.onclick = () => { tabs.forEach(x => x.classList.toggle('on', x === t)); bg.querySelector('#cbCmp').classList.toggle('solo', t.dataset.v === 'new'); });
  const A = bg.querySelector('#cbA'), B = bg.querySelector('#cbB'); let lock = false;
  const sync = (x, y) => () => { if (lock) return; lock = true; y.scrollTop = (x.scrollTop / Math.max(1, x.scrollHeight - x.clientHeight)) * (y.scrollHeight - y.clientHeight); requestAnimationFrame(() => lock = false); };
  A.onscroll = sync(A, B); B.onscroll = sync(B, A);
  hydrateFiles(bg, b);
  const finalHtml = () => { const d = document.createElement('div'); d.innerHTML = B.innerHTML; d.querySelectorAll('.cb-new,.cb-del').forEach(x => { x.classList.remove('cb-new', 'cb-del'); if (!x.className) x.removeAttribute('class'); }); d.querySelectorAll('img[src^="blob:"]').forEach(i => i.removeAttribute('src')); return cleanHtml(d.innerHTML); };
  bg.querySelector('[data-x=no]').onclick = () => bg.close();
  bg.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText(B.innerText); toast('Copiado'); } catch (e) { } };
  bg.querySelector('[data-x=ok]').onclick = async () => {
    await saveVersion(b, c, 'antes de cambios: ' + st.history.join(' → ').slice(0, 60));
    c.html = finalHtml(); c.words = wordsOfHtml(c.html); const h = c.changes?.[c.changes.length - 1]; if (h) h.applied = true; c.cbDraft = '';
    touch(b); bg.remove(); render(); toast('Cambios aplicados ✔ (la versión anterior quedó en 🕘)', 'ok');
  };
  const more = bg.querySelector('#cbMore');
  const doMore = e => { const t = more.value.trim(); if (!t) return more.focus(); const edited = chapterToMd(finalHtml());
    // si editaste a mano la propuesta, Claude parte de tu versión editada
    busy(e.target, async () => { bg.remove(); await cambiosRun(b, c, t, { level: st.level, brain: st.brain, base: edited.md, baseKeep: edited.keep, original: st.orig, history: st.history }).catch(er => toast(er.message, 'err')); }, 'Ajustando…'); };
  bg.querySelector('[data-x=more]').onclick = doMore; more.onkeydown = e => { if (e.key === 'Enter') doMore({ target: bg.querySelector('[data-x=more]') }); };
}
