// The Rav: a child explains a line of Gemara and Claude answers as a rebbi.
//
//   GET  /api/rav   -> { ready, closed }   can the Rav answer here, and which masechtot are closed to him
//   POST /api/rav   -> { verdict, say }    one answer
//   POST /api/rav/hear  a recording (wav) -> { text }     the child's words (Whisper, on Cloudflare)
//   POST /api/rav/say   { text, lang, voice } -> audio    the Rav's voice (voice.js)
//
// Everything else is the static site. The page sends only where it is on the daf and what the child
// said; the Gemara, the explanation and Rashi are read here from Sefaria, so this address can't be
// used to ask Claude about anything else. Nothing the child says is stored or logged.
//
// Secrets (npx wrangler secret put NAME --env draft): ANTHROPIC_API_KEY, RAV_CODE (the family/class code).
// Settings (wrangler.jsonc): RAV_MODEL, RAV_CLOSED.
import MASECHTOT from "../site/data/masechtot.json";
import { RULES, LEVELS } from "./rules.js";
import { hear, say, voices } from "./voice.js";
import { aloud } from "./nikud.js";

const SEFARIA = "https://www.sefaria.org/api/v3/texts/";
const MAX_LINES = 16;      // the longest piece the page makes is shorter than this
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const fail = (code, status) => json({ error: code }, status);

export default {
  async fetch(req, given) {
    const env = settings(given);
    const url = new URL(req.url);
    const what = { "/api/rav": "ask", "/api/rav/hear": "hear", "/api/rav/say": "say" }[url.pathname];
    if (!what) return url.pathname.startsWith("/api/") ? fail("not_found", 404) : env.ASSETS.fetch(req);
    const ready = !!(env.ANTHROPIC_API_KEY && env.RAV_CODE);
    if (req.method === "GET") return json({ ready, closed: closed(env), hear: !!env.AI, voices: voices(env) });
    if (req.method !== "POST") return fail("method", 405);
    if (!ready) return fail("not_ready", 503);
    if (req.headers.get("origin") !== url.origin) return fail("origin", 403);
    const ip = req.headers.get("cf-connecting-ip") || "local";
    if (env.RAV_LIMIT && !(await env.RAV_LIMIT.limit({ key: ip })).success) return fail("busy", 429);
    if (!(await same(typed(req.headers.get("x-rav-code")), env.RAV_CODE))) return fail("code", 401);
    if (what === "hear") return hear(req, env, url, { json, fail });
    if (what === "say") return say(req, env, { fail });

    let ask;
    try {
      const raw = await req.text();
      if (raw.length > 40000) return fail("too_long", 413);
      ask = check(JSON.parse(raw));
    } catch { return fail("bad_request", 400); }
    if (ask.hello) return json({ ok: true });      // the page checking a code that was just typed
    if (closed(env).includes(ask.masechet.en)) return fail("closed", 403);

    let lines;
    try { lines = await readLines(ask); } catch (err) { console.warn("sefaria", String(err)); return fail("text", 502); }
    const here = ask.final ? null : lines.find(l => l.n === ask.line);
    if (!lines.length || (!ask.final && !here)) return fail("bad_request", 400);
    // a part of a long line must really be a part of it
    if (ask.part && !letters(here.gemara).includes(letters(ask.part))) return fail("bad_request", 400);
    return answer(env, ask, lines, here);
  },
};

// the two secrets are typed by hand in Cloudflare: anthropic_api_key and Rav_Code are fine too
function settings(given) {
  const env = { ...given };
  for (const name of ["ANTHROPIC_API_KEY", "RAV_CODE", "GOOGLE_TTS_KEY", "ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"]) {
    const key = Object.keys(given).find(k => k.toUpperCase() === name);
    env[name] = key ? String(given[key]).trim() : "";
  }
  return env;
}
const closed = env => String(env.RAV_CLOSED || "").split(",").map(s => s.trim()).filter(Boolean);

