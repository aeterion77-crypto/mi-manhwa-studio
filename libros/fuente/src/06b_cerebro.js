/* =====================================================================
   CEREBRO DEL LIBRO + MINI CEREBRO DE CADA CAPÍTULO
   - Todo lo que sabes del libro (texto sin límite, instrucciones, archivos,
     links de páginas y videos con su transcripción, investigaciones).
   - Cada capítulo tiene el suyo. Claude usa los dos cuando escribe o aconseja.
   ===================================================================== */
MAT_KINDS.brain = ['🧠', 'Cerebro']; MAT_KINDS.research = ['🔎', 'Investigación'];

/* ---------- el texto grande de cada cerebro ---------- */
function brainMat(b, c = null, create = true) {
  const id = c ? 'bc_' + c.id : 'bm_' + b.id;
  let m = (b.materials || []).find(x => x.id === id);
  if (!m && create) { m = { id, name: c ? `Cerebro · ${c.title || 'capítulo'}` : 'Todo sobre el libro', kind: 'brain', createdAt: Date.now(), tags: [], note: '', useAI: true, status: 'listo', chars: 0, words: 0, home: c ? c.id : null, chapterIds: c ? [c.id] : [] }; (b.materials ||= []).push(m); }
  return m;
}
const isBrain = m => m.kind === 'brain';
function brainItems(b, c = null) {
  const mats = (b.materials || []).filter(m => !isBrain(m));
  return c ? mats.filter(m => (m.chapterIds || []).includes(c.id)) : mats.filter(m => !m.home);
}
function brainWords(b, c = null) { const bm = brainMat(b, c, false); return (bm?.words || 0) + brainItems(b, c).reduce((a, m) => a + (m.words || 0), 0) + countWords(c ? (c.instructions || '') : (b.meta?.instructions || '')); }

