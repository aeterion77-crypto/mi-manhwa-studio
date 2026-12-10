/* =====================================================================
   CONFIGURACIÓN · IMPORTAR MANUSCRITO · COPIA DE SEGURIDAD · INSTALAR · ARRANQUE
   ===================================================================== */
VIEWS.config = () => {
  const ks = S.keyStatus; const st = S.settings;
  return `<div class="head"><div><h1>⚙️ Configuración</h1><p class="muted">Tu estudio vive en el mismo servidor privado que tu Manhwa Studio: misma cuenta, mismas llaves.</p></div></div>
  <div class="grid2">
    <div class="col">
      <div class="panelbox"><h2>☁️ Cuenta y nube</h2>
        ${S.user ? `<p>Conectado como <b>${esc(S.user.email)}</b>.</p><p class="small muted">Tus libros se guardan en tu nube y los ves igual en el celular y en la PC.</p>
          <div class="row"><button data-a="syncNow">🔄 Sincronizar ahora</button><button class="danger" data-a="logout">Cerrar sesión</button></div>`
      : `<p class="small muted">Entra con el <b>mismo correo y contraseña</b> de tu Manhwa Studio.</p>
          <label class="f">Correo<input id="lgEmail" type="email" autocomplete="email"></label>
          <label class="f">Contraseña<input id="lgPass" type="password" autocomplete="current-password"></label>
          <div class="row"><button class="pri" data-a="login">Entrar</button></div>`}
      </div>
      <div class="panelbox"><h2>🤖 Cómo uso a Claude</h2>
        <div class="alert ${usingCC() ? 'ok' : 'info'} small">${usingCC() ? '🔌 Claude Code está conectado: todo se hace solo y con tu plan. Las opciones de abajo se usan solo cuando no está conectado (por ejemplo, en el celular).' : 'Conecta tu Claude Code (el mismo puente del Manhwa Studio) para que todo sea automático con tu plan. '}${ccPill()}</div>
        <label class="row nw res" style="cursor:pointer"><input type="radio" name="aimode" value="premium" ${isPremium() ? 'checked' : ''} data-change="setAiMode"><div><b>Tu plan de Claude · $0 extra</b><div class="small muted">Te preparo las instrucciones con todo el contexto; las pegas en claude.ai y pegas la respuesta.</div></div></label>
        <label class="row nw res" style="cursor:pointer"><input type="radio" name="aimode" value="api" ${!isPremium() ? 'checked' : ''} data-change="setAiMode"><div><b>Automático con tu API key · cobro por uso</b><div class="small muted">Un clic y listo, también en el celular. Te muestro el precio antes. También permite que Claude “vea” tus imágenes.</div></div></label>
        ${!isPremium() ? `<label class="f">Modelo<select ${bindAttr(st, 'model')} data-onchange="saveSetR">${Object.entries(CLAUDE_MODELS).map(([k, v]) => `<option value="${k}" ${st.model === k ? 'selected' : ''}>${v.label} — $${v.in} entrada / $${v.out} salida por millón de tokens</option>`).join('')}</select></label>
          <div class="tiny dim">Ejemplo: escribir un capítulo de 3,000 palabras con contexto ≈ ${money(costAI(120000, 4500, 9000).cost)}. Este mes: ≈ ${money(spentThisMonth())}.</div>
          <label class="row nw small" style="gap:8px"><input type="checkbox" ${st.skipConfirm ? 'checked' : ''} data-change="setSkip"> No pedir confirmación en usos de menos de $0.25</label>` : ''}
        <div><b class="small">Velocidad de Claude Code</b>
          <label class="row nw small" style="gap:8px;margin-top:6px"><input type="radio" name="ccs" value="calidad" ${st.ccSpeed !== 'rapido' ? 'checked' : ''} data-change="setCcSpeed"> 💎 Mejor calidad (modelo más potente de tu plan)</label>
          <label class="row nw small" style="gap:8px"><input type="radio" name="ccs" value="rapido" ${st.ccSpeed === 'rapido' ? 'checked' : ''} data-change="setCcSpeed"> ⚡ Más rápido (Sonnet)</label></div>
      </div>
      <div class="panelbox"><h2>🔐 Tu llave de Claude (API)</h2>
        <div class="small">${ks?.anthropic?.set ? `<span class="chip ok">✔ Guardada (${esc(ks.anthropic.hint)})</span> — es la misma que usa tu Manhwa Studio.` : S.user ? '<span class="chip">No hay llave guardada</span>' : '<span class="chip">Entra para ver tu llave</span>'}</div>
        ${S.user ? `<div class="row nw"><input type="password" id="keyA" placeholder="sk-ant-… (solo si quieres cambiarla)" autocomplete="off"><button class="pri" data-a="saveKey">Guardar</button></div><span class="tiny dim">Viaja una sola vez a tu función segura; el navegador nunca la vuelve a ver.</span>` : ''}
      </div>
    </div>
    <div class="col">
      <div class="panelbox"><h2>🎙️ Voz a texto (videos y audios)</h2>
        <p class="small muted" style="margin-top:0">Cuando un video no trae subtítulos, o subes un audio o video, saco lo que dicen con Whisper.</p>
        <label class="f">¿Con qué?<select data-change="asrEngine"><option value="local" ${asrConf().engine !== 'fal' ? 'selected' : ''}>En tu navegador — gratis</option><option value="fal" ${asrConf().engine === 'fal' ? 'selected' : ''}>Fal.ai — más rápido (usa tu saldo de Fal)</option></select></label>
        <label class="f">Calidad (en tu navegador)<select data-change="asrModel">${Object.entries(ASR_MODELS).map(([k, v]) => `<option value="${k}" ${asrConf().model === k ? 'selected' : ''}>${esc(v[1])}</option>`).join('')}</select></label>
        <span class="tiny dim">La primera vez baja el modelo (queda guardado). En computadoras con buena tarjeta de video va mucho más rápido.</span>
      </div>
      <div class="panelbox"><h2>✍️ Editor</h2>
        <div class="grid2"><label class="f">Tipografía<select data-change="edSet" data-k="font">${['Literata', 'EB Garamond', 'Merriweather', 'Crimson Pro', 'Libre Baskerville', 'Inter'].map(f => `<option ${st.editor?.font === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="f">Tamaño<select data-change="edSet" data-k="size">${[16, 17, 18, 19, 20, 22, 24].map(n => `<option ${+st.editor?.size === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <div class="grid2"><label class="f">Hoja<select data-change="edSet" data-k="paper">${[['oscuro', '🌙 Oscura'], ['sepia', '📜 Sepia'], ['claro', '☀️ Blanca']].map(([k, l]) => `<option value="${k}" ${st.editor?.paper === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f">Ancho de línea<select data-change="edSet" data-k="width">${[[620, 'Angosto'], [720, 'Normal'], [860, 'Ancho']].map(([k, l]) => `<option value="${k}" ${+st.editor?.width === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label class="f">⌨️ Barra de acentos y símbolos<select data-change="kbSet">${[['auto', 'En el editor y cuando escribes en cualquier campo'], ['always', 'Siempre visible'], ['off', 'Oculta (el menú al seleccionar también)']].map(([k, l]) => `<option value="${k}" ${kbMode() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <span class="tiny dim">Tip: mantén presionada una vocal para ver sus acentos, o usa Ctrl + ' y luego la vocal. <a data-a="kbHelp" style="cursor:pointer">Ver atajos</a></span>
      </div>
      <div class="panelbox"><h2>📥 Importar manuscrito</h2><p class="small muted">¿Ya tienes el libro avanzado en Word, PDF o texto? Lo divido en capítulos automáticamente (por títulos o por “Capítulo X”).</p><button data-a="importMs">⬆️ Importar un manuscrito</button></div>
      <div class="panelbox"><h2>💾 Copia de seguridad</h2>
        <p class="small muted">Descarga TODO (libros, capítulos, versiones, materiales y archivos) en un .zip.</p>
        <div class="row"><button class="pri" data-a="backup">⬇️ Descargar copia (.zip)</button><button data-a="restore">⬆️ Restaurar copia</button></div>
        <div id="stor" class="tiny dim"></div>
      </div>
    </div>
  </div>`;
};
AFTER.config = async () => { if (S.user && !S.keyStatus) refreshKeyStatus(); try { const e = await navigator.storage.estimate(); const el = $('#stor'); if (el) el.textContent = `Espacio usado en este dispositivo: ${fmtBytes(e.usage)}. Nube gratis de Supabase: 1 GB de archivos y 500 MB de datos.`; } catch (e) { } };
ACT.setAiMode = el => { S.settings.aiMode = el.value; saveSettings(); render(); };
ACT.setCcSpeed = el => { S.settings.ccSpeed = el.value; saveSettings(); };
ACT.setSkip = el => { S.settings.skipConfirm = el.checked; saveSettings(); };
ACT.saveSetR = () => { saveSettings(); setTimeout(render, 50); };
ACT.edSet = el => { S.settings.editor = { ...(S.settings.editor || {}), [el.dataset.k]: el.value }; saveSettings(); toast('Guardado'); };
ACT.login = async el => {
  const email = $('#lgEmail').value.trim(), password = $('#lgPass').value; if (!email || !password) return toast('Escribe correo y contraseña', 'err');
  await busy(el, async () => { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos (usa los de tu Manhwa Studio)' : error.message); toast('¡Bienvenido! Sincronizando…', 'ok'); render(); }, 'Entrando…');
};
ACT.logout = async () => { if (!await confirmBox('¿Cerrar sesión? Tus libros siguen en la nube y en este dispositivo.', { ok: 'Cerrar sesión', danger: false })) return; await sb.auth.signOut(); render(); };
ACT.syncNow = el => busy(el, async () => { await pullCloud(); render(); toast('Sincronizado', 'ok'); }, 'Sincronizando…');
ACT.saveKey = el => { const v = $('#keyA').value.trim(); if (!v) return toast('Pega tu llave', 'err'); return busy(el, async () => { await callFn('setKey', { provider: 'anthropic', key: v }); $('#keyA').value = ''; await refreshKeyStatus(); toast('Llave guardada 🔐', 'ok'); render(); }, 'Guardando…'); };

/* ---------- importar manuscrito ---------- */
ACT.kbSet = el => { S.settings.kbar = el.value; saveSettings(); kbRender(); };
ACT.asrEngine = el => { asrConf().engine = el.value; saveSettings(); };
ACT.asrModel = el => { asrConf().model = el.value; saveSettings(); };
ACT.importMs = async () => {
  const [f] = await pickFiles({ multiple: false, accept: '.docx,.pdf,.txt,.md,.odt,.html,.epub,.rtf' }); if (!f) return;
  const t = toast('Leyendo ' + f.name + '…');
  try {
    const kind = kindOf(f); const r = await extractText(f, kind);
    let html = r.html || textToHtml(String(r.text || '').replace(/\[Página \d+\]\n?/g, ''));
    if (!htmlToText(html).trim()) throw new Error('No encontré texto en ese archivo (si es un PDF escaneado, súbelo primero a Materiales para leerlo con OCR).');
    const d = document.createElement('div'); d.innerHTML = html;
    // títulos de capítulo: h2 si hay varios; si no, párrafos tipo "Capítulo 3" o "CAPÍTULO III"
    const capRe = /^\s*(cap[ií]tulo|chapter|parte)\s+([0-9ivxlc]+|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/i;
    d.querySelectorAll('p').forEach(p => { if (capRe.test(p.textContent) && p.textContent.length < 120) { const h = document.createElement('h2'); h.textContent = p.textContent.trim(); p.replaceWith(h); } });
    const heads = d.querySelectorAll('h2'); const b = newBook(f.name.replace(/\.\w+$/, ''), 'noficcion');
    if (heads.length >= 2) { let c = null; const pre = []; for (const n of [...d.children]) { if (n.tagName === 'H2') { c = newChapter({ title: n.textContent.replace(capRe, '').replace(/^[\s.:—-]+/, '').trim() || n.textContent.trim(), status: 'borrador' }); b.chapters.push(c); } else if (c) c.html += n.outerHTML; else pre.push(n.outerHTML); } if (pre.join('').trim()) b.chapters.unshift(newChapter({ kind: 'front', role: 'introduccion', title: 'Inicio', html: pre.join(''), status: 'borrador' })); }
    else b.chapters.push(newChapter({ title: 'Capítulo 1', html, status: 'borrador' }));
    b.chapters.forEach(c => c.words = wordsOfHtml(c.html));
    S.libros[b.id] = b; touch(b); t.remove();
    toast(`Importado: ${plural(b.chapters.length, 'capítulo', 'capítulos')}, ${fmtN(bookWords(b))} palabras ✔ Revisa la ficha.`, 'ok'); go(blink(b, 'estructura'));
  } catch (e) { t.remove(); toast(e.message, 'err'); }
};

/* ---------- copia de seguridad ---------- */
ACT.backup = el => busy(el, async () => {
  const zip = new JSZip(); const bs = Object.values(S.libros); let n = 0;
  zip.file('libros.json', JSON.stringify({ app: 'mi-libro-studio', version: 1, exportedAt: new Date().toISOString(), libros: bs }, null, 1));
  for (const b of bs) {
    for (const id of Object.keys(b.files || {})) { const x = await getFileBlob(b, id); if (!x) continue; zip.file(`files/${id}`, x); n++; el.innerHTML = `<span class="spin"></span> ${n} archivos…`; }
    for (const m of b.materials || []) { const t = await getMatText(b, m); if (t) zip.file(`texts/${m.id}.txt`, t); }
    for (const c of b.chapters || []) { const v = await IDB.get('versions', b.id + ':' + c.id).catch(() => null); if (v?.length) zip.file(`versions/${b.id}__${c.id}.json`, JSON.stringify(v)); }
  }
  downloadBlob(await zip.generateAsync({ type: 'blob' }), `mi_libro_studio_respaldo_${today()}.zip`);
  toast(`Copia lista: ${plural(bs.length, 'libro', 'libros')}, ${plural(n, 'archivo', 'archivos')}`, 'ok');
}, 'Preparando…');
ACT.restore = async el => {
  const [f] = await pickFiles({ multiple: false, accept: '.zip' }); if (!f) return;
  await busy(el, async () => {
    const zip = await JSZip.loadAsync(f); const j = JSON.parse(await zip.file('libros.json').async('string'));
    const exist = j.libros.filter(b => S.libros[b.id]).length;
    if (exist && !await confirmBox(`La copia tiene ${j.libros.length} libros; ${exist} ya existen y se reemplazarán.`, { ok: 'Restaurar', title: 'Restaurar copia' })) return;
    for (const p of Object.keys(zip.files)) {
      if (zip.files[p].dir) continue;
      if (p.startsWith('files/')) await IDB.put('files', p.slice(6), await zip.file(p).async('blob'));
      else if (p.startsWith('texts/')) await IDB.put('texts', p.slice(6).replace(/\.txt$/, ''), await zip.file(p).async('string'));
      else if (p.startsWith('versions/')) await IDB.put('versions', p.slice(9).replace(/\.json$/, '').replace('__', ':'), JSON.parse(await zip.file(p).async('string')));
    }
    for (const b of j.libros) {
      for (const meta of Object.values(b.files || {})) { const blob = await IDB.get('files', meta.id).catch(() => null); if (blob && meta.type && blob.type !== meta.type) await IDB.put('files', meta.id, new Blob([blob], { type: meta.type })); if (!(meta.path && S.user && meta.path.startsWith(S.user.id))) meta.path = null; }
      for (const m of b.materials || []) if (!(m.textPath && S.user && m.textPath.startsWith(S.user.id))) m.textPath = null;
      S.libros[b.id] = b; touch(b);
    }
    toast(`Restaurados ${j.libros.length} libros`, 'ok'); go('#/');
  }, 'Restaurando…');
};

/* ---------- app instalable ---------- */
let INSTALL_EVT = null;
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; renderSide(); });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; toast('App instalada 📲', 'ok'); renderSide(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
ACT.installApp = async () => {
  if (INSTALL_EVT) { INSTALL_EVT.prompt(); const r = await INSTALL_EVT.userChoice; INSTALL_EVT = null; renderSide(); if (r.outcome === 'accepted') toast('Instalando… 📲', 'ok'); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  modal(`<h2>📲 Instalar Mi Libro Studio</h2>${ios ? `<ol class="small" style="padding-left:18px;display:flex;flex-direction:column;gap:6px"><li>Abre este enlace en <b>Safari</b>.</li><li>Toca <b>Compartir</b> (⬆️).</li><li>Elige <b>“Agregar a pantalla de inicio”</b>.</li></ol>` : `<ol class="small" style="padding-left:18px;display:flex;flex-direction:column;gap:6px"><li>Abre este enlace en <b>Chrome</b> o <b>Edge</b>.</li><li>Toca el menú <b>⋮</b>.</li><li>Elige <b>“Instalar app”</b>.</li></ol>`}<p class="small muted">Se abre a pantalla completa y funciona sin internet; lo que escribas se sube a tu nube al volver la conexión.</p><div class="acts"><button class="pri" onclick="this.closest('.modal-bg').remove()">Entendido</button></div>`);
};

/* ---------- arranque ---------- */
async function init() {
  try { await IDB.open(); await loadLocal(); } catch (e) { toast('Tu navegador bloqueó el almacenamiento local (¿modo incógnito?).', 'err'); }
  S.settings.spend ||= {}; S.settings.readerPos ||= {}; S.settings.voice ||= {}; S.settings.editor ||= { font: 'Literata', size: 19, width: 720, paper: 'oscuro' };
  if (!Object.keys(S.libros).length) { const b = sampleBook(); S.libros[b.id] = b; IDB.put('libros', b.id, b).catch(() => { }); }
  try { navigator.storage?.persist?.(); } catch (e) { }
  render();
  try { await initAuth(); } catch (e) { console.warn(e); }
  if (S.settings.cc?.token) ccStartPolling();
  if (S.user) { await pullCloud(); await refreshKeyStatus(); render(); } else setSync('local', 'Solo en este dispositivo');
  resumeMatQueue(); if (typeof resumeLinkQueue === 'function') resumeLinkQueue(); startLiveSync();
}
init();