const typed = v => { try { return decodeURIComponent(v || ""); } catch { return ""; } };
async function same(a, b) {       // compare hashes, so the time taken says nothing about the code
  const h = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s.trim().toLowerCase())));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

export function check(q) {
  if (q && q.hello === true) return { hello: true };
  const m = /^(.+) (\d{1,3})([ab])$/.exec(String(q.ref)), masechet = m && MASECHTOT.find(x => x.en === m[1]);
  if (!masechet) throw new Error("ref");
  const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Error("number"); return v; };
  const text = (v, max) => { if (typeof v !== "string") throw new Error("text"); return v.trim().slice(0, max); };
  const from = int(q.from, 1, 200), to = int(q.to, from, from + MAX_LINES - 1);
  const words = text(q.words, 2000);
  if (!words) throw new Error("words");
  return {
    masechet, page: `${m[2]}${m[3]}`, ref: q.ref, from, to, words, final: q.final === true,
    line: q.final === true ? null : int(q.line, from, to), part: q.part ? text(q.part, 1500) : "",
    lang: q.lang === "he" ? "he" : "en", level: int(q.level ?? 0, 0, LEVELS.length - 1),
    heard: q.heard && typeof q.heard === "object" ? { en: text(q.heard.en ?? "", 2000), he: text(q.heard.he ?? "", 2000) } : null,
    tries: int(q.tries ?? 1, 1, 99),
    talk: (Array.isArray(q.talk) ? q.talk : []).slice(-8).map(x => ({ who: x.who === "rav" ? "rav" : "kid", t: text(x.t, 1500) })),
  };
}

// ---------- the text ----------

const ENT = { nbsp: " ", thinsp: " ", ensp: " ", emsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const plain = html => String(html || "")
  .replace(/<sup[^>]*class="footnote-marker"[^>]*>.*?<\/sup>/g, "").replace(/<i class="footnote">.*?<\/i>/g, "")
  .replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (x, n) => ENT[n] ?? x)
  .replace(/\s+/g, " ").trim();
const letters = s => plain(s).replace(/[^א-ת]/g, "");
const list = x => (Array.isArray(x) ? x.flat(Infinity) : [x]).map(plain).filter(Boolean);

async function sefaria(path, optional) {
  const res = await fetch(SEFARIA + path, { cf: { cacheTtl: 604800, cacheEverything: true } });
  if (!res.ok) { if (optional) return null; throw new Error(res.status); }
  return res.json();
}
// From daf 29a of Bava Batra on, the commentary beside the Gemara is the Rashbam's
export const commentary = (masechet, page) => masechet === "Bava Batra" && parseInt(page) >= 29 ? "Rashbam" : "Rashi";

async function readLines({ masechet, page, from, to }) {
  const u = `${masechet.en.replace(/ /g, "_")}.${page}`, who = commentary(masechet.en, page);
  const [base, st, ra] = await Promise.all([
    sefaria(`${u === "Tamid.25b" ? "Tamid.25b.1-20" : u}?version=hebrew&version=english`),
    sefaria(`Steinsaltz_on_${u}`, true), sefaria(`${who}_on_${u}`, true)]);
  const of = (d, lang) => (d?.versions || []).find(v => v.language === lang)?.text || [];
  const he = of(base, "he"), en = of(base, "en"), sz = of(st, "he"), com = of(ra, "he");
  return he.slice(from - 1, to).map((h, k) => { const i = from - 1 + k;
    return { n: i + 1, gemara: plain(h), en: plain(en[i]), he: list(sz[i]).join(" "), who, com: com[i] ? list(com[i]).join(" ").slice(0, 2500) : "" }; })
    .filter(l => l.gemara && !/^הדרן/.test(l.gemara.replace(/[֑-ׇ]/g, "")));
}

// ---------- the answer ----------