/* ---------- vista: 🧠 Cerebro del libro  (#/b/<id>/cerebro[/<capítulo>]) ---------- */
VIEWS.cerebro = () => {
  const b = cur(); const c = Route.a ? chapterById(b, Route.a) : null;
  if (Route.a && !c) { setTimeout(() => go(blink(b, 'cerebro')), 0); return ''; }
  const head = c
    ? `<div class="head"><div><button class="sm" data-a="go" data-to="${blink(b, 'cap', c.id)}">← Volver al capítulo</button><h1 style="margin-top:10px">🧠 Cerebro de “${esc(chapterLabel(b, c))}”</h1><p class="muted">Todo lo que Claude debe saber para escribir <b>este</b> capítulo: instrucciones, notas, archivos, links y videos. Se suma al cerebro general.</p></div>
        <div class="row"><select id="brCapSel" style="width:auto">${readingOrder(b).map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(chapterLabel(b, x).slice(0, 50))}${brainWords(b, x) ? ' 🧠' : ''}</option>`).join('')}</select></div></div>`
    : `<div class="head"><div><h1>🧠 Cerebro del libro</h1><p class="muted">Pon aquí <b>absolutamente todo</b> lo del libro: tu idea, tu historia, datos, apuntes, archivos, links de páginas y videos de YouTube, TikTok o Facebook (saco su letra), e investigaciones. Claude lo usa en todo lo que escribe y aconseja.</p></div>
        <div class="row"><button data-a="go" data-to="${blink(b, 'ficha')}">📖 Ficha del libro</button><button class="pri" data-a="acomodarOpen">🪄 Acomodar mi base con Claude</button></div></div>`;
  return head + brainHTML(b, c, false) + (c ? '' : brainChaptersHTML(b));
};
AFTER.cerebro = () => { const b = cur(); const c = Route.a ? chapterById(b, Route.a) : null; brainAfter(b, c); const s = $('#brCapSel'); if (s) s.onchange = () => go(blink(b, 'cerebro', s.value)); };
function brainChaptersHTML(b) {
  const rows = readingOrder(b).map(c => { const w = brainWords(b, c); const n = brainItems(b, c).length; return `<div class="crow" style="cursor:pointer" data-a="go" data-to="${blink(b, 'cerebro', c.id)}"><div class="grow" style="min-width:0"><b class="ctitle">${esc(chapterLabel(b, c))}</b><div class="tiny dim">${w ? `🧠 ${fmtN(w)} palabras de información${n ? ` · ${plural(n, 'archivo o link', 'archivos o links')}` : ''}${c.instructions ? ' · con instrucciones' : ''}` : 'Sin información todavía'}</div></div><span class="sm btn">Abrir cerebro →</span></div>`; }).join('');
  return `<div class="panelbox" style="margin-top:16px"><h2>📚 Mini cerebro de cada capítulo</h2><p class="tiny dim" style="margin:0 0 8px">Si un capítulo necesita mucha información propia (o videos y links solo para él), ponla en su cerebro. También lo tienes a la mano dentro del editor (pestaña 🧠).</p><div class="clist">${rows || '<div class="tiny dim">Aún no hay capítulos.</div>'}</div></div>`;
}
function brainHTML(b, c, compact) {
  const items = brainItems(b, c); const cid = c ? c.id : '';
  const instr = c ? `<label class="f">📌 Instrucciones para este capítulo<textarea ${bindAttr(c, 'instructions')} style="min-height:${compact ? 70 : 90}px" placeholder="Qué debe lograr, qué debe incluir sí o sí, enfoque, extensión, ejemplos que quieres, lo que NO quieres…">${esc(c.instructions || '')}</textarea></label>`
    : `<label class="f">📌 Instrucciones permanentes para Claude<textarea ${bindAttr(b.meta, 'instructions')} style="min-height:90px" placeholder="Reglas que debe seguir SIEMPRE: cómo hablarle al lector, qué evitar, cómo citar, qué tan técnico, ejemplos que te gustan…">${esc(b.meta?.instructions || '')}</textarea></label>`;
  const itemsHTML = items.map(m => brainItemHTML(b, m, c)).join('');
  const adds = `<div class="row" style="gap:6px"><button class="sm" data-a="brAddLink" data-c="${cid}">🔗 Link o video</button><button class="sm" data-a="brAddFiles" data-c="${cid}">⬆️ Archivos</button><button class="sm" data-a="brAddNote" data-c="${cid}">📝 Nota</button><button class="sm" data-a="brResearch" data-c="${cid}">🔎 Investigar con Claude</button>${c ? `<button class="sm" data-a="brPickMat" data-c="${cid}">🗃️ De mis materiales</button>` : ''}</div>`;
  const actions = c
    ? `<div class="row" style="gap:6px"><button class="pri sm" data-a="brWrite" data-c="${cid}">✍️ Escribir el capítulo con todo esto</button><button class="sm" data-a="brAdvice" data-c="${cid}">💡 Consejos para este capítulo</button></div>`
    : `<div class="row" style="gap:6px"><button class="pri sm" data-a="brAdvice" data-c="">💡 Consejos para el libro</button><button class="sm" data-a="go" data-to="${blink(b, 'claude')}">🤖 Pedirle algo a Claude</button></div>`;
  const big = `<label class="f">${c ? '🧠 Información de este capítulo' : '🧠 Todo sobre el libro'} <span class="tiny dim" id="brInfo" style="font-weight:400"></span>
      <textarea id="brText" data-c="${cid}" style="min-height:${compact ? 220 : 380}px;font-size:14px;line-height:1.55" placeholder="${c ? 'Pega o escribe todo lo de este capítulo: apuntes, datos, historias, transcripciones, ideas sueltas… sin límite.' : 'Pega o escribe TODO: de qué va el libro, tu historia, para quién es, ideas, datos, conversaciones, apuntes, transcripciones… sin límite. Se guarda solo.'}"></textarea></label>`;
  if (compact) return `<div class="brain compact">${instr}${big}${adds}<div class="col brlist" data-c="${cid}" style="gap:6px;margin-top:8px">${itemsHTML || '<div class="tiny dim">Sin archivos ni links en este capítulo.</div>'}</div><div style="margin-top:10px">${actions}</div><button class="sm" style="margin-top:8px" data-a="go" data-to="${blink(b, 'cerebro', cid)}">↗ Abrir el cerebro en grande</button></div>`;
  return `<div class="grid2 brain">
    <div class="col"><div class="panelbox">${instr}${big}<div class="row between"><span class="tiny dim">Se guarda solo${S.user ? ' y se sube a la nube' : ' (entra con tu cuenta para guardarlo en la nube)'}.</span><button class="sm" data-a="brDictate">🎙️ Dictar</button></div></div></div>
    <div class="col"><div class="panelbox"><div class="row between"><h2>📎 Archivos, links, videos e investigaciones <span class="tiny dim">${items.length}</span></h2></div>${adds}
      <div class="drop sm" id="brDrop" data-c="${cid}" style="margin-top:10px"><b>Arrastra aquí archivos</b><span class="tiny muted">PDF, Word, fotos, capturas, audios y videos (saco su texto o su voz)</span></div>
      <div class="col brlist" data-c="${cid}" style="gap:6px;margin-top:10px">${itemsHTML || '<div class="tiny dim">Todavía nada. Agrega links, videos, archivos o pide una investigación.</div>'}</div></div>
      <div class="panelbox"><h2>🤖 Usar este cerebro</h2>${actions}<span class="tiny dim">Claude lee: ${c ? 'este cerebro + el cerebro general + la ficha + la estructura + tus materiales relevantes' : 'el cerebro + la ficha + la estructura + los cerebros de capítulos + tus materiales'}.</span></div></div>
  </div>`;
}
function brainItemHTML(b, m, c) {
  const busy = ['pendiente', 'leyendo'].includes(m.status);
  const sub = busy ? `<span style="color:var(--warn)"><span class="spin" style="width:11px;height:11px"></span> <span data-mprog="${m.id}">${esc(m.progress || 'en cola…')}</span></span>` : m.status === 'error' ? `<span style="color:var(--bad)">⚠️ ${esc(m.error || 'error')}</span>` : `${MAT_KINDS[m.kind]?.[1] || ''}${m.words ? ` · ${fmtN(m.words)} pal.` : ''}${m.platform ? ' · ' + esc(m.platform) : ''}`;
  return `<div class="res small bitem" data-id="${m.id}"><div class="row nw" style="gap:8px"><span style="font-size:18px">${matIcon(m)}</span><div class="grow" style="min-width:0;cursor:pointer" data-a="go" data-to="${blink(b, 'materiales', m.id)}"><b class="cl1">${esc(m.name)}</b><div class="tiny dim cl1">${sub}</div></div>
    ${m.status === 'error' && m.url ? `<button class="sm" data-a="brRetry" data-id="${m.id}" title="Reintentar">↻</button><button class="sm" data-a="brVideoFile" data-id="${m.id}" title="Subir el video o audio">⬆️</button>` : ''}
    <button class="sm ${m.useAI ? 'ok' : ''}" data-a="matAI" data-id="${m.id}" title="${m.useAI ? 'Claude lo usa' : 'Claude no lo usa'}">🤖 ${m.useAI ? 'Sí' : 'No'}</button>
    <button class="sm" data-a="brRemove" data-id="${m.id}" data-c="${c ? c.id : ''}" title="${c ? 'Quitar de este capítulo' : 'Borrar'}">✕</button></div></div>`;
}
const brSave = debounce(async (b, c, v) => { const m = brainMat(b, c); await setMatText(b, m, v); const i = $('#brInfo'); if (i) i.textContent = `· ${fmtN(m.words)} palabras · guardado ✔`; }, 900);
async function brainAfter(b, c) {
  const ta = $('#brText'); if (!ta) return; const m = brainMat(b, c, false);
  ta.value = m ? await getMatText(b, m) : ''; const i = $('#brInfo'); if (i) i.textContent = m?.words ? `· ${fmtN(m.words)} palabras` : '';
  ta.oninput = () => { BR_EDIT.on = true; if (i) i.textContent = '· guardando…'; brSave(b, c, ta.value); };
  ta.onblur = () => { BR_EDIT.on = false; brSave.flush(); };
  const drop = $('#brDrop'); if (drop) { ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('on'); })); ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('on'))); drop.addEventListener('drop', ev => { ev.preventDefault(); addMaterials(b, [...ev.dataTransfer.files], { chapterId: c?.id }); }); drop.onclick = () => ACT.brAddFiles(drop); }
}
const BR_EDIT = { on: false };
LEAVE.push(() => { brSave.flush(); BR_EDIT.on = false; if (window._brRec) { window._brRec.stop(); window._brRec = null; } });
const brCap = el => el?.dataset?.c ? chapterById(cur(), el.dataset.c) : null;
function brRefresh() {
  const b = cur(); if (!b) return;
  $$('.brlist').forEach(box => { const c = box.dataset.c ? chapterById(b, box.dataset.c) : null; const items = brainItems(b, c); box.innerHTML = items.map(m => brainItemHTML(b, m, c)).join('') || `<div class="tiny dim">${c ? 'Sin archivos ni links en este capítulo.' : 'Todavía nada. Agrega links, videos, archivos o pide una investigación.'}</div>`; });
  if (Route.view === 'materiales' && !Route.a) matGrid(b);
}

ACT.brAddFiles = async el => { const fs = await pickFiles({ multiple: true, accept: '*/*' }); if (fs.length) addMaterials(cur(), fs, { chapterId: brCap(el)?.id }); };
ACT.brAddNote = async el => { const b = cur(), c = brCap(el); const t = await promptBox('Nota', '', { multiline: true, label: 'Pega o escribe cualquier texto (apuntes, una conversación, una transcripción, datos…).', ok: 'Guardar' }); if (!t) return; const m = { id: uid('m_'), name: t.trim().split('\n')[0].slice(0, 60) || 'Nota', kind: 'note', createdAt: Date.now(), tags: [], note: '', useAI: true, status: 'listo', home: c?.id || null, chapterIds: c ? [c.id] : [] }; (b.materials ||= []).unshift(m); await setMatText(b, m, t); brRefresh(); toast('Nota guardada ✔', 'ok'); };
ACT.brPickMat = async el => {
  const b = cur(), c = brCap(el); if (!c) return; const mats = (b.materials || []).filter(m => !isBrain(m) && !(m.chapterIds || []).includes(c.id));
  if (!mats.length) return toast('No hay más materiales. Súbelos aquí mismo.', 'err');
  const bg = modal(`<h2>🗃️ Usar materiales en “${esc(c.title)}”</h2><div class="col" style="gap:6px;max-height:55vh;overflow:auto">${mats.map(m => `<label class="row nw res small" style="gap:8px"><input type="checkbox" value="${m.id}"> ${matIcon(m)} <b class="cl1">${esc(m.name)}</b><span class="tiny dim" style="margin-left:auto">${fmtN(m.words || 0)} pal.</span></label>`).join('')}</div><div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Agregar</button></div>`);
  bg.querySelector('[data-x=no]').onclick = () => bg.remove();
  bg.querySelector('[data-x=ok]').onclick = () => { const ids = [...bg.querySelectorAll('input:checked')].map(x => x.value); for (const m of mats) if (ids.includes(m.id)) (m.chapterIds ||= []).push(c.id); touch(b); bg.remove(); brRefresh(); };
};
ACT.brRemove = async el => {
  const b = cur(); const m = b.materials.find(x => x.id === el.dataset.id); if (!m) return; const cid = el.dataset.c;
  if (cid && m.home !== cid) { m.chapterIds = (m.chapterIds || []).filter(x => x !== cid); touch(b); return brRefresh(); }
  if (!await confirmBox(`¿Borrar “${esc(m.name)}”?`, { ok: 'Borrar' })) return;
  if (m.fileId) await deleteFile(b, m.fileId); if (m.textPath && S.user) sb.storage.from(BUCKET).remove([m.textPath]).catch(() => { }); await IDB.del('texts', m.id).catch(() => { });
  b.materials = b.materials.filter(x => x !== m); touch(b); brRefresh();
};
ACT.brDictate = el => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Tu navegador no tiene dictado. Prueba con Chrome.', 'err');
  const ta = $('#brText'); if (!ta) return;
  if (window._brRec) { window._brRec.stop(); window._brRec = null; el.textContent = '🎙️ Dictar'; return; }
  const r = new SR(); r.lang = (cur().meta?.language || 'es') === 'es' ? 'es-MX' : cur().meta.language; r.continuous = true; r.interimResults = false;
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { ta.value += (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + e.results[i][0].transcript.trim(); ta.dispatchEvent(new Event('input')); } };
  r.onend = () => { if (window._brRec === r) { try { r.start(); } catch (e) { } } };
  r.start(); window._brRec = r; el.textContent = '⏹️ Parar dictado';
};
ACT.brWrite = el => { const b = cur(), c = brCap(el); if (!c) return; if (Route.view !== 'cap') go(blink(b, 'cap', c.id)); setTimeout(() => (c.words || 0) > 20 ? ACT.edAI() : draftChapter(b, c), Route.view === 'cap' ? 0 : 400); };

/* ---------- links: páginas web y videos (YouTube, TikTok, Facebook, Instagram) ---------- */
function linkPlatform(u) {
  try { const h = new URL(u).hostname.replace(/^www\.|^m\./, ''); if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return 'youtube'; if (/(^|\.)tiktok\.com$/.test(h)) return 'tiktok'; if (/(^|\.)facebook\.com$|^fb\.watch$|^fb\.com$/.test(h)) return 'facebook'; if (/(^|\.)instagram\.com$/.test(h)) return 'instagram'; if (/(^|\.)(x|twitter)\.com$/.test(h)) return 'x'; return 'web'; } catch (e) { return ''; }
}
function ytIdOf(u) { try { const x = new URL(u); if (x.hostname.endsWith('youtu.be')) return x.pathname.slice(1, 12); if (x.searchParams.get('v')) return x.searchParams.get('v').slice(0, 11); const m = x.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{11})/); return m ? m[2] : ''; } catch (e) { return ''; } }
const PLAT_LABEL = { youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram', x: 'X', web: 'Página web' };
ACT.brAddLink = async el => {
  const b = cur(), c = brCap(el);
  const v = await promptBox('🔗 Links de páginas o videos', '', { multiline: true, label: 'Pega uno o varios links (uno por línea): YouTube, TikTok, Facebook, Instagram o cualquier página. Saco la letra de los videos y el texto de las páginas para que Claude los use.', ok: 'Agregar' });
  if (!v) return; const urls = [...new Set((v.match(/https?:\/\/[^\s<>"']+/g) || []).map(u => u.replace(/[),.]+$/, '')))];
  if (!urls.length) return toast('No encontré ningún link (deben empezar con https://)', 'err');
  for (const u of urls) addLink(b, u, { chapterId: c?.id });
  brRefresh(); toast(`${plural(urls.length, 'link agregado', 'links agregados')}. Sacando su contenido…`, 'ok');
};
function addLink(b, url, { chapterId = null, name = '' } = {}) {
  const p = linkPlatform(url); const video = ['youtube', 'tiktok', 'facebook', 'instagram', 'x'].includes(p);
  const m = { id: uid('m_'), name: name || (video ? `${PLAT_LABEL[p]}: ` : '') + url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70), url, kind: video ? 'video' : 'link', platform: PLAT_LABEL[p] || '', createdAt: Date.now(), tags: [], note: '', useAI: true, status: 'pendiente', home: chapterId || null, chapterIds: chapterId ? [chapterId] : [] };
  (b.materials ||= []).unshift(m); touch(b); LINKQ.push([b.id, m.id]); runLinkQueue(); return m;
}
const LINKQ = []; let linkBusy = false;
async function runLinkQueue() {
  if (linkBusy) return; linkBusy = true;
  try { while (LINKQ.length) { const [bid, mid] = LINKQ.shift(); const b = S.libros[bid]; const m = b?.materials?.find(x => x.id === mid); if (m) await processLink(b, m); } } finally { linkBusy = false; }
}
function resumeLinkQueue() { for (const b of Object.values(S.libros)) for (const m of b.materials || []) if (m.url && ['pendiente', 'leyendo'].includes(m.status)) LINKQ.push([b.id, m.id]); if (LINKQ.length) runLinkQueue(); }
async function callLibro(fn, payload, timeout = 150000) {
  if (!S.user) throw new Error('Entra con tu cuenta (Configuración) para leer links desde el servidor.');
  const { data } = await sb.auth.getSession(); const tok = data.session?.access_token;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try { const r = await fetch(`${SB_URL}/functions/v1/${fn}`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: SB_KEY }, body: JSON.stringify(payload) }); let j = {}; try { j = await r.json(); } catch (e) { } if (!r.ok && !j.why) throw new Error(j.error || 'Error ' + r.status); return j; }
  finally { clearTimeout(t); }
}
async function processLink(b, m) {
  const prog = t => { m.progress = t; const el = $(`[data-mprog="${m.id}"]`); if (el) el.textContent = t; };
  const lang = (b.meta?.language || 'es').slice(0, 2); const p = linkPlatform(m.url); const why = [];
  m.status = 'leyendo'; delete m.error; prog('abriendo el link…');
  let r = null, text = '';
  const done = async (txt, info = {}) => {
    const head = [info.title && `TÍTULO: ${info.title}`, info.author && `AUTOR/CANAL: ${info.author}`, `LINK: ${m.url}`, info.desc && `DESCRIPCIÓN: ${String(info.desc).slice(0, 3000)}`].filter(Boolean).join('\n');
    if (info.title) m.name = (m.kind === 'video' ? `${PLAT_LABEL[p] || 'Video'}: ` : '') + info.title.slice(0, 90);
    m.source = info.source || ''; await setMatText(b, m, `${head}\n\n${m.kind === 'video' ? 'TRANSCRIPCIÓN DEL VIDEO' : 'TEXTO DE LA PÁGINA'}:\n${txt}`); m.status = 'listo'; delete m.progress; touch(b); brRefresh();
    toast(`${m.kind === 'video' ? '🎬 Letra del video lista' : '🔗 Página leída'}: ${m.name.slice(0, 50)} ✔`, 'ok');
  };
  try {
    // 1) servidor
    if (S.user) {
      try {
        if (p === 'youtube') { const id = ytIdOf(m.url); for (const fn of ['libro-diag', 'libro-yt']) { prog('buscando subtítulos…'); r = await callLibro(fn, { id, lang }).catch(e => ({ ok: false, why: e.message })); if (r?.ok && r.text) break; why.push(r?.why || ''); } }
        else { prog(m.kind === 'video' ? 'buscando la letra del video…' : 'leyendo la página…'); r = await callLibro('libro', { action: 'transcript', url: m.url, lang, mode: 'media' }); }
      } catch (e) { why.push(e.message); }
      if (r?.ok && r.text) return await done(r.text, { ...r, source: r.platform === 'youtube' ? 'subtítulos de YouTube' : r.platform === 'web' ? 'página' : 'subtítulos' });
      if (r?.ok && r.media_url) { prog('bajando el audio…'); const blob = await (await fetch(r.media_url)).blob(); text = await transcribeBlob(blob, prog); if (r.media_path) sb.storage.from(BUCKET).remove([r.media_path]).catch(() => { }); if (text) return await done(text, { ...r, source: 'voz transcrita' }); }
      if (r && !r.ok && r.why) why.push(r.why);
    }
    // 2) tu computadora (puente de Claude Code con yt-dlp)
    if (m.kind === 'video' && CC.ok && CC.info?.media) {
      prog('tu computadora está bajando el video…');
      const x = await ccFetch('/media', { method: 'POST', body: JSON.stringify({ url: m.url, lang }) }, 16 * 60 * 1000);
      if (x.text) return await done(x.text, { ...x, source: 'subtítulos (yt-dlp)' });
      if (x.file_url) { prog('recibiendo el audio…'); const fr = await fetch(x.file_url, { headers: { 'x-token': ccConf().token } }); const blob = await fr.blob(); text = await transcribeBlob(blob, prog); if (text) return await done(text, { ...x, source: 'voz transcrita' }); }
    } else if (m.kind === 'video') why.push(CC.ok ? 'tu puente es la versión vieja (descarga el puente de libros)' : 'con el puente de Claude Code encendido lo saco de cualquier red');
    throw new Error(why.filter(Boolean)[0] || 'no pude leer el link');
  } catch (e) {
    m.status = 'error'; m.error = (m.kind === 'video' ? 'No pude sacar la letra: ' : 'No pude leer la página: ') + e.message + (m.kind === 'video' ? '. Sube el video (⬆️) o pega su texto.' : ''); delete m.progress; touch(b); brRefresh();
  }
}
ACT.brRetry = el => { const b = cur(); const m = b.materials.find(x => x.id === el.dataset.id); if (!m) return; m.status = 'pendiente'; LINKQ.push([b.id, m.id]); runLinkQueue(); brRefresh(); };
ACT.brVideoFile = async el => {
  const b = cur(); const m = b.materials.find(x => x.id === el.dataset.id); if (!m) return;
  const [f] = await pickFiles({ multiple: false, accept: 'video/*,audio/*' }); if (!f) return;
  m.status = 'leyendo'; m.progress = 'preparando…'; delete m.error; brRefresh();
  try { const text = await transcribeBlob(f, t => { m.progress = t; const x = $(`[data-mprog="${m.id}"]`); if (x) x.textContent = t; }); await setMatText(b, m, `LINK: ${m.url}\n\nTRANSCRIPCIÓN DEL VIDEO:\n${text}`); m.status = 'listo'; m.source = 'voz transcrita'; }
  catch (e) { m.status = 'error'; m.error = e.message; }
  delete m.progress; touch(b); brRefresh();
};

/* ---------- voz → texto (Whisper): gratis en tu navegador, o con Fal.ai ---------- */
const ASR_MODELS = { base: ['onnx-community/whisper-base', 'Rápido (≈80 MB, se baja una vez)'], small: ['onnx-community/whisper-small', 'Mejor calidad (≈250 MB, se baja una vez)'] };
const TJS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
function asrConf() { S.settings.asr ||= { engine: 'local', model: 'base' }; return S.settings.asr; }
async function audioPCM(blob, onProg = () => { }) {
  onProg('leyendo el audio…');
  if (blob.size > 600e6) throw new Error('El archivo pesa más de 600 MB. Recórtalo o sube solo el audio.');
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC();
  let buf; try { buf = await ac.decodeAudioData(await blob.arrayBuffer()); } catch (e) { throw new Error('No pude leer el audio de ese archivo (formato no compatible).'); } finally { ac.close?.(); }
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000);
  const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const out = await off.startRendering(); return { pcm: out.getChannelData(0), seconds: buf.duration };
}
function pcmToWav(pcm, rate = 16000) {
  const b = new ArrayBuffer(44 + pcm.length * 2); const v = new DataView(b); const w = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([b], { type: 'audio/wav' });
}
const ASR_WORKER_SRC = `
let asr = null, cur = '';
self.onmessage = async (e) => {
  const { audio, model, lang, url, id } = e.data;
  try {
    if (!asr || cur !== model) {
      const T = await import(url); T.env.allowLocalModels = false;
      let device = 'wasm'; try { if (self.navigator.gpu && await self.navigator.gpu.requestAdapter()) device = 'webgpu'; } catch (_) {}
      const opts = (d) => ({ device: d, dtype: d === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8', progress_callback: (p) => { if (p.status === 'progress' && p.total) self.postMessage({ id, type: 'load', pct: Math.round(p.loaded / p.total * 100), file: p.file }); } });
      try { asr = await T.pipeline('automatic-speech-recognition', model, opts(device)); } catch (err) { if (device === 'wasm') throw err; asr = await T.pipeline('automatic-speech-recognition', model, opts('wasm')); }
      cur = model;
    }
    const out = await asr(audio, { language: lang, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
    self.postMessage({ id, type: 'done', text: (Array.isArray(out) ? out.map(o => o.text).join(' ') : out.text) || '' });
  } catch (err) { self.postMessage({ id, type: 'error', error: String(err && err.message || err) }); }
};`;
let ASRW = null;
function asrWorker() { if (!ASRW) ASRW = new Worker(URL.createObjectURL(new Blob([ASR_WORKER_SRC], { type: 'text/javascript' })), { type: 'module' }); return ASRW; }
function asrRun(audio, model, lang, onLoad) {
  return new Promise((ok, fail) => {
    const w = asrWorker(); const id = Math.random().toString(36).slice(2);
    const h = e => { const d = e.data; if (d.id !== id) return; if (d.type === 'load') onLoad(d.pct); if (d.type === 'done') { w.removeEventListener('message', h); ok(d.text); } if (d.type === 'error') { w.removeEventListener('message', h); fail(new Error(d.error)); } };
    w.addEventListener('message', h); w.postMessage({ audio, model, lang, url: TJS_URL, id });
  });
}
async function transcribeLocal(pcm, seconds, onProg, lang) {
  const model = ASR_MODELS[asrConf().model]?.[0] || ASR_MODELS.base[0];
  const CH = 16000 * 240; const parts = []; const n = Math.ceil(pcm.length / CH);
  for (let i = 0; i < n; i++) {
    const seg = pcm.slice(i * CH, Math.min(pcm.length, (i + 1) * CH));
    onProg(n > 1 ? `transcribiendo ${i + 1}/${n} (${fmtDur(seconds)})…` : `transcribiendo (${fmtDur(seconds)})…`);
    parts.push((await asrRun(seg, model, lang, pct => onProg(`preparando la voz a texto ${pct}% (solo la primera vez)…`))).trim());
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
async function transcribeFal(pcm, onProg, lang) {
  if (!S.user || !S.keyStatus?.fal) throw new Error('sin llave de Fal.ai');
  onProg('subiendo el audio…'); const path = `${S.user.id}/libros/_media/${uid('a_')}.wav`;
  const up = await sb.storage.from(BUCKET).upload(path, pcmToWav(pcm), { contentType: 'audio/wav' }); if (up.error) throw up.error;
  try {
    const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
    const q = await callFn('falSubmit', { app: 'fal-ai/whisper', input: { audio_url: data.signedUrl, task: 'transcribe', language: lang, chunk_level: 'segment' } });
    for (let i = 0; i < 400; i++) { await sleep(3000); const st = await callFn('falStatus', { status_url: q.status_url }); onProg('Fal.ai transcribiendo… ' + (st.status || '')); if (st.status === 'COMPLETED') break; if (st.status === 'FAILED' || st.error) throw new Error(st.error || 'Fal.ai falló'); }
    const res = await callFn('falResult', { response_url: q.response_url }); return String(res.text || '').trim();
  } finally { sb.storage.from(BUCKET).remove([path]).catch(() => { }); }
}
async function transcribeBlob(blob, onProg = () => { }, lang = (cur()?.meta?.language || 'es').slice(0, 2)) {
  const { pcm, seconds } = await audioPCM(blob, onProg);
  if (pcm.length < 16000 * 0.5) throw new Error('El audio está vacío');
  if (asrConf().engine === 'fal') { try { return await transcribeFal(pcm, onProg, lang); } catch (e) { toast('Fal.ai no pudo (' + e.message + '). Lo hago gratis en tu navegador.', 'err'); } }
  const t = await transcribeLocal(pcm, seconds, onProg, lang); if (!t) throw new Error('No se entendió voz en el audio'); return t;
}
const fmtDur = s => { s = Math.round(s); const m = Math.floor(s / 60); return m ? `${m} min ${s % 60 ? (s % 60) + ' s' : ''}`.trim() : `${s} s`; };

/* ---------- 🔎 investigar con Claude (internet) ---------- */
ACT.brResearch = async el => {
  const b = cur(), c = brCap(el);
  const topic = await promptBox('🔎 ¿Qué investigo?', '', { multiline: true, label: `Dile a Claude qué buscar en internet${c ? ` para “${c.title}”` : ''}: datos, estudios, historia, ejemplos, estadísticas, opiniones de expertos… El informe con fuentes se guarda en el cerebro.`, ok: 'Investigar' });
  if (!topic) return; research(b, topic, c);
};
async function research(b, topic, c = null) {
  const m = { id: uid('m_'), name: '🔎 ' + topic.trim().split('\n')[0].slice(0, 70), kind: 'research', createdAt: Date.now(), tags: ['investigación'], note: '', useAI: true, status: 'leyendo', progress: 'Claude investigando en internet…', home: c?.id || null, chapterIds: c ? [c.id] : [] };
  (b.materials ||= []).unshift(m); touch(b); brRefresh();
  try {
    const ctx = await bookContext(b, { materials: 8000, chapters: 0, current: c, brain: 20000, chapterBrain: 20000 });
    const ask = `${ctx}\n\n=== INVESTIGACIÓN QUE PIDE EL AUTOR ===\n${topic}\n${c ? `(Es para el capítulo "${c.title}"${c.synopsis ? ': ' + c.synopsis : ''}.)\n` : ''}\nInvestiga en internet con búsquedas reales y lee las fuentes (estudios, sitios oficiales, expertos, medios serios). Entrega un informe en español, útil para escribir el libro:\n## Resumen\n## Hallazgos clave (con datos y cifras exactas, y de qué fuente sale cada uno)\n## Citas textuales útiles (entre comillas, con autor y fuente)\n## Ejemplos o historias que sirvan\n## Ideas para usarlo en el libro\n## Fuentes (lista: título — URL)\nNo inventes nada. Si algo no lo encontraste o no está confirmado, dilo.`;
    let text = '', sources = [];
    if (!usingCC() && !isPremium() && S.keyStatus?.anthropic) { const r = await callLibro('libro', { action: 'research', model: S.settings.model || DEFAULT_MODEL, max_tokens: 12000, messages: [{ role: 'user', content: ask }] }, 300000); if (r.error) throw new Error(r.error); text = r.text; sources = r.sources || []; }
    else ({ text } = await ai(ask + (usingCC() ? '\n\nUsa tus herramientas WebSearch y WebFetch para buscar y leer.' : '\n\n(Usa la búsqueda web.)'), { title: '🔎 Investigando: ' + topic.slice(0, 40), max_tokens: 12000 }));
    if (sources.length && !/fuentes/i.test(text.slice(-3000))) text += '\n\n## Fuentes\n' + sources.map(s => `- ${s.title || s.url} — ${s.url}`).join('\n');
    await setMatText(b, m, `INVESTIGACIÓN: ${topic}\n\n${text.trim()}`); m.status = 'listo'; delete m.progress; touch(b); brRefresh();
    toast('🔎 Investigación lista y guardada en el cerebro ✔', 'ok');
  } catch (e) { m.status = 'error'; m.error = e.message; delete m.progress; touch(b); brRefresh(); }
}

/* ---------- 💡 consejos de Claude ---------- */
ACT.brAdvice = el => busy(el, async () => {
  const b = cur(), c = brCap(el);
  const extra = await promptBox(c ? `💡 Consejos para “${c.title}”` : '💡 Consejos para el libro', '', { multiline: true, label: 'Opcional: pregúntale algo concreto (ej. “¿cómo lo hago más ameno?”, “¿qué le falta?”, “¿qué orden le doy?”).', ok: 'Pedir consejos' });
  if (extra == null) return;
  const ctx = await bookContext(b, { materials: 40000, chapters: c ? 12000 : 0, current: c, neighbors: !!c, query: extra, brain: 120000, chapterBrain: 150000 });
  const { text } = await ai(`${ctx}\n\n=== LO QUE PIDE EL AUTOR ===\n${extra || (c ? 'Dame consejos para este capítulo.' : 'Dame consejos para mi libro.')}\n\nEres un editor de libros experto y honesto. Con TODO lo anterior (cerebro, instrucciones, materiales, estructura${c ? ' y texto del capítulo' : ''}), da consejos concretos y accionables en español:\n## Lo más importante ahora\n## Qué le falta o sobra\n## Estructura y orden\n## Ideas para hacerlo mejor (ejemplos concretos)\n## Qué investigar o conseguir\n## Siguiente paso recomendado\nSé específico (menciona capítulos, datos y materiales por su nombre). Nada genérico.`, { title: c ? 'Consejos: ' + c.title : 'Consejos para el libro', max_tokens: 6000 });
  const bg = modal(`<h2>💡 Consejos de Claude${c ? ` · ${esc(c.title)}` : ''}</h2><div class="page preview" style="max-height:62vh;overflow:auto">${textToHtml(text)}</div>
    <div class="acts"><button data-x="no">Cerrar</button><button data-x="copy">📋 Copiar</button><button class="pri" data-x="save">🧠 Guardar en el cerebro</button></div>`, { wide: true });
  bg.querySelector('[data-x=no]').onclick = () => bg.remove();
  bg.querySelector('[data-x=copy]').onclick = () => navigator.clipboard?.writeText(text).then(() => toast('Copiado'));
  bg.querySelector('[data-x=save]').onclick = async () => { const m = { id: uid('m_'), name: '💡 Consejos' + (c ? ' · ' + c.title : '') + ' · ' + new Date().toLocaleDateString('es-MX'), kind: 'note', createdAt: Date.now(), tags: ['consejos'], note: '', useAI: false, status: 'listo', home: c?.id || null, chapterIds: c ? [c.id] : [] }; b.materials.unshift(m); await setMatText(b, m, text); bg.remove(); brRefresh(); toast('Guardado (Claude no lo usa como fuente; actívalo con 🤖 si quieres)', 'ok'); };
}, 'Claude pensando…');

/* ---------- lo que Claude lee del cerebro ---------- */
async function brainContext(b, { current = null, brain = 60000, chapterBrain = 120000 } = {}) {
  const L = []; const used = new Set();
  if (b.meta?.instructions) L.push(`\nINSTRUCCIONES PERMANENTES DEL AUTOR (síguelas siempre):\n${b.meta.instructions}`);
  const bm = brainMat(b, null, false);
  if (bm && brain > 0) { const t = await getMatText(b, bm); if (t.trim()) { L.push(`\nCEREBRO DEL LIBRO (todo lo que el autor sabe y quiere del libro):\n${t.length > brain ? t.slice(0, brain) + '\n[…continúa; se recortó por espacio]' : t}`); used.add(bm.id); } }
  if (current) {
    if (current.instructions) L.push(`\nINSTRUCCIONES DEL AUTOR PARA "${current.title}" (obligatorias):\n${current.instructions}`);
    let budget = chapterBrain; const parts = [];
    const cb = brainMat(b, current, false); if (cb) { const t = await getMatText(b, cb); if (t.trim()) { const x = t.slice(0, budget); parts.push(`--- Información del autor para este capítulo ---\n${x}`); budget -= x.length; used.add(cb.id); } }
    for (const m of brainItems(b, current)) { if (!m.useAI || !m.chars || budget < 500) continue; const t = await getMatText(b, m); const x = t.slice(0, budget); parts.push(`--- ${matIcon(m)} ${t.startsWith(m.name) ? MAT_KINDS[m.kind]?.[1] || 'Nota' : m.name}${m.url ? ' (' + m.url + ')' : ''}${m.note ? ' · nota: ' + m.note : ''} ---\n${x}${x.length < t.length ? '\n[…recortado]' : ''}`); budget -= x.length; used.add(m.id); }
    if (parts.length) L.push(`\nCEREBRO DE ESTE CAPÍTULO ("${current.title}") — úsalo a fondo:\n${parts.join('\n\n')}`);
  }
  return { text: L.join('\n'), used };
}

/* ---------- pestaña 🧠 del editor ---------- */
function edBrainTab(box, b, c) { box.innerHTML = brainHTML(b, c, true); brainAfter(b, c); }
