'use strict';
/* =====================================================================
   MI LIBRO STUDIO — núcleo: utilidades, almacenamiento, nube, IA, UI base
   Usa el MISMO servidor privado de Supabase que Mi Manhwa Studio
   (misma cuenta, mismas llaves de Claude, mismo puente de Claude Code).
   ===================================================================== */
const SB_URL = 'https://ggaydgzyjddtnavgqnyw.supabase.co';
const SB_KEY = 'sb_publishable_OiYmE4MTnDGDfYECyZLACw_GJnSyhwp'; // llave pública (segura de mostrar)
const FN_URL = SB_URL + '/functions/v1/studio';
const DEFAULT_MODEL = 'claude-opus-5-5';
const BUCKET = 'studio';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtDate = t => t ? new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtDateTime = t => t ? new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const plural = (n, a, b) => `${Number(n).toLocaleString('es-MX')} ${n === 1 ? a : b}`;
const fmtN = n => Number(n || 0).toLocaleString('es-MX');
const fmtBytes = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const today = () => new Date().toLocaleDateString('en-CA');
function debounce(fn, ms) { let t, last = null; const d = (...a) => { last = a; clearTimeout(t); t = setTimeout(() => { last = null; fn(...a); }, ms); }; d.flush = () => { if (last) { clearTimeout(t); const a = last; last = null; return fn(...a); } }; return d; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function downloadBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
const safeName = s => norm(s).replace(/\s+/g, '_').slice(0, 50) || 'libro';
const loaded = {};
function loadScript(src) { return loaded[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('No se pudo cargar una librería (¿sin internet?)')); }; document.head.appendChild(s); }); }

/* ---------------- Texto ---------------- */
function htmlToText(html) { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<\/(p|h[1-6]|li|blockquote|div|figcaption)>/gi, '</$1>\n').replace(/<br\s*\/?>/gi, '\n'); return d.textContent.replace(/ /g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
function countWords(text) { const m = String(text || '').match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu); return m ? m.length : 0; }
const wordsOfHtml = html => countWords(htmlToText(html));
const readMin = w => Math.max(1, Math.round(w / 230));
function textToHtml(t) { return String(t || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => /^#{1,3}\s/.test(p) ? `<h${Math.min(3, p.match(/^#+/)[0].length + 1)}>${esc(p.replace(/^#+\s*/, ''))}</h${Math.min(3, p.match(/^#+/)[0].length + 1)}>` : /^>\s?/.test(p) ? `<blockquote>${esc(p.replace(/^>\s?/gm, '')).replace(/\n/g, '<br>')}</blockquote>` : /^[-*•]\s/.test(p) ? `<ul>${p.split('\n').map(l => `<li>${inlineMd(esc(l.replace(/^[-*•]\s*/, '')))}</li>`).join('')}</ul>` : /^\d+[.)]\s/.test(p) ? `<ol>${p.split('\n').map(l => `<li>${inlineMd(esc(l.replace(/^\d+[.)]\s*/, '')))}</li>`).join('')}</ol>` : /^(\*\s*){3}$|^-{3,}$/.test(p) ? '<hr>' : `<p>${inlineMd(esc(p)).replace(/\n/g, '<br>')}</p>`).join('\n'); }
function inlineMd(s) { return s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>'); }
const ALLOWED = { P: 1, H2: 1, H3: 1, H4: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, BLOCKQUOTE: 1, UL: 1, OL: 1, LI: 1, BR: 1, HR: 1, A: 1, SUP: 1, SUB: 1, FIGURE: 1, FIGCAPTION: 1, IMG: 1, SPAN: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1, MARK: 1, SMALL: 1, CODE: 1, PRE: 1 };
// Limpia HTML pegado o generado: solo etiquetas de libro, sin estilos ni scripts
function blockify(root) { // envuelve texto suelto de primer nivel en <p>
  const BLOCK = /^(P|H[1-6]|UL|OL|BLOCKQUOTE|FIGURE|TABLE|HR|DIV|PRE|SECTION)$/; let p = null;
  for (const n of [...root.childNodes]) {
    if (n.nodeType === 1 && BLOCK.test(n.tagName)) { p = null; if (n.tagName === 'DIV') { const q = document.createElement('p'); q.innerHTML = n.innerHTML; n.replaceWith(q); } continue; }
    if (n.nodeType === 3 && !n.textContent.trim() && !p) { n.remove(); continue; }
    if (n.nodeType === 1 && n.tagName === 'BR') { p = null; n.remove(); continue; }
    if (!p) { p = document.createElement('p'); n.before(p); } p.appendChild(n);
  } return root;
}
function cleanHtml(html) {
  const d = document.createElement('div'); d.innerHTML = String(html || '');
  d.querySelectorAll('script,style,meta,link,iframe,object,svg,canvas,video,audio,button,input,form,noscript,title').forEach(n => n.remove());
  const walk = el => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 8) { n.remove(); continue; }
      if (n.nodeType !== 1) continue;
      walk(n);
      let tag = n.tagName;
      if (tag === 'H1') { const h = document.createElement('h2'); h.innerHTML = n.innerHTML; n.replaceWith(h); continue; }
      if (tag === 'H5' || tag === 'H6') { const h = document.createElement('h4'); h.innerHTML = n.innerHTML; n.replaceWith(h); continue; }
      if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') { const blockKids = [...n.children].some(c => /^(P|H\d|UL|OL|BLOCKQUOTE|DIV|TABLE|FIGURE)$/.test(c.tagName)); if (blockKids) { n.replaceWith(...n.childNodes); } else { const p = document.createElement('p'); p.innerHTML = n.innerHTML; n.replaceWith(p); } continue; }
      if (!ALLOWED[tag]) { n.replaceWith(...n.childNodes); continue; }
      const keep = { A: ['href'], IMG: ['data-fid', 'alt', 'src'], SPAN: ['data-fn', 'class'], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan'], SUP: ['data-fn', 'class'], FIGURE: ['class'], P: ['class'] }[tag] || [];
      for (const a of [...n.attributes]) if (!keep.includes(a.name)) n.removeAttribute(a.name);
      if (tag === 'A' && !/^(https?:|mailto:|#)/i.test(n.getAttribute('href') || '')) n.removeAttribute('href');
      if (tag === 'IMG') { const s = n.getAttribute('src') || ''; if (n.dataset.fid) n.removeAttribute('src'); else if (!/^(data:image\/|https:)/.test(s)) n.remove(); }
      if (tag === 'SPAN' && !n.dataset.fn && !n.attributes.length) n.replaceWith(...n.childNodes);
      if (tag === 'P' && n.getAttribute('class') && !/^(centro|derecha|sin-sangria|nota)$/.test(n.getAttribute('class'))) n.removeAttribute('class');
    }
  };
  walk(d);
  // texto suelto a párrafos
  for (const n of [...d.childNodes]) if (n.nodeType === 3 && n.textContent.trim()) { const p = document.createElement('p'); p.textContent = n.textContent.trim(); n.replaceWith(p); } else if (n.nodeType === 3) n.remove();
  return d.innerHTML.replace(/<p>\s*(<br>)?\s*<\/p>/g, '').trim();
}

/* ---------------- IndexedDB ---------------- */
const IDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('mi-libro-studio', 1);
      r.onupgradeneeded = () => { const d = r.result; ['libros', 'files', 'texts', 'versions', 'kv'].forEach(s => d.objectStoreNames.contains(s) || d.createObjectStore(s)); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out); t.onerror = () => rej(t.error); }); },
  get(store, key) { return this.tx(store, 'readonly', s => s.get(key)); },
  put(store, key, val) { return this.tx(store, 'readwrite', s => s.put(val, key)); },
  del(store, key) { return this.tx(store, 'readwrite', s => s.delete(key)); },
  async all(store) { const d = await this.open(); return new Promise((res, rej) => { const out = []; const t = d.transaction(store, 'readonly'); const c = t.objectStore(store).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); }
};

