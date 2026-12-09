import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// MI LIBRO STUDIO — función del servidor (aparte de "studio", que es del Manhwa).
// transcript: saca la letra de videos de YouTube, TikTok y Facebook (o el texto de una página web).
// research:   investigación en internet con Claude (usa tu llave de Claude guardada en user_keys).

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const DEBUG = Deno.env.get("LIBRO_DEBUG_KEY") || "";

async function getKey(uid: string, provider: string) {
  const { data } = await admin.from("user_keys").select("api_key").eq("user_id", uid).eq("provider", provider).maybeSingle();
  return data?.api_key ?? null;
}
const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, " ");
const tidy = (s: string) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
function vttText(vtt: string) {
  const out: string[] = []; let last = "";
  for (const raw of vtt.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || l === "WEBVTT" || /-->/.test(l) || /^\d+$/.test(l) || /^(NOTE|Kind:|Language:|STYLE)/.test(l)) continue;
    const t = dec(l.replace(/<[^>]+>/g, "")).trim(); if (t && t !== last) { out.push(t); last = t; }
  }
  return out.join(" ");
}
function platform(u: URL) {
  const h = u.hostname.replace(/^www\.|^m\./, "");
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return "youtube";
  if (/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
  if (/(^|\.)facebook\.com$|^fb\.watch$|^fb\.com$/.test(h)) return "facebook";
  if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
  return "web";
}
function ytId(u: URL) {
  if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12);
  if (u.searchParams.get("v")) return u.searchParams.get("v")!.slice(0, 11);
  const m = u.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{11})/); return m ? m[2] : "";
}

// ---------- YouTube: subtítulos (manuales o automáticos) ----------
async function youtube(id: string, lang: string) {
  const clients = [
    { clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 30, ua: "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip" },
    { clientName: "IOS", clientVersion: "20.10.4", deviceModel: "iPhone16,2", ua: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3 like Mac OS X)" },
      ];
  let title = "", author = "", why = ""; const tries: string[] = [];
  outer: for (const host of ["www.youtube.com", "youtubei.googleapis.com", "www.youtube.com"]) for (const c of clients) {
    try {
      const { ua, ...client } = c;
      const r = await fetch(`https://${host}/youtubei/v1/player?prettyPrint=false`, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua }, body: JSON.stringify({ context: { client: { ...client, hl: lang } }, videoId: id }) });
      const raw = await r.text();
      if (!raw.startsWith("{")) { tries.push(`${host}/${c.clientName}: ${r.status} bloqueado`); continue; }
      const p = JSON.parse(raw);
      title ||= p?.videoDetails?.title || ""; author ||= p?.videoDetails?.author || "";
      const tracks = p?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (!tracks.length) { const st = p?.playabilityStatus?.status; tries.push(`${c.clientName}: ${st}`); if (st === "OK") { why = "el video no tiene subtítulos"; break outer; } why ||= p?.playabilityStatus?.reason || ""; continue; }
      const pick = tracks.find((t: any) => t.languageCode?.startsWith(lang) && t.kind !== "asr") || tracks.find((t: any) => t.languageCode?.startsWith(lang)) || tracks.find((t: any) => t.kind !== "asr") || tracks[0];
      const base = String(pick.baseUrl).replace(/&fmt=[^&]*/, "");
      const x = await fetch(base + "&fmt=vtt", { headers: { "User-Agent": ua } });
      const text = tidy(vttText(await x.text()));
      if (text) return { ok: true, platform: "youtube", title, author, lang: pick.languageCode, auto: pick.kind === "asr", text };
      tries.push(`${c.clientName}: subtítulos vacíos ${x.status}`);
    } catch (e) { tries.push(c.clientName + ": " + String((e as Error).message || e).slice(0, 80)); }
  }
  return { ok: false, platform: "youtube", title, author, why: why || "YouTube no respondió desde el servidor", tries };
}

async function getPage(url: string, ua = UA) {
  const r = await fetch(url, { headers: { "User-Agent": ua, "Accept-Language": "es-MX,es;q=0.9,en;q=0.7", Accept: "text/html,application/xhtml+xml" }, redirect: "follow" });
  const sc = (r.headers as any).getSetCookie?.() || (r.headers.get("set-cookie") || "").split(/,(?=[^ ;]+=)/);
  return { r, html: await r.text(), cookie: sc.map((c: string) => c.split(";")[0]).join("; ") };
}
const meta = (html: string, p: string) => dec((html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)`, "i")) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${p}["']`, "i")) || [])[1] || "");