export function prompt(ask, lines, here) {
  const full = l => `Line ${l.n}\nGemara: ${l.gemara}\nExplanation (English): ${l.en || "(none)"}\nExplanation (Hebrew, Steinsaltz): ${l.he || "(none)"}${l.com ? `\n${l.who}: ${l.com}` : ""}`;
  const before = here ? lines.filter(l => l.n < here.n).slice(-5) : [];
  const text = ask.final
    ? "THE WHOLE PIECE. The child is now saying all of it over. Judge the flow: what is said, what is asked, what is answered. Small details may be missing.\n\n" + lines.map(full).join("\n\n")
    : (before.length ? "EARLIER LINES, for context only\n" + before.map(l => `${l.n}. ${l.gemara}\n${l.en}`).join("\n") + "\n\n" : "")
      + "THE LINE THE CHILD IS EXPLAINING NOW\n" + full(here)
      + (ask.part ? `\n\nThe line is long, so the child was shown ONLY THIS PART of it. Judge this part alone, and don't ask about the rest:\n${ask.part}` : "");
  return `Level: ${LEVELS[ask.level]}
Answer in ${ask.lang === "he" ? "simple modern Hebrew, speaking in the plural (אתם) so it fits a boy or a girl. Write \"say\" without nikud, and \"aloud\" as exactly the same words with full, correct nikud, for a voice to read" : "simple English, keeping common Gemara words, written in English letters"}.
Daf: ${ask.ref}

${text}

THE TALK SO FAR ON THIS LINE
${ask.talk.map(x => (x.who === "kid" ? "Child: " : "You: ") + x.t).join("\n") || "(none)"}

ATTEMPT NUMBER ${ask.tries}. THE CHILD NOW SAYS
${ask.heard ? `(spoken aloud, perhaps with Hebrew, Aramaic and English in one sentence. The same recording was written down twice by a machine:)
Listening for English: ${JSON.stringify(ask.heard.en)}
Listening for Hebrew: ${JSON.stringify(ask.heard.he)}
Each version is good for the parts in its own language, and garbles, translates or skips the rest. First put together in "heard" what the child most likely said, each word in the language it was said in, Hebrew and Aramaic in Hebrew letters. Use the line only to recognize words that sound like it. Never add, complete or correct an idea: if the child left something out or said it wrong, "heard" must show that. Then judge "heard" alone.` : JSON.stringify(ask.words)}`;
}

const VERDICTS = ["got_it", "almost", "not_yet", "talk"];
async function answer(env, ask, lines, here) {
  const res = await fetch((env.ANTHROPIC_URL || "https://api.anthropic.com") + "/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "anthropic-version": "2026-10-21", "x-api-key": env.ANTHROPIC_API_KEY },
    body: JSON.stringify({
      model: env.RAV_MODEL || "claude-haiku-5-5", max_tokens: 2000, system: RULES,
      messages: [{ role: "user", content: prompt(ask, lines, here) }],
      output_config: { format: { type: "json_schema", schema: {
        type: "object", additionalProperties: false, required: [...(ask.heard ? ["heard"] : []), "verdict", "say", ...(ask.lang === "he" ? ["aloud"] : [])],
        properties: { ...(ask.heard ? { heard: { type: "string" } } : {}), verdict: { type: "string", enum: VERDICTS }, say: { type: "string" }, ...(ask.lang === "he" ? { aloud: { type: "string" } } : {}) } } } },
    }),
  }).catch(() => null);
  if (!res || !res.ok) { console.warn("claude", res && res.status); return fail(res && res.status === 429 ? "busy" : "rav", 502); }
  const out = await res.json();
  if (out.stop_reason !== "end_turn") return fail(out.stop_reason === "refusal" ? "refused" : "rav", 502);
  try {
    const a = JSON.parse(out.content.filter(c => c.type === "text").map(c => c.text).join(""));
    if (!VERDICTS.includes(a.verdict) || !String(a.say || "").trim()) throw 0;
    const text = String(a.say).trim().slice(0, 1500);
    return json({ verdict: a.verdict, heard: ask.heard ? String(a.heard || "").trim().slice(0, 2000) || undefined : undefined, say: text, aloud: ask.lang === "he" ? aloud(text, String(a.aloud || "").trim().slice(0, 3000), here, lines) : text });
  } catch { return fail("rav", 502); }
}