/* ---------------- Estado ---------------- */
const S = {
  libros: {},
  settings: { aiMode: 'premium', model: DEFAULT_MODEL, spend: {}, readerPos: {}, voice: {}, cc: { url: 'http://localhost:3200', token: '' }, ccSpeed: 'calidad', editor: { font: 'Literata', size: 19, width: 720, paper: 'oscuro' } },
  user: null, session: null, keyStatus: null, sync: 'local', showArchived: false
};
const cur = () => S.libros[Route.bid];

/* ---------------- Modelo de datos ---------------- */
const KINDS = {
  novela: { label: 'Novela', icon: '📕', ents: ['personaje', 'lugar', 'objeto', 'concepto'] },
  noficcion: { label: 'No ficción / divulgación', icon: '📘', ents: ['concepto', 'persona', 'fuente', 'dato'] },
  manual: { label: 'Manual o guía práctica', icon: '🧭', ents: ['concepto', 'herramienta', 'paso', 'fuente'] },
  academico: { label: 'Académico / tesis', icon: '🎓', ents: ['concepto', 'autor', 'fuente', 'dato'] },
  biografia: { label: 'Biografía / memorias', icon: '👤', ents: ['persona', 'lugar', 'evento', 'fuente'] },
  ensayo: { label: 'Ensayo', icon: '✒️', ents: ['concepto', 'autor', 'fuente'] },
  infantil: { label: 'Infantil / juvenil', icon: '🧸', ents: ['personaje', 'lugar', 'concepto'] },
  poesia: { label: 'Poesía / relatos', icon: '🌙', ents: ['tema', 'personaje', 'lugar'] },
  curso: { label: 'Curso / material educativo', icon: '🧑‍🏫', ents: ['concepto', 'ejercicio', 'fuente', 'herramienta'] }
};
const ENT_ICON = { personaje: '🧑', persona: '👤', lugar: '🗺️', objeto: '🗝️', concepto: '💡', fuente: '📚', dato: '📊', herramienta: '🛠️', paso: '🪜', autor: '✍️', evento: '📅', tema: '🎼', ejercicio: '📝' };
const STATUS = { idea: { l: 'Idea', c: '' }, borrador: { l: 'Borrador', c: 'warn' }, revision: { l: 'En revisión', c: 'info' }, final: { l: 'Terminado', c: 'ok' } };
const FRONT = { portadilla: 'Portadilla', creditos: 'Créditos / derechos', dedicatoria: 'Dedicatoria', epigrafe: 'Epígrafe', indice: 'Índice', prologo: 'Prólogo', prefacio: 'Prefacio', introduccion: 'Introducción' };
const BACK = { epilogo: 'Epílogo', conclusion: 'Conclusión', agradecimientos: 'Agradecimientos', glosario: 'Glosario', bibliografia: 'Bibliografía', apendice: 'Apéndice', autor: 'Sobre el autor' };

