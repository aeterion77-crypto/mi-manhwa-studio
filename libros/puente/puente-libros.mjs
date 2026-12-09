#!/usr/bin/env node
// =====================================================================
// PUENTE MI LIBRO STUDIO (+ MI MANHWA STUDIO) <-> CLAUDE CODE
// Corre en tu computadora. Recibe órdenes de la app y se las pasa a
// Claude Code (modo no interactivo "claude -p").
// Extra para libros: Claude puede investigar en internet (WebSearch/WebFetch)
// y /media saca la letra de videos de YouTube, TikTok, Facebook e Instagram con yt-dlp
// (se descarga solo la primera vez). Sirve también para el Manhwa Studio.
// Uso:  node puente-libros.mjs
// Opcional: PORT=3200  CLAUDE_BIN=claude  CLAUDE_ARGS="--model opus"
// =====================================================================
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync, createReadStream, mkdirSync, readdirSync, unlinkSync, chmodSync, createWriteStream } from 'node:fs';
import { resolve, join, extname, sep } from 'node:path';

const PORT = Number(process.env.PORT || 3200);
const CWD = process.cwd();
const BIN = process.env.CLAUDE_BIN || 'claude';
const EXTRA = (process.env.CLAUDE_ARGS || '').split(' ').filter(Boolean);
// herramientas permitidas sin preguntar: investigar en internet (PUENTE_TOOLS="" para quitarlas)
const TOOLS = (process.env.PUENTE_TOOLS ?? 'WebSearch,WebFetch').split(',').map(s => s.trim()).filter(Boolean);
// La llave se guarda en .llave-puente para que siempre sea la misma (solo la pegas una vez en la app)
const KEYFILE = join(CWD, '.llave-puente');
let TOKEN = process.env.PUENTE_TOKEN || (existsSync(KEYFILE) ? readFileSync(KEYFILE, 'utf8').trim() : '');
if (!TOKEN) { TOKEN = randomBytes(12).toString('hex'); try { writeFileSync(KEYFILE, TOKEN); } catch (e) { } }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-token',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Private-Network': 'true',
};
const send = (res, code, obj) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

