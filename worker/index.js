// The Rav: a learner explains a line of Gemara and Claude answers as a rebbi.
//
//   GET  /api/rav   -> { ready, closed }   can the Rav answer here, and which masechtot are closed to him
//   POST /api/rav   -> one answer, as it is written: a JSON object a line,
//                      { heard }, { verdict }, { part, aloud } a sentence at a time, then { done, heard, verdict, say, aloud } or { error }
//   POST /api/rav   { ref, warm: true }    fetches an amud's text ahead, so that the first answer needn't wait for it
//   POST /api/rav/hear  a recording (wav) -> { text }     the learner's words (Whisper, on Cloudflare)
//   POST /api/rav/say   { text, lang, voice } -> audio    the Rav's voice (voice.js)
//
// Everything else is the static site. The page sends only where it is on the daf and what the learner
// said; the Gemara, the explanation and Rashi are read here from Sefaria, so this address can't be
// used to ask Claude about anything else. Nothing the learner says is stored or logged.
//
// Secrets (npx wrangler secret put NAME --env draft): ANTHROPIC_API_KEY, RAV_CODE (the code, given only to adults).
// Settings (wrangler.jsonc): RAV_MODEL, RAV_CLOSED.
import MASECHTOT from "../site/data/masechtot.json";
import { RULES, TEACH, LEVELS } from "./rules.js";
import { hear, say, voices, rami } from "./voice.js";
import { account, token } from "./google.js";
import { reader, hebrewLetters, englishOnly } from "./nikud.js";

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
    if (req.method === "GET") return json({ ready, closed: closed(env), hear: !!env.AI || !!account(env), ears: account(env) ? "google" : "whisper", voices: voices(env) });
    if (req.method !== "POST") return fail("method", 405);
    if (!ready) return fail("not_ready", 503);
    if (req.headers.get("origin") !== url.origin) return fail("origin", 403);
    const ip = req.headers.get("cf-connecting-ip") || "local";
    if (env.RAV_LIMIT && !(await env.RAV_LIMIT.limit({ key: ip })).success) return fail("busy", 429);
    if (!(await same(typed(req.headers.get("x-rav-code")), env.RAV_CODE))) return fail("code", 401);
    // for adults only (the page asks), which the terms of the voice (Gemini) require
    if (req.headers.get("x-rav-adult") !== "1") return fail("adult", 403);
    if (what === "hear") return hear(req, env, url, { json, fail }, () => lineWords(url.searchParams.get("ref"), Number(url.searchParams.get("line"))));
    if (what === "say") return say(req, env, { fail });

    let ask;
    try {
      const raw = await req.text();
      if (raw.length > 40000) return fail("too_long", 413);
      ask = check(JSON.parse(raw));
    } catch { return fail("bad_request", 400); }
    if (ask.hello) return json({ ok: true });      // the page checking a code that was just typed
    if (closed(env).includes(ask.masechet.en)) return fail("closed", 403);
    if (ask.warm) { await Promise.allSettled([texts(ask), account(env) && token(env), rami(env)]); return json({ ok: true }); }

    let lines;
    try { lines = await readLines(ask); } catch (err) { console.warn("sefaria", String(err)); return fail("text", 502); }
    const here = ask.final ? null : lines.find(l => l.n === ask.line);
    if (!lines.length || (!ask.final && !here)) return fail("bad_request", 400);
    // a part of a long line must really be a part of it
    if (ask.part && !letters(here.gemara).includes(letters(ask.part))) return fail("bad_request", 400);
    return answer(env, ask, lines, here, await amudText(ask));
  },
};