function newChapter(o = {}) { return { id: uid('c_'), kind: 'chapter', partId: null, title: 'Nuevo capítulo', subtitle: '', synopsis: '', notes: '', status: 'idea', goal: 0, html: '', words: 0, updatedAt: Date.now(), ...o }; }
function newBook(name = 'Mi libro', kind = 'noficcion') {
  const t = Date.now();
  const b = {
    id: uid('b_'), name, subtitle: '', author: '', kind, createdAt: t, updatedAt: t, archived: false, coverImg: null,
    meta: { genre: '', audience: '', language: 'es', synopsis: '', premise: '', goal: '', tone: '', voice: '', styleGuide: '', keywords: '', publisher: '', year: String(new Date().getFullYear()), isbn: '', edition: 'Primera edición', city: '' },
    parts: [], chapters: [], files: {}, materials: [], entities: [], ideas: [], chat: [], refs: [],
    stats: { daily: {}, goalTotal: 0, goalDaily: 500, deadline: '' },
    layout: null
  };
  return b;
}
function seedStructure(b) {
  const n = b.kind;
  const add = (title, o = {}) => b.chapters.push(newChapter({ title, ...o }));
  add('Dedicatoria', { kind: 'front', role: 'dedicatoria', status: 'idea' });
  if (n === 'novela' || n === 'infantil' || n === 'poesia') { add('Capítulo 1'); add('Capítulo 2'); add('Capítulo 3'); add('Agradecimientos', { kind: 'back', role: 'agradecimientos' }); }
  else if (n === 'academico') { add('Introducción', { kind: 'front', role: 'introduccion' }); add('Marco teórico'); add('Metodología'); add('Resultados'); add('Discusión'); add('Conclusiones', { kind: 'back', role: 'conclusion' }); add('Bibliografía', { kind: 'back', role: 'bibliografia' }); }
  else if (n === 'manual' || n === 'curso') { add('Introducción', { kind: 'front', role: 'introduccion' }); add('Lo básico'); add('Paso a paso'); add('Errores comunes'); add('Siguientes pasos', { kind: 'back', role: 'conclusion' }); add('Glosario', { kind: 'back', role: 'glosario' }); }
  else { add('Introducción', { kind: 'front', role: 'introduccion' }); add('Capítulo 1'); add('Capítulo 2'); add('Capítulo 3'); add('Conclusión', { kind: 'back', role: 'conclusion' }); add('Sobre el autor', { kind: 'back', role: 'autor' }); }
}
// orden de lectura: preliminares, cuerpo (por partes), finales
function readingOrder(b) {
  const ch = b.chapters || [];
  return [...ch.filter(c => c.kind === 'front'), ...bodyOrder(b), ...ch.filter(c => c.kind === 'back')];
}
function bodyOrder(b) { // capítulos sin parte primero y luego cada parte en su orden (igual que se ven en Estructura)
  const body = (b.chapters || []).filter(c => c.kind === 'chapter'); const ids = (b.parts || []).map(p => p.id);
  return [...body.filter(c => !c.partId || !ids.includes(c.partId)), ...ids.flatMap(id => body.filter(c => c.partId === id))];
}
function chapterNumber(b, c) { if (c.kind !== 'chapter') return null; return bodyOrder(b).indexOf(c) + 1; }
function chapterById(b, id) { return (b?.chapters || []).find(c => c.id === id); }
function chapterLabel(b, c) { const n = chapterNumber(b, c); return n ? `${n}. ${c.title || 'Sin título'}` : (c.title || 'Sin título'); }
function bookWords(b) { return (b.chapters || []).reduce((a, c) => a + (c.words || 0), 0); }
function partOf(b, c) { return (b.parts || []).find(p => p.id === c.partId); }