function runClaude(prompt, model) {
  return new Promise((ok, fail) => {
    const mdl = ['opus', 'sonnet', 'haiku'].includes(model) ? ['--model', model] : [];
    const p = spawn(BIN, ['-p', 'Sigue las instrucciones que llegan por la entrada estándar.', ...(TOOLS.length ? ['--allowedTools', TOOLS.join(',')] : []), '--output-format', 'json', ...mdl, ...EXTRA], { cwd: CWD, shell: process.platform === 'win32' });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); fail(new Error('Claude Code tardó demasiado')); }, 15 * 60 * 1000);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('error', e => { clearTimeout(timer); fail(new Error('No encontré Claude Code (' + e.message + '). ¿Está instalado y en el PATH?')); });
    p.on('close', code => { clearTimeout(timer); if (code !== 0 && !out) return fail(new Error(err || 'Claude Code terminó con código ' + code)); try { const j = JSON.parse(out); ok(j.result ?? j.text ?? out); } catch { ok(out); } });
    p.stdin.write(prompt); p.stdin.end();
  });
}
function extractJSON(text) {
  const t = String(text).replace(/\x60\x60\x60(?:json)?/g, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Claude Code no devolvió JSON');
  return JSON.parse(t.slice(a, b + 1));
}
const GUIDE = {
  manhwa: 'Es el LAYOUT de un capítulo de manhwa (items = paneles, layers = globos/textos/sfx/stickers; coordenadas x,y,w,h en fracción 0-1 del panel; anim = animación por código).',
  video: 'Es un PROYECTO DE VIDEO (tracks con clips: start, dur, in en segundos; vol en dB; fadeIn/fadeOut; fx = efectos por código; notes = notas; words = transcripción con t0/t1; subs = subtítulos).',
};

// trabajos: el resultado se guarda aunque cierres o recargues la app
const JOBS_FILE = join(CWD, '.trabajos-puente.json');
let JOBS = {}; try { JOBS = JSON.parse(readFileSync(JOBS_FILE, 'utf8')); } catch {}
for (const j of Object.values(JOBS)) if (j.status === 'running') { j.status = 'error'; j.error = 'El puente se cerró mientras trabajaba. Vuelve a intentarlo.'; }
function saveJobs() { const now = Date.now(); for (const [k, j] of Object.entries(JOBS)) if (now - j.at > 3 * 24 * 3600 * 1000) delete JOBS[k]; try { writeFileSync(JOBS_FILE, JSON.stringify(JOBS)); } catch {} }
function startJob(prompt, title, model) {
  const id = randomBytes(8).toString('hex'); JOBS[id] = { status: 'running', title: String(title || 'tarea'), at: Date.now() }; saveJobs();
  console.log('🤖 Claude Code trabajando' + (model ? ' (' + model + ')' : '') + ': ' + JOBS[id].title + '…');
  runClaude(String(prompt || ''), model).then(out => { JOBS[id] = { ...JOBS[id], status: 'done', text: typeof out === 'string' ? out : JSON.stringify(out), done: Date.now() }; console.log('   ✔ listo: ' + JOBS[id].title); saveJobs(); })
    .catch(e => { JOBS[id] = { ...JOBS[id], status: 'error', error: e.message, done: Date.now() }; console.log('   ✕ ' + e.message); saveJobs(); });
  return id;
}


// ---------- videos: yt-dlp (se descarga solo, sin instalar nada) ----------
const MEDIA_DIR = join(CWD, '.medios-libro'); try { mkdirSync(MEDIA_DIR, { recursive: true }); } catch {}
const YTDLP_NAME = process.platform === 'win32' ? 'yt-dlp.exe' : process.platform === 'darwin' ? 'yt-dlp_macos' : 'yt-dlp';
const YTDLP_LOCAL = join(CWD, '.bin', YTDLP_NAME);
function run(bin, args, timeoutMs = 10 * 60 * 1000) {
  return new Promise((ok, fail) => {
    const p = spawn(bin, args, { cwd: MEDIA_DIR }); let out = '', err = '';
    const t = setTimeout(() => { p.kill(); fail(new Error('tardó demasiado')); }, timeoutMs);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('error', e => { clearTimeout(t); fail(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? ok(out) : fail(new Error((err || out).trim().split('\n').slice(-2).join(' ') || ('código ' + code))); });
  });
}
async function download(u, dest) {
  const r = await fetch(u, { redirect: 'follow' }); if (!r.ok) throw new Error('no pude descargar yt-dlp (' + r.status + ')');
  mkdirSync(join(CWD, '.bin'), { recursive: true });
  const buf = Buffer.from(await r.arrayBuffer()); writeFileSync(dest, buf); try { chmodSync(dest, 0o755); } catch {}
}
let YTDLP = null;
async function ytdlp() {
  if (YTDLP) return YTDLP;
  for (const cand of ['yt-dlp', YTDLP_LOCAL]) { try { await run(cand, ['--version'], 30000); YTDLP = cand; return cand; } catch {} }
  console.log('   ⬇️ Descargando yt-dlp (solo la primera vez)…');
  await download('https://github.com/yt-dlp/yt-dlp/releases/latest/download/' + YTDLP_NAME, YTDLP_LOCAL);
  await run(YTDLP_LOCAL, ['--version'], 60000); YTDLP = YTDLP_LOCAL; return YTDLP;
}
function vttText(v) { const out = []; let last = ''; for (const raw of String(v).split(/\r?\n/)) { const l = raw.trim(); if (!l || l === 'WEBVTT' || /-->/.test(l) || /^\d+$/.test(l) || /^(NOTE|Kind:|Language:|STYLE)/.test(l)) continue; const t = l.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').trim(); if (t && t !== last) { out.push(t); last = t; } } return out.join(' ').replace(/\s+/g, ' ').trim(); }
function clean() { try { const now = Date.now(); for (const f of readdirSync(MEDIA_DIR)) { const p = join(MEDIA_DIR, f); if (now - statSync(p).mtimeMs > 24 * 3600 * 1000) unlinkSync(p); } } catch {} }
async function media(u, lang) {
  if (!/^https?:\/\//i.test(u)) throw new Error('Link no válido');
  clean(); const bin = await ytdlp(); const id = randomBytes(5).toString('hex');
  let info = {};
  try { info = JSON.parse(await run(bin, ['-J', '--no-warnings', '--no-playlist', u], 120000)); } catch (e) { throw new Error('yt-dlp no pudo abrir el video: ' + e.message); }
  const meta = { title: info.title || '', author: info.uploader || info.channel || '', desc: (info.description || '').slice(0, 4000), duration: info.duration || 0 };
  // 1) subtítulos (manuales o automáticos) en tu idioma
  try {
    await run(bin, ['--skip-download', '--no-playlist', '--no-warnings', '--write-subs', '--write-auto-subs', '--sub-langs', `${lang}.*,${lang},${lang}-orig,en.*,en`, '--sub-format', 'vtt/best', '--convert-subs', 'vtt', '-o', id + '.%(ext)s', u], 180000).catch(() => run(bin, ['--skip-download', '--no-playlist', '--no-warnings', '--write-subs', '--write-auto-subs', '--sub-langs', `${lang}.*,${lang},en.*`, '-o', id + '.%(ext)s', u], 180000));
    const subs = readdirSync(MEDIA_DIR).filter(f => f.startsWith(id + '.') && /\.(vtt|srt)$/.test(f));
    const pick = subs.find(f => new RegExp('\\.' + lang + '[.-]').test(f)) || subs[0];
    if (pick) { const text = vttText(readFileSync(join(MEDIA_DIR, pick), 'utf8')); subs.forEach(f => { try { unlinkSync(join(MEDIA_DIR, f)); } catch {} }); if (text.length > 20) return { ok: true, ...meta, text, source: 'subtítulos' }; }
  } catch {}
  // 2) sin subtítulos: baja solo el audio (o el video más ligero) para transcribirlo en la app
  await run(bin, ['--no-playlist', '--no-warnings', '-f', 'bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/worst[ext=mp4]/worst', '-o', id + '.%(ext)s', u], 15 * 60 * 1000);
  const f = readdirSync(MEDIA_DIR).find(x => x.startsWith(id + '.') && !/\.(vtt|srt|part|ytdl)$/.test(x));
  if (!f) throw new Error('no pude bajar el audio');
  const rel = '.medios-libro/' + f;
  return { ok: true, ...meta, file: rel, file_url: 'http://localhost:' + PORT + '/file?path=' + encodeURIComponent(rel), source: 'audio' };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.headers['x-token'] !== TOKEN) return send(res, 401, { error: 'Llave incorrecta' });
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/status') return send(res, 200, { ok: true, cwd: CWD, bin: BIN, ask: true, jobs: true, models: true, media: true, web: TOOLS.length > 0, version: 'libros-1' });
  if (req.method === 'GET' && url.pathname === '/file') { // archivos que Claude Code genere en la carpeta (por ejemplo un video renderizado)
    const p = resolve(CWD, url.searchParams.get('path') || '');
    if (!p.startsWith(CWD + sep) || !existsSync(p) || !statSync(p).isFile()) return send(res, 404, { error: 'No existe' });
    const types = { '.mp4': 'video/mp4', '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
    res.writeHead(200, { ...cors, 'Content-Type': types[extname(p)] || 'application/octet-stream' }); return createReadStream(p).pipe(res);
  }
  if (req.method === 'POST' && url.pathname === '/job') {
    let body = ''; for await (const ch of req) body += ch;
    let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'JSON inválido' }); }
    return send(res, 200, { id: startJob(j.prompt, j.title, j.model) });
  }
  if (req.method === 'GET' && url.pathname === '/job') {
    const j = JOBS[url.searchParams.get('id') || '']; if (!j) return send(res, 404, { error: 'No encontré ese trabajo' });
    return send(res, 200, { status: j.status, text: j.status === 'done' ? j.text : undefined, error: j.error, at: j.at, done: j.done });
  }
  if (req.method === 'POST' && url.pathname === '/ask') { // la app le pide a tu Claude Code cualquier tarea de texto (biblia, guiones, ideas…)
    let body = ''; for await (const ch of req) body += ch;
    let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'JSON inválido' }); }
    try { console.log('🤖 Claude Code trabajando: ' + String(j.title || 'tarea') + '…'); const out = await runClaude(String(j.prompt || ''), j.model); console.log('   ✔ listo'); return send(res, 200, { text: typeof out === 'string' ? out : JSON.stringify(out) }); }
    catch (e) { console.log('   ✕ ' + e.message); return send(res, 500, { error: e.message }); }
  }
  if (req.method === 'POST' && url.pathname === '/edit') {
    let body = ''; for await (const ch of req) body += ch;
    let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'JSON inválido' }); }
    const prompt = [
      'Eres el "Video Editor Arquitecto" de MI MANHWA STUDIO. El autor te habla en español, sin comandos.',
      GUIDE[j.kind] || '',
      'Aplica la instrucción al JSON y devuelve SOLO un objeto JSON: {"project": <el JSON completo modificado, con los mismos id>, "message": "qué hiciste, en una frase"}.',
      'Si además generas un archivo (por ejemplo un video) dentro de esta carpeta, agrega "file": "ruta/relativa".',
      'Contexto: ' + JSON.stringify(j.context || {}),
      'INSTRUCCIÓN: ' + j.instruction,
      'JSON:', JSON.stringify(j.project),
    ].join('\n');
    try {
      const out = extractJSON(await runClaude(prompt));
      if (out.file) out.file_url = 'http://localhost:' + PORT + '/file?path=' + encodeURIComponent(out.file);
      return send(res, 200, out);
    } catch (e) { return send(res, 500, { error: e.message }); }
  }

  if (req.method === 'POST' && url.pathname === '/media') { // letra de un video (YouTube, TikTok, Facebook, Instagram…)
    let body = ''; for await (const ch of req) body += ch;
    let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'JSON inválido' }); }
    try { console.log('🎬 Sacando la letra de: ' + j.url); const out = await media(String(j.url || ''), String(j.lang || 'es').slice(0, 2)); console.log('   ✔ ' + (out.text ? 'subtítulos' : 'audio descargado')); return send(res, 200, out); }
    catch (e) { console.log('   ✕ ' + e.message); return send(res, 500, { error: e.message }); }
  }
  send(res, 404, { error: 'Ruta desconocida' });
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('\n🔌 Puente MI LIBRO STUDIO (+ Manhwa) <-> Claude Code listo');
  console.log('   Internet para Claude: ' + (TOOLS.length ? TOOLS.join(', ') : 'apagado') + ' · videos: yt-dlp');
  console.log('   Dirección: http://localhost:' + PORT);
  console.log('   Carpeta:   ' + CWD);
  console.log('   LLAVE:     ' + TOKEN + '   <- pégala en la app UNA sola vez (siempre será la misma)\n');
});
