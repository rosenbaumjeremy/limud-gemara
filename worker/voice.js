// The Rav's ears and voice.
//
// Ears: Google's Chirp 3 when it is set up (google.js), else Whisper on Cloudflare. The recording is turned into words and not kept.
// Voice: Hebrew is read by Rami, from Gemini (GEMINI_API_KEY; adults only). Without him: Google Cloud (GOOGLE_TTS_KEY: an API key restricted to Cloud Text-to-Speech), one man on
// each page: Charon reads English. Hebrew is read by Microsoft's Avri (AZURE_SPEECH_KEY), who sounds like a
// person and follows the nikud, or without him by an older Google man. Edge has Avri built in (rav.js). No man offered so far read
// both well in one sentence, so on the English page the Gemara's words are seen and not said
// (englishOnly in nikud.js). Without Google: Aura on Cloudflare (English only).
import { account, listen as google } from "./google.js";
const AURA = ["pluto", "zeus", "saturn", "atlas"];       // men's voices, to choose from
// Google's newer Hebrew voices (Chirp 3 HD) misread nikud; Wavenet D and B read it as it is pointed.
const GOOGLE = { en: ["Charon"], he: ["Wavenet-D", "Wavenet-B"] };
const WORDS = {              // spelling hints only: never the line's meaning, which Whisper could hand back in a silence
  en: "The Mishnah says, the Gemara asks, and Rashi explains: hefker, siman, ye'ush, metziah, chayav, patur, mutar, assur.",
  he: "המשנה אומרת, הגמרא שואלת ורש״י מסביר: הפקר, סימן, ייאוש, מציאה, חייב, פטור, מותר, אסור.",
};
export const voices = env => env.GEMINI_API_KEY ? { en: env.GOOGLE_TTS_KEY ? GOOGLE.en : env.AI ? AURA : [], he: ["Rami"] } : env.AZURE_SPEECH_KEY ? { en: env.GOOGLE_TTS_KEY ? GOOGLE.en : env.AI ? AURA : [], he: ["Avri"] } : env.GOOGLE_TTS_KEY ? GOOGLE : { en: env.AI ? AURA : [], he: [] };

const MAX_AUDIO = 3_000_000;      // about 90 seconds of 16 kHz wav
// words that are likely to be said: the terms, and the words of the lines being learned
const TERMS = ["משנה", "גמרא", "רש״י", "תוספות", "הפקר", "סימן", "ייאוש", "מציאה", "חייב", "פטור", "מותר", "אסור", "קושיא", "תירוץ", "היכי דמי", "קא משמע לן", "תא שמע", "hefker", "siman", "ye'ush", "Rabbi Meir", "Rabbi Yehuda"];
export async function hear(req, env, url, { json, fail }, near = async () => []) {
  if (!env.AI && !account(env)) return fail("not_ready", 503);
  if (Number(req.headers.get("content-length")) > MAX_AUDIO) return fail("too_long", 413);
  const audio = new Uint8Array(await req.arrayBuffer());
  if (audio.length > MAX_AUDIO) return fail("too_long", 413);
  if (audio.length < 2000 || String.fromCharCode(...audio.slice(0, 4)) !== "RIFF") return fail("bad_request", 400);
  // Google was found to give no words at all for some Hebrew when it expects both languages. So on the
  // Hebrew page it also listens for Hebrew alone, and when a try is empty there is another; "how" tells which worked.
  const how = [];
  if (account(env)) {
    const words = [...new Set([...TERMS, ...await near().catch(() => [])])].slice(0, 300);
    const attempt = async (name, phrases, languages) => {
      try { const t = (await google(env, audio, phrases, languages)).slice(0, 2000); how.push(`${name} ${t.length}`); return t; }
      catch (err) { console.warn("hear", name, String(err)); how.push(`${name} ${/\b\d{3}\b/.exec(String(err))?.[0] || "error"}`); return ""; }
    };
    const page = url.searchParams.get("lang") === "he";
    let [any, he] = await Promise.all([attempt("both", words), page ? attempt("hebrew", words, ["iw-IL"]) : ""]);
    if (!any && !he) [any, he] = await Promise.all([attempt("free", [], ["auto"]), attempt("plain", [], ["iw-IL"])]);
    if (any || he) return json({ text: page && !/[a-z]{3}/i.test(any) ? he || any : any || he, heard: any && he ? { any, he } : { any: any || he }, how: how.join(", ") });
    if (!env.AI) return json({ text: "", how: how.join(", ") });
  }
  let bin = ""; for (let i = 0; i < audio.length; i += 0x8000) bin += String.fromCharCode(...audio.subarray(i, i + 0x8000));
  const lang = url.searchParams.get("lang") === "he" ? "he" : "en";
  try {
    // People mix Hebrew and English in one sentence, and Whisper settles on one language. So it
    // listens twice, once in each, and the Rav works out from both what was said (heard, in index.js).
    const audio64 = btoa(bin), listen = async language => {
      const out = await env.AI.run("@cf/openai/whisper-large-v3-turbo", { audio: audio64, language, vad_filter: true, condition_on_previous_text: false, initial_prompt: WORDS[language] });
      const text = String(out && out.text || "").trim();
      return WORDS[language].includes(text) ? "" : text.slice(0, 2000);       // it can echo the hints when it heard nothing
    };
    const [en, he] = await Promise.allSettled([listen("en"), listen("he")]);
    if (en.status === "rejected" && he.status === "rejected") throw en.reason;
    const heard = { en: en.value || "", he: he.value || "" };
    how.push(`whisper ${heard.en.length}/${heard.he.length}`);
    return json({ text: heard[lang] || heard.en || heard.he, heard, how: how.join(", ") });
  } catch (err) { console.warn("hear", String(err)); return fail("hear", 502); }
}