// sube un video/audio a tu almacenamiento para transcribirlo con Whisper (Fal.ai)
async function stash(uid: string, mediaUrl: string, headers: Record<string, string>) {
  const r = await fetch(mediaUrl, { headers });
  if (!r.ok) throw new Error("no pude descargar el video (" + r.status + ")");
  const len = Number(r.headers.get("content-length") || 0); if (len > 90e6) throw new Error("video muy pesado");
  const buf = new Uint8Array(await r.arrayBuffer()); if (buf.length < 1000) throw new Error("descarga vacía");
  const ct = r.headers.get("content-type") || "video/mp4";
  const path = `${uid}/libros/_media/${crypto.randomUUID()}.${ct.includes("audio") ? "m4a" : "mp4"}`;
  const { error } = await admin.storage.from("studio").upload(path, buf, { contentType: ct });
  if (error) throw error;
  const { data } = await admin.storage.from("studio").createSignedUrl(path, 3600);
  return { path, url: data!.signedUrl };
}
async function whisper(uid: string, audioUrl: string) {
  const key = await getKey(uid, "fal"); if (!key) throw new Error("sin llave de Fal.ai para transcribir el audio");
  const r = await fetch("https://queue.fal.run/fal-ai/whisper", { method: "POST", headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ audio_url: audioUrl, task: "transcribe", chunk_level: "segment" }) });
  const d = await r.json(); if (!r.ok) throw new Error("Whisper: " + JSON.stringify(d?.detail || d).slice(0, 200));
  return { request_id: d.request_id, status_url: d.status_url, response_url: d.response_url };
}

// ---------- TikTok ----------
async function tiktok(uid: string, url: string, mode: string) {
  const allowWhisper = mode === "fal" || mode === "media";
  const { html, cookie, r } = await getPage(url);
  const m = html.match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  let item: any = null;
  if (m) { try { const j = JSON.parse(m[1]); item = j?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct; } catch { } }
  if (!item) { const s = html.match(/<script[^>]+id="SIGI_STATE"[^>]*>([\s\S]*?)<\/script>/); if (s) { try { const j = JSON.parse(s[1]); item = Object.values(j?.ItemModule || {})[0]; } catch { } } }
  if (!item) return { ok: false, platform: "tiktok", why: "TikTok no dejó ver el video desde el servidor (" + r.status + ")" };
  const title = item.desc || "", author = item.author?.uniqueId || item.author || "";
  const subs = item.video?.subtitleInfos || [];
  const sub = subs.find((s: any) => /^es/i.test(s.LanguageCodeName)) || subs.find((s: any) => s.Format === "webvtt") || subs[0];
  if (sub?.Url) {
    try { const v = await (await fetch(sub.Url, { headers: { "User-Agent": UA, Referer: "https://www.tiktok.com/", Cookie: cookie } })).text(); const text = tidy(vttText(v)); if (text) return { ok: true, platform: "tiktok", title, author, text, lang: sub.LanguageCodeName, auto: true }; } catch { }
  }
  const addrs = [item.video?.playAddr, item.video?.downloadAddr, ...(item.video?.bitrateInfo || []).map((x: any) => x?.PlayAddr?.UrlList?.[0])].filter(Boolean);
  if (allowWhisper && addrs.length) {
    let err = "";
    for (const a of addrs) for (const extra of [{ Range: "bytes=0-" }, {}]) {
      try { const s = await stash(uid, a, { "User-Agent": UA, Referer: "https://www.tiktok.com/", Origin: "https://www.tiktok.com", Cookie: cookie, ...extra }); return mode === "fal" ? { ok: true, platform: "tiktok", title, author, pending: await whisper(uid, s.url), path: s.path } : { ok: true, platform: "tiktok", title, author, media_url: s.url, media_path: s.path }; }
      catch (e) { err = String((e as Error).message); if (/Fal/.test(err)) break; }
    }
    return { ok: false, platform: "tiktok", title, author, why: "TikTok no dejó descargar el video desde el servidor (" + err + ")" };
  }
  return { ok: false, platform: "tiktok", title, author, why: allowWhisper ? "el video no tiene subtítulos" : "el video no tiene subtítulos (para sacar la voz se necesita la llave de Fal.ai)" };
}