/* ---------------- Guardado local + nube ---------------- */
const dirty = new Set();
const pushSoon = debounce(() => pushDirty(), 1500);
function touch(b) {
  if (!b) return;
  b.updatedAt = Date.now();
  IDB.put('libros', b.id, b).catch(e => console.error(e));
  dirty.add(b.id);
  if (S.user) { setSync('busy', 'Guardando…'); pushSoon(); }
}
const saveSoon = debounce(b => touch(b), 600);
async function pushDirty() {
  if (!S.user || !sb) return;
  const ids = [...dirty]; dirty.clear();
  try {
    for (const id of ids) {
      const b = S.libros[id]; if (!b) continue;
      const { error } = await sb.from('libros').upsert({ id: b.id, user_id: S.user.id, name: b.name, archived: !!b.archived, deleted: false, data: b, updated_at: new Date(b.updatedAt).toISOString() });
      if (error) throw error;
    }
    for (const id of ids) { const b = S.libros[id]; if (b) { await uploadPendingFiles(b); await uploadPendingTexts(b); } }
    setSync('ok', 'Guardado en la nube');
  } catch (e) {
    ids.forEach(i => dirty.add(i));
    setSync('err', 'Sin conexión — se guardará luego');
    console.warn(e); setTimeout(pushSoon, 15000);
  }
}
function setSync(state, text) {
  S.sync = state; const el = $('#sync'); if (!el) return;
  el.className = 'sync ' + (state === 'local' ? '' : state);
  el.querySelector('span').textContent = text || (S.user ? 'Nube' : 'Solo en este dispositivo');
}
const saveSettings = debounce(async () => {
  try { await IDB.put('kv', 'settings', S.settings); } catch (e) { }
  if (S.user && sb) { try { await sb.from('libro_settings').upsert({ user_id: S.user.id, settings: S.settings, updated_at: new Date().toISOString() }); } catch (e) { } }
}, 1200);
async function loadLocal() {
  for (const [id, b] of await IDB.all('libros')) S.libros[id] = b;
  const st = await IDB.get('kv', 'settings'); if (st) S.settings = Object.assign(S.settings, st);
}
function editingBook(id) {
  if (Route.bid !== id) return false;
  const a = document.activeElement; const inView = a && $('#view')?.contains(a) && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable);
  return !!(inView || (typeof ED !== 'undefined' && ED?.dirty) || (typeof BR_EDIT !== 'undefined' && BR_EDIT.on) || $('.modal-bg'));
}
let pulling = false; const deferred = new Set();
async function pullCloud({ quiet = false } = {}) {
  if (!S.user || pulling) return; pulling = true;
  if (!quiet) setSync('busy', 'Sincronizando…');
  try {
    const { data: heads, error } = await sb.from('libros').select('id,updated_at,deleted');
    if (error) throw error;
    const cloudIds = new Set(); const need = []; let changedCur = false;
    for (const row of heads) {
      cloudIds.add(row.id); const local = S.libros[row.id]; const cloudT = new Date(row.updated_at).getTime();
      if (row.deleted) { if (local) { delete S.libros[row.id]; await IDB.del('libros', row.id); changedCur ||= Route.bid === row.id; } continue; }
      if (!local || (local.updatedAt || 0) < cloudT - 5) need.push(row.id);
      else if ((local.updatedAt || 0) > cloudT + 5) dirty.add(row.id);
    }
    if (need.length) {
      const { data, error: e2 } = await sb.from('libros').select('id,data,updated_at').in('id', need); if (e2) throw e2;
      for (const row of data) {
        if (S.libros[row.id] && editingBook(row.id)) { deferred.add(row.id); continue; }
        S.libros[row.id] = row.data; S.libros[row.id].updatedAt = Math.max(row.data.updatedAt || 0, new Date(row.updated_at).getTime()); await IDB.put('libros', row.id, S.libros[row.id]); deferred.delete(row.id);
        if (Route.bid === row.id) changedCur = true;
      }
    }
    for (const b of Object.values(S.libros)) {
      if (cloudIds.has(b.id)) continue;
      if (b.sample && !b.sampleTouched && heads.length) { delete S.libros[b.id]; await IDB.del('libros', b.id); continue; }
      dirty.add(b.id);
    }
    if (!quiet) {
      const { data: st } = await sb.from('libro_settings').select('settings').maybeSingle();
      if (st?.settings) { S.settings = Object.assign(S.settings, st.settings); await IDB.put('kv', 'settings', S.settings); }
      else await importFromManhwa();
      if (S.settings.cc?.token && typeof ccStartPolling === 'function') ccStartPolling();
    }
    if (dirty.size) await pushDirty(); else setSync('ok', deferred.size ? 'Cambios de otro dispositivo en espera' : 'Sincronizado');
    if (quiet && (need.length || changedCur)) { renderSide(); if (changedCur || Route.view === 'home') render(); if (need.length) toast('☁️ Se actualizó con cambios de tu otro dispositivo'); }
  } catch (e) { console.warn(e); if (!quiet) setSync('err', 'No se pudo sincronizar'); }
  finally { pulling = false; }
}
/* tiempo real: cuando otro dispositivo guarda, este se entera solo */
let LIVE = null;
function startLiveSync() {
  if (!S.user || !sb || LIVE) return;
  try {
    LIVE = sb.channel('libros-' + S.user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'libros_pulse', filter: 'user_id=eq.' + S.user.id }, p => {
      const row = p.new || {}; const local = S.libros[row.libro_id];
      if (local && row.updated_at && new Date(row.updated_at).getTime() <= (local.updatedAt || 0) + 5) return; // es mi propio guardado
      pullSoon();
    }).subscribe();
  } catch (e) { console.warn(e); }
}
const pullSoon = debounce(() => pullCloud({ quiet: true }), 800);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user) pullSoon(); });
window.addEventListener('focus', () => { if (S.user) pullSoon(); });
window.addEventListener('online', () => { if (S.user) { pushSoon(); pullSoon(); } });
setInterval(() => { if (S.user && !document.hidden) { if (deferred.size && ![...deferred].some(editingBook)) deferred.clear(), pullCloud({ quiet: true }); else pullCloud({ quiet: true }); } }, 60000);
// Primera vez: copia de tu Manhwa Studio el modo de Claude y la llave del puente de Claude Code
async function importFromManhwa() {
  try {
    const { data } = await sb.from('user_settings').select('settings').maybeSingle();
    const m = data?.settings; if (!m) return;
    if (m.aiMode) S.settings.aiMode = m.aiMode;
    if (m.model) S.settings.model = m.model;
    if (m.cc?.token) S.settings.cc = { url: m.cc.url || 'http://localhost:3200', token: m.cc.token };
    if (m.ccSpeed) S.settings.ccSpeed = m.ccSpeed;
    if (m.voice) S.settings.voice = { ...m.voice };
    saveSettings(); toast('Usé la configuración de Claude de tu Manhwa Studio ✔', 'ok');
  } catch (e) { }
}

/* ---------------- Supabase / sesión ---------------- */
let sb = null;
try { sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sb-ggaydgzyjddtnavgqnyw-auth-token' } }); } catch (e) { console.warn('Supabase no cargó', e); }
async function initAuth() {
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  S.session = data.session; S.user = data.session?.user || null;
  sb.auth.onAuthStateChange((ev, session) => {
    const was = S.user?.id; S.session = session; S.user = session?.user || null;
    if (S.user && S.user.id !== was) pullCloud().then(() => { refreshKeyStatus(); startLiveSync(); render(); });
    if (!S.user) { S.keyStatus = null; setSync('local', 'Solo en este dispositivo'); if (LIVE) { sb.removeChannel(LIVE); LIVE = null; } }
    renderSide();
  });
}
async function callFn(action, payload = {}) {
  if (!S.user) throw new Error('Inicia sesión en Configuración para usar Claude con tu llave (vive en tu servidor privado).');
  const { data } = await sb.auth.getSession(); const tok = data.session?.access_token;
  const r = await fetch(FN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: SB_KEY }, body: JSON.stringify({ action, ...payload }) });
  let j = {}; try { j = await r.json(); } catch (e) { }
  if (!r.ok || j.error) throw new Error(j.error || ('Error ' + r.status));
  return j;
}
async function refreshKeyStatus() { if (!S.user) return; try { S.keyStatus = await callFn('keyStatus'); } catch (e) { S.keyStatus = null; } if (Route.view === 'config') render(); }