// Microsoft's Avri, a little faster than he comes. The free plan allows 20 requests a minute, so a
// refused one is tried once more after a moment, and then Google's man reads it.
const xml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function avri(env, text) {
  const region = String(env.AZURE_SPEECH_REGION || "westeurope").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (let go = 0; go < 2; go++) {
    const res = await fetch((env.AZURE_URL || `https://${region}.tts.speech.microsoft.com`) + "/cognitiveservices/v1", {
      method: "POST", headers: { "ocp-apim-subscription-key": env.AZURE_SPEECH_KEY, "content-type": "application/ssml+xml", "x-microsoft-outputformat": "audio-24khz-96kbitrate-mono-mp3", "user-agent": "limud-gemara" },
      body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="he-IL"><voice name="he-IL-AvriNeural"><prosody rate="+10%">${xml(text)}</prosody></voice></speak>` }).catch(() => null);
    if (res && res.ok) return res.body;
    console.warn("azure", res && res.status);
    if (!res || res.status !== 429 || go) return null;
    await new Promise(ok => setTimeout(ok, 1500));
  }
}

// Rami, from Gemini's voice library, told how to speak. Google allows Gemini only in apps for adults,
// so nothing here may be opened to anyone under 18.
const GEMINI = "https://generativelanguage.googleapis.com/v1beta", STYLE = "Speak in Israeli Hebrew, like a warm, patient rabbi teaching a student one line of Gemara. Calm and natural, slightly melodic, never theatrical. Speak a little faster than usual, at a lively, flowing pace with short pauses, but never rushed. Read the Aramaic exactly according to its nikud.";
const base = env => env.GEMINI_URL || GEMINI, b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let known = null;
export async function rami(env) {          // the voice's id, looked up once by its name
  if (!env.GEMINI_API_KEY) return "";
  if (env.GEMINI_VOICE) return env.GEMINI_VOICE;
  if (known) return known;
  const res = await fetch(`${base(env)}/voices?search=Rami&page_size=100`, { headers: { "x-goog-api-key": env.GEMINI_API_KEY } });
  if (!res.ok) throw new Error(`voices ${res.status}`);
  const all = ((await res.json()).voices || []).filter(v => /^rami\b/i.test(v.display_name || v.id || "")), he = v => /^(he|iw)/i.test([v.language_code].flat().join());
  const v = all.find(he) || all[0];
  if (!v) throw new Error("no Rami");
  return known = v.id;
}
// The sound comes while it is being made: 24 kHz, 16 bit, one channel
async function gemini(env, text) {
  const voice = await rami(env), ask = stream => fetch(`${base(env)}/interactions`, {
    method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ model: "gemini-3.8-flash-tts", store: false, ...(stream ? { stream: true } : {}),
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: STYLE }] }] }],
      response_format: { type: "audio", mime_type: "audio/l16", sample_rate: 24000 }, generation_config: { speech_config: [{ voice }] } }) });
  const res = await ask(true);
  if (!res.ok) throw new Error(`gemini ${res.status} ${(await res.text()).replace(/\s+/g, " ").slice(0, 200)}`);
  const from = res.body.getReader(), dec = new TextDecoder(); let wire = "", over = false;
  const next = async () => {              // the next pieces of sound, or null at the end
    for (;;) {
      const rows = wire.split("\n"); wire = over ? "" : rows.pop();
      const got = [];
      for (const row of rows) if (row.startsWith("data:") && row.length > 8) try { const d = JSON.parse(row.slice(5)); if (d.delta && d.delta.type === "audio" && d.delta.data) got.push(b64(d.delta.data)); } catch { /* "[DONE]" */ }
      if (got.length) return got;
      if (over) return null;
      const { value, done } = await from.read(); over = done; wire += done ? dec.decode() : dec.decode(value, { stream: true });
    }
  };
  let first = await next();
  if (!first) {                           // nothing in the stream: ask for it whole
    const whole = await ask(false); if (!whole.ok) throw new Error(`gemini ${whole.status}`);
    const sound = ((await whole.json()).steps || []).flatMap(x => x.content || []).filter(c => c.type === "audio" && c.data).at(-1);
    if (!sound) throw new Error("gemini silent");
    let raw = b64(sound.data); if (String.fromCharCode(...raw.slice(0, 4)) === "RIFF") raw = raw.slice(44);
    return new Response(raw).body;
  }
  return new ReadableStream({
    async pull(c) { try { const got = first || await next(); first = null; if (got) got.forEach(x => c.enqueue(x)); else c.close(); } catch (err) { c.error(err); } },
    cancel() { from.cancel().catch(() => {}); } });
}

export async function say(req, env, { fail }) {
  let q; try { q = await req.json(); } catch { return fail("bad_request", 400); }
  const text = typeof q.text === "string" ? q.text.trim().slice(0, 3000) : "", lang = q.lang === "he" ? "he" : "en";
  if (!text) return fail("bad_request", 400);
  let who = lang === "he" ? "Google" : "Charon", why = "";
  const audio = (body, type = "audio/mpeg") => new Response(body, { headers: { "content-type": type, "x-rav-voice": who, ...(why ? { "x-rav-why": why } : {}), "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  if (lang === "he" && env.GEMINI_API_KEY) {
    try { const sound = await gemini(env, text); who = "Rami"; return audio(sound, "audio/l16;rate=24000"); }
    catch (err) { console.warn("rami", String(err)); why = String(err.message || err).replace(/[^ -~]/g, "").slice(0, 160); }
  }
  if (lang === "he" && env.AZURE_SPEECH_KEY) { const sound = await avri(env, text); if (sound) { who = "Avri"; return audio(sound); } }
  if (env.GOOGLE_TTS_KEY) {
    const name = lang === "he" ? "he-IL-" + (GOOGLE.he.includes(q.voice) ? q.voice : GOOGLE.he[0]) : "en-US-Chirp3-HD-Charon", code = name.slice(0, 5);
    const res = await fetch((env.GOOGLE_URL || "https://texttospeech.googleapis.com") + "/v1/text:synthesize", {
      method: "POST", headers: { "x-goog-api-key": env.GOOGLE_TTS_KEY, "content-type": "application/json" },
      body: JSON.stringify({ input: { text }, voice: { languageCode: code, name }, audioConfig: { audioEncoding: "MP3" } }) }).catch(() => null);
    const out = res && res.ok ? await res.json().catch(() => null) : null;
    if (out && out.audioContent) return audio(Uint8Array.from(atob(out.audioContent), c => c.charCodeAt(0)));
    console.warn("google", res && res.status, res && !res.ok ? (await res.text()).slice(0, 300) : "");
  }
  if (lang === "en" && env.AI) {
    try { return audio(await env.AI.run("@cf/deepgram/aura-2-en", { text, speaker: AURA.includes(q.voice) ? q.voice : AURA[0], encoding: "mp3" })); }
    catch (err) { console.warn("aura", String(err)); }
  }
  return fail("voice", 502);
}
