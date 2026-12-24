// The Rav's ears and voice.
//
// Ears: Google's Chirp 3 when it is set up (google.js), else Whisper on Cloudflare. The recording is turned into words and not kept.
// Voice: Google Cloud (GOOGLE_TTS_KEY: an API key restricted to Cloud Text-to-Speech), one man on
// each page: Charon reads English, and an older Hebrew man reads Hebrew. No man offered so far read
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
export const voices = env => env.GOOGLE_TTS_KEY ? GOOGLE : { en: env.AI ? AURA : [], he: [] };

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

// slower, with a breath at the punctuation, the way a line is read to a child
const soft = text => `<speak>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/([,;])(?=\s)/g, '$1<break time="220ms"/>').replace(/([.:?!]|\s[–—-])(?=\s)/g, '$1<break time="420ms"/>')}</speak>`;
export async function say(req, env, { fail }) {
  let q; try { q = await req.json(); } catch { return fail("bad_request", 400); }
  const text = typeof q.text === "string" ? q.text.trim().slice(0, 3000) : "", lang = q.lang === "he" ? "he" : "en";
  if (!text) return fail("bad_request", 400);
  const audio = body => new Response(body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  if (env.GOOGLE_TTS_KEY) {
    const name = lang === "he" ? "he-IL-" + (GOOGLE.he.includes(q.voice) ? q.voice : GOOGLE.he[0]) : "en-US-Chirp3-HD-Charon", code = name.slice(0, 5);
    const res = await fetch((env.GOOGLE_URL || "https://texttospeech.googleapis.com") + "/v1/text:synthesize", {
      method: "POST", headers: { "x-goog-api-key": env.GOOGLE_TTS_KEY, "content-type": "application/json" },
      body: JSON.stringify({ input: q.soft === true && lang === "he" ? { ssml: soft(text) } : { text }, voice: { languageCode: code, name }, audioConfig: { audioEncoding: "MP3", ...(q.soft === true && lang === "he" ? { speakingRate: .9, pitch: -1.5 } : {}) } }) }).catch(() => null);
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
