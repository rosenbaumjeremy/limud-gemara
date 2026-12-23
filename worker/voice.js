// The Rav's ears and voice.
//
// Ears: Whisper on Cloudflare. The recording is turned into words and not kept. It never goes to
// ElevenLabs, whose rules forbid children's voices; only the Rav's own words are sent there.
// Voice, the first of these that is set up: Google Cloud (GOOGLE_TTS_KEY: an API key restricted to
// Cloud Text-to-Speech), the same men in both languages; Aura on Cloudflare (English only). Before both, ElevenLabs in both languages when its two secrets
// are set: ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (a voice that was designed, or a real
// person's only with his permission).
const AURA = ["pluto", "zeus", "saturn", "atlas"];       // men's voices, to choose from
const GOOGLE = ["Charon", "Algieba", "Orus", "Iapetus"];      // en-US-Chirp3-HD-Charon, he-IL-Chirp3-HD-Charon...
const WORDS = {              // spelling hints only: never the line's meaning, which Whisper could hand back in a silence
  en: "A child explains the Gemara: Mishnah, Gemara, Rashi, Tosafot, Rabbi Meir, Rabbi Yehuda, Rav Pappa, Abaye, Rava, Rabbi Yirmiyah, hefker, siman, ye'ush, metziah, chayav, patur, mutar, assur, kav, amot, korban, temurah, kedusha, baraita, machloket, pasuk, halacha, reshut harabim.",
  he: "ילד מסביר גמרא: משנה, גמרא, רש״י, תוספות, רבי מאיר, רבי יהודה, רב פפא, אביי, רבא, רבי ירמיה, הפקר, סימן, ייאוש, מציאה, חייב, פטור, מותר, אסור, קב, אמות, קרבן, תמורה, ברייתא, מחלוקת, פסוק, הלכה, רשות הרבים.",
};
const eleven = env => env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID;
export const voices = env => eleven(env) ? { en: ["rav"], he: ["rav"] } : env.GOOGLE_TTS_KEY ? { en: GOOGLE, he: GOOGLE } : { en: env.AI ? AURA : [], he: [] };

const MAX_AUDIO = 3_000_000;      // about 90 seconds of 16 kHz wav
export async function hear(req, env, url, { json, fail }) {
  if (!env.AI) return fail("not_ready", 503);
  if (Number(req.headers.get("content-length")) > MAX_AUDIO) return fail("too_long", 413);
  const audio = new Uint8Array(await req.arrayBuffer());
  if (audio.length > MAX_AUDIO) return fail("too_long", 413);
  if (audio.length < 2000 || String.fromCharCode(...audio.slice(0, 4)) !== "RIFF") return fail("bad_request", 400);
  let bin = ""; for (let i = 0; i < audio.length; i += 0x8000) bin += String.fromCharCode(...audio.subarray(i, i + 0x8000));
  const lang = url.searchParams.get("lang") === "he" ? "he" : "en";
  try {
    // The child may speak Hebrew on the English page, or mix the two: Whisper finds the language
    // itself. When it takes the words for some third language, it is asked again in the page's own.
    const both = `${WORDS.en} ${WORDS.he}`, listen = extra => env.AI.run("@cf/openai/whisper-large-v3-turbo", {
      audio: btoa(bin), vad_filter: true, condition_on_previous_text: false, initial_prompt: both, ...extra });
    let out = await listen({});
    const found = out && out.transcription_info && out.transcription_info.language, text = o => String(o && o.text || "").trim();
    if ((found && !/^(en|he|iw|english|hebrew)$/i.test(found)) || /[^\u0000-\u024f\u0590-\u05ff\u2000-\u206f]/.test(text(out))) out = await listen({ language: lang, initial_prompt: WORDS[lang] });
    return json({ text: both.includes(text(out)) ? "" : text(out).slice(0, 2000) });       // it can echo the hints when it heard nothing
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
    const code = lang === "he" ? "he-IL" : "en-US", who = GOOGLE.includes(q.voice) ? q.voice : GOOGLE[0];
    const res = await fetch((env.GOOGLE_URL || "https://texttospeech.googleapis.com") + "/v1/text:synthesize", {
      method: "POST", headers: { "x-goog-api-key": env.GOOGLE_TTS_KEY, "content-type": "application/json" },
      body: JSON.stringify({ input: { text }, voice: { languageCode: code, name: `${code}-Chirp3-HD-${who}` }, audioConfig: { audioEncoding: "MP3" } }) }).catch(() => null);
    const out = res && res.ok ? await res.json().catch(() => null) : null;
    if (out && out.audioContent) return audio(Uint8Array.from(atob(out.audioContent), c => c.charCodeAt(0)));
    console.warn("google", res && res.status);
  }
  if (lang === "en" && env.AI) {
    try { return audio(await env.AI.run("@cf/deepgram/aura-2-en", { text, speaker: AURA.includes(q.voice) ? q.voice : AURA[0], encoding: "mp3" })); }
    catch (err) { console.warn("aura", String(err)); }
  }
  return fail("voice", 502);
}
