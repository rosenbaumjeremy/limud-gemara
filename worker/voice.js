// The Rav's ears and voice.
//
// Ears: Google's Chirp 3 when it is set up (google.js), else Whisper on Cloudflare. The recording is turned into words and not kept. It never goes to
// ElevenLabs, whose rules forbid children's voices; only the Rav's own words are sent there.
// Voice, the first of these that is set up: Google Cloud (GOOGLE_TTS_KEY: an API key restricted to
// Cloud Text-to-Speech), the same men in both languages; Aura on Cloudflare (English only). Before both, ElevenLabs in both languages when its two secrets
// are set: ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (a voice that was designed, or a real
// person's only with his permission).
import { account, listen as google } from "./google.js";
const AURA = ["pluto", "zeus", "saturn", "atlas"];       // men's voices, to choose from
// Google's newer Hebrew voices (Chirp 3 HD) misread nikud, and exact sounds in the English one were worse; the older
// Hebrew men, Wavenet D and B, read it as it is pointed. So [English, Hebrew]: Charon with one of them, or
// one of them for both languages, which is one man throughout, with an Israeli accent in English.
const GOOGLE = [["Charon", "Wavenet-D"], ["Charon", "Wavenet-B"], ["Wavenet-D", "Wavenet-D"], ["Wavenet-B", "Wavenet-B"]];
const WORDS = {              // spelling hints only: never the line's meaning, which Whisper could hand back in a silence
  en: "The Mishnah says, the Gemara asks, and Rashi explains: hefker, siman, ye'ush, metziah, chayav, patur, mutar, assur.",
  he: "המשנה אומרת, הגמרא שואלת ורש״י מסביר: הפקר, סימן, ייאוש, מציאה, חייב, פטור, מותר, אסור.",
};
const eleven = env => env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID;
export const voices = env => eleven(env) ? { en: ["rav"], he: ["rav"] } : env.GOOGLE_TTS_KEY ? { en: GOOGLE.map(v => v[0]), he: GOOGLE.map(v => v[1]) } : { en: env.AI ? AURA : [], he: [] };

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
    if (any || he) return json({ text: page ? he || any : any || he, heard: any && he ? { any, he } : { any: any || he }, how: how.join(", ") });
    if (!env.AI) return json({ text: "", how: how.join(", ") });
  }
  let bin = ""; for (let i = 0; i < audio.length; i += 0x8000) bin += String.fromCharCode(...audio.subarray(i, i + 0x8000));
  const lang = url.searchParams.get("lang") === "he" ? "he" : "en";
  try {
    // Children mix Hebrew and English in one sentence, and Whisper settles on one language. So it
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

export async function say(req, env, { fail }) {
  let q; try { q = await req.json(); } catch { return fail("bad_request", 400); }
  const text = typeof q.text === "string" ? q.text.trim().slice(0, 3000) : "", lang = q.lang === "he" ? "he" : "en";
  if (!text) return fail("bad_request", 400);
  const audio = body => new Response(body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  if (eleven(env)) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(env.ELEVENLABS_VOICE_ID)}?output_format=mp3_44100_64`, {
      method: "POST", headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL || "eleven_v4_turbo", language_code: lang }) }).catch(() => null);
    if (res && res.ok) return audio(res.body);
    console.warn("elevenlabs", res && res.status);
  }
  if (env.GOOGLE_TTS_KEY) {
    const old = /^Wavenet-[BD]$/.test(q.voice) ? q.voice : lang === "he" ? "Wavenet-D" : "";
    const code = old ? "he-IL" : "en-US", name = old ? `he-IL-${old}` : "en-US-Chirp3-HD-Charon";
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
