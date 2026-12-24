"use strict";
// "Say it to the Rav" (#rav/<amud>): the daf on one side, the Rav on the other. A line is pulled
// out of the daf, the learner explains it aloud or by typing, and the Rav answers (worker/index.js).
// Loaded before app.js; it uses app.js's helpers only once the page is running.
// Kept on this device: the level, the family code and which lines were explained.
// What the learner says is not kept anywhere.

const RAV_NAME = { en: "Rav Pashut", he: "הרב פשוט" };   // who he is: worker/rules.js
const RT = {
  en: {
    open: "עשה לך רב", back: r => `Back to ${r}`, levels: ["First year of Gemara", "A few years in", "Strong learner"], level: "Level",
   
    first: "Read this line out loud. Then tell me, in your own words, what it says.", next1: "Here's the next line. What does it say, in your own words?", part: "This line is long, so let's take it in parts. What does this part say?",
    final: "You explained every line. Now, without looking, tell me the whole piece from start to finish.", think: "Hmm, let me think about what you said…",
    hi: "Shalom!", say1: "Read it, then say what it means.", teach: "Rav, teach me", map: "Structure", full: "Full screen with the structure", small: "Leave full screen", daf: "The daf", part: (n, k, a, b) => `${n}. ${k} · ${a === b ? "line " + a : `lines ${a}–${b}`}`, mishnah: "Mishnah", gemara: "Gemara", teachPart: "Teach me this part", teachQ: "Which lines should I teach?", teachA: "From line", teachB: "to line", teachGo: "Start", stop: "Pause", goOn: "Keep teaching", ask: "Ask a question", over: "Stop the lesson", turn: "Now it's your turn. Tell me, line by line, what we learned.", lineN: n => `Line ${n}`, set: "Settings", typeIt: "Type", expS: "Explanation", hintS: "Hint", again2: "Say it again", aiS: "AI, not a real rabbi. It can make mistakes.", v: { got_it: "Yes!", almost: "Almost there", not_yet: "Let's look again", talk: "" },
    exp: "Show the explanation", hideExp: "Hide the explanation", noCom: w => `There is no ${w} on this line.`, com: { Rashi: "Rashi", Rashbam: "Rashbam" },
    ph: "Or type here: this line says that…", phf: "The whole piece is about…", voice: "The Rav's voice", voiceN: n => `Voice ${n}`, sample: "Hello! I'm Rav Pashut. Come, let's learn together, and see what the Gemara says.", mic: "Talk to the Rav", micDone: "I'm done talking", hearing: "I'm listening, in Hebrew and English. Tell me, then press \"I'm done talking\".", asking: "Allow the microphone if the browser asks…", send: "Send", stuck: "Give me a hint", stuckSay: "I'm stuck. Can you help me start?",
    prev: "Previous", skip: "Next", next: "Next line", nextPart: "Next part", toFinal: "Say the whole piece", said: "You said: ", ears: "What the microphone caught", times: (h, t, v) => `Seconds: hearing ${h}, first sentence ${t}, voice ${v}`, again: "Hear it again", von: "Read answers aloud", voff: "Stop reading aloud",
    partOf: (a, b) => `Part ${a} of ${b}`, whole: "The whole piece", count: (a, b) => `${a} of ${b} lines explained`, hideDaf: "Hide the daf", showDaf: "Show the daf",
    ai: "The Rav is a computer (AI), not a real rabbi, and it can make mistakes. Ask your rav about anything important. Don't tell it private things.",
    codeT: "For adults only (18 and over)", codeP: "Type your code. This device will remember it.", codeL: "Code", adult: "I am 18 or older. I won't let anyone under 18 use this.", codeB: "Start", codeBad: "That code isn't right.",
    codeN: "What you say is sent to Claude (AI) for an answer and isn't saved by this site. If they use the microphone, the recording goes to Google or Cloudflare to be turned into words, and this site doesn't keep it.",
    closed: "The Rav doesn't teach this masechet here. Learn it with your rav.", off: "The Rav can't answer right now. You can still use Rashi and the explanation to check yourself.",
    e: { busy: "The Rav needs a short break. Try again in a minute.", offline: "There's no internet, so the Rav can't hear you.", refused: "The Rav can't answer that. Try telling him what the line says.", mic: "The microphone didn't work in this browser. Try Chrome, or type instead.",
      denied: "The microphone is blocked. Click the icon beside the web address, allow the microphone, and reload the page.", nomic: "No microphone was found. Check that one is connected and turned on.",
      quiet: "I didn't hear anything. Check that the right microphone is on, then try again.", nowords: "I heard you, but couldn't make out the words. Please say it once more.", net: "This browser can't turn speech into text here. Open the page in Chrome, or type instead.", x: "The Rav didn't catch that. Your words are still here, so try again." },
  },
  he: {
    open: "עשה לך רב", back: r => `חזרה ל${r}`, levels: ["שנה ראשונה בגמרא", "כבר כמה שנים", "לומדים חזקים"], level: "רמה",
   
    first: "קראו את השורה בקול, ואז ספרו לי במילים שלכם מה כתוב בה.", next1: "הנה השורה הבאה. מה כתוב בה, במילים שלכם?", part: "השורה הזאת ארוכה, אז נלמד אותה בחלקים. מה כתוב בחלק הזה?",
    final: "הסברתם את כל השורות. עכשיו, בלי להסתכל, ספרו לי את כל הקטע מההתחלה עד הסוף.", think: "הממ, אני חושב על מה שאמרתם…",
    hi: "שלום!", say1: "קראו, ואז אמרו מה זה אומר.", teach: "הרב, תלמד אותי", map: "מבנה הסוגיא", full: "מסך מלא עם מבנה הסוגיא", small: "לצאת ממסך מלא", daf: "הדף", part: (n, k, a, b) => `${n}. ${k} · ${a === b ? "שורה " + a : `שורות ${a}–${b}`}`, mishnah: "משנה", gemara: "גמרא", teachPart: "הרב, תלמד אותי את הקטע", teachQ: "אילו שורות ללמד?", teachA: "משורה", teachB: "עד שורה", teachGo: "להתחיל", stop: "לעצור רגע", goOn: "להמשיך ללמד", ask: "לשאול שאלה", over: "לסיים את השיעור", turn: "עכשיו תורכם. ספרו לי, שורה אחרי שורה, מה למדנו.", lineN: n => `שורה ${n}`, set: "הגדרות", typeIt: "להקליד", expS: "ביאור", hintS: "רמז", again2: "להגיד שוב", aiS: "בינה מלאכותית, לא רב אמיתי. יכולה לטעות.", v: { got_it: "נכון!", almost: "כמעט", not_yet: "בואו נסתכל שוב", talk: "" },
    exp: "להראות את הביאור", hideExp: "להסתיר את הביאור", noCom: w => `אין ${w} על השורה הזאת.`, com: { Rashi: "רש״י", Rashbam: "רשב״ם" },
    ph: "או להקליד כאן: בשורה הזאת כתוב ש…", phf: "הקטע עוסק ב…", voice: "הקול של הרב", voiceN: n => `קול ${n}`, sample: "שָׁלוֹם! אֲנִי הָרַב פָּשׁוּט. בּוֹאוּ נִרְאֶה מָה כָּתוּב בַּגְּמָרָא.", mic: "לדבר עם הרב", micDone: "סיימתי לדבר", hearing: "אני מקשיב, בעברית ובאנגלית. ספרו לי, ואז לחצו על \"סיימתי לדבר\".", asking: "אשרו את המיקרופון אם הדפדפן שואל…", send: "לשלוח", stuck: "אפשר רמז?", stuckSay: "נתקעתי. אפשר עזרה להתחיל?",
    prev: "הקודמת", skip: "הבאה", next: "לשורה הבאה", nextPart: "לחלק הבא", toFinal: "לספר את כל הקטע", said: "אמרתם: ", ears: "מה שהמיקרופון קלט", times: (h, t, v) => `שניות: שמיעה ${h}, משפט ראשון ${t}, קול ${v}`, again: "לשמוע שוב", von: "להקריא את התשובות", voff: "להפסיק להקריא",
    partOf: (a, b) => `חלק ${a} מתוך ${b}`, whole: "כל הקטע", count: (a, b) => `הוסברו ${a} מתוך ${b} שורות`, hideDaf: "להסתיר את הדף", showDaf: "להראות את הדף",
    ai: "הרב הוא מחשב (בינה מלאכותית) ולא רב אמיתי, והוא יכול לטעות. בדבר חשוב שואלים רב. לא מספרים לו דברים פרטיים.",
    codeT: "למבוגרים בלבד (גיל 18 ומעלה)", codeP: "הקלידו את הקוד שקיבלתם. המכשיר הזה יזכור אותו.", codeL: "קוד", adult: "אני בגיל 18 ומעלה, ולא אתן למי שצעיר מגיל 18 להשתמש בזה.", codeB: "להתחיל", codeBad: "הקוד לא נכון.",
    codeN: "מה שאתם אומרים נשלח ל-Claude (בינה מלאכותית) כדי לענות, ולא נשמר באתר. כשמשתמשים במיקרופון, ההקלטה נשלחת ל-Google או ל-Cloudflare כדי להפוך למילים, והאתר לא שומר אותה.",
    closed: "הרב לא מלמד כאן את המסכת הזאת. לומדים אותה עם רב.", off: "הרב לא יכול לענות עכשיו. אפשר להיעזר ברש״י ובביאור כדי לבדוק את עצמכם.",
    e: { busy: "הרב צריך הפסקה קצרה. נסו שוב בעוד דקה.", offline: "אין אינטרנט, ולכן הרב לא שומע אתכם.", refused: "הרב לא יכול לענות על זה. נסו לספר לו מה כתוב בשורה.", mic: "המיקרופון לא עבד בדפדפן הזה. נסו ב-Chrome, או הקלידו.",
      denied: "המיקרופון חסום. לחצו על הסמל ליד כתובת האתר, אשרו את המיקרופון וטענו את הדף מחדש.", nomic: "לא נמצא מיקרופון. בדקו שהוא מחובר ופועל.",
      quiet: "לא שמעתי כלום. בדקו שהמיקרופון הנכון פועל ונסו שוב.", nowords: "שמעתי אתכם, אבל לא הבנתי את המילים. אמרו שוב, בבקשה.", net: "הדפדפן הזה לא יכול להפוך דיבור לטקסט. פתחו את הדף ב-Chrome, או הקלידו.", x: "הרב לא קלט. המילים שלכם עדיין כאן, אפשר לנסות שוב." },
  },
};
// The Rav is in Hebrew only for now, whichever language the site is in. The English is all still
// here: put S.lang back in place of "he" and it follows the site again.
const RAV_LANG = "he";
const rt = () => RT[RAV_LANG];