/* ---------------- Archivos (imágenes, PDFs, documentos) ---------------- */
const urlCache = {};
const extOf = (name, type) => { const m = String(name || '').match(/\.([a-z0-9]{1,6})$/i); if (m) return m[1].toLowerCase(); const t = String(type || ''); return t.includes('png') ? 'png' : t.includes('jpeg') ? 'jpg' : t.includes('webp') ? 'webp' : t.includes('pdf') ? 'pdf' : t.includes('gif') ? 'gif' : 'bin'; };
async function shrinkImage(file, maxW = 1800) {
  if (!/^image\/(png|jpe?g|webp)/.test(file.type)) return { blob: file, w: 0, h: 0 };
  const bmp = await createImageBitmap(file).catch(() => null); if (!bmp) return { blob: file, w: 0, h: 0 };
  let w = bmp.width, h = bmp.height;
  if (w <= maxW && file.size < 3e6) return { blob: file, w, h };
  if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  const png = file.type.includes('png') && file.size < 1.5e6;
  const blob = await new Promise(r => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.9));
  return { blob, w, h };
}
async function addFile(b, file, meta = {}) {
  let blob = file, w = 0, h = 0;
  if (/^image\//.test(file.type) && !meta.raw) ({ blob, w, h } = await shrinkImage(file));
  const id = uid('f_');
  await IDB.put('files', id, blob);
  b.files ||= {};
  b.files[id] = { id, name: file.name || meta.name || id, type: blob.type || file.type || 'application/octet-stream', size: blob.size, w, h, path: null, createdAt: Date.now(), ...meta };
  touch(b); return id;
}
async function getFileBlob(b, id) {
  if (!id) return null;
  let x = await IDB.get('files', id).catch(() => null); if (x) return x;
  const meta = b?.files?.[id]; if (!meta?.path || !S.user) return null;
  try { const { data, error } = await sb.storage.from(BUCKET).download(meta.path); if (!error && data) { x = data; await IDB.put('files', id, x).catch(() => { }); } } catch (e) { }
  return x;
}
async function fileURL(b, id) { if (!id) return null; if (urlCache[id]) return urlCache[id]; const x = await getFileBlob(b, id); return x ? (urlCache[id] = URL.createObjectURL(x)) : null; }
async function uploadPendingFiles(b) {
  if (!b || !S.user) return;
  for (const meta of Object.values(b.files || {})) {
    if (meta.path || meta.deleted) continue;
    const x = await IDB.get('files', meta.id).catch(() => null); if (!x) continue;
    if (x.size > 48e6) { meta.tooBig = true; continue; }
    const path = `${S.user.id}/libros/${b.id}/${meta.id}.${extOf(meta.name, meta.type)}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, x, { contentType: meta.type || 'application/octet-stream', upsert: true });
    if (!error) { meta.path = path; b.updatedAt = Date.now(); await IDB.put('libros', b.id, b); dirty.add(b.id); }
  }
}
async function deleteFile(b, id) {
  const meta = b.files?.[id]; if (!meta) return;
  if (meta.path && S.user) sb.storage.from(BUCKET).remove([meta.path]).catch(() => { });
  await IDB.del('files', id).catch(() => { });
  if (urlCache[id]) { URL.revokeObjectURL(urlCache[id]); delete urlCache[id]; }
  delete b.files[id]; if (b.coverImg === id) b.coverImg = null; touch(b);
}
/* texto extraído de cada material: se guarda aparte (puede ser muy largo) */
async function setMatText(b, mat, text) {
  text = String(text || ''); const at = Date.now(); await IDB.put('texts', mat.id, { t: text, at });
  if (mat.textPath && S.user) { const old = mat.textPath; setTimeout(() => sb.storage.from(BUCKET).remove([old]).catch(() => { }), 20000); }
  mat.chars = text.length; mat.words = countWords(text); mat.excerpt = text.replace(/\s+/g, ' ').slice(0, 420); mat.textPath = null; mat.textAt = at; touch(b);
}
async function getMatText(b, mat) {
  if (!mat) return '';
  const c = await IDB.get('texts', mat.id).catch(() => null);
  const txt = c == null ? null : typeof c === 'string' ? c : c.t; const at = c && typeof c === 'object' ? c.at : (mat.textAt || 0);
  if (txt != null && (at >= (mat.textAt || 0) || !mat.textPath)) return txt;
  if (mat.textPath && S.user) { try { const { data } = await sb.storage.from(BUCKET).download(mat.textPath); if (data) { const t = await data.text(); await IDB.put('texts', mat.id, { t, at: mat.textAt || 0 }).catch(() => { }); return t; } } catch (e) { } }
  return txt ?? '';
}
async function uploadPendingTexts(b) {
  if (!b || !S.user) return;
  for (const mat of b.materials || []) {
    if (mat.textPath || !mat.chars) continue;
    const c = await IDB.get('texts', mat.id).catch(() => null); if (c == null) continue; const t = typeof c === 'string' ? c : c.t;
    if (typeof c === 'object' && c.at && mat.textAt && c.at < mat.textAt) continue; // este dispositivo no tiene la versión nueva
    const path = `${S.user.id}/libros/${b.id}/txt_${mat.id}_${mat.textAt || 0}.txt`;
    const { error } = await sb.storage.from(BUCKET).upload(path, new Blob([t], { type: 'text/plain;charset=utf-8' }), { contentType: 'text/plain;charset=utf-8', upsert: true });
    if (!error) { mat.textPath = path; b.updatedAt = Date.now(); await IDB.put('libros', b.id, b); dirty.add(b.id); }
  }
}
// pinta imágenes con data-fid después de render
async function hydrateFiles(root = document, b = cur()) {
  for (const el of $$('[data-fid]', root)) {
    const bb = el.dataset.bid ? S.libros[el.dataset.bid] : b; if (!bb) continue;
    fileURL(bb, el.dataset.fid).then(u => { if (!u) return; if (el.tagName === 'IMG') el.src = u; else { el.style.backgroundImage = `url("${u}")`; el.classList.add('has'); } });
  }
}
function pickFiles({ multiple = true, accept = '*/*' } = {}) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => res([...i.files]); i.click(); });
}

/* ---------------- Toasts y modales ---------------- */
function toast(msg, type = '') { const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), type === 'err' ? 7000 : 3800); return t; }
function modal(html, { wide = false, full = false, onClose } = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${full ? 'full' : ''}">${html}</div>`;
  $('#modals').appendChild(bg);
  const close = () => { bg.remove(); onClose && onClose(); };
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  bg.close = close;
  setTimeout(() => { const f = bg.querySelector('[autofocus]'); f && f.focus(); }, 30);
  return bg;
}
function confirmBox(text, { ok = 'Sí, borrar', danger = true, title = '¿Seguro?' } = {}) {
  return new Promise(res => {
    const bg = modal(`<h2>${esc(title)}</h2><p class="muted">${text}</p><div class="acts"><button data-x="no">Cancelar</button><button class="${danger ? 'danger' : 'pri'}" data-x="yes">${esc(ok)}</button></div>`, { onClose: () => res(false) });
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(false); };
    bg.querySelector('[data-x=yes]').onclick = () => { bg.remove(); res(true); };
  });
}
function promptBox(title, value = '', { label = '', ok = 'Guardar', multiline = false } = {}) {
  return new Promise(res => {
    const bg = modal(`<h2>${esc(title)}</h2>${label ? `<p class="muted">${esc(label)}</p>` : ''}${multiline ? `<textarea autofocus id="pbv" style="min-height:180px">${esc(value)}</textarea>` : `<input autofocus id="pbv" value="${esc(value)}">`}<div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="yes">${esc(ok)}</button></div>`, { onClose: () => res(null) });
    const v = () => bg.querySelector('#pbv').value;
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(null); };
    bg.querySelector('[data-x=yes]').onclick = () => { const x = v(); bg.remove(); res(x); };
    if (!multiline) bg.querySelector('#pbv').onkeydown = e => { if (e.key === 'Enter') { const x = v(); bg.remove(); res(x); } };
  });
}
function choiceBox(title, text, choices) {
  return new Promise(res => {
    const bg = modal(`<h2>${esc(title)}</h2>${text ? `<p class="muted">${text}</p>` : ''}<div class="col" style="gap:8px">${choices.map((c, i) => `<button class="${c.cls || ''}" style="justify-content:flex-start;white-space:normal;text-align:left" data-i="${i}">${c.label}</button>`).join('')}</div><div class="acts"><button data-x="no">Cancelar</button></div>`, { onClose: () => res(null) });
    $$('[data-i]', bg).forEach(b => b.onclick = () => { bg.remove(); res(choices[+b.dataset.i].value); });
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(null); };
  });
}
async function busy(btn, fn, label = 'Trabajando…') {
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${esc(label)}`; }
  try { return await fn(); }
  catch (e) { if (e?.message !== 'Cancelado') { console.error(e); toast(e.message || String(e), 'err'); } }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}

/* ---------------- Enlace de campos (data-bind) ---------------- */
const BINDS = new Map(); let bindN = 0;
function B(obj) { const k = 'b' + (++bindN); BINDS.set(k, obj); return k; }
function bindAttr(obj, path, { num = false } = {}) { return `data-bind="${B(obj)}" data-path="${path}"${num ? ' data-num="1"' : ''}`; }
function getPath(o, p) { return p.split('.').reduce((a, k) => a == null ? a : a[k], o); }
function setPath(o, p, v) { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; }
document.addEventListener('input', e => {
  const el = e.target.closest('[data-bind]'); if (!el) return;
  const obj = BINDS.get(el.dataset.bind); if (!obj) return;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.num) v = v === '' ? '' : Number(v);
  setPath(obj, el.dataset.path, v);
  const b = cur(); if (b) { if (b.sample) b.sampleTouched = true; saveSoon(b); }
  if (el.dataset.onchange && ACT[el.dataset.onchange]) ACT[el.dataset.onchange](el, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (!el) return; ACT[el.dataset.change] && ACT[el.dataset.change](el, e); });

/* ---------------- Acciones (data-a) ---------------- */
const ACT = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const f = ACT[el.dataset.a]; if (!f) return;
  e.preventDefault(); e.stopPropagation(); f(el, e);
});
ACT.openMenu = () => document.body.classList.add('menu');
ACT.closeMenu = () => document.body.classList.remove('menu');
ACT.go = el => { location.hash = el.dataset.to; document.body.classList.remove('menu'); };

/* ---------------- Rutas ---------------- */
const Route = { view: 'home', bid: null, a: null, b: null };
function parseRoute() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')); const p = h.split('/').filter(Boolean);
  Object.assign(Route, { view: 'home', bid: null, a: null, b: null });
  if (!p.length) return;
  if (p[0] === 'b' && p[1]) { Route.bid = p[1]; Route.view = p[2] || 'estructura'; Route.a = p[3] || null; Route.b = p[4] || null; }
  else { Route.view = p[0]; Route.a = p[1] || null; Route.b = p[2] || null; }
}
const go = h => { location.hash = h; };
const blink = (b, ...rest) => `#/b/${b.id}/${rest.join('/')}`;
const VIEWS = {}; const AFTER = {}; const LEAVE = [];
let lastView = '';
function render() {
  parseRoute();
  LEAVE.forEach(f => { try { f(Route); } catch (e) { } });
  BINDS.clear();
  if (Route.bid && !S.libros[Route.bid]) { go('#/'); return; }
  if (Route.view !== 'buscar') { const g = $('#gsearch'); if (g && document.activeElement !== g) g.value = ''; }
  document.body.dataset.view = Route.view;
  const v = VIEWS[Route.view] || VIEWS.home;
  let html = '';
  try { html = v(); } catch (e) { console.error(e); html = `<div class="alert bad">Error al mostrar esta sección: ${esc(e.message)}</div>`; }
  $('#view').innerHTML = html;
  renderSide();
  hydrateFiles($('#view'));
  const after = AFTER[Route.view]; if (after) try { after(); } catch (e) { console.error(e); }
  const key = Route.view + Route.bid + Route.a; if (key !== lastView) window.scrollTo({ top: 0 }); lastView = key;
  if (typeof kbRender === 'function') { kbCloseSel(); kbClosePop(); kbRender(); }
}
window.addEventListener('hashchange', render);

function renderSide() {
  const b = cur();
  const on = (v, a) => Route.view === v && (a === undefined || Route.a === a) ? 'on' : '';
  const n = (to, ic, label, v, a) => `<a class="nav ${v ? on(v, a) : ''}" data-a="go" data-to="${to}"><span class="ic">${ic}</span>${label}</a>`;
  let h = `<div class="brand" data-a="go" data-to="#/"><div class="logo">✦</div><div>MI LIBRO<br><span style="color:var(--neon)">STUDIO</span></div></div>`;
  h += n('#/', '📚', 'Mis libros', 'home');
  if (b) {
    const w = bookWords(b);
    h += `<div class="curm"><span class="tiny dim">Libro abierto</span><b>${esc(b.name)}</b><span class="tiny dim">${fmtN(w)} palabras · ${readMin(w)} min</span></div>`;
    h += `<div class="navsec">Escribir</div>`;
    h += n(blink(b, 'estructura'), '🗂️', 'Estructura', 'estructura');
    const cc = Route.view === 'cap' ? chapterById(b, Route.a) : null;
    if (cc) h += `<a class="nav on" style="margin-left:14px" data-a="go" data-to="${blink(b, 'cap', cc.id)}"><span class="ic">↳</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(chapterLabel(b, cc))}</span></a>`;
    h += n(blink(b, 'cerebro'), '🧠', `Cerebro del libro${(() => { const w = brainWords(b); return w ? `<span class="tiny dim" style="margin-left:auto">${fmtN(w)}</span>` : ''; })()}`, 'cerebro');
    h += n(blink(b, 'ficha'), '📖', 'Ficha del libro', 'ficha');
    h += n(blink(b, 'materiales'), '🗃️', `Materiales <span class="tiny dim" style="margin-left:auto">${(b.materials || []).length}</span>`, 'materiales');
    h += n(blink(b, 'claude'), '🤖', 'Asistente Claude', 'claude');
    h += n(blink(b, 'fichas'), '🧩', 'Fichas y glosario', 'fichas');
    h += n(blink(b, 'ideas'), '💡', 'Ideas y notas', 'ideas');
    h += `<div class="navsec">Pulir y publicar</div>`;
    h += n(blink(b, 'revision'), '🔍', 'Revisión', 'revision');
    h += n(blink(b, 'referencias'), '📑', 'Referencias', 'referencias');
    h += n(blink(b, 'metas'), '🎯', 'Metas y progreso', 'metas');
    h += n(blink(b, 'maquetar'), '🖨️', 'Maquetar y exportar', 'maquetar');
    h += `<div class="navsec">Escuchar</div>`;
    h += n(blink(b, 'lector'), '🎧', 'Lector con voz', 'lector');
  }
  h += `<div class="navsec">Estudio</div>`;
  h += n('#/config', '⚙️', 'Configuración', 'config');
  if (typeof isStandalone === 'function' && !isStandalone()) h += `<a class="nav" data-a="installApp" style="${typeof INSTALL_EVT !== 'undefined' && INSTALL_EVT ? 'color:var(--neon);font-weight:700' : ''}"><span class="ic">📲</span>Instalar app</a>`;
  if (typeof CC !== 'undefined') h += `<a class="nav" data-a="ccOpen"><span class="ic">🔌</span>Claude Code: ${CC.ok ? '<b style="color:var(--ok)">SÍ</b>' : 'NO'}</a>`;
  h += `<div style="margin-top:auto;padding:16px 10px 0" class="tiny dim">${S.user ? '☁️ ' + esc(S.user.email) : '💾 Modo local (entra en Configuración para sincronizar)'}</div>`;
  $('#side').innerHTML = h;
}

/* ---------------- Búsqueda global ---------------- */
document.addEventListener('keydown', e => { if (e.target.id === 'gsearch' && e.key === 'Enter') { const q = e.target.value.trim(); if (q) go('#/buscar/' + encodeURIComponent(q)); } });

/* ---------------- Claude: tres modos ----------------
   1) Claude Code conectado (puente en tu compu): automático y con tu plan.
   2) "premium": copiar y pegar en claude.ai con tu plan ($0 extra).
   3) "api": tu API key guardada en tu servidor privado (cobro por uso, se confirma el precio). */
const CLAUDE_MODELS = {
  'claude-opus-5-5': { label: 'Claude Opus 5.5', in: 4, out: 20 },
  'claude-sonnet-5-5': { label: 'Claude Sonnet 5.5', in: 2, out: 10 },
  'claude-haiku-5-5': { label: 'Claude Haiku 5.5', in: 0.10, out: 0.50 }
};
const money = v => v <= 0 ? '$0.00' : v < 0.01 ? 'menos de $0.01' : '$' + (v < 1 ? v.toFixed(3) : v.toFixed(2));
const monthKey = () => new Date().toISOString().slice(0, 7);
function spentThisMonth() { return (S.settings.spend || {})[monthKey()] || 0; }
function addSpend(v) { if (!(v > 0)) return; S.settings.spend ||= {}; S.settings.spend[monthKey()] = spentThisMonth() + v; saveSettings(); }
const usingCC = () => typeof CC !== 'undefined' && CC.ok && CC.info?.ask;
const isPremium = () => (S.settings.aiMode || 'premium') === 'premium';
function costAI(promptChars, outTokens, maxTokens) {
  const M = CLAUDE_MODELS[S.settings.model] || CLAUDE_MODELS[DEFAULT_MODEL]; const tin = promptChars / 3.2;
  return { cost: (tin * M.in + outTokens * M.out) / 1e6, max: (tin * M.in + maxTokens * M.out) / 1e6 };
}
async function confirmCost(title, chars, outTokens, maxTokens) {
  const c = costAI(chars, outTokens, maxTokens); const M = CLAUDE_MODELS[S.settings.model] || CLAUDE_MODELS[DEFAULT_MODEL];
  if (S.settings.skipConfirm && c.max < 0.25) return true;
  return new Promise(res => {
    const bg = modal(`<h2>💲 ${esc(title)}</h2>
      <div class="row nw between"><div class="small grow">${esc(M.label)} con tu API key<div class="tiny dim">≈ ${fmtN(Math.round(chars / 3.2))} tokens de entrada · máximo ${money(c.max)}</div></div><b class="mono">${money(c.cost)}</b></div>
      <div class="tiny dim">Precio estimado con la tarifa de Claude; el cobro real lo hace Anthropic a tu cuenta. Este mes llevas ≈ ${money(spentThisMonth())}.</div>
      <label class="row nw small" style="gap:8px"><input type="checkbox" id="skc"> No preguntar en usos de menos de $0.25</label>
      <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="yes">Sí, usar (${money(c.cost)})</button></div>`, { onClose: () => res(false) });
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); res(false); };
    bg.querySelector('[data-x=yes]').onclick = () => { if (bg.querySelector('#skc').checked) { S.settings.skipConfirm = true; saveSettings(); } bg.remove(); res(true); };
  });
}
function premiumAI(prompt, title) {
  return new Promise((res, rej) => {
    const bg = modal(`<h2>🤖 ${esc(title || 'Pídeselo a tu Claude')}</h2>
      <ol class="small muted" style="margin:0;padding-left:18px"><li>Toca <b>Copiar instrucciones</b>.</li><li>Abre Claude (tu plan), pega y envía.</li><li>Copia TODA la respuesta y pégala abajo.</li></ol>
      <textarea readonly id="pai" style="min-height:110px;font-size:12px" class="mono">${esc(prompt)}</textarea>
      <div class="row"><button class="pri" data-x="copy">📋 Copiar instrucciones</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">↗ Abrir Claude</a><span class="tiny dim">${fmtN(prompt.length)} caracteres</span></div>
      <label class="f">Respuesta de Claude<textarea id="pans" style="min-height:170px" placeholder="Pega aquí la respuesta completa…"></textarea></label>
      <div class="tiny dim">¿Quieres que sea automático? Conecta tu Claude Code (🔌) o activa el modo API en Configuración.</div>
      <div class="acts"><button data-x="no">Cancelar</button><button class="pri" data-x="ok">Usar respuesta</button></div>`, { wide: true, onClose: () => rej(new Error('Cancelado')) });
    bg.querySelector('[data-x=copy]').onclick = async e => { try { await navigator.clipboard.writeText(prompt); } catch (_) { const t = bg.querySelector('#pai'); t.select(); document.execCommand('copy'); } e.target.textContent = '✔ Copiado'; };
    bg.querySelector('[data-x=no]').onclick = () => { bg.remove(); rej(new Error('Cancelado')); };
    bg.querySelector('[data-x=ok]').onclick = () => { const t = bg.querySelector('#pans').value.trim(); if (!t) return toast('Pega la respuesta de Claude', 'err'); bg.remove(); res({ text: t, stop: 'end_turn' }); };
  });
}
/* ai(prompt, {system, max_tokens, title, images:[{type, data(base64)}]}) */
async function ai(prompt, { system = '', max_tokens = 8000, temperature = 0.7, title = '', images = null, job = null } = {}) {
  const full = (system ? system + '\n\n' : '') + prompt;
  if (usingCC() && !images?.length) {
    const jk = jobStart(job?.key, '🔌 ' + (title || 'Claude Code trabajando'));
    try {
      const text = CC.info.jobs ? await ccJob(full, title, job) : (await ccFetch('/ask', { method: 'POST', body: JSON.stringify({ prompt: full, title, model: ccModel() }) }, 31 * 60 * 1000)).text;
      jobEnd(jk, true, job?.link); return { text: text || '', stop: 'end_turn' };
    } catch (e) { jobEnd(jk, false); toast('Claude Code no respondió (' + e.message + '). Uso el otro modo.', 'err'); }
  }
  if (isPremium() && !images?.length) return premiumAI(full, title);
  if (isPremium() && images?.length && !(S.keyStatus?.anthropic)) throw new Error('Leer imágenes con Claude necesita el modo API (tu llave). Usa “Leer texto (OCR)” gratis, o activa el modo API en Configuración.');
  if (!await confirmCost(title || 'Usar Claude', full.length + (images?.length || 0) * 5000, Math.round(max_tokens * 0.45), max_tokens)) throw new Error('Cancelado');
  const content = images?.length ? [...images.map(im => ({ type: 'image', source: { type: 'base64', media_type: im.type, data: im.data } })), { type: 'text', text: prompt }] : prompt;
  const jk2 = jobStart(job?.key, title || 'Claude escribiendo'); let r;
  try { r = await callFn('ai', { model: S.settings.model || DEFAULT_MODEL, max_tokens, temperature, system, messages: [{ role: 'user', content }] }); jobEnd(jk2, true, job?.link); } catch (e) { jobEnd(jk2, false); throw e; }
  if (r.usage) { const M = CLAUDE_MODELS[r.model] || CLAUDE_MODELS[S.settings.model] || CLAUDE_MODELS[DEFAULT_MODEL]; addSpend((r.usage.input_tokens * M.in + r.usage.output_tokens * M.out) / 1e6); }
  if (r.stop_reason === 'max_tokens') toast('La respuesta llegó al límite de largo; quizá quedó cortada.', 'err');
  return { text: r.text || '', stop: r.stop_reason };
}
function parseJSON(text) {
  const t = String(text).replace(/```(?:json)?/gi, '').trim();
  const a = t.search(/[\[{]/); if (a < 0) throw new Error('Claude no devolvió datos válidos. Intenta de nuevo.');
  const open = t[a], close = open === '[' ? ']' : '}'; const b = t.lastIndexOf(close); const body = t.slice(a, b + 1);
  try { return JSON.parse(body); }
  catch (e) { const cut = body.lastIndexOf('},'); if (cut > 0) { try { return JSON.parse(body.slice(0, cut + 1) + (open === '[' ? ']' : '}')); } catch (_) { } } throw new Error('Claude devolvió un formato incompleto. Intenta de nuevo.'); }
}
async function aiJSON(prompt, opts = {}) { const { text } = await ai(prompt + '\n\nResponde SOLO con JSON válido, sin texto antes ni después.', { temperature: 0.5, ...opts }); return parseJSON(text); }
