/* =====================================================================
   LECTOR CON VOZ — lee tu libro (o un capítulo, o un material) en voz alta
   con las voces de tu dispositivo: resalta la frase y la palabra, sigue el
   texto, recuerda dónde ibas, temporizador para dormir, controles en la
   pantalla de bloqueo, pantalla encendida y atajos de teclado.
   ===================================================================== */
const NATURAL = /(natural|neural|online|premium|enhanced|mejorad|siri|google|wavenet|journey|studio)/i;
const RD = {
  items: [], si: 0, playing: false, token: 0, key: '', utt: null, wl: null, sleepAt: 0, sleepEnd: false, keep: null, startAt: 0,
  voices() { try { return speechSynthesis.getVoices(); } catch (e) { return []; } },
  pref() { S.settings.voice ||= {}; const v = S.settings.voice; v.rate ||= 1; v.pitch ||= 1; v.vol ??= 1; v.theme ||= 'sepia'; v.size ||= 21; v.font ||= 'Literata'; return v; },
  lang() { return (cur()?.meta?.language || 'es').slice(0, 2); },
  voice() { const p = this.pref(); const vs = this.voices(); if (p.name) { const x = vs.find(v => v.name === p.name); if (x) return x; } const l = this.lang(); const mine = vs.filter(v => v.lang.toLowerCase().startsWith(l)); return mine.find(v => NATURAL.test(v.name) && /mx|us|419/i.test(v.lang)) || mine.find(v => NATURAL.test(v.name)) || mine.find(v => /mx|419/i.test(v.lang)) || mine[0] || vs[0] || null; },
  stop(silent) { this.token++; this.playing = false; clearInterval(this.keep); try { speechSynthesis.cancel(); } catch (e) { } this.releaseWake(); if (!silent) this.ui(); },
  play(from) {
    if (!('speechSynthesis' in window)) return toast('Tu navegador no puede leer en voz alta. Prueba con Chrome, Edge o Safari.', 'err');
    if (!this.items.length) return;
    if (from != null) this.si = Math.max(0, Math.min(this.items.length - 1, from));
    if (this.si >= this.items.length) this.si = 0;
    this.token++; const tok = this.token; try { speechSynthesis.cancel(); } catch (e) { }
    this.playing = true; this.startAt = Date.now(); this.wake(); this.ui(); this.media();
    setTimeout(() => this.speak(tok), 60);
  },
  speak(tok) {
    if (tok !== this.token) return;
    if (this.sleepAt && Date.now() >= this.sleepAt) { this.sleepAt = 0; this.stop(); toast('😴 Temporizador: lectura detenida'); return; }
    const it = this.items[this.si];
    if (!it) { this.playing = false; this.si = this.items.length - 1; this.ui(); this.releaseWake(); toast('Lectura terminada 🎧'); return; }
    if (it.pause) { setTimeout(() => { if (tok !== this.token) return; this.next(tok); }, it.pause); this.ui(); return; }
    const u = new SpeechSynthesisUtterance(it.say || it.text); const p = this.pref(); const v = this.voice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = this.lang() === 'en' ? 'en-US' : 'es-MX';
    u.rate = p.rate; u.pitch = p.pitch; u.volume = p.vol;
    u.onboundary = e => { if (tok === this.token && e.name !== 'sentence') this.word(e.charIndex, e.charLength); };
    u.onend = () => { if (tok !== this.token) return; this.next(tok); };
    u.onerror = e => { if (tok !== this.token || e.error === 'interrupted' || e.error === 'canceled') return; this.next(tok); };
    this.utt = u; this.ui();
    clearInterval(this.keep); // Chrome corta frases largas: mantener viva la voz
    if (/chrome/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)) this.keep = setInterval(() => { if (speechSynthesis.speaking && !speechSynthesis.paused) { speechSynthesis.pause(); speechSynthesis.resume(); } }, 12000);
    speechSynthesis.speak(u);
  },
  next(tok) {
    const it = this.items[this.si];
    if (this.sleepEnd && it && this.items[this.si + 1] && this.items[this.si + 1].chapter !== it.chapter) { this.sleepEnd = false; this.si++; this.savePos(); this.stop(); toast('😴 Fin del capítulo: lectura detenida'); return; }
    this.si++; this.savePosSoon(); this.speak(tok);
  },
  toggle() { if (this.playing) { this.token++; this.playing = false; clearInterval(this.keep); try { speechSynthesis.cancel(); } catch (e) { } this.savePos(); this.releaseWake(); this.ui(); } else this.play(); },
  jump(d) { const was = this.playing; this.si = Math.max(0, Math.min(this.items.length - 1, this.si + d)); this.savePos(); if (was) this.play(); else this.ui(); },
  jumpChapter(d) { const ch = this.items[this.si]?.chapter; let i = this.si; if (d > 0) { while (i < this.items.length && this.items[i].chapter === ch) i++; } else { while (i > 0 && this.items[i - 1].chapter === ch) i--; if (i === this.si || this.si - i < 3) { i--; const pc = this.items[Math.max(0, i)]?.chapter; while (i > 0 && this.items[i - 1].chapter === pc) i--; } } const was = this.playing; this.si = Math.max(0, Math.min(this.items.length - 1, i)); this.savePos(); if (was) this.play(); else this.ui(); },
  savePos() { if (!this.key) return; S.settings.readerPos ||= {}; S.settings.readerPos[this.key] = { si: this.si, n: this.items.length, at: Date.now() }; saveSettings(); },
  savePosSoon: debounce(function () { RD.savePos(); }, 3000),
  async wake() { try { if (this.pref().wake !== false && navigator.wakeLock && !this.wl) { this.wl = await navigator.wakeLock.request('screen'); this.wl.addEventListener('release', () => { this.wl = null; }); } } catch (e) { } },
  releaseWake() { try { this.wl?.release(); } catch (e) { } this.wl = null; },
  media() {
    if (!('mediaSession' in navigator)) return; const b = cur();
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: this.items[this.si]?.chapter || b?.name || 'Libro', artist: b?.author || 'Mi Libro Studio', album: b?.name || '' });
      navigator.mediaSession.setActionHandler('play', () => this.play()); navigator.mediaSession.setActionHandler('pause', () => this.toggle());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.jumpChapter(1)); navigator.mediaSession.setActionHandler('previoustrack', () => this.jumpChapter(-1));
      navigator.mediaSession.setActionHandler('seekforward', () => this.jump(3)); navigator.mediaSession.setActionHandler('seekbackward', () => this.jump(-3)); } catch (e) { }
  },
  word(ci, len) {
    const el = $(`.rs[data-i="${this.si}"]`); if (!el || !window.CSS?.highlights || typeof Highlight === 'undefined') return;
    const it = this.items[this.si]; if (it.say && it.say !== it.text) return; const tn = el.firstChild; if (!tn || tn.nodeType !== 3) return;
    const L = len || ((tn.textContent.slice(ci).match(/^[\p{L}\p{N}'’-]+/u) || [''])[0].length) || 1;
    try { const r = new Range(); r.setStart(tn, Math.min(ci, tn.length)); r.setEnd(tn, Math.min(ci + L, tn.length)); CSS.highlights.set('rd-word', new Highlight(r)); } catch (e) { }
  },
  ui() {
    const pb = $('#rdPlay'); if (!pb) return;
    pb.innerHTML = this.playing ? '⏸' : '▶';
    $$('.rs.on').forEach(x => x.classList.remove('on')); try { CSS.highlights?.delete('rd-word'); } catch (e) { }
    const el = $(`.rs[data-i="${this.si}"]`);
    if (el) { el.classList.add('on'); if (S.settings.voice?.follow !== false) { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 190) window.scrollTo({ top: scrollY + r.top - innerHeight * 0.33, behavior: 'smooth' }); } }
    const it = this.items[this.si] || {}; const sk = $('#rdSeek'); if (sk && document.activeElement !== sk) { sk.max = Math.max(0, this.items.length - 1); sk.value = this.si; }
    const at = $('#rdAt'); if (at) { const left = this.items.slice(this.si).reduce((a, x) => a + (x.text?.length || 0), 0); const secs = left / (14.5 * this.pref().rate); at.textContent = `${esc(it.chapter || '')} · ${Math.round(this.si / Math.max(1, this.items.length - 1) * 100)}% · faltan ${secs > 3600 ? Math.floor(secs / 3600) + ' h ' : ''}${Math.round(secs % 3600 / 60)} min`; }
    const sl = $('#rdSleepLbl'); if (sl) sl.textContent = this.sleepAt ? `😴 ${Math.max(0, Math.ceil((this.sleepAt - Date.now()) / 60000))} min` : this.sleepEnd ? '😴 fin de cap.' : '';
    if ('mediaSession' in navigator) try { navigator.mediaSession.playbackState = this.playing ? 'playing' : 'paused'; } catch (e) { }
  }
};
window.RD = RD;
try { speechSynthesis.onvoiceschanged = () => { if (Route.view === 'lector') rdVoices(); }; } catch (e) { }
LEAVE.push(r => { if (r.view !== 'lector') RD.stop(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && RD.playing) RD.wake(); });

/* -------- texto a leer -------- */
function splitSentences(t) { const out = []; const re = /[^.!?…;:]+(?:[.!?…;:]+["»”’)]*|$)\s*/g; let m; while ((m = re.exec(t)) && m[0]) { let s = m[0]; if (s.length > 240) { for (const piece of s.match(/.{1,220}(?:[,\s]|$)/g) || [s]) out.push(piece); } else out.push(s); if (re.lastIndex >= t.length) break; } return out.filter(s => s.trim()); }
function speakable(t) { return t.replace(/—/g, ', ').replace(/\s*\[VERIFICAR:[^\]]*\]/g, '').replace(/\b(\d+)\s*%/g, '$1 por ciento').replace(/&/g, ' y ').replace(/\s+/g, ' ').trim(); }
function blocksOf(html) { const d = document.createElement('div'); d.innerHTML = html || ''; blockify(d); d.querySelectorAll('sup.fn').forEach(s => s.remove()); const out = []; const walk = el => { for (const n of el.children) { if (/^(P|H2|H3|H4|LI|FIGCAPTION|TD|TH)$/.test(n.tagName)) out.push({ tag: n.tagName, text: n.textContent.replace(/​/g, '').trim() }); else if (/^(BLOCKQUOTE|UL|OL|FIGURE|TABLE|THEAD|TBODY|TR|DIV)$/.test(n.tagName)) walk(n); } }; walk(d); return out.filter(x => x.text); }
function rdBuild(b, src) {
  const paras = []; // {chapter, head, sents:[]}
  const pushText = (chapter, text, head) => paras.push({ chapter, head, sents: head ? [text] : splitSentences(text) });
  if (src?.startsWith('m:')) return null;
  const chs = src ? [chapterById(b, src)].filter(Boolean) : readingOrder(b).filter(c => (c.words || 0) > 0 && !['indice', 'creditos'].includes(c.role));
  if (!src) pushText(b.name, `${b.name}${b.subtitle ? '. ' + b.subtitle : ''}${b.author ? '. De ' + b.author : ''}.`, true);
  for (const c of chs) { const n = chapterNumber(b, c); const label = n ? `Capítulo ${n}` : c.title; pushText(chapterLabel(b, c), `${n ? 'Capítulo ' + n + '. ' : ''}${c.title}.${c.subtitle ? ' ' + c.subtitle + '.' : ''}`, true); for (const bl of blocksOf(c.html)) { if (/^H[234]$/.test(bl.tag)) pushText(chapterLabel(b, c), bl.text, 'sub'); else pushText(chapterLabel(b, c), bl.text); } }
  return paras;
}
VIEWS.lector = () => {
  const b = cur(); const src = Route.a || ''; const p = RD.pref();
  return `<div class="rdhead"><div><h1>🎧 Lector con voz</h1><p class="muted small" id="rdTitle"></p></div>
    <div class="row" style="gap:6px"><select id="rdSrc" style="width:auto;min-height:38px">${`<option value="">Todo el libro</option>` + readingOrder(b).filter(c => c.words).map(c => `<option value="${c.id}" ${src === c.id ? 'selected' : ''}>${esc(chapterLabel(b, c).slice(0, 46))}</option>`).join('') + (b.materials || []).filter(m => m.chars).map(m => `<option value="m:${m.id}" ${src === 'm:' + m.id ? 'selected' : ''}>🗃️ ${esc(m.name.slice(0, 40))}</option>`).join('')}</select>
    <button class="sm" data-a="rdLook" title="Apariencia">Aa</button></div></div>
  <div class="rdpage ${esc(p.theme)}" id="rdPage" style="font-family:'${esc(p.font)}',Georgia,serif;font-size:${p.size}px"><div class="tiny dim">Cargando…</div></div>
  <div class="rdbar" id="rdBar">
    <div class="row nw" style="gap:8px"><button class="sm icon" data-a="rdChap" data-d="-1" title="Capítulo anterior">⏮</button><button class="sm icon" data-a="rdJump" data-d="-1" title="Frase anterior (←)">↶</button><button id="rdPlay" class="pri playbtn" data-a="rdToggle">▶</button><button class="sm icon" data-a="rdJump" data-d="1" title="Frase siguiente (→)">↷</button><button class="sm icon" data-a="rdChap" data-d="1" title="Capítulo siguiente">⏭</button>
      <div class="grow col" style="gap:2px;min-width:0"><input id="rdSeek" type="range" min="0" value="0"><span id="rdAt" class="tiny muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span></div></div>
    <div class="row rdctl">
      <label class="f">Velocidad <b id="rdRateL">${p.rate.toFixed(2)}x</b><input id="rdRate" type="range" min="0.5" max="3" step="0.05" value="${p.rate}"></label>
      <label class="f">Tono<input id="rdPitch" type="range" min="0.5" max="1.5" step="0.05" value="${p.pitch}"></label>
      <label class="f grow">Voz<select id="rdVoice"></select></label>
      <div class="row nw" style="gap:6px;align-self:flex-end"><button class="sm" data-a="rdTest">🔊 Probar</button><button class="sm" data-a="rdSleep">😴 <span id="rdSleepLbl"></span></button></div>
    </div>
  </div>`;
};
AFTER.lector = async () => {
  const b = cur(); const src = Route.a || '';
  RD.stop(true); let paras;
  if (src.startsWith('m:')) { const m = (b.materials || []).find(x => x.id === src.slice(2)); const t = m ? await getMatText(b, m) : ''; paras = [{ chapter: m?.name || 'Material', head: true, sents: [(m?.name || 'Material') + '.'] }, ...t.split(/\n\s*\n|\n/).map(x => x.trim()).filter(x => x && !/^\[(Página|Diapositiva) \d+\]$/.test(x)).map(x => ({ chapter: m?.name, sents: splitSentences(x) }))]; }
  else paras = rdBuild(b, src);
  RD.items = []; let html = '';
  paras.forEach((p, pi) => { const cls = p.head === true ? 'rh' : p.head === 'sub' ? 'rsub' : 'rp'; html += `<div class="${cls}">`; p.sents.forEach(s => { const i = RD.items.length; RD.items.push({ text: s, say: speakable(s), chapter: p.chapter, pi }); html += `<span class="rs" data-i="${i}">${esc(s)}</span>`; }); html += '</div>'; if (p.head === true) RD.items.push({ pause: 700, chapter: p.chapter, text: '' }); });
  const page = $('#rdPage'); page.innerHTML = html || '<div class="empty">No hay texto para leer todavía.</div>';
  RD.key = `${b.id}:${src}`; const pos = S.settings.readerPos?.[RD.key]; RD.si = pos && pos.n === RD.items.length ? pos.si : pos ? Math.min(pos.si, RD.items.length - 1) : 0;
  $('#rdTitle').textContent = `${b.name} · ${fmtN(RD.items.filter(x => x.text).length)} frases${pos?.si ? ' · continúas donde ibas' : ''}`;
  page.onclick = e => { const s = e.target.closest('.rs'); if (s) RD.play(+s.dataset.i); };
  $('#rdSrc').onchange = e => go(blink(b, 'lector', e.target.value));
  const p = RD.pref();
  $('#rdRate').oninput = e => { p.rate = +e.target.value; $('#rdRateL').textContent = p.rate.toFixed(2) + 'x'; saveSettings(); }; $('#rdRate').onchange = () => { if (RD.playing) RD.play(); };
  $('#rdPitch').oninput = e => { p.pitch = +e.target.value; saveSettings(); }; $('#rdPitch').onchange = () => { if (RD.playing) RD.play(); };
  $('#rdSeek').oninput = e => { RD.si = +e.target.value; RD.ui(); }; $('#rdSeek').onchange = () => { RD.savePos(); if (RD.playing) RD.play(); };
  rdVoices(); RD.ui();
  setTimeout(() => { const el = $(`.rs[data-i="${RD.si}"]`); if (el && RD.si) el.scrollIntoView({ block: 'center' }); }, 80);
};
function rdVoices() {
  const sel = $('#rdVoice'); if (!sel) return; const vs = RD.voices(); const cur0 = RD.voice(); const l = RD.lang();
  const mine = vs.filter(v => v.lang.toLowerCase().startsWith(l)).sort((a, b) => (NATURAL.test(b.name) - NATURAL.test(a.name)) || a.lang.localeCompare(b.lang)); const other = vs.filter(v => !mine.includes(v));
  const opt = v => `<option value="${esc(v.name)}" ${cur0 && v.name === cur0.name ? 'selected' : ''}>${NATURAL.test(v.name) ? '⭐ ' : ''}${esc(v.name.replace(/Microsoft |Google /, ''))} (${esc(v.lang)})</option>`;
  sel.innerHTML = vs.length ? `<optgroup label="Tu idioma (⭐ = voz natural)">${mine.map(opt).join('')}</optgroup>${other.length ? `<optgroup label="Otros idiomas">${other.map(opt).join('')}</optgroup>` : ''}` : '<option>Cargando voces…</option>';
  sel.onchange = () => { RD.pref().name = sel.value; saveSettings(); if (RD.playing) RD.play(); };
}
ACT.rdToggle = () => RD.toggle();
ACT.rdJump = el => RD.jump(+el.dataset.d);
ACT.rdChap = el => RD.jumpChapter(+el.dataset.d);
ACT.rdTest = () => { const u = new SpeechSynthesisUtterance(RD.lang() === 'en' ? 'Hello! This is how I sound reading your book.' : 'Hola, así sueno leyendo tu libro. ¿Te gusta esta voz?'); const v = RD.voice(); if (v) { u.voice = v; u.lang = v.lang; } const p = RD.pref(); u.rate = p.rate; u.pitch = p.pitch; try { speechSynthesis.cancel(); } catch (e) { } RD.token++; RD.playing = false; RD.ui(); speechSynthesis.speak(u); };
ACT.rdSleep = async () => { const v = await choiceBox('😴 Temporizador para dormir', 'La lectura se detiene sola.', [{ label: '10 minutos', value: 10 }, { label: '20 minutos', value: 20 }, { label: '30 minutos', value: 30 }, { label: '1 hora', value: 60 }, { label: 'Al terminar este capítulo', value: 'cap' }, { label: 'Quitar temporizador', value: 'off' }]); if (v == null) return; RD.sleepAt = 0; RD.sleepEnd = false; if (v === 'cap') RD.sleepEnd = true; else if (v !== 'off') RD.sleepAt = Date.now() + v * 60000; RD.ui(); };
setInterval(() => { if (Route.view === 'lector' && (RD.sleepAt || RD.sleepEnd)) RD.ui(); }, 30000);
ACT.rdLook = () => {
  const p = RD.pref();
  const bg = modal(`<h2>Aa Apariencia del lector</h2>
    <label class="f">Tema</label><div class="row">${[['oscuro', '🌙 Oscuro'], ['sepia', '📜 Sepia'], ['claro', '☀️ Claro']].map(([k, l]) => `<button class="${p.theme === k ? 'pri' : ''}" data-th="${k}">${l}</button>`).join('')}</div>
    <label class="f">Tamaño de letra <b id="lkS">${p.size}px</b><input type="range" min="15" max="34" value="${p.size}" id="lkSize"></label>
    <label class="f">Tipografía<select id="lkFont">${['Literata', 'EB Garamond', 'Merriweather', 'Crimson Pro', 'Libre Baskerville', 'Inter'].map(f => `<option ${p.font === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
    <label class="row nw small" style="gap:8px"><input type="checkbox" id="lkFollow" ${p.follow !== false ? 'checked' : ''}> Seguir el texto mientras lee</label>
    <label class="row nw small" style="gap:8px"><input type="checkbox" id="lkWake" ${p.wake !== false ? 'checked' : ''}> Mantener la pantalla encendida mientras lee</label>
    <div class="acts"><button class="pri" data-x="ok">Listo</button></div>`);
  const page = $('#rdPage'); const apply = () => { page.className = 'rdpage ' + p.theme; page.style.fontSize = p.size + 'px'; page.style.fontFamily = `'${p.font}',Georgia,serif`; saveSettings(); };
  $$('[data-th]', bg).forEach(x => x.onclick = () => { p.theme = x.dataset.th; $$('[data-th]', bg).forEach(y => y.classList.toggle('pri', y === x)); apply(); });
  bg.querySelector('#lkSize').oninput = e => { p.size = +e.target.value; bg.querySelector('#lkS').textContent = p.size + 'px'; apply(); };
  bg.querySelector('#lkFont').onchange = e => { p.font = e.target.value; apply(); };
  bg.querySelector('#lkFollow').onchange = e => { p.follow = e.target.checked; saveSettings(); };
  bg.querySelector('#lkWake').onchange = e => { p.wake = e.target.checked; saveSettings(); if (!p.wake) RD.releaseWake(); };
  bg.querySelector('[data-x=ok]').onclick = () => bg.close();
};
document.addEventListener('keydown', e => {
  if (Route.view !== 'lector' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('.modal-bg')) return;
  if (e.key === ' ') { e.preventDefault(); RD.toggle(); } else if (e.key === 'ArrowRight') RD.jump(1); else if (e.key === 'ArrowLeft') RD.jump(-1); else if (e.key === 'ArrowDown' && e.shiftKey) RD.jumpChapter(1); else if (e.key === 'ArrowUp' && e.shiftKey) RD.jumpChapter(-1);
});