const RAV_ART = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 226" class="rv-rav" aria-hidden="true">
<path d="M8 226c2-46 34-62 66-66h72c34 4 64 20 66 66z" fill="#22202b"/><path d="M146 160c34 4 64 20 66 66h-44z" fill="#15131c"/><path d="M84 158h52l-26 62z" fill="#f4f4f8"/>
<g class="head"><ellipse cx="62" cy="108" rx="9" ry="13" fill="#e9b08c"/><ellipse cx="158" cy="108" rx="9" ry="13" fill="#d99a75"/>
<path d="M64 74h92v44c0 34-22 50-46 50s-46-16-46-50z" fill="#f3c19e"/><path d="M134 74h22v44c0 26-14 42-32 48 8-20 12-60 10-92z" fill="#e2a581"/>
<path d="M62 104c2 16 14 20 26 16 8-3 14-3 22 0 8-3 14-3 22 0 12 4 24 0 26-16 8 48-12 98-48 100-36-2-56-52-48-100z" fill="#e8e8ee"/><path d="M158 104c8 48-12 98-48 100 26-14 36-46 34-81 8-2 13-8 14-19z" fill="#cfcfda"/>
<path d="M92 152c0 16 4 28 10 38M128 150c0 16-4 28-9 38M110 156v36" stroke="#c0c0cd" stroke-width="3" fill="none" stroke-linecap="round"/>
<path class="m" d="M97 130q13 9 26 0" stroke="#9b3f37" stroke-width="5" fill="none" stroke-linecap="round"/><path class="happy mo" d="M94 127h32c-1 18-31 18-32 0z" fill="#8d2f2f"/><ellipse class="o" cx="110" cy="133" rx="11" ry="8" fill="#8d2f2f"/>
<path d="M110 96c-4 8-7 13-7 16 0 6 14 6 14 0 0-3-3-8-7-16z" fill="#dc9670"/>
<g class="eye"><circle cx="88" cy="97" r="8" fill="#fff"/><circle cx="132" cy="97" r="8" fill="#fff"/><g class="pup"><circle cx="89" cy="98" r="4.5" fill="#2b2530"/><circle cx="131" cy="98" r="4.5" fill="#2b2530"/></g></g>
<path class="happy" d="M80 99q8-10 16 0M124 99q8-10 16 0" stroke="#2b2530" stroke-width="4" fill="none" stroke-linecap="round"/>
<g fill="none" stroke="#4b4452" stroke-width="3"><circle cx="88" cy="97" r="14"/><circle cx="132" cy="97" r="14"/><path d="M102 95q8-5 16 0M74 94l-11-3M146 94l11-3"/></g>
<g class="brow" stroke="#dcdce4" stroke-width="6" stroke-linecap="round" fill="none"><path d="M78 79q9-6 19-1M123 78q10-5 19 1"/></g>
<path d="M66 68c-2-40 6-54 24-52 10 1 12 5 20 5s10-4 20-5c18-2 26 12 24 52z" fill="#24222c"/><path d="M130 16c18-2 26 12 24 52h-20c4-18 3-38-4-52z" fill="#15131c"/><path d="M65 56h90v13H65z" fill="#0d0b12"/><ellipse cx="110" cy="70" rx="74" ry="9" fill="#1b1922"/></g></svg>`;
const SOUND_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>`;
const FULL_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`, SMALL_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>`;
const DAF_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M10 4v16"/></svg>`;
const GEAR_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.4"/><circle cx="8" cy="17" r="2.4"/></svg>`;
const MIC_ART = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="24" viewBox="0 0 18 24" fill="currentColor" aria-hidden="true"><rect x="5" width="8" height="14" rx="4"/><path d="M1 10v1a8 8 0 0 0 16 0v-1h-2v1a6 6 0 0 1-12 0v-1zM8 19h2v5H8z"/></svg>`;
const art = src => document.importNode(new DOMParser().parseFromString(src, "image/svg+xml").documentElement, true);

// ---------- can the Rav answer on this site? ----------

let ravInfo = null;
// The live site has no server, so the address gives no JSON there and the button stays away.
const ravStatus = () => ravInfo ||= fetch("api/rav").then(r => r.ok ? r.json() : null).then(d => d && d.ready ? d : null).catch(() => null)
  .then(d => { if (!d) setTimeout(() => { ravInfo = null; }, 5000); return d; });
function ravButton(ref) {
  const a = el("a", { class: "btn rv-open", href: "#rav/" + toRoute(ref), hidden: true });
  a.textContent = rt().open;
  ravStatus().then(d => { a.hidden = !d || d.closed.includes(parseRef(ref).m); });
  return a;
}

// ---------- the pieces of an amud ----------

// A piece starts where the edition marks a new subject (§), at a mishnah, at its Gemara and after
// a hadran. A long one is cut before a question or a statement; a lone line joins its neighbour.
function ravPieces(amud) {
  const out = []; let cur = null, was = "";
  for (const seg of amud.segs) {
    if (seg.hadran) { cur = null; continue; }
    const en = plain(seg.en), head = /^(MISHNA|GEMARA)/.exec(en);
    const fresh = !cur || seg.opening || head || en.startsWith("§")
      || cur.length >= 10 || (cur.length >= 7 && (seg.kind === "question" || seg.kind === "statement") && was !== "question");
    if (fresh) out.push(cur = []);
    cur.push(seg); was = seg.kind;
  }
  for (let i = out.length - 1; i > 0; i--)
    if (out[i].length === 1 && out[i - 1].length < 10 && out[i][0].i === out[i - 1].at(-1).i + 1 && !/^(MISHNA|GEMARA)/.test(plain(out[i][0].en))) out[i - 1].push(...out.splice(i, 1)[0]);
  return out;
}
// A line of over 45 words is taken in parts, cut at its own punctuation.
function ravParts(txt) {
  const count = s => s.split(/\s+/).filter(Boolean).length;
  if (count(txt) <= 45) return [txt];
  const out = [""];
  for (const bit of txt.match(/[^.?!:]+[.?!:״"”]*\s*|[.?!:]+\s*/g) || [txt]) {
    if (count(out.at(-1)) >= 18) out.push("");
    out[out.length - 1] += bit;
  }
  if (out.length > 1 && count(out.at(-1)) < 9) { const last = out.pop(); out[out.length - 1] += last; }
  return out.map(s => s.trim());
}

// ---------- the view ----------

let RV = null;              // the amud being reviewed
const ravSettings = () => ({ level: 0, voice: null, code: "", adult: false, ...store.get("rav", {}) });
const ravSave = change => store.set("rav", { ...ravSettings(), ...change });

function ravLeave() {
  if (!RV) return;
  RV.askId++; RV.busy = false; RV.teach = null; ravStopMic();
  ravHush();
}
function ravStopMic() { if (RV && RV.mic) { const m = RV.mic; RV.mic = null; m.onstart = m.onresult = m.onend = m.onerror = null; try { m.abort(); } catch (err) { /* already stopped */ } } }

async function ravView(ref) {
  const here = location.hash, moved = () => location.hash !== here;
  const again = !!(RV && RV.el && RV.el.root.isConnected && RV.ref === ref);       // only drawn again, as when the language is changed
  setView(loadingBox());
  if (window.speechSynthesis) speechSynthesis.getVoices();       // the list is empty until it is first asked for
  const info = await ravStatus();
  let amud;
  try { amud = await loadAmud(ref); } catch (err) {
    if (!moved()) setView(el("section", { class: "card" }, el("p", {}, t(navigator.onLine ? "loadFail" : "offlineFail")), el("a", { class: "btn", href: "#daf/" + toRoute(ref) }, t("toDaf"))));
    return;
  }
  const p = parseRef(ref), who = p.m === "Bava Batra" && p.daf >= 29 ? "Rashbam" : "Rashi";
  let com = amud.segs.map(s => s.rashi);
  if (who === "Rashbam") {
    const d = await getJSON(`${API}/v3/texts/Rashbam_on_${toRoute(ref)}`).catch(() => null), v = d && (d.versions || []).find(x => x.language === "he");
    com = amud.segs.map((s, i) => v && v.text[i] ? [v.text[i]].flat(Infinity).filter(Boolean) : []);
  }
  if (moved()) return;
  if (!RV || RV.ref !== ref) {
    const pieces = ravPieces(amud).map(segs => {
      const steps = segs.flatMap(seg => { const parts = ravParts(seg.txt); return parts.map((txt, k) => ({ seg: seg.i, txt, k, of: parts.length, key: `${seg.i}.${k}` })); });
      return { segs: segs.map(s => s.i), steps: [...steps, { final: true, key: `f${segs[0].i}` }] };
    });
    RV = { ref, pieces, piece: null, step: 0, talk: {}, askId: 0, draft: "", open: "", error: "", got: (store.get("rav-done", {})[ref] || {}) };
  }
  if (info && ravSettings().code) ravPost({ ref, warm: true }, ravSettings().code);       // so the first answer is quick
  Object.assign(RV, { times: RV.times || {}, amud, com, who, info, closed: !!info && info.closed.includes(p.m), page: null, busy: false });

  const daf = el("div", { class: "rv-scroll", tabindex: "0", "aria-label": refName(ref) }), work = el("section", { class: "rv-side" }), map = el("section", { class: "rv-map" });
  const root = el("div", { class: "rv" + (S.colorText ? " colortext" : "") + (ravSettings().nodaf ? " nodaf" : ""), lang: RAV_LANG, dir: RAV_LANG === "he" ? "rtl" : "ltr" }, el("div", { class: "rv-grid" }, work, map, el("section", { class: "rv-daf" }, daf)));
  RV.el = { root, daf, work, map };
  setView(root);
  if (RV.piece == null) ravBegin();
  ravDraw(); ravShowLine();
  if (!again) ravHello();

  const opt = { points: S.nikud, pick: seg => ravPick(seg) };
  const show = async page => { daf.replaceChildren(page.el); await page.draw(); RV.page = page; ravMark(true); };
  const layout = await torahLayout(ref);
  if (moved() || !root.isConnected) return;
  if (layout) try { return await show(torahView(amud, ref, layout, opt)); } catch (err) { console.warn("daf layout", err); }
  const vilna = await getJSON(vilnaUrl(ref)).catch(() => null);
  if (moved() || !root.isConnected) return;
  await show(vilna ? vilnaView(amud, ref, vilna, opt) : dafView(amud, ref, opt));
}

// He says hello over the side panel for two seconds, and goes.
function ravHello() {
  const fig = art(RAV_ART); fig.setAttribute("class", "rv-rav happy");
  const box = el("div", { class: "rv-hello", onclick: () => box.remove() }, fig, el("b", {}, rt().hi), el("span", {}, RAV_NAME[RAV_LANG]));
  RV.el.root.querySelector(".rv-grid").append(box);
  setTimeout(() => box.classList.add("bye"), 2000); setTimeout(() => box.remove(), 2400);
}

const ravStep = () => RV.piece == null ? null : RV.pieces[RV.piece].steps[RV.step];
const ravDone = seg => { const all = RV.pieces.flatMap(p => p.steps).filter(s => s.seg === seg); return all.length > 0 && all.every(s => RV.got[s.key]); };
// every step of the amud in order, as [piece, step]
const ravAll = () => RV.pieces.flatMap((p, i) => p.steps.map((_, k) => [i, k]));
function ravBegin() {        // the first line not explained yet
  const at = ravAll().find(([i, k]) => !RV.got[RV.pieces[i].steps[k].key]) || [0, 0];
  if (RV.pieces.length) [RV.piece, RV.step] = at;
}
function ravMove(by) {
  const all = ravAll(), to = all[all.findIndex(([i, k]) => i === RV.piece && k === RV.step) + by];
  if (to) ravGo(...to);
}
function ravPick(seg) {
  const i = RV.pieces.findIndex(p => p.segs.includes(seg.i));
  if (i < 0) return;
  const mine = RV.pieces[i].steps.map((s, k) => [s, k]).filter(([s]) => s.seg === seg.i);       // a long line: the first part still to do
  ravGo(i, (mine.find(([s]) => !RV.got[s.key]) || mine[0])[1]);
}
function ravGo(piece, step) {
  ravLeave();
  Object.assign(RV, { piece, step, draft: "", open: "", error: "", turn: false });
  ravDraw(); ravShowLine(); ravMark(true); ravPull();
}

// Mark the line being explained on the daf. Where the reader has the text's colors turned off, an
// explained line takes the color of what it does (question, answer...).
function ravMark(scroll) {
  if (!RV.page) return;
  const step = ravStep(), now = [];
  for (const seg of RV.amud.segs) {
    const words = RV.page.words(seg.i), done = ravDone(seg.i), n = letterCount(seg.txt);
    let a = -1, b = -1;
    if (step && step.seg === seg.i) { a = 0; b = n; if (step.of > 1) { const parts = ravParts(seg.txt).map(letterCount); a = parts.slice(0, step.k).reduce((x, y) => x + y, 0); b = a + parts[step.k]; } }
    for (const x of words) {
      const on = a >= 0 && (x.at == null || (x.at >= a && x.at <= b));
      x.w.classList.toggle("rv-now", on); if (on) now.push(x.w);
      x.w.classList.toggle("rv-done", done); if (done && x.kind) x.w.classList.add("k-" + x.kind);
    }
  }
  RV.now = now;
  if (scroll && now.length) {
    const box = RV.el.daf, r = ravRect(now), o = box.getBoundingClientRect();
    box.scrollBy({ left: r.left + r.width / 2 - o.left - o.width / 2, top: r.top + r.height / 2 - o.top - o.height / 2 });
  }
}
function ravRect(list) {
  const rs = list.map(x => x.getBoundingClientRect()), left = Math.min(...rs.map(r => r.left)), top = Math.min(...rs.map(r => r.top));
  return { left, top, width: Math.max(...rs.map(r => r.right)) - left, height: Math.max(...rs.map(r => r.bottom)) - top };
}
// ---------- the whole screen: the structure of the sugya beside the Rav ----------
// The site's full screen (setFull in app.js) with the structure in place of the daf: every piece of
// the amud, and in it each part by what it does, with an answer or a proof set under its question.
// A tap on a part opens its line with the Rav; the button of a piece has him teach it.
// An iPad leaves the browser's full screen at any swipe down, and a page can't prevent it. There the
// Rav fills the page only, so that a swipe scrolls.
const ravPad = () => /iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
function ravFull() { if (!isFull() && ravSettings().nodaf) { ravSave({ nodaf: false }); RV.el.root.classList.remove("nodaf"); } setFull(!isFull(), ravPad()); ravDraw(); ravShowLine(); }
for (const ev of ["fullscreenchange", "webkitfullscreenchange"])       // left with Esc
  document.addEventListener(ev, () => setTimeout(() => { if (RV && RV.el && RV.el.root.isConnected) ravDraw(); }));
function ravMap() {
  const x = rt(), box = RV.el.map, was = (box.querySelector(".rv-parts") || {}).scrollTop || 0, step = ravStep(), real = RV.amud.segs.filter(q => !q.hadran), num = i => real.findIndex(q => q.i === i) + 1;
  RV.el.root.classList.toggle("rv-paged", RV.beside === "daf");
  if (!isFull()) return box.replaceChildren();
  const btn = (label, on, cls, props = {}) => el("button", { type: "button", class: cls, onclick: on, ...props }, label), cfg = ravSettings(), ok = !!RV.info && !RV.closed && cfg.code && cfg.adult;
  const tab = (id, label) => btn(label, () => { RV.beside = id; ravMap(); ravMark(true); }, (RV.beside || "map") === id ? "on" : "", { "aria-pressed": String((RV.beside || "map") === id) });
  const parts = el("div", { class: "rv-parts" }, RV.pieces.map((p, i) => {
    const segs = p.segs.map(q => RV.amud.segs[q]), a = num(p.segs[0]), b = num(p.segs.at(-1));
    let depth = 0;
    return el("section", { class: "rv-part" + (RV.piece === i ? " here" : "") },
      el("header", {}, el("h3", {}, x.part(i + 1, segs[0].kind === "mishnah" ? x.mishnah : x.gemara, a, b)), ok ? btn(x.teachPart, () => ravTeach(a, b), "rv-teachpart", { disabled: RV.busy || !!RV.mic }) : null),
      el("ol", {}, segs.flatMap(seg => partsOf(seg).filter(([txt]) => letterCount(txt)).map(([txt, k0], j) => {
        const k = KINDS[k0] ? k0 : "plain"; if (k !== "plain") depth = k === "answer" || k === "proof" ? 1 : 0;
        const here = step && step.seg === seg.i;
        return el("li", { class: `k-${k}${depth ? " under" : ""}${here ? " here" : ""}` }, btn([
          el("span", { class: "rv-kind" }, el("small", {}, j ? "" : String(num(seg.i))), KINDS[k][RAV_LANG], !j && ravDone(seg.i) ? " ✓" : ""),
          el("span", { class: "rv-gem", lang: "he", dir: "rtl" }, (S.nikud ? txt : txt.replace(NIKUD, "")).trim())], () => ravPick(seg), "", here ? { "aria-current": "step" } : {}));
      }))));
  }));
  box.replaceChildren(el("div", { class: "rv-tabs" }, tab("map", x.map), tab("daf", x.daf)), parts);
  parts.scrollTop = was;
}
// The open line comes to the top of the list.
function ravShowLine() {
  const map = RV.el.map.querySelector(".rv-parts"), at = map && map.querySelector("li.here");
  if (at) { const a = at.getBoundingClientRect(), b = map.getBoundingClientRect(); if (a.top < b.top + 10 || a.bottom > b.bottom - 10) map.scrollTop += a.top - b.top - b.height / 4; }
  const body = RV.el.work.querySelector(".rv-body"), row = body && body.querySelector(".rv-open-line");
  if (row && body.scrollHeight > body.clientHeight + 2) body.scrollTop += row.getBoundingClientRect().top - body.getBoundingClientRect().top - 10;
}
// On a phone the daf stays at the top and the Rav is brought up under it.
function ravSee() { if (matchMedia("(max-width: 860px)").matches) RV.el.work.scrollIntoView({ block: "start" }); }
// The line lifts off the daf and lands beside the Rav.
function ravPull() {
  const line = RV.el.work.querySelector(".rv-line");
  if (!line) return;
  ravSee();
  const o = RV.el.daf.getBoundingClientRect();
  if (!RV.now || !RV.now.length || !line.animate || !o.height || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = ravRect(RV.now), end = line.getBoundingClientRect();
  const fly = el("p", { class: "rv-line rv-fly", lang: "he", dir: "rtl", "aria-hidden": "true" }, line.textContent);
  Object.assign(fly.style, { left: end.left + "px", top: end.top + "px", width: end.width + "px" });
  RV.el.root.append(fly);
  const k = Math.min(1, from.width / end.width), x = from.left + from.width - end.right, y = from.top - end.top;
  line.style.opacity = "0";
  const over = () => { fly.remove(); line.style.opacity = ""; };
  const run = fly.animate([{ transform: `translate(${x}px,${y}px) scale(${k})`, opacity: .5 }, { transform: `translate(${x * .9}px,${y - 14}px) scale(${k * 1.06})`, opacity: 1, offset: .25 }, { transform: "none", opacity: 1 }], { duration: 650, easing: "cubic-bezier(.3,.7,.2,1)" });
  run.onfinish = run.oncancel = over;
}

function ravDraw() {
  const x = rt(), cfg = ravSettings(), step = ravStep(), piece = RV.piece == null ? null : RV.pieces[RV.piece];
  const btn = (label, on, cls = "", props = {}) => el("button", { type: "button", class: cls, onclick: on, ...props }, label);
  const talk = step ? RV.talk[step.key] || [] : [], last = talk.at(-1), lesson = RV.teach,
    // what he taught is shown only during the lesson: afterwards the learner says it alone
    rav = last && last.who === "rav" && (last.v !== "taught" || lesson) ? last : null, kid = last && last.v === "taught" ? null : talk.findLast(m => m.who === "kid");
  const ok = !!RV.info && !RV.closed, locked = ok && !(cfg.code && cfg.adult), canSpeak = ravCanSpeak();
  const old = RV.el.work.querySelector(".rv-body"), was = old ? old.scrollTop : 0;
  const real = RV.amud.segs.filter(q => !q.hadran), n = real.filter(q => ravDone(q.i)).length;
  const list = el("ol", { class: "rv-lines" }), body = el("div", { class: "rv-body" });

  // one slim bar: back to the daf, how far, previous and next, settings
  const bar = el("div", { class: "rv-top" },
    el("a", { href: "#daf/" + toRoute(RV.ref), "aria-label": x.back(refName(RV.ref)) }, "✕"),
    el("span", { dir: "ltr", "aria-label": x.count(n, real.length) }, `${n} / ${real.length}`),
    btn("‹", () => ravMove(-1), "", { "aria-label": x.prev, disabled: !step || (RV.piece === 0 && RV.step === 0) }),
    btn("›", () => ravMove(1), "", { "aria-label": x.skip, disabled: !step || (RV.piece === RV.pieces.length - 1 && RV.step === piece.steps.length - 1) }),
    btn(art(DAF_ART), () => { ravSave({ nodaf: !cfg.nodaf }); RV.el.root.classList.toggle("nodaf", !cfg.nodaf); ravDraw(); if (cfg.nodaf) { window.dispatchEvent(new Event("resize")); ravMark(true); } }, "rv-fold", { "aria-label": cfg.nodaf ? x.showDaf : x.hideDaf, title: cfg.nodaf ? x.showDaf : x.hideDaf, "aria-pressed": String(!cfg.nodaf) }),
    btn(art(isFull() ? SMALL_ART : FULL_ART), ravFull, "rv-full", { "aria-label": isFull() ? x.small : x.full, title: isFull() ? x.small : x.full, "aria-pressed": String(isFull()) }),
    btn(art(GEAR_ART), () => { RV.set = !RV.set; ravDraw(); }, "rv-gear", { "aria-label": x.set, "aria-expanded": String(!!RV.set) }));
  ravMap();
  RV.el.work.replaceChildren(bar, ...(RV.set ? [settings()] : []), body, el("p", { class: "rv-ai" }, x.aiS));
  if (!ok) body.append(el("p", { class: "rv-err" }, RV.closed ? x.closed : x.off));
  if (locked) return body.append(el("h2", {}, x.codeT), ravCodeForm());
  if (ok) body.before(ravTeachForm(real));       // above the lines, so it never scrolls away
  body.append(list);

  // every line of the amud; the one being explained is open, the others open on a tap
  RV.pieces.forEach((p, i) => {
    for (const q of p.segs) {
      const seg = RV.amud.segs[q], here = step && step.seg === q, done = ravDone(q);
      const role = done ? (partsOf(seg).map(([, k]) => k).find(k => KINDS[k] && k !== "plain") || "plain") : "";
      list.append(here ? el("li", { class: "rv-open-line", "aria-current": "step" }, open(seg)) : el("li", {}, btn([el("small", { class: "rv-n" }, String(real.indexOf(seg) + 1)),
        el("span", { class: "rv-gem", lang: "he", dir: "rtl" }, S.nikud ? seg.txt : seg.txt.replace(NIKUD, ""))], () => ravPick(seg), done ? "done k-" + role : "")));
    }
    const k = p.steps.length - 1;
    list.append(step === p.steps[k] ? el("li", { class: "rv-open-line", "aria-current": "step" }, open(null)) : el("li", {}, btn(x.toFinal + (RV.got[p.steps[k].key] ? " ✓" : ""), () => ravGo(i, k), "rv-whole")));
  });
  body.scrollTop = was; ravTimes(); ravLips(ravMoving);

  // the open line: its text, his answer, and one big button
  function open(seg) {
    const box = [], add = (...k) => box.push(...k), flip = k => () => { RV.open = RV.open === k ? "" : k; ravDraw(); };
    if (seg) {
      add(el("small", {}, x.lineN(real.indexOf(seg) + 1) + (step.of > 1 ? " · " + x.partOf(step.k + 1, step.of) : "")));
      add(el("p", { class: "rv-line rv-gem", lang: "he", dir: "rtl" }, S.nikud ? step.txt : step.txt.replace(NIKUD, "")));
    }
    if (lesson && lesson.on) {        // he is teaching: his words, and a way to stop
      add(el("div", { class: "rv-answer" }, el("p", { "aria-live": ravSettings().voice ? "off" : "polite", dir: RAV_LANG === "he" ? "rtl" : "ltr" }, lesson.text || "…")));
      add(btn(x.stop, ravPause, "rv-main"));
      return box;
    }
    if (kid && !RV.mic) add(el("p", { class: "rv-said" }, x.said + kid.t));
    const words = RV.busy ? x.think : RV.mic ? (RV.mic.on ? x.hearing : x.asking) : rav ? rav.t : step.final ? x.final : RV.turn ? x.turn : x.say1;
    add(el("div", { class: "rv-answer" + (RV.busy || RV.mic || !rav ? " quiet" : rav.v === "got_it" ? " good" : "") },
      !RV.busy && !RV.mic && rav && x.v[rav.v] ? el("b", {}, x.v[rav.v]) : null, el("p", { "aria-live": "polite", dir: RAV_LANG === "he" ? "rtl" : "ltr" }, words),
      rav && !RV.busy && !RV.mic && canSpeak ? btn(art(SOUND_ART), () => ravSpeak(rav.aloud ?? rav.t), "rv-hear", { "aria-label": x.again }) : null));
    if (RV.error) add(el("p", { class: "rv-err", role: "alert" }, RV.error));

    const Mic = ravRecorder() || window.SpeechRecognition || window.webkitSpeechRecognition, got = !RV.busy && !RV.mic && RV.got[step.key];
    const all = ravAll(), to = all[all.findIndex(([i, k]) => i === RV.piece && k === RV.step) + 1], nx = to && RV.pieces[to[0]].steps[to[1]];
    if (lesson) {
      const free = !RV.busy && !RV.mic, more = !lesson.wait || lesson.at < lesson.steps.length - 1;
      if (free && more) add(btn(lesson.wait ? x.next : x.goOn, () => { if (lesson.wait) lesson.at++; ravTeachRun(); }, "rv-main"));
      if (Mic && ok) add(btn([art(MIC_ART), RV.mic ? x.micDone : x.ask], () => ravMic(Mic), "rv-mic" + (RV.mic ? " on rv-main" : ""), { disabled: RV.busy }));
      if (free) add(btn(x.over, () => ravTeachEnd(), "rv-link"));
      return box;
    }
    if (got && nx) add(btn(nx.final ? x.toFinal : nx.k ? x.nextPart : x.next, () => ravMove(1), "rv-main"));
    if (Mic && ok) add(btn([art(MIC_ART), RV.mic ? x.micDone : got ? x.again2 : x.mic], () => ravMic(Mic), (got && nx ? "" : "rv-main ") + "rv-mic" + (RV.mic ? " on" : ""), { disabled: RV.busy }));
    if (RV.typing || !Mic || RV.draft) {
      const field = el("textarea", { id: "rv-box", dir: "auto", rows: "2", placeholder: step.final ? x.phf : x.ph.replace(/^[^:]*: /, ""), "aria-label": x.typeIt });
      field.value = RV.draft;
      const send = btn(x.send, () => ravAsk(RV.draft), "", { hidden: !RV.draft.trim() || !!RV.mic, disabled: RV.busy || !ok });
      field.addEventListener("input", () => { RV.draft = field.value; send.hidden = !RV.draft.trim() || !!RV.mic; });
      field.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!RV.mic) ravAsk(RV.draft); } });
      add(field, send);
    }
    const link = (label, on, open, off) => btn(label, on, "rv-link" + (open ? " open" : ""), { "aria-expanded": open == null ? null : String(open), disabled: !!off });
    add(el("div", { class: "rv-links" },
      seg ? [link(x.com[RV.who], flip("com"), RV.open === "com"), link(x.expS, flip("exp"), RV.open === "exp")] : null,
      link(x.hintS, () => ravAsk(x.stuckSay, true), null, RV.busy || !ok || RV.mic),
      Mic ? link(x.typeIt, () => { RV.typing = !RV.typing; ravDraw(); if (RV.typing) document.getElementById("rv-box").focus(); }, !!RV.typing) : null));
    if (seg && RV.open === "com") { const c = RV.com[step.seg] || []; add(el("div", { class: "rv-help" }, c.length ? c.map(h => el("p", { class: "rv-gem", lang: "he", dir: "rtl" }, plain(h))) : el("p", {}, x.noCom(x.com[RV.who])))); }
    if (seg && RV.open === "exp") { const html = RAV_LANG === "he" ? seg.st || seg.en : seg.en || seg.st, he = html === seg.st; add(el("div", { class: "rv-help", lang: he ? "he" : "en", dir: he ? "rtl" : "ltr" }, clean(html))); }
    return box;
  }

  function settings() {
    const pick = (items, v, label, on) => el("label", {}, label, el("select", { onchange: e => on(+e.target.value) }, items.map((t, i) => el("option", { value: i, selected: i === v }, t))));
    const men = RV.info && (RV.info.voices || {})[RAV_LANG] || [];
    return el("div", { class: "rv-set" },
      pick(x.levels, cfg.level, x.level, v => ravSave({ level: v })),
      men.length > 1 && !ravAvri() ? pick(men.map((_, i) => x.voiceN(i + 1)), Math.min(cfg.who || 0, men.length - 1), x.voice, v => { ravSave({ who: v }); if (ravSettings().code) ravSpeak(x.sample); }) : null,
      canSpeak && ok ? btn(cfg.voice ? x.voff : x.von, () => { ravSave({ voice: !cfg.voice }); if (cfg.voice) ravHush(); ravDraw(); }) : null,
      kid && kid.both ? el("p", { class: "rv-note", dir: "auto" }, x.ears + ": " + (kid.both.any ?? [kid.both.en, kid.both.he].filter(Boolean).join(" / "))) : null,
      RV.how || RV.loud ? el("p", { class: "rv-note", dir: "ltr" }, `mic ${(RV.loud || 0).toFixed(2)} · ${RV.how || "–"}`) : null,
      canSpeak ? el("p", { class: "rv-note", dir: "auto" }, x.voice + ": " + (ravAvri() ? "Avri (Edge)" : RV.voiceIs ? RV.voiceIs : men.length ? men[Math.min(cfg.who || 0, men.length - 1)] : "–")) : null,
      el("p", { class: "rv-note", id: "rv-times" }, ""), el("p", { class: "rv-note" }, x.ai));
  }
}

function ravCodeForm() {
  const x = rt(), input = el("input", { id: "rv-code", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", maxlength: "60", value: ravSettings().code || "" }), adult = el("input", { type: "checkbox", required: true, id: "rv-adult" }), err = el("p", { class: "rv-err", role: "alert", hidden: true });
  return el("form", { class: "rv-code", onsubmit: async e => {
    e.preventDefault(); const code = input.value.trim(); if (!code || !adult.checked) return;
    ravSave({ adult: true });
    const r = await ravPost({ hello: true }, code);
    if (r.ok) { ravSave({ code }); RV.error = ""; return ravDraw(); }
    err.hidden = false; err.textContent = r.error === "code" ? x.codeBad : x.e[r.error] || x.off;
  } }, el("p", {}, x.codeP), el("label", { for: "rv-code" }, x.codeL), el("div", { class: "rv-row" }, input, el("button", { class: "rv-main" }, x.codeB)), el("label", { class: "rv-adult" }, adult, x.adult), err, el("p", { class: "rv-note" }, x.codeN));
}

async function ravPost(data, code) {
  if (!navigator.onLine) return { error: "offline" };
  try {
    // header values must be plain ASCII, and a code may be in Hebrew
    const r = await fetch("api/rav", { method: "POST", headers: { "content-type": "application/json", "x-rav-adult": ravSettings().adult ? "1" : "0", "x-rav-code": encodeURIComponent(code) }, body: JSON.stringify(data) });
    return await r.json();
  } catch (err) { return { error: "x" }; }
}

// The answer comes a line at a time while the Rav is still writing it; on(event) gets each.
async function ravStream(data, code, on) {
  if (!navigator.onLine) return { error: "offline" };
  try {
    const r = await fetch("api/rav", { method: "POST", headers: { "content-type": "application/json", "x-rav-adult": ravSettings().adult ? "1" : "0", "x-rav-code": encodeURIComponent(code) }, body: JSON.stringify(data) });
    if (!r.ok) return await r.json();
    const from = r.body.getReader(), dec = new TextDecoder(); let wire = "", last = null;
    for (;;) {
      const { value, done } = await from.read();
      if (done) break;
      wire += dec.decode(value, { stream: true });
      const rows = wire.split("\n"); wire = rows.pop();
      for (const row of rows) if (row) { last = JSON.parse(row); on(last); }
    }
    return last && (last.done || last.error) ? last : { error: "x" };
  } catch (err) { return { error: "x" }; }
}

async function ravAsk(words, stuck, heard) {
  words = words.trim().slice(0, 2000);
  if (!words || RV.busy || !RV.info || RV.closed) return;
  const lines = !stuck && ravRange(words, RV.amud.segs.filter(q => !q.hadran).length);
  if (lines) { RV.draft = ""; return ravTeach(...lines); }
  const me = RV, id = ++me.askId, step = ravStep(), piece = me.pieces[me.piece], cfg = ravSettings(), talk = me.talk[step.key] ||= [];
  const mine = () => id === me.askId && RV === me, voice = ravVoice(); let parts = "";
  if (!heard) me.times = {};
  me.busy = true; me.error = ""; ravDraw();
  const began = performance.now();
  const a = await ravStream({
    ref: me.ref, from: piece.segs[0] + 1, to: piece.segs.at(-1) + 1, line: step.final ? undefined : step.seg + 1, final: !!step.final, part: step.of > 1 ? step.txt : "",
    words, heard: heard || undefined, lang: RAV_LANG, level: cfg.level, tries: 1 + talk.filter(m => m.who === "rav" && m.v !== "talk" && m.v !== "taught").length, talk: talk.slice(-8).map(({ who, t }) => ({ who, t })),
  }, cfg.code, e => {
    if (!mine() || !e.part) return;
    if (!parts) me.times.think = performance.now() - began;
    parts += (parts ? " " : "") + e.part;
    const bub = me.el.work.querySelector(".rv-answer p"); if (bub) { bub.textContent = parts; bub.parentNode.classList.remove("quiet"); }      // shown, and said, as it comes
    if (ravSettings().voice) voice.say(e.aloud);
  });
  if (!mine()) return;                           // moved to another line meanwhile
  if (!a.error) voice.flush();
  me.busy = false;
  if (a.error) {
    ravHush();
    if (a.error === "code" || a.error === "adult") ravSave({ code: "" });
    me.error = rt().e[a.error] || rt().e.x; if (!stuck) me.draft = words;
    return ravDraw();
  }
  talk.push({ who: "kid", t: a.heard || words, both: heard }, { who: "rav", t: a.say, aloud: a.aloud, v: a.verdict });
  if (!stuck && me.draft.trim() === words) me.draft = "";      // keep what was typed meanwhile
  if (a.verdict === "got_it" || a.verdict === "almost") {       // when it was almost there he said the rest himself, so they may go on
    me.got[step.key] = 1;
    const all = store.get("rav-done", {}); delete all[me.ref]; all[me.ref] = me.got;     // the newest last; keep 30 amudim
    store.set("rav-done", Object.fromEntries(Object.entries(all).slice(-30)));
  }
  ravDraw(); ravMark(); ravSee();
}

// ---------- teaching ----------
// "Rav, teach me lines 1 to 5": he reads each line and explains it, and goes on to the next by
// himself, till he is stopped or the lines are done. Then it is the learner's turn, from the first.
// RV.teach: { steps: [[piece, step]...], at, on (teaching now), wait (no voice: the learner says when to go on), text, jobs }

function ravTeachForm(real) {
  const x = rt(), n = real.length, pick = RV.pick ||= [1, Math.min(5, n)];
  if (RV.teach) return "";
  const btn = (label, on, cls, props = {}) => el("button", { type: "button", class: cls, onclick: on, ...props }, label);
  const box = el("div", { class: "rv-teach" }, btn(x.teach, () => { RV.picking = !RV.picking; ravDraw(); }, "rv-teachme", { "aria-expanded": String(!!RV.picking), disabled: RV.busy || !!RV.mic }));
  if (!isFull()) box.append(btn([art(FULL_ART), x.map], ravFull, "rv-teachme rv-tofull"));
  if (!RV.picking) return box;
  const choose = (label, k) => el("label", {}, label, el("select", { onchange: e => { pick[k] = +e.target.value; if (pick[0] > pick[1]) pick[1 - k] = pick[k]; ravDraw(); } },
    real.map((_, i) => el("option", { value: i + 1, selected: i + 1 === pick[k] }, String(i + 1)))));
  box.append(el("p", {}, x.teachQ), el("div", { class: "rv-row" }, choose(x.teachA, 0), choose(x.teachB, 1), btn(x.teachGo, () => ravTeach(...pick), "rv-main")));
  return box;
}

// The same, asked aloud or typed: "תלמד אותי שורות 1 עד 5", "teach me the first three lines".
const RAV_NUM = [["אחת", "אחד", "ראשונה", "one", "first"], ["שתיים", "שתי", "שניים", "שני", "שנייה", "two", "second"], ["שלוש", "שלושה", "שלישית", "three", "third"], ["ארבע", "ארבעה", "רביעית", "four", "fourth"], ["חמש", "חמישה", "חמישית", "five", "fifth"],
  ["שש", "שישה", "שישית", "six", "sixth"], ["שבע", "שבעה", "שביעית", "seven", "seventh"], ["שמונה", "שמינית", "eight", "eighth"], ["תשע", "תשעה", "תשיעית", "nine", "ninth"], ["עשר", "עשרה", "עשירית", "ten", "tenth"]];
function ravRange(words, n) {
  const s = words.toLowerCase().replace(NIKUD, "");
  if (!/תלמד|ללמד|למד אות|תסביר|להסביר|teach|explain/.test(s) || !/שור[הות]|קטע|\bline|\bsection/.test(s)) return null;
  const many = /(?:ה?ראשונות|ה?ראשונים|\bfirst\s+\S+\s+(?:lines|sections))/.test(s), said = many ? s.replace(/\bfirst\b/, "") : s;
  const nums = (said.match(/\d+|[א-ת]+|[a-z]+/g) || []).map(w => /\d/.test(w) ? +w : RAV_NUM.findIndex(l => l.some(v => w === v || /^[א-ת]/.test(w) && /^[לומבה]/.test(w) && w.slice(1) === v)) + 1).filter(v => v > 0);
  if (!nums.length) return null;
  const to = Math.min(n, nums.length > 1 ? Math.max(...nums) : nums[0]);
  const from = nums.length > 1 ? Math.min(...nums) : many || /עד|\b(?:to|until|till|through)\b/.test(s) ? 1 : nums[0];
  return from <= n ? [Math.min(from, to), to] : null;
}

function ravTeach(from, to) {
  const segs = RV.amud.segs.filter(q => !q.hadran).slice(from - 1, to).map(q => q.i);
  const steps = ravAll().filter(([i, k]) => segs.includes(RV.pieces[i].steps[k].seg));
  if (!steps.length) return;
  ravLeave(); ravWake();
  if (ravSettings().voice === null && ravCanSpeak()) ravSave({ voice: true });
  Object.assign(RV, { picking: false, pick: [from, to], typing: false, teach: { steps, at: 0, jobs: {}, text: "", run: 0 } });
  ravTeachRun();
}
// One line's lesson, asked for once: what came so far, and who is listening for the rest
function ravLesson(t, at) {
  if (t.jobs[at] || !t.steps[at]) return t.jobs[at];
  const [i, k] = t.steps[at], piece = RV.pieces[i], step = piece.steps[k], cfg = ravSettings(), job = t.jobs[at] = { events: [], on: null };
  job.over = ravStream({ teach: true, ref: RV.ref, from: piece.segs[0] + 1, to: piece.segs.at(-1) + 1, line: step.seg + 1, part: step.of > 1 ? step.txt : "", lang: RAV_LANG, level: cfg.level },
    cfg.code, e => { job.events.push(e); if (job.on) job.on(e); });
  return job;
}
async function ravTeachRun() {
  const me = RV, t = me.teach, run = ++t.run, mine = () => RV === me && me.teach === t && t.run === run, rest = ms => new Promise(ok => setTimeout(ok, ms));
  t.on = true; t.wait = false; ravWake();
  while (t.at < t.steps.length) {
    const [piece, step] = t.steps[t.at], key = me.pieces[piece].steps[step].key, voice = ravVoice(), aloud = () => ravSettings().voice && ravCanSpeak(), began = performance.now();
    Object.assign(me, { piece, step, draft: "", open: "", error: "", turn: false }); t.text = "";
    ravDraw(); ravShowLine(); ravMark(true); if (t.at === 0) ravSee();
    const job = ravLesson(t, t.at);
    job.on = e => {
      if (!mine()) return;
      if (e.read && aloud()) voice.say(e.read);
      if (!e.part) return;
      t.text += (t.text ? " " : "") + e.part;
      const p = me.el.work.querySelector(".rv-open-line .rv-answer p"); if (p) p.textContent = t.text;
      if (aloud()) voice.say(e.aloud);
    };
    job.events.forEach(job.on);
    const a = await job.over; job.on = null;
    if (a.error) delete t.jobs[t.at];
    if (!mine()) return;
    if (a.error) {
      ravHush(); t.on = false; if (a.error === "code" || a.error === "adult") { ravSave({ code: "" }); me.teach = null; }
      me.error = rt().e[a.error] || rt().e.x; return ravDraw();
    }
    const talk = me.talk[key] ||= [], old = talk.at(-1);
    if (!old || old.t !== a.say) talk.push({ who: "rav", t: a.say, aloud: a.aloud, v: "taught" });
    // the next is made ready while he speaks: its words, and then the sound of them
    const next = ravLesson(t, t.at + 1);
    if (next && aloud()) next.over.then(n => {
      if (!mine() || n.error) return;
      const say = next.events.filter(e => e.part).map(e => e.aloud).filter(Boolean), read = next.events.find(e => e.read), rest = read ? say : say.slice(1);
      ravReady(read ? read.read : say[0], RAV_LANG); ravReady(rest.join(" ").trim(), RAV_LANG);
    });
    if (aloud()) {
      await voice.over();
      if (mine()) await rest(Math.max(700, a.say.split(" ").length * 150 - (performance.now() - began)));      // never rushes by, even when no sound came
      if (!mine()) return;
    }
    if (!aloud()) { t.on = false; t.wait = true; return ravDraw(); }
    t.at++;
  }
  ravTeachEnd(true);
}
function ravPause() { const t = RV.teach; if (!t) return; t.run++; t.on = false; ravHush(); ravDraw(); }
function ravTeachEnd(done) {
  const [i, k] = RV.teach.steps[0];
  ravGo(i, k); RV.turn = true; ravDraw();
  if (done && ravSettings().voice) ravSpeak(rt().turn);
}

// ---------- ears and voice ----------
// The recording is turned into words by the server (worker/voice.js), which knows Gemara words; the
// browser's own listening is only for a site without it. The same goes for the Rav's voice.

let ravSound = null;           // one AudioContext, woken by a tap, so an answer may be played later
const ravWake = () => { const A = window.AudioContext || window.webkitAudioContext; if (A) { ravSound ||= new A(); if (ravSound.state === "suspended") ravSound.resume().catch(() => {}); } return ravSound; };
const ravRecorder = () => RV.info && RV.info.hear && window.MediaRecorder && navigator.mediaDevices ? RavRecorder : null;

// Records like SpeechRecognition listens: start, stop, abort; then onresult and onend.
class RavRecorder {
  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (err) {
      if (!this.dead) { this.onerror({ error: err.name === "NotAllowedError" ? "not-allowed" : err.name === "NotFoundError" ? "audio-capture" : "mic" }); this.onend(); }
      return;
    }
    if (this.dead) return this.close();
    const bits = [], rec = this.rec = new MediaRecorder(this.stream), ctx = ravSound, ears = ctx.createAnalyser(), src = ctx.createMediaStreamSource(this.stream), buf = new Float32Array(1024);
    src.connect(ears); ears.fftSize = 1024;
    this.meter = setInterval(() => {          // the button swells with the voice, so it is seen that he hears
      ears.getFloatTimeDomainData(buf);
      const loud = Math.min(1, Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length) * 9), b = document.querySelector(".rv-mic");
      if (b) b.style.setProperty("--loud", loud.toFixed(2));
    }, 80);
    this.close2 = () => { clearInterval(this.meter); src.disconnect(); };
    rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
    rec.onstop = async () => {
      this.close();
      if (this.dead) return;
      try { await this.words(new Blob(bits, { type: rec.mimeType })); } catch (err) { console.warn("hear", err); if (!this.dead) this.onerror({ error: "failed" }); }
      if (!this.dead) this.onend();
    };
    rec.start();
    this.limit = setTimeout(() => { this.finish = true; this.stop(); }, 55000);
    this.onstart();
  }
  stop() { if (this.rec && this.rec.state !== "inactive") { this.rec.stop(); if (this.onwork) this.onwork(); } else if (!this.rec) { this.abort(); if (this.onend) this.onend(); } }
  abort() { this.dead = true; if (this.rec && this.rec.state !== "inactive") this.rec.stop(); this.close(); }
  close() { clearTimeout(this.limit); if (this.close2) this.close2(); if (this.stream) this.stream.getTracks().forEach(t => t.stop()); }
  async words(blob) {
    RV.how = ""; const wav = await ravWav(blob);
    if (!wav) return;                         // silence
    const r = await fetch(`api/rav/hear?lang=${RAV_LANG}&ref=${encodeURIComponent(RV.ref)}&line=${ravStep() && !ravStep().final ? ravStep().seg + 1 : 0}`, { method: "POST", headers: { "content-type": "audio/wav", "x-rav-adult": ravSettings().adult ? "1" : "0", "x-rav-code": encodeURIComponent(ravSettings().code) }, body: wav });
    const d = await r.json();
    if (d.error) throw new Error(d.error);
    RV.how = d.how || "";
    if (!this.dead && d.text) this.onresult({ results: [[{ transcript: d.text }]], heard: d.heard });
  }
}
// any recording -> 16 kHz mono wav, or null when nobody spoke
async function ravWav(blob) {
  const src = await ravSound.decodeAudioData(await blob.arrayBuffer()), rate = 16000;
  if (src.duration < .3) return null;
  const off = new OfflineAudioContext(1, Math.ceil(src.duration * rate), rate), node = off.createBufferSource();
  node.buffer = src; node.connect(off.destination); node.start();
  const x = (await off.startRendering()).getChannelData(0);
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  RV.loud = peak; if (peak < .006) return null;
  const gain = Math.min(20, .9 / peak), out = new DataView(new ArrayBuffer(44 + x.length * 2)), str = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  str(0, "RIFF"); out.setUint32(4, 36 + x.length * 2, true); str(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, "data"); out.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * gain)) * 32767, true));
  return out.buffer;
}

function ravMic(Mic) {
  if (RV.mic) { const m = RV.mic; m.finish = true; m.stop(); return; }
  ravWake(); ravHush();
  if (ravSettings().voice === null && ravCanSpeak()) ravSave({ voice: true });     // whoever talks wants to be answered aloud
  const me = RV, m = new Mic(), before = me.draft ? me.draft + " " : ""; let heard = "", both = null, bad = false;
  m.lang = RAV_LANG === "he" ? "he-IL" : "en-US"; m.continuous = true; m.interimResults = true;
  m.onwork = () => { me.times = {}; m.sent = performance.now(); me.busy = true; ravDraw(); };       // the recording is being turned into words
  m.onresult = e => {
    if (m.sent) me.times.hear = performance.now() - m.sent;
    heard = [...e.results].map(r => r[0].transcript.trim()).join(" ");
    if (e.heard) both = Object.fromEntries(Object.entries(e.heard).map(([k, v]) => [k, before + v]));      // written down in each language
    me.draft = before + heard;
    const box = document.getElementById("rv-box"); if (box) box.value = me.draft;
  };
  m.onstart = () => { m.on = true; if (RV === me && me.mic === m) ravDraw(); };
  m.onerror = e => {
    if (e.error === "aborted") return;
    const why = { "not-allowed": "denied", "service-not-allowed": "net", "audio-capture": "nomic", network: "net", "no-speech": "quiet", failed: "x" }[e.error] || "mic";
    bad = why !== "quiet"; me.error = rt().e[why];
  };
  m.onend = () => {       // also when the browser stops by itself; then the words wait to be sent
    me.mic = null; me.busy = false;
    if (RV !== me) return;
    if (m.finish && heard.trim() && !bad) ravAsk(me.draft, false, both); else { if (!heard.trim() && !me.error) me.error = rt().e[RV.how ? "nowords" : "quiet"]; ravDraw(); }
  };
  me.error = ""; me.mic = m;
  try { const s = m.start(); if (s && s.catch) s.catch(err => { console.warn("mic", err); m.close(); m.onerror({ error: "mic" }); m.onend(); }); } catch (err) { me.mic = null; me.error = rt().e.mic; }
  ravDraw();
}

const ravOwnVoice = () => !!(RV.info && RV.info.voices && RV.info.voices[RAV_LANG] && RV.info.voices[RAV_LANG].length);
// Edge has Microsoft's Avri built in (it lists him as אברי): the best of the Hebrew voices, and free
const ravAvri = () => RAV_LANG === "he" && !((RV && RV.info && RV.info.voices || {}).he || []).includes("Rami") && window.speechSynthesis && speechSynthesis.getVoices().find(v => /avri|אברי/i.test(v.name + " " + v.voiceURI)) || null;
const ravCanSpeak = () => ravOwnVoice() || !!window.speechSynthesis;
let ravSaying = 0, ravPlaying = null;
function ravHush() {
  ravSaying++;
  if (ravPlaying) { try { ravPlaying.stop(); } catch (err) { /* already over */ } ravPlaying = null; }
  if (window.speechSynthesis) speechSynthesis.cancel();
  ravLips(false);
}
let ravMoving = false;
const ravLips = on => { ravMoving = on; const b = document.querySelector(".rv-hear"); if (b) b.classList.toggle("on", on); };       // the loudspeaker beats while he speaks
// Sound that arrives while it is still being made (24 kHz, 16 bit): gathered as it comes...
function ravPour(r) {
  const from = r.body.getReader(), s = { pcm: [], done: false, wake: () => {}, stop: () => from.cancel().catch(() => {}) }; let odd = null;
  (async () => {
    try {
      for (;;) {
        const { value, done } = await from.read(); if (done) break;
        let b = value; if (odd) { b = new Uint8Array(value.length + 1); b.set(odd); b.set(value, 1); odd = null; }
        if (b.length % 2) { odd = b.slice(-1); b = b.slice(0, -1); }
        if (b.length) { const v = new DataView(b.buffer, b.byteOffset, b.length), x = new Float32Array(b.length / 2); for (let i = 0; i < x.length; i++) x[i] = v.getInt16(i * 2, true) / 32768; s.pcm.push(x); s.wake(); }
      }
    } catch (err) { console.warn("voice", err); }
    s.done = true; s.wake();
  })();
  return s;
}
// ...and played without a gap, one piece after the other
function ravPourOut(s) {
  return new Promise(over => {
    const nodes = new Set(); let at = 0, i = 0, stopped = false;
    const end = () => { if (s.done && i >= s.pcm.length && !nodes.size) over(); };
    ravPlaying = { stop() { stopped = true; s.wake = () => {}; s.stop(); nodes.forEach(n => { n.onended = null; n.stop(); }); over(); } };
    const more = () => {
      const have = s.pcm.slice(i).reduce((n, x) => n + x.length, 0);
      if (stopped || !have || (!s.done && have < 24000 * (at > ravSound.currentTime ? .1 : .25))) return end();      // a little in hand, so it doesn't stutter
      const buf = ravSound.createBuffer(1, have, 24000), to = buf.getChannelData(0); let k = 0;
      for (; i < s.pcm.length; i++) { to.set(s.pcm[i], k); k += s.pcm[i].length; }
      const n = ravSound.createBufferSource(); n.buffer = buf; n.connect(ravSound.destination); nodes.add(n);
      at = Math.max(at, ravSound.currentTime + .04); n.start(at); at += buf.duration; ravLips(true);
      n.onended = () => { nodes.delete(n); end(); };
    };
    s.wake = more; more();
  });
}
// one sound from the server; the next line's are asked for ahead (ravAhead), so a lesson flows on
async function ravFetch(text, lang) {
  const cfg = ravSettings(), me = RV, men = me.info && (me.info.voices || {})[lang] || [];
  const r = await fetch("api/rav/say", { method: "POST", headers: { "content-type": "application/json", "x-rav-adult": ravSettings().adult ? "1" : "0", "x-rav-code": encodeURIComponent(cfg.code) }, body: JSON.stringify({ text, lang, voice: men[Math.min(cfg.who || 0, men.length - 1)] }) });
  if (!r.ok) throw new Error(r.status);
  me.voiceIs = (r.headers.get("x-rav-voice") || "") + (r.headers.get("x-rav-why") ? ` (${r.headers.get("x-rav-why")})` : "");
  return /l16/.test(r.headers.get("content-type")) ? ravPour(r) : ravSound.decodeAudioData(await r.arrayBuffer());
}
const ravAhead = new Map();
function ravReady(text, lang) {
  if (!text || ravAvri() || !ravOwnVoice()) return;
  const k = lang + (ravSettings().who || 0) + text; if (ravAhead.has(k)) return;
  if (ravAhead.size > 3) ravAhead.delete(ravAhead.keys().next().value);
  const p = ravFetch(text, lang); p.catch(() => ravAhead.delete(k)); ravAhead.set(k, p);
}
// Speaks what it is given, each piece fetched at once and played when its turn comes, so he
// begins with the first while the rest is on its way.
function ravVoice() {
  ravHush(); const id = ravSaying, cfg = ravSettings(), me = RV, own = ravOwnVoice() && ravWake(), men = RV.info && (RV.info.voices || {})[RAV_LANG] || []; let turn = Promise.resolve(), waiting = 0;
  const fetched = (text, lang) => { const k = lang + (cfg.who || 0) + text, ready = ravAhead.get(k); ravAhead.delete(k); return ready || ravFetch(text, lang); };
  // inside a sentence the silence around a stretch is cut, so that the change of language isn't heard as a stop
  const play = (sound, first, last) => new Promise(over => {
    const x = sound.getChannelData(0), loud = v => Math.abs(v) > .008; let a = 0, b = x.length;
    if (!first) { a = x.findIndex(loud); a = a < 0 ? 0 : Math.max(0, a - sound.sampleRate * .03); }
    if (!last) { b = x.findLastIndex(loud); b = b < 0 ? x.length : Math.min(x.length, b + sound.sampleRate * .07); }
    const node = ravPlaying = ravSound.createBufferSource();
    // the two languages may be two men: bring them to one loudness
    let sum = 0; for (let k = 0; k < x.length; k += 7) sum += x[k] * x[k];
    const level = ravSound.createGain(); level.gain.value = Math.max(.5, Math.min(2.5, .1 / (Math.sqrt(sum / (x.length / 7)) || .1)));
    node.buffer = sound; node.connect(level); level.connect(ravSound.destination); node.onended = over; ravLips(true); node.start(0, a / sound.sampleRate, (b - a) / sound.sampleRate);
  });
  const one = (lang, text, first, last) => {
    const asked = performance.now(), avri = ravAvri(), get = () => own ? fetched(text, lang) : Promise.reject(new Error("none"));
    let sound = avri ? null : get(); if (sound) sound.catch(() => {});
    waiting++;
    turn = turn.then(async () => {
      if (id !== ravSaying) return;
      if (avri && await ravDevice(text, lang, avri)) { if (!--waiting && id === ravSaying) ravLips(false); return; }
      if (id !== ravSaying) return;
      sound ||= get();
      try { const ready = await sound; if (id !== ravSaying) return; if (me.times.voice == null) { me.times.voice = performance.now() - asked; ravTimes(); } await (ready.pcm ? ravPourOut(ready) : play(ready, first, last)); }
      catch (err) { if (own) console.warn("voice", err); if (id === ravSaying) await ravDevice(text, lang); }
      if (!--waiting && id === ravSaying) ravLips(false);
    });
  };
  // The first thing is said at once and all the rest in one breath, when it is whole: read a sentence
  // at a time, a voice starts over after each one and sounds like a machine.
  let begun = false, rest = "";
  const flush = () => { const t = rest.trim(); rest = ""; if (t && id === ravSaying) one(RAV_LANG, t, true, true); };
  return {
    say(text) { if (id !== ravSaying || !text) return; if (begun) rest += " " + text; else { begun = true; one(RAV_LANG, text, true, true); } },
    flush, over() { flush(); return turn; } };
}
function ravSpeak(text) { ravVoice().say(text); }
// the device's own voice: a man's if there is one
// Answers whether it was heard.
const ravDevice = (text, lang, avri) => new Promise(done => {
  if (!window.speechSynthesis) return done(false);
  const late = setTimeout(() => { speechSynthesis.cancel(); done(false); }, 7000), over = ok => { clearTimeout(late); done(ok); };       // a voice that never starts
  const u = new SpeechSynthesisUtterance(text), he = lang === "he", mine = speechSynthesis.getVoices().filter(v => v.lang.replace("_", "-").startsWith(he ? "he" : "en"));
  u.lang = he ? "he-IL" : "en-US"; u.rate = avri ? 1.1 : .95; u.pitch = avri ? 1 : .85;
  const v = avri || mine.find(v => /\b(male|asaf|avri|david|mark|guy|daniel|alex|fred|george|ryan|christopher|eric|roger|james)\b/i.test(v.name) && !/female/i.test(v.name)) || mine[0]; if (v) u.voice = v;
  u.onstart = () => { clearTimeout(late); ravLips(true); }; u.onend = () => over(true); u.onerror = () => over(false);
  speechSynthesis.speak(u);
});
// how long each step of the last answer took, under "what the microphone caught"
function ravTimes() {
  const at = document.getElementById("rv-times"), s = n => n == null ? "–" : (n / 1000).toFixed(1); if (at && RV.times.think) at.textContent = rt().times(s(RV.times.hear), s(RV.times.think), s(RV.times.voice));
}
