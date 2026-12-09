import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
// MI LIBRO STUDIO — subtítulos de YouTube (función pequeña aparte).
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const DEBUG = Deno.env.get("LIBRO_DEBUG_KEY") || "";
const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
function vttText(vtt: string) { const out: string[] = []; let last = ""; for (const raw of vtt.split(/\r?\n/)) { const l = raw.trim(); if (!l || l === "WEBVTT" || /-->/.test(l) || /^\d+$/.test(l) || /^(NOTE|Kind:|Language:|STYLE)/.test(l)) continue; const t = dec(l.replace(/<[^>]+>/g, "")).trim(); if (t && t !== last) { out.push(t); last = t; } } return out.join(" ").replace(/\s+/g, " ").trim(); }
const CLIENTS: [Record<string, unknown>, string][] = [
  [{ clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 30 }, "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip"],
  [{ clientName: "IOS", clientVersion: "20.10.4", deviceModel: "iPhone16,2" }, "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3 like Mac OS X)"],
];
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any; try { b = await req.json(); } catch { return json({ error: "Petición inválida" }, 400); }
  if (!(DEBUG && b.debug === DEBUG)) {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token).catch(() => ({ data: { user: null } } as any));
    if (!user) return json({ error: "Inicia sesión primero." }, 401);
  }
  const id = String(b.id || "").replace(/[^\w-]/g, "").slice(0, 11); const lang = String(b.lang || "es").slice(0, 2);
  if (id.length !== 11) return json({ ok: false, why: "id de video no válido" });
  let title = "", author = "", desc = "", why = ""; const tries: string[] = [];
  for (const [client, ua] of CLIENTS) {
    try {
      const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua }, body: JSON.stringify({ context: { client: { ...client, hl: lang } }, videoId: id }) });
      const raw = await r.text(); if (!raw.startsWith("{")) { tries.push(client.clientName + ": " + r.status); continue; }
      const p = JSON.parse(raw);
      title ||= p?.videoDetails?.title || ""; author ||= p?.videoDetails?.author || ""; desc ||= p?.videoDetails?.shortDescription || "";
      const tracks = p?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (!tracks.length) { const st = p?.playabilityStatus?.status; tries.push(client.clientName + ": " + st); if (st === "OK") { why = "el video no tiene subtítulos"; break; } continue; }
      const pick = tracks.find((t: any) => t.languageCode?.startsWith(lang) && t.kind !== "asr") || tracks.find((t: any) => t.languageCode?.startsWith(lang)) || tracks.find((t: any) => t.kind !== "asr") || tracks[0];
      const x = await fetch(String(pick.baseUrl).replace(/&fmt=[^&]*/, "") + "&fmt=vtt", { headers: { "User-Agent": ua } });
      const text = vttText(await x.text());
      if (text) return json({ ok: true, platform: "youtube", title, author, desc, lang: pick.languageCode, auto: pick.kind === "asr", text });
      tries.push(client.clientName + ": vacío " + x.status);
    } catch (e) { tries.push(String((e as Error).message).slice(0, 80)); }
  }
  return json({ ok: false, platform: "youtube", title, author, desc, why: why || "YouTube no respondió desde el servidor", tries });
});