// the two secrets are typed by hand in Cloudflare: anthropic_api_key and Rav_Code are fine too
function settings(given) {
  const env = { ...given };
  for (const name of ["ANTHROPIC_API_KEY", "RAV_CODE", "GOOGLE_TTS_KEY", "GOOGLE_SPEECH_JSON", "AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION", "GEMINI_API_KEY", "GEMINI_VOICE"]) {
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
  if (q.warm === true) return { warm: true, masechet, page: `${m[2]}${m[3]}` };
  const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Error("number"); return v; };
  const text = (v, max) => { if (typeof v !== "string") throw new Error("text"); return v.trim().slice(0, max); };
  const from = int(q.from, 1, 200), to = int(q.to, from, from + MAX_LINES - 1);
  const teach = q.teach === true && q.final !== true, words = teach ? "" : text(q.words, 2000);
  if (!words && !teach) throw new Error("words");
  return {
    masechet, page: `${m[2]}${m[3]}`, ref: q.ref, from, to, words, teach, final: q.final === true,
    line: q.final === true ? null : int(q.line, from, to), part: q.part ? text(q.part, 1500) : "",
    lang: q.lang === "he" ? "he" : "en", level: int(q.level ?? 0, 0, LEVELS.length - 1),
    heard: q.heard && typeof q.heard === "object" ? { any: text(q.heard.any ?? "", 2000), en: text(q.heard.en ?? "", 2000), he: text(q.heard.he ?? "", 2000) } : null,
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

const shelf = new Map();       // the last amudim read here, besides Cloudflare's own cache
function texts({ masechet, page }) {
  const u = `${masechet.en.replace(/ /g, "_")}.${page}`, who = commentary(masechet.en, page);
  if (!shelf.has(u)) {
    const got = Promise.all([
      sefaria(`${u === "Tamid.25b" ? "Tamid.25b.1-20" : u}?version=hebrew&version=english`),
      sefaria(`Steinsaltz_on_${u}`, true), sefaria(`${who}_on_${u}`, true)]);
    got.catch(() => shelf.delete(u));
    shelf.set(u, got); if (shelf.size > 20) shelf.delete(shelf.keys().next().value);
  }
  return shelf.get(u);
}
// the words of a line and its neighbours, plain, for the ear
async function lineWords(ref, line) {
  const { masechet, page } = check({ ref, warm: true }), all = await amudText({ masechet, page });
  const said = (Number.isInteger(line) && line > 0 ? all.slice(line - 1, line) : all.slice(0, 12)).join(" ").replace(/[\u0591-\u05bd\u05bf-\u05c7]/g, "").replace(/\u05be/g, " ");
  return [...new Set(said.match(/[א-ת]{2,}(?:[״"][א-ת])?/g) || [])].slice(0, 150);
}
// all the Gemara of the amud, for its nikud
async function amudText(ask) { const [base] = await texts(ask); return ((base.versions || []).find(v => v.language === "he")?.text || []).map(plain); }
async function readLines({ masechet, page, from, to }) {
  const who = commentary(masechet.en, page), [base, st, ra] = await texts({ masechet, page });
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
    ? "THE WHOLE PIECE. The learner is now saying all of it over. Judge the flow: what is said, what is asked, what is answered. Small details may be missing.\n\n" + lines.map(full).join("\n\n")
    : (before.length ? "EARLIER LINES, for context only\n" + before.map(l => `${l.n}. ${l.gemara}\n${l.en}`).join("\n") + "\n\n" : "")
      + "THE LINE THE LEARNER IS EXPLAINING NOW\n" + full(here)
      + (ask.part ? `\n\nThe line is long, so the learner was shown ONLY THIS PART of it. Judge this part alone, and don't ask about the rest:\n${ask.part}` : "");
  const language = ask.lang === "he" ? "simple modern Hebrew, speaking in the plural (אתם) so it fits a man or a woman. Write the way a warm Israeli teacher really talks: short, natural, correct sentences, no nikud and no English words. Quote the Gemara's words exactly as they are spelled in the line. The learner may speak Hebrew, English or both, and each is just as good: judge only the meaning, never ask for Hebrew instead, and always answer in Hebrew, even when the learner spoke only English" : `simple English, the way a warm rebbi talks to English-speaking adults. A voice reads this aloud, and it reads ONLY the English; the learner sees the Hebrew on the screen. So say everything in English, and put the Gemara's own words in round brackets right after the English that means the same: "These finds (אלו מציאות) belong to the one who found them (שלו)." With the brackets taken out, every sentence must still be complete and make sense, and a question must still be clear. Never put a Hebrew or Aramaic word outside brackets, and never write one in English letters: say "a sign (סימן)", not "a siman". Copy the words in brackets exactly as they are spelled in the line, and use brackets for nothing else. Only names, and the words Gemara, Mishnah, Rashi and Rav, are written in English letters`;
  if (ask.teach) return `Level: ${LEVELS[ask.level]}
Speak in ${language}.
Daf: ${ask.ref}

${text.replace("THE LINE THE LEARNER IS EXPLAINING NOW", "THE LINE TO TEACH NOW").replace("so the learner was shown ONLY THIS PART of it. Judge this part alone, and don't ask about the rest:", "so teach ONLY THIS PART of it now:")}`;
  return `Level: ${LEVELS[ask.level]}
Answer in ${language}.
Daf: ${ask.ref}

${text}

THE TALK SO FAR ON THIS LINE
${ask.talk.map(x => (x.who === "kid" ? "Learner: " : "You: ") + x.t).join("\n") || "(none)"}

ATTEMPT NUMBER ${ask.tries}. THE LEARNER NOW SAYS
${ask.heard ? `(spoken aloud, perhaps with Hebrew, Aramaic and English in one sentence, and written down by a machine:)
${ask.heard.any ? JSON.stringify(ask.heard.any) + (ask.heard.he ? "\nThe same recording, listening for Hebrew alone: " + JSON.stringify(ask.heard.he) + "\n(Where the learner spoke English, the version for Hebrew alone is noise: go by the first one there.)" : "") + "\nIt may have garbled or misspelled words, or put a word in the wrong language or letters." : `Listening for English: ${JSON.stringify(ask.heard.en)}
Listening for Hebrew: ${JSON.stringify(ask.heard.he)}
Each version is good for the parts in its own language, and garbles, translates or skips the rest.`} First write in "heard" what the learner most likely said, each word in the language it was said in: English words in English, and every Hebrew or Aramaic word in Hebrew letters, even where the machine wrote it in English letters or as an English word that sounds like it ("metziah" is מציאה, "siman" or "seaman" is סימן, "hefker" is הפקר). Don't translate. Use the line only to recognize words that sound like it. Never add, complete or correct an idea: if the learner left something out or said it wrong, "heard" must show that. Then judge "heard" alone.` : JSON.stringify(ask.words)}`;
}

const VERDICTS = ["got_it", "almost", "not_yet", "talk"];
// The value of one text field in JSON that is still being written: [text so far, is it finished]
export function field(buf, name) {
  const at = new RegExp(`"${name}"\\s*:\\s*"`).exec(buf);
  if (!at) return ["", false];
  let i = at.index + at[0].length; const from = i;
  while (i < buf.length && buf[i] !== '"') i += buf[i] === "\\" ? 2 : 1;
  const done = i < buf.length;
  let raw = buf.slice(from, Math.min(i, buf.length)); if (!done) raw = raw.replace(/\\(u[0-9a-f]{0,3})?$/i, "");      // half an escape
  try { return [JSON.parse(`"${raw}"`), done]; } catch { return ["", false]; }
}
// the whole sentences at the start of a text: [[sentence...], what is left]
export function sentences(text, end) {
  const out = []; let rest = text, m;
  while ((m = /^\s*[^.!?]*[.!?]+["״”')]*(?=\s)/.exec(rest))) { out.push(m[0].trim()); rest = rest.slice(m[0].length); }
  if (end && rest.trim()) { out.push(rest.trim()); rest = ""; }
  return [out, rest];
}

async function answer(env, ask, lines, here, amud) {
  const res = await fetch((env.ANTHROPIC_URL || "https://api.anthropic.com") + "/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "anthropic-version": "2026-10-21", "x-api-key": env.ANTHROPIC_API_KEY },
    body: JSON.stringify({
      model: env.RAV_MODEL || "claude-haiku-5-5", max_tokens: 3000, stream: true, system: ask.teach ? TEACH : RULES,
      messages: [{ role: "user", content: prompt(ask, lines, here) }],
      // no thinking first, a learner is waiting; "check" is where he weighs the answer, in a few words
      ...(/haiku/.test(env.RAV_MODEL || "haiku") ? { thinking: { type: "disabled" } } : {}),
      output_config: { effort: "low", format: { type: "json_schema", schema: {
        type: "object", additionalProperties: false, required: ask.teach ? ["say"] : [...(ask.heard ? ["heard"] : []), "check", "verdict", "say"],
        properties: ask.teach ? { say: { type: "string" } } : { ...(ask.heard ? { heard: { type: "string" } } : {}), check: { type: "string" }, verdict: { type: "string", enum: VERDICTS }, say: { type: "string" } } } } },
    }),
  }).catch(() => null);
  if (!res || !res.ok) { console.warn("claude", res && res.status); return fail(res && res.status === 429 ? "busy" : "rav", 502); }
  const { readable, writable } = new TransformStream(), out = writable.getWriter(), enc = new TextEncoder();
  const send = o => out.write(enc.encode(JSON.stringify(o) + "\n"));
  // not awaited: the answer goes out while it is being written
  relay(res.body, ask, reader(here, lines, amud), send, ask.teach ? ask.part || here.gemara : "").catch(err => { console.warn("claude", String(err)); return send({ error: "rav" }); }).catch(() => {}).finally(() => out.close().catch(() => {}));
  return new Response(readable, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-content-type-options": "nosniff" } });
}

async function relay(body, ask, nikud, send, line) {
  if (line && ask.lang === "he") await send({ read: nikud(line) });       // teaching: the line itself is read first
  let buf = "", wire = "", stop = "", said = 0, told = {};
  // in English the learner sees the Gemara's words, with their nikud, and hears only the English
  const out = (text, name) => { const t = hebrewLetters(text); return ask.lang === "en" ? { [name]: nikud(t), aloud: englishOnly(t) } : { [name]: t, aloud: nikud(t) }; };
  const step = async end => {
    for (const name of ask.teach ? [] : ask.heard ? ["heard", "verdict"] : ["verdict"]) {
      const [v, done] = field(buf, name);
      if (done && !told[name]) { told[name] = v; await send({ [name]: name === "heard" ? v.slice(0, 2000) : v }); }
    }
    const [say, done] = field(buf, "say"), [whole] = sentences(say, done || end);
    for (; said < whole.length; said++) await send(out(whole[said], "part"));
  };
  const dec = new TextDecoder(), from = body.getReader();
  for (;;) {
    const { value, done } = await from.read();
    if (done) break;
    wire += dec.decode(value, { stream: true });
    const events = wire.split("\n"); wire = events.pop();
    let more = false;
    for (const e of events) {
      if (!e.startsWith("data:")) continue;
      const d = JSON.parse(e.slice(5));
      if (d.type === "error") throw new Error(d.error && d.error.type);
      if (d.type === "message_delta" && d.delta) stop = d.delta.stop_reason || stop;
      if (d.type === "content_block_delta" && d.delta && d.delta.type === "text_delta") { buf += d.delta.text; more = true; }
    }
    if (more) await step(false);
  }
  if (stop !== "end_turn") return send({ error: stop === "refusal" ? "refused" : "rav" });
  const a = JSON.parse(buf), say = hebrewLetters(String(a.say || "").trim().slice(0, 3000));
  if (!ask.teach && !VERDICTS.includes(a.verdict) || !say) return send({ error: "rav" });
  await step(true);
  await send({ done: true, verdict: a.verdict, heard: ask.heard ? String(a.heard || "").trim().slice(0, 2000) || undefined : undefined, ...out(say, "say") });
}