// ---------- Facebook ----------
async function facebook(uid: string, url: string, mode: string) {
  const allowWhisper = mode === "fal" || mode === "media";
  let best: any = { ok: false, platform: "facebook", why: "Facebook pide iniciar sesión para ver este video" };
  for (const ua of [UA, "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"]) {
    try {
      const { html } = await getPage(url, ua);
      const title = meta(html, "og:title"), desc = meta(html, "og:description");
      const vid = (html.match(/"browser_native_sd_url":"([^"]+)"/) || html.match(/"playable_url":"([^"]+)"/) || html.match(/"browser_native_hd_url":"([^"]+)"/) || [])[1]?.replace(/\\\//g, "/").replace(/\\u0025/g, "%") || meta(html, "og:video") || meta(html, "og:video:url");
      if (title || desc) best = { ...best, title, desc };
      if (vid && allowWhisper) { const s = await stash(uid, JSON.parse('"' + vid + '"'), { "User-Agent": UA }); return mode === "fal" ? { ok: true, platform: "facebook", title, desc, pending: await whisper(uid, s.url), path: s.path } : { ok: true, platform: "facebook", title, desc, media_url: s.url, media_path: s.path }; }
    } catch (e) { best.why = String((e as Error).message); }
  }
  return best;
}

// ---------- página web normal ----------
async function web(url: string) {
  const { html, r } = await getPage(url);
  const ct = r.headers.get("content-type") || "";
  if (!ct.includes("html")) return { ok: !!html.trim(), platform: "web", title: url, text: tidy(html).slice(0, 400000) };
  const title = meta(html, "og:title") || dec((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").trim();
  let body = (html.match(/<article[\s\S]*?<\/article>/i) || html.match(/<main[\s\S]*?<\/main>/i) || html.match(/<body[\s\S]*<\/body>/i) || [html])[0];
  body = body.replace(/<(script|style|noscript|svg|nav|footer|header|form|aside|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<h([1-6])[^>]*>/gi, (_, n) => "\n" + "#".repeat(Math.min(+n + 1, 4)) + " ").replace(/<[^>]+>/g, " ");
  const text = tidy(dec(body).split("\n").map((l) => l.trim()).filter(Boolean).join("\n")).slice(0, 400000);
  return { ok: text.length > 50, platform: "web", title, desc: meta(html, "og:description") || meta(html, "description"), text, why: text.length > 50 ? "" : "la página no tiene texto legible" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Petición inválida" }, 400); }
  let uid = "";
  if (DEBUG && body.debug === DEBUG) uid = String(body.uid || "debug");
  else {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token).catch(() => ({ data: { user: null } } as any));
    if (!user) return json({ error: "Inicia sesión primero (Configuración → Entrar)." }, 401);
    uid = user.id;
  }
  try {
    if (body.action === "transcript") {
      let u: URL; try { u = new URL(String(body.url || "").trim()); } catch { return json({ error: "Link no válido" }, 400); }
      const lang = String(body.lang || "es").slice(0, 2); const w = ["fal", "media", "none"].includes(body.mode) ? body.mode : "media";
      const p = platform(u);
      if (p === "youtube") { const id = ytId(u); if (!id) return json({ ok: false, platform: p, why: "no encontré el id del video" }); return json(await youtube(id, lang)); }
      if (p === "tiktok") return json(await tiktok(uid, u.href, w));
      if (p === "facebook") return json(await facebook(uid, u.href, w));
      if (p === "instagram") return json({ ok: false, platform: p, why: "Instagram no deja leer videos desde el servidor" });
      return json(await web(u.href));
    }
    if (body.action === "research") {
      const key = await getKey(uid, "anthropic");
      if (!key) return json({ error: "Para investigar en internet desde aquí se necesita tu llave de Claude (o usa Claude Code / copiar y pegar)." }, 400);
      const model = /^claude-[a-z0-9\-.]+$/.test(body.model || "") ? body.model : "claude-opus-5-5";
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "web-fetch-2025-09-10", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: Math.min(Number(body.max_tokens) || 8000, 32000), system: body.system || undefined, messages: body.messages, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: Math.min(Number(body.max_searches) || 8, 20) }, { type: "web_fetch_20250910", name: "web_fetch", max_uses: 10 }] }),
      });
      const data = await r.json();
      if (!r.ok) return json({ error: data?.error?.message || "Error de Claude", status: r.status }, 502);
      const text = (data.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
      const sources: any[] = [];
      for (const c of data.content || []) { if (c.type === "web_search_tool_result" && Array.isArray(c.content)) for (const s of c.content) if (s.url) sources.push({ title: s.title, url: s.url }); for (const ci of c.citations || []) if (ci.url) sources.push({ title: ci.title, url: ci.url }); }
      const seen = new Set(); return json({ text, sources: sources.filter((s) => !seen.has(s.url) && seen.add(s.url)), usage: data.usage });
    }
    return json({ error: "Acción desconocida" }, 400);
  } catch (e) { return json({ ok: false, error: String((e as Error)?.message || e) }, 500); }
});
