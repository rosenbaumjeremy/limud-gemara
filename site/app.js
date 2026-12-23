"use strict";
// לומדים גמרא — a study companion for the daily daf. The text and the commentaries come
// live from Sefaria (cached on the device by sw.js); the settings and the last amud opened
// live in localStorage on this device only.

const API = "https://www.sefaria.org/api";
const $ = (s, root = document) => root.querySelector(s);

// ---------- small helpers ----------

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    // the CSP (style-src 'self') blocks a style attribute, but not styles set through the CSSOM
    else if (k === "style") e.style.cssText = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("gemara-" + key); return v ? JSON.parse(v) : fallback; }
    catch (err) { return fallback; }
  },
  set(key, value) { try { localStorage.setItem("gemara-" + key, JSON.stringify(value)); } catch (err) { /* private mode */ } },
};


function today(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Hebrew numerals: 27 -> כ״ז, 15 -> ט״ו
function gem(n, marks = true) {
  const ones = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
  const tens = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
  let s = ["", "ק", "ר", "ש", "ת"][Math.floor(n / 100)] || "";
  n %= 100;
  s += n === 15 ? "טו" : n === 16 ? "טז" : tens[Math.floor(n / 10)] + ones[n % 10];
  if (!marks) return s;
  return s.length > 1 ? s.slice(0, -1) + "״" + s.slice(-1) : s + "׳";
}

// Sefaria HTML -> safe nodes: keep only simple formatting, drop footnotes.
const KEEP = new Set(["B", "STRONG", "I", "EM", "BR", "BIG", "SMALL"]);
function clean(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ""}</div>`, "text/html");
  const out = document.createDocumentFragment();
  (function walk(src, dst) {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) dst.append(n.textContent);
      else if (n.nodeType === 1) {
        if (n.classList.contains("footnote") || n.classList.contains("footnote-marker")) continue;
        if (KEEP.has(n.tagName)) { const c = document.createElement(n.tagName); dst.append(c); walk(n, c); }
        else walk(n, dst);
      }
    }
  })(doc.body.firstChild, out);
  return out;
}
function plain(html) { const d = document.createElement("div"); d.append(clean(html)); return d.textContent.replace(/\s+/g, " ").trim(); }

const NIKUD = /[֑-ׇ]/g;

// ---------- interface text ----------

const T = {
  he: {
    title: "לומדים גמרא", subtitle: "דף יומי ללומד",
    home: "בית", shas: "ש״ס",
    sumBtn: "ס", sumTip: "סיכום", sumsOf: m => `סיכומי מסכת ${m}`, noSums: "עוד אין סיכומים במסכת הזו.", toDaf: "לדף",
    dafYomi: "הדף היומי", amudA: "עמוד א", amudB: "עמוד ב",
    continue: "להמשיך מאיפה שעצרתי", continueBtn: "להמשיך", noLast: "עוד לא פתחת דף. אפשר להתחיל מהדף היומי.", recent: "נפתחו לאחרונה",
    browse: "לבחור מסכת ודף",
    loading: "טוען…", loadFail: "לא הצלחנו לטעון את הטקסט.", openSefaria: "לפתוח בספריא",
    offlineFail: "אין חיבור, והעמוד הזה עוד לא נשמר במכשיר.",
    prev: "הקודם", next: "הבא",
    explain: "הסבר", rashi: "רש״י", tosafot: "תוספות",
    flow: "מבנה הסוגיא", flowNote: "סימון אוטומטי לפי הביאור (״ושואלים״, ״ומשיבים״) ולפי מילות המפתח — הצעה, לא פסק.",
    legend: "מה הסימנים אומרים?",
    q_mishnah: "משנה מצוטטת", q_mishnahD: "סוגריים זהובים: הגמרא מביאה משנה (תנן, והתנן)",
    q_baraita: "ברייתא מצוטטת", q_baraitaD: "סוגריים סגולים: הגמרא מביאה ברייתא (תנו רבנן, תניא, מיתיבי)",
    settings: "הגדרות", tools: "כלים",
    sExplainOpen: "פתוח", sExplainTap: "בלחיצה", sExplainOff: "מוסתר",

    sStructure: "מבנה הסוגיא (צבעים)", sColorText: "צביעת הטקסט עצמו לפי המבנה", sNikud: "ניקוד", close: "סגור",
    seder: "סדר",
    lastRead: "נקרא לאחרונה",

    rishonim: "ראשונים", acharonim: "אחרונים", mfOpen: "בספריא",
    musagim: "מושגים", sugyot: "הסוגיות", sumGemara: "הגמרא:", sumHalakha: "להלכה:", sumOther: "שאר הסוגיות בדף",
    sumNote: "סיכום שנכתב מתוך מה שיש בספריא; כל דעה מקושרת למקורה. אם מצאת טעות — לבדוק במקור.",
    fullOn: "מסך מלא", fullOff: "יציאה ממסך מלא",
    hideSide: "הסתר סיכום", showSide: "הצג סיכום", hideFlow: "הסתר מבנה הסוגיא", showFlow: "הצג מבנה הסוגיא",
    viewLines: "שורה אחר שורה", viewPage: "צורת הדף", printed: "הדף המודפס",
    pageNote: "הגמרא באמצע, רש״י לצד הכריכה ותוספות בצד החיצון, כמו בדפוס וילנא. הסידור מחושב מהטקסט, ולכן השורות אינן זהות לדף המודפס. לחיצה על שורה פותחת את ההסבר שלה.",
    vilnaNote: "הדף כמו בדפוס וילנא: כל שורה במקומה ובמילים שבדף המודפס (לפי הסריקה; ייתכנו מעט שורות שזזה בהן מילה). הטקסט מספריא. לחיצה על מילה בגמרא פותחת את ההסבר; מעבר על רש״י או תוספות מאיר את כל הדיבור.",
    torahNote: "הדף כמו בדפוס וילנא, שורה אחר שורה, מתוך פריסת הדף של TorahApp. מעבר על רש״י או תוספות מאיר את כל הדיבור ואת המילים שהוא מפרש. לחיצה על הגמרא פותחת את ההסבר ומסמנת את רש״י ותוספות שעליה; לחיצה על פירוש מסמנת אותו ואת הגמרא שלו.",
    squareLetters: "אותיות מרובעות", rashiLetters: "כתב רש״י",
    scanFail: "לא הצלחנו לטעון את סריקת הדף.",
    scanCredit: "דפוס וילנא של האלמנה והאחים ראם (1880–1886) · סריקה: הספרייה הלאומית, דרך ספריא · לחיצה מגדילה",
  },
  en: {
    title: "Learning Gemara", subtitle: "The daily daf, explained",
    home: "Home", shas: "Shas",
    sumBtn: "S", sumTip: "Summary", sumsOf: m => `${m}: summaries`, noSums: "No summaries in this masechet yet.", toDaf: "Open the daf",
    dafYomi: "Today's Daf Yomi", amudA: "Amud a", amudB: "Amud b",
    continue: "Continue where I left off", continueBtn: "Continue", noLast: "You haven't opened a daf yet. Start with today's daf.", recent: "Recently opened",
    browse: "Choose a tractate and daf",
    loading: "Loading…", loadFail: "Couldn't load the text.", openSefaria: "Open on Sefaria",
    offlineFail: "You're offline and this amud isn't saved on the device yet.",
    prev: "Previous", next: "Next",
    explain: "Explanation", rashi: "Rashi", tosafot: "Tosafot",
    flow: "Structure of the sugya", flowNote: "Marked automatically from the explanation (“the Gemara asks”, “answers”) and the key words — a guide, not a ruling.",
    legend: "What do the colors mean?",
    q_mishnah: "Quoted mishnah", q_mishnahD: "gold brackets: the Gemara quotes a mishnah (tenan, vehatenan)",
    q_baraita: "Quoted baraita", q_baraitaD: "purple brackets: the Gemara quotes a baraita (tanu rabanan, tanya, meitivei)",
    settings: "Settings", tools: "Tools",
    sExplainOpen: "Open", sExplainTap: "On tap", sExplainOff: "Hidden",

    sStructure: "Sugya structure (colors)", sColorText: "Color the text itself by structure", sNikud: "Vowels (nikud)", close: "Close",
    seder: "Seder",
    lastRead: "Last read",

    rishonim: "Rishonim", acharonim: "Acharonim", mfOpen: "On Sefaria",
    musagim: "Key terms", sugyot: "The sugyot", sumGemara: "The Gemara:", sumHalakha: "Halakha:", sumOther: "Other sugyot on this daf",
    sumNote: "A summary written from what Sefaria has; every opinion links to its source. If something looks wrong, check the source.",
    fullOn: "Full screen", fullOff: "Exit full screen",
    hideSide: "Hide summary", showSide: "Show summary", hideFlow: "Hide sugya structure", showFlow: "Show sugya structure",
    viewLines: "Line by line", viewPage: "Page view", printed: "Printed page",
    pageNote: "Gemara in the middle, Rashi toward the binding and Tosafot on the outer side, as in the Vilna Shas. The layout is computed from the text, so its lines don't match the printed page. Tap a line for its explanation.",
    vilnaNote: "The page as the Vilna Shas prints it: every line in its place, with the words of the printed line (read from the scan; a few lines may have a word moved). The text is Sefaria's. Tap a Gemara word for its explanation; Rashi and Tosafot light up a whole comment.",
    torahNote: "The page as the Vilna Shas prints it, line for line, from TorahApp's daf layout. Point at a Rashi or Tosafot to light all of it and the words it explains. Tap the Gemara for its explanation and to mark the Rashi and Tosafot on it; tap a comment to mark it and its Gemara.",
    squareLetters: "Square letters", rashiLetters: "Rashi script",
    scanFail: "Couldn't load the page scan.",
    scanCredit: "Romm Vilna edition (1880–1886) · scan: National Library of Israel, via Sefaria · tap to zoom",
  },
};

// What each line of the sugya is doing. Colors are in app.css (.k-<kind>).
const KINDS = {
  mishnah:    { he: "משנה",   en: "Mishnah",    dHe: "המשנה שהגמרא דנה בה", dEn: "the Mishnah under discussion" },
  statement:  { he: "מימרא",  en: "Statement",  dHe: "דברי אמורא או תנא, פתיחת עניין חדש (גם כשמצטטים מהמשנה), מעשה, או מסקנה (הלכה, תיקו, תיובתא)", dEn: "a teaching of an Amora or Tanna, the opening of a new section (also when it quotes the Mishnah), a story, or a conclusion (halakha, unresolved, refuted)" },
  question:   { he: "שאלה / קושיא", en: "Question / Challenge", dHe: "הגמרא שואלת (מה, מניין, למה) או מקשה על מה שנאמר", dEn: "the Gemara asks what, why or from where, or challenges what was said" },
  answer:     { he: "תירוץ", en: "Answer", dHe: "תשובה לשאלה או יישוב הקושיא", dEn: "answering the question or resolving the challenge" },
  proof:      { he: "ראיה", en: "Proof", dHe: "ראיה ממשנה, מברייתא או מפסוק (תא שמע, דתנן, דתניא, דכתיב)", dEn: "support from a mishnah, a baraita or a verse (come and hear, as we learned, as it is written)" },
  plain:      { he: "המשך",   en: "Continuation", dHe: "המשך הדיון", dEn: "the discussion continues" },
};

// the starting settings; each tool can be switched on or off in the settings (⚙)
const DEFAULTS = { v: 3, lang: "he", view: "lines", explain: "tap", rashi: false, tosafot: false, structure: true, colorText: true, nikud: true, rashiScript: false };
const SAVED = store.get("settings", {});
delete SAVED.level;   // the levels are gone; what a student set by hand stays
delete SAVED.meforshim;   // the daf's summary is always shown when there is one
// settings saved before v2 stored every key, so the old "open" explanations came along with any change:
// start them closed (tap to open) once; a choice made after that is kept
if (!SAVED.v) delete SAVED.explain;
// v3: Rashi and Tosafot start closed (off) too, the same way
if (!(SAVED.v >= 3)) { delete SAVED.rashi; delete SAVED.tosafot; }
delete SAVED.vocab;   // the Aramaic word list is gone (the user found it no help)
let S = Object.assign({}, DEFAULTS, SAVED, { v: DEFAULTS.v });   // saved from now on as this version
const t = (k, ...a) => { const v = T[S.lang][k]; return typeof v === "function" ? v(...a) : v; };
const saveSettings = () => store.set("settings", S);

// ---------- data ----------

let MASECHTOT = [];
const cache = new Map();

async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  cache.set(url, p);
  p.catch(() => cache.delete(url));
  return p;
}

// "Bava Metzia 27a" <-> route "Bava_Metzia.27a"
const toRoute = ref => ref.replace(/ (\d+[ab])$/, ".$1").replace(/ /g, "_");
const fromRoute = r => r.replace(/_/g, " ").replace(/\.(\d+[ab])$/, " $1");
function parseRef(ref) {
  const m = ref.match(/^(.+) (\d+)([ab])$/);
  return m && { m: m[1], daf: +m[2], amud: m[3], idx: (+m[2] - 1) * 2 + (m[3] === "b" ? 1 : 0) };
}
const amudOf = idx => `${Math.floor(idx / 2) + 1}${"ab"[idx % 2]}`;
const masechet = en => MASECHTOT.find(m => m.en === en);
function refName(ref) {
  const p = parseRef(ref); if (!p) return ref;
  if (S.lang === "en") return ref;
  const m = masechet(p.m);
  return `${m ? m.he : p.m} ${gem(p.daf)} ${p.amud === "a" ? "ע״א" : "ע״ב"}`;
}
function neighbour(ref, step) {
  const p = parseRef(ref), m = masechet(p.m); if (!m) return null;
  const idx = p.idx + step, first = parseRef(`x ${m.first}`).idx, last = parseRef(`x ${m.last}`).idx;
  if (idx >= first && idx <= last) return `${p.m} ${amudOf(idx)}`;
  const i = MASECHTOT.indexOf(m) + step, o = MASECHTOT[i];
  return o ? `${o.en} ${step > 0 ? o.first : o.last}` : null;
}

// Guess what a line is doing from its opening words and key phrases.
function classify(txt, mode) {
  if (mode === "mishnah") return "mishnah";
  const s = txt.replace(/^(גמ׳|גמ'|מתני׳|מתני')\s*/, "").replace(/[״"׳']/g, "");
  const starts = (...w) => w.some(x => new RegExp(`^ו?${x}(\\s|[:,.?!]|$)`).test(s));
  const has = (...w) => w.some(x => new RegExp(`(^|\\s|ו|ד)${x}(\\s|[:,.?!]|$)`).test(s));
  const asks = /^[^.!]*\?/.test(s.replace(/\?(?=\s*הוי אומר)/g, ","));   // the opening sentence is a question (not "...? הוי אומר")
  if (starts("מיתיבי", "איתיביה", "איתיבה", "ורמינהו", "רמי", "והתניא", "והתנן", "והא", "מתקיף לה", "מתקיף", "ולטעמיך", "ותסברא", "איני", "פשיטא")) return "question";
  if (starts("תא שמע", "ת״ש", "תש")) return "answer";
  if (starts("או דלמא", "או דילמא", "אלא מעתה")) return "question";   // the other side of a בעיא; "if so, then..."
  // a quoted mishnah or baraita is bracketed (quoteRanges); the line itself is colored by its role
  if (starts("דתניא", "כדתניא", "דתנן", "כדתנן")) return "answer";
  if (starts("תנו רבנן", "תר", "תניא", "תנן", "תנינא") || /^ו?(תנא|תני)( נמי)?:/.test(s) || /^ו?דבי [^:?]{1,30} תנא/.test(s)) return "statement";
  if (has("לא קשיא", "הכא במאי עסקינן", "לא צריכא", "חסורי מיחסרא", "תרגמה")) return "answer";
  if (has("תיובתא", "תיקו", "שמע מינה", "והלכתא", "הלכתא")) return "statement";
  if (starts("אמר לך")) return "answer";   // "the Tanna would tell you..." answers what was just asked
  if (starts("איתמר", "אמר מר", "אמר", "אמרי", "א״ר", "אר")) return "statement";
  if (starts("לעולם", "אלא", "שאני", "אי בעית אימא", "איבעית אימא", "דילמא")) return "answer";
  if (has("קשיא", "הכי השתא", "אמאי", "קשיין אהדדי")) return "question";
  if (starts("מעשה", "ההוא", "ההיא", "הוה עובדא")) return "statement";
  if (/^(רב|רבי|רבא|רבה|אביי|שמואל|רבינא|מר)\s[^.:?]*\s(הוה|הוו)\s/.test(s)) return "statement";   // "רב נחמן ... הוו קאזלי"
  if (has("מסייע ליה", "תניא נמי הכי", "דיקא נמי")) return "answer";
  if (asks) return "question";
  if (has("דכתיב", "שנאמר", "אמר קרא", "ילפינן")) return "answer";
  if (/^(גמ׳|גמ')/.test(txt)) return "statement";   // the Gemara opening on the Mishnah
  return "plain";
}

// Where each line's Mishnah/Gemara mode starts and what it is doing, line by line; `start` is
// how the amud before ended, so a sentence or a Mishnah running over the page keeps its color.
function modeOf(mode, core0, enHtml) {
  // the daf's own Mishnah opens with the heading מתני׳ (and the Gemara with גמ׳), abbreviated;
  // "מתני ליה רבי אלעזר לבריה" (he taught it to his son) is the Gemara going on
  // Sefaria's English heads the line "MISHNA:" / "GEMARA:" (capitals, first); "the mishna:"
  // inside a sentence is the Gemara talking about it
  const en0 = enHtml.replace(/<[^>]+>/g, "").trim();
  if (/^MISHNA:/.test(en0) || /^מתני[׳']/.test(core0)) mode = "mishnah";
  if (/^GEMARA:/.test(en0) || /^גמ[׳']/.test(core0)) mode = "gemara";
  return mode;
}
// What an amud starts with when nothing before it says. Every masechet opens with its Mishnah,
// and in many of them (Berakhot, Eruvin, Yevamot...) Sefaria has no heading מתני׳ there.
function startMode(ref) {
  const p = parseRef(ref), m = masechet(p.m);
  return m && m.first === `${p.daf}${p.amud}` ? "mishnah" : "gemara";
}
// The English marks the start of a new section with "§"; the explanation of a line quoted from
// the Mishnah to discuss it opens "שנינו במשנה".
const newSection = s => /^\s*§/.test(s.en.replace(/<[^>]+>/g, "")) ||
  /^\s*([א-ת]{1,2}\s+)?(ו?עוד )?שנינו (עוד )?ב(משנה|משנתנו)(?![א-ת])/.test((s.st || "").replace(/<[^>]+>/g, "").replace(NIKUD, ""));
function settle(segs, startPrev) {
  // a line that opens by answering the question the line before left open is an answer
  segs.forEach((s, i) => {
    const p = segs[i - 1];
    s.cues = s.hadran || s.kind === "mishnah" ? [] : cuesOf(s.txt, s.st, s.en);
    // A new section starts afresh, whatever the line before was doing: its opening (a line quoted
    // from the Mishnah, a sage's words) is a statement, unless it is itself a question.
    const fresh = s.fresh = !s.hadran && s.kind !== "mishnah" && newSection(s);
    if (fresh && !(s.cues[0] && s.cues[0].at === 0 && s.cues[0].k === "question")) {
      if (s.cues[0] && s.cues[0].at === 0) s.cues.shift();
      s.cues.unshift({ at: 0, k: "statement" });
    }
    if (s.cues.length && s.cues.at(-1).at === Infinity) s.tail = s.cues.pop().k.replace("?", "") || null;
    s.prev = s.hadran || fresh ? null : p ? (p.tail || partsOf(p).at(-1)[1]) : startPrev;
    // "ושואלים:" closing the explanation of the line before speaks of this one
    if (p && p.tail && !fresh && !s.hadran && s.kind !== "mishnah" && !(s.cues[0] && s.cues[0].at === 0)) s.cues.unshift({ at: 0, k: p.tail });
    const first = partsOf(s).map(x => x[1]);
    if (s.cues.length || s.kind === "answer") { s.kind = first.find(k => k !== "plain") || "plain"; return; }
    if (s.kind === "plain" && !s.hadran) s.kind = first.find(k => k !== "plain") || "plain";
    else if (s.kind === "statement" && (first[0] === "answer" || first[0] === "proof")) s.kind = first[0];
  });
}
// ---- what the explanation says each phrase is doing ----
// The Steinsaltz sets the Gemara's own words in bold and says between them what comes next:
// "ושואלים: <b>וסמיכה גופה מנלן</b> ... ומשיבים: <b>תלת</b> ...". So where a bold word follows
// such a cue, that word of the line is where a question or an answer starts. A cue marked "?"
// (דוחים, מציעים, מסבירים) introduces either one: it is a question when its words ask or
// challenge, otherwise an answer. After "מבררים" (they clarify) a new part starts, and its own words
// say what it is. The last cue before the bold words is the one that counts.
const CUES = [
  [/(^|[^א-ת])ו?(שואלים|מקשים|תמהים|תוהים|שואל|מקשה|לשאול|(?<!אין )להקשות|לתמוה|(וצדדי|צדדי|והסבר|הסבר) (ה?שאלה|ה?בעיה|ה?ספק))(?![א-ת])/g, "question"],
  [/(^|[^א-ת])ו?(משיבים|מתרצים|עונים|משיב|מתרץ|השיב|השיבו|תירץ|תירצו|להשיב|לתרץ|תשובה)(?![א-ת])/g, "answer"],
  [/(^|[^א-ת])ו?(מביאים|מביא|מציעים|הביאו) (לכך |לזה |לדבר )?(ראיה|הוכחה|סיוע)(?![א-ת])/g, "proof"],
  [/(^|[^א-ת])ו?(דוחים|מציעים|מסבירים|דוחה|לדחות)(?![א-ת])/g, "answer?"],
  [/(^|[^א-ת])ו?(מבררים|לברר)(?![א-ת])/g, "?"],
];
// the English opens a line the same way; used only when the Hebrew has no cue there
const CUES_EN = [
  [/\bGemara (then |further |also )?(asks|challenges|objects|questions|wonders|is puzzled|inquires|raises (a|an|another) (dilemma|objection|contradiction|question|difficulty))\b/g, "question"],
  [/\bGemara (then |further |also )?(answers|replies|resolves)\b/g, "answer"],
  [/\b(answered|replied)\b[^.]*:\s*$/g, "answer"],                  // "Rav Dimi answered: ..."
  [/\bGemara (then |further |also )?(responds|rejects|refutes|explains|suggests|counters)\b/g, "answer?"],
];
function lastCue(gap, cues) {
  let best = null;
  for (const [re, k] of cues) for (const m of gap.matchAll(re)) if (!best || m.index >= best.i) best = { i: m.index, k };
  return best && best.k;
}
const letters = s => s.replace(NIKUD, "").replace(/ר['׳](?![א-ת])/g, "רבי").replace(/[^א-ת]/g, "");
const wordsOf = s => [...s.matchAll(/[^\s־—–]+/g)].map(m => ({ at: m.index, w: letters(m[0]) })).filter(x => x.w);
// the explanation as the Gemara's words in it, each with the text of the explainer before it
function boldWords(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html"), out = [];
  let gap = "";
  (function walk(n, bold) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) {
        if (!bold) gap += c.textContent;
        else for (const x of wordsOf(c.textContent)) { out.push({ w: x.w, gap }); gap = ""; }
      } else if (c.tagName !== "SMALL") walk(c, bold || c.tagName === "B" || c.tagName === "STRONG");   // <small>: a word's translation
    }
  })(doc.body.firstChild, false);
  return { words: out, rest: gap };
}
// the same word, or the same but for a prefix the explanation left out of the bold (ש<b>אמר</b>)
const bare = w => w.replace(/(?!^)[וי]/g, "");
function sameWord(a, b) {
  a = bare(a); b = bare(b);
  return a === b ? 2 : a.length > 1 && b.length > 1 && (a.endsWith(b) || b.endsWith(a)) && Math.abs(a.length - b.length) < 3 ? 1 : 0;
}
function cuesOf(txt, st, en) {
  const line = wordsOf(txt), out = [];
  if (st && line.length) {
    const { words, rest } = boldWords(st), n = words.length, m = line.length;
    // the best in-order match of the bold words to the line's
    const best = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      const same = sameWord(words[i].w, line[j].w);
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], same && same + best[i + 1][j + 1]);
    }
    const to = new Array(n).fill(-1);
    for (let i = 0, j = 0; i < n && j < m;) {
      const same = sameWord(words[i].w, line[j].w);
      if (same && best[i][j] === same + best[i + 1][j + 1]) to[i++] = j++;
      else if (best[i][j] === best[i + 1][j]) i++; else j++;
    }
    let done = -1;            // the last word of the line matched so far
    words.forEach((x, i) => {
      const k = lastCue(x.gap, CUES);
      if (k) {
        let q = i; while (q < n && to[q] < 0) q++;
        // words that didn't match, just before one that did, still belong to the new part
        const at = q < n && q - i < 4 ? (i === 0 ? 0 : Math.max(done + 1, to[q] - (q - i))) : -1;
        if (at >= 0) out.push({ at: at === 0 ? 0 : line[at].at, k: k === "proof" ? "answer" : k, proof: k === "proof" });
      }
      if (to[i] >= 0) done = to[i];
    });
    const k = lastCue(rest, CUES);
    // only when it ends the explanation: "...ושואלים:"
    if (k && /(שואלים|מקשים|משיבים|מתרצים|מבררים)[^א-ת]*$/.test(rest)) out.push({ at: Infinity, k });
  }
  if (en && !(out[0] && out[0].at === 0)) {
    const k = lastCue(en.split(/<b>/)[0].replace(/<[^>]+>/g, ""), CUES_EN);
    if (k) out.unshift({ at: 0, k });
  }
  // two cues at one word: the later one counts
  return out.filter((c, i) => !(out[i + 1] && out[i + 1].at === c.at));
}
// The answers of a line are then told apart: bringing a source (תא שמע, דתנן, דתניא, דכתיב) is a proof.
const SOURCE = /^ו?ל?(תא שמע|ת״ש|תניא נמי הכי|מסייע ליה|סייעתא|כ?ד(?:תנן|תניא|תנינא|כתיב|תנו רבנן)|שנאמר|אמר קרא|דאמר קרא|אמר רחמנא|נאמר)(?![א-ת])/;
const SOURCE_IN = /(?<=[\s—])ו?ל?(תא שמע|ת״ש|תניא נמי הכי|כ?ד(?:תנן|תניא|תנינא|כתיב)|שנאמר|אמר קרא|דאמר קרא)(?![א-ת])/;
const VERSE = /^ו?(כ?דכתיב|שנאמר|ד?אמר קרא|אמר רחמנא|נאמר)(?![א-ת])/;
function proofs(ps, prev, cues) {
  const out = [];
  let last = prev, at = 0;
  for (const [b, k] of ps) {
    const start = at; at += b.length;
    if (k !== "answer") { out.push([b, last = k]); continue; }
    // b without its nikud, and where each of its letters is in b
    let s = ""; const map = [];
    for (let i = 0; i < b.length; i++) if (!/[\u0591-\u05C7]/.test(b[i])) { s += b[i]; map.push(i); }
    map.push(b.length);
    const lead = s.match(/^\s*((גמ׳|גמ')\s*)?/)[0].length, head = s.slice(lead);
    const cue = cues.find(c => c.at === start);
    // the rest of a baraita or mishnah brought as a proof is still the proof
    const goesOn = last === "proof" && !cue && classify(head.replace(/\s+$/, ""), "gemara") === "plain";
    let from = SOURCE.test(head) || goesOn || cue && cue.proof ? 0 : -1;
    if (from < 0) { const m = SOURCE_IN.exec(s); if (m) from = m.index; }
    // "מאי טעמא? אמר קרא...", "מנלן? אמר רבי יונתן, אמר קרא...": a verse that is itself the reply to
    // the question is the answer (the user's choice); one that backs up an answer is a proof
    if (from >= 0 && !goesOn && (last === "question" || cue && !cue.proof) && VERSE.test(s.slice(from).trim().replace(/^(גמ׳|גמ')\s*/, "")) &&
        (from <= lead || /^\s*ו?(אמר|אמרי|א״ר|אר)\s[^:.?!״]{2,60}[,:]\s*$/.test(s.slice(lead, from)))) {
      const next = /(?<=[\s—])ו?ל?(תא שמע|ת״ש|תניא נמי הכי|כ?ד(?:תנן|תניא|תנינא))(?![א-ת])/.exec(s.slice(from));
      from = next ? from + next.index : -1;
    }
    if (from < 0) { out.push([b, last = "answer"]); continue; }
    // the same with a dash for the question mark: "מאי טעמיה דרבי נתן — דכתיב..."
    if (from > 0 && VERSE.test(s.slice(from)) && /^ו?(מאי טעמ|מנלן|מנא לן|מאי קרא)[^.?!]*—\s*$/.test(s.slice(lead, from))) {
      out.push([b.slice(0, map[from]), "question"], [b.slice(map[from]), last = "answer"]);
      continue;
    }
    // a verse is proof to the end of its sentence, or until the argument picks up again
    let to = s.length;
    if (VERSE.test(s.slice(from).trim())) {
      const end = /[.?!](?=\s+\S)|,(?=\s+(ואי|אלא|ואם|והכא|והאי)\s)/.exec(s.slice(from));
      if (end) to = from + end.index + 1;
    }
    if (from > 0) out.push([b.slice(0, map[from]), "answer"]);
    out.push([b.slice(map[from], map[to]), last = "proof"]);
    if (to < s.length) out.push([b.slice(map[to]), last = "answer"]);
  }
  return out;
}
const partsOf = seg => {
  const cues = seg.cues || [], asAnswer = k => k === "proof" ? "answer" : k;
  return proofs(parts(seg.txt, asAnswer(seg.kind), asAnswer(seg.prev), cues), seg.prev, cues);
};

// Sefaria answers "no text" for Tamid 25b as a page, but gives its lines (three) when asked for lines
const gemaraUrl = u => `${API}/v3/texts/${u === "Tamid.25b" ? "Tamid.25b.1-20" : u}?version=hebrew&version=english`;

// How an amud ends: its mode and what its last line is doing (for the amud after it).
async function amudEnd(ref) {
  const u = ref.replace(/ (\d+[ab])$/, ".$1").replace(/ /g, "_");
  const [base, st] = await Promise.all([
    getJSON(gemaraUrl(u)),
    getJSON(`${API}/v3/texts/Steinsaltz_on_${u}`).catch(() => null)]);
  const st0 = st && (st.versions || []).find(v => v.language === "he");
  const he = base.versions.find(v => v.language === "he"), en = base.versions.find(v => v.language === "en");
  let mode = startMode(ref);
  const segs = he.text.map((h, i) => {
    const txt = plain(h), core0 = txt.replace(NIKUD, "");
    mode = modeOf(mode, core0, en && en.text[i] || "");
    const hadran = /^הדרן/.test(core0);
    return { txt, hadran, en: en && en.text[i] || "", st: st0 && st0.text[i] || "", kind: hadran ? "plain" : classify(core0, mode) };
  });
  settle(segs, null);
  const last = segs.at(-1);
  return { mode: last.hadran ? "gemara" : mode, prev: last.hadran ? null : (last.tail || partsOf(last).at(-1)[1]) };
}

// A line often carries a question and its answer together ("מאי טעמא? משום ד..."). Split it
// after each "?" or "!" so only the asking is colored as a question and what follows as the
// answer. `prev` is how the line before ended: a line that opens by answering a question
// left open there ("אמר לך: ...", "אמר רבא: ...") is an answer, not a new statement.
const QUOTES = /^ו?(מיתיבי|איתיביה|איתיבה|ורמינהו|רמי|והתניא|והתנן|והא)(\s|[:,]|$)/;   // a challenge that quotes a source
const ASKWORD = /(^|\s)ו?(מנא|מנלן|מנליה|מנלהו|מאי|היכי|היכא|אמאי|למה|מה|מנין|היאך|כיצד|מי|וכי|לימא|ולימא)(\s|[,?]|$)/;
const REPLY = /^ו?(אמר|אמרי|א״ר|אר)(\s|:)/;   // someone speaks up: after a question, that is the answer
const CLOSE = /(^|\s)ו?(תיובתא|תיקו|הלכתא|והלכתא|שמע מינה|ש״מ)(\s|[:,.?!]|$)/;
function pieces(txt) {
  const out = [];
  for (const b of txt.split(/(?<=[?!])(?=\s)/)) {
    // "ילפי מקדשים, וקדשים גופייהו מנלן?" - an answer, then the next question after a comma
    let cut = -1;
    if (/\?\s*$/.test(b))
      for (let i = b.lastIndexOf(", "); i > 0; i = b.lastIndexOf(", ", i - 1)) {
        const head = b.slice(0, i).replace(NIKUD, ""), tail = b.slice(i + 1).replace(NIKUD, "").trim();
        if (ASKWORD.test(head)) break;
        if (/^ו/.test(tail) && ASKWORD.test(tail)) { cut = i + 1; break; }
      }
    // "בכור נאכל... למימרא דלשנה דידיה מנינן. מנא הני מילי?" - only the last sentence asks
    if (cut < 0 && /[?!]\s*$/.test(b)) cut = b.lastIndexOf(". ") + 1;
    if (cut > 0) out.push(b.slice(0, cut), b.slice(cut)); else out.push(b);
  }
  return out;
}
function askingClause(b) {
  let s = ""; const map = [];
  for (let i = 0; i < b.length; i++) if (!/[\u0591-\u05C7]/.test(b[i])) { s += b[i]; map.push(i); }
  if (!/^\s*((גמ׳|גמ')\s*)?ו?(אמר|אמרי|א״ר|איתמר|תנו רבנן|תניא|יתיב|הוה|מעשה|דרש|תני|תנן)(\s|:)/.test(s)) return 0;
  const first = s.indexOf(":"), cuts = [...s.matchAll(/[,:.—]\s+(?=\S)/g)].map(m => m.index + m[0].length);
  const asks = cuts.filter(c => ASKWORD.test(s.slice(c)));
  const why = cuts.find(c => /^ו?ד?אי (סלקא|לא|אמרת)/.test(s.slice(c)) && c > first + 2);
  const cut = why || asks.at(-1) || s.lastIndexOf(": ") + 2;
  // a bare "אמר רב הונא:" before the question isn't a statement of its own
  return cut > 1 && (cut > first + 2 || !/^\s*ו?(אמר|אמרי|א״ר)\s/.test(s)) ? map[cut] : 0;
}
function parts(txt, kind, prev, cues = []) {
  if (kind === "mishnah" || !txt) return [[txt, kind]];
  // the line is cut where the explanation says a question or an answer starts, then at "?" and "!"
  const at = [...new Set([0, ...cues.map(c => c.at)])], ps = [], said = [];
  at.forEach((x, i) => pieces(txt.slice(x, at[i + 1])).forEach((b, j) => {
    if (j > 0 && !b.trim()) { ps[ps.length - 1] += b; return; }     // the space before the next part
    ps.push(b); said.push(j === 0 ? (cues.find(c => c.at === x) || {}).k : null);
  }));
  // "אמר אביי: כל מילתא... מהני, דאי סלקא דעתך לא מהני — אמאי לקי?" opening a section: the
  // statement, and then only its closing clause asks
  if (said[0] === "statement" && /\?\s*$/.test(ps[0])) {
    const cut = askingClause(ps[0]);
    if (cut > 0) { ps.splice(0, 1, ps[0].slice(0, cut), ps[0].slice(cut)); said.splice(1, 0, "question"); }
  }
  const out = [];
  let quoting = false, last = prev, held = [];
  ps.forEach((b, j) => {
    const s = b.trim().replace(NIKUD, "").replace(/^(גמ׳|גמ')\s*/, "");
    const was = quoting;
    if (j === 0 || QUOTES.test(s)) quoting = QUOTES.test(s);
    // "...אלמא X הוא!" or "מאי לאו...?" closes the challenge; what follows answers it
    if (/!\s*$/.test(b) || /מאי לאו/.test(s)) quoting = false;
    // "איזוהי שנה...? הוי אומר...", "יכול...? תלמוד לומר..." ask only to answer themselves:
    // colored like their own answer
    if (j + 1 < ps.length && /^\s*(הוי אומר|תלמוד לומר|ת״ל)/.test(ps[j + 1].replace(NIKUD, ""))) { out.push([b, null]); held.push(j); return; }
    // the source a challenge ends with ("תיקשי לך קרא! דכתיב...") is still the challenge
    const goesOn = j > 0 && last === "question" && /!\s*$/.test(ps[j - 1]) && /^(דכתיב|דתנן|דתניא|שנאמר)(\s|[:,])/.test(s);
    let k;
    if (said[j] === "question" || said[j] === "answer" || said[j] === "statement" && !/[?!]\s*$/.test(b)) { out.push([b, last = said[j]]); held.forEach(h => out[h][1] = last); held = []; return; }
    if (goesOn) { out.push([b, "question"]); return; }
    if (said[j] === "answer?" && !/[?!]\s*$/.test(b) && classify(s, "gemara") !== "question") { out.push([b, last = "answer"]); return; }
    if (/\?\s*$/.test(b)) k = "question";
    // "איפוך אנא!", "והאנן ׳נשר׳ תנן!", "ליתני...!" - an exclamation challenges
    else if (/!\s*$/.test(b) && !/^ו?(אלא(?! מעתה)|לעולם|לא קשיא|שאני|הכא במאי)(\s|[:,]|$)/.test(s)) k = "question";
    else k = j === 0 && kind !== "question" ? kind : classify(s, "gemara");
    if (last === "question" && k !== "question") {
      // the rest of a quoted baraita is still the challenge; otherwise it is the answer
      if (k === "plain") k = was && quoting ? "question" : "answer";
      else if (k === "statement" && REPLY.test(s) && !CLOSE.test(s)) k = "answer";
    // more of the same answer, or of a statement going on into the next line (a baraita, a story)
    } else if (k === "plain" && last && last !== "mishnah" && (j > 0 || last === "answer" || last === "statement")) k = last;
    held.forEach(h => out[h][1] = k); held = [];
    out.push([b, k]);
    last = k;
  });
  return out;
}

// Where the Gemara quotes a mishnah (תנן) or a baraita (תניא, מיתיבי...): from after the
// colon of the opening formula to where the Gemara's own Aramaic picks up again.
// "דתנן", "כדתניא", "לכדתנן" bring a source in mid-sentence too, the others only where a clause starts.
const INTRO = /(?<=^|[.?!:,]\s+|\s—\s+|^גמ׳\s+|\s(?=ו?ל?כ?ד(?:תנן|תניא|תנינא|תני)[\s:,]))(ו?ל?(?:כד|ד)?(?:תנו רבנן|ת״ר|תניא|תנן|תנינא|תנא|תני|מיתיבי|איתיביה|איתיבה|ורמינהו|והתניא|והתנן|תא שמע|ת״ש)(?:\s[^:.?!״]{0,40}?)?):\s*/g;
const BACK = /,(?=\s+(?:אלמא|הא לא|הא קודם|אבל קודם שנ)[\s,])|(?:[.?!]|\s—)(?=\s+ו?\[?(?:טעמא|הא|דילמא|דלמא|או דלמא|או דילמא|אי נמי|התם|הכי|הני|תסתיים|אימורי|תהוי|דאי|דהא|דכיון|ש?מסייע ליה|אמר רבינא|אמר רבה|אמר רב\s|שאני|אשה נמי|מאי|אלמא|קתני|מדקתני|אי אמרת|בשלמא|קשיא|תיובתא|שמע מינה|ש״מ|הכא במאי|תרגמה|לימא|מכלל|תיקו|לא,|אלא|אמרי|אמר רב |אמר רבא|אמר אביי|אמר ליה|הכי קאמר|והא|מי כתיב|ואי|איני|למימרא|היינו|ותו|אמאי)[\s,:.?!])/g;
function quoteRanges(txt) {
  let s = "";
  const map = [];
  for (let i = 0; i < txt.length; i++) if (!/[֑-ׇ]/.test(txt[i])) { s += txt[i]; map.push(i); }
  map.push(txt.length);
  const out = [];
  INTRO.lastIndex = 0;
  for (let m; (m = INTRO.exec(s));) {
    const from = m.index + m[0].length;
    // "מיתיבי: ״הבקר אור...״" brings a verse, not a mishnah or baraita: no brackets
    // (nor do "תנא אקרא קאי, דכתיב: ״בשכבך״" and "לתני: ״משעת...״")
    if (/כתיב|שנאמר|קרא/.test(m[1]) || s[from] === "״" && !/תניא|תנן|תנו רבנן|ת״ר/.test(m[1])) continue;
    let to = s.length;
    BACK.lastIndex = from;
    const b = BACK.exec(s);
    if (b) to = b.index + (b[0][0] === " " ? 0 : 1);
    while (to > from && /\s/.test(s[to - 1])) to--;
    if (to - from > 3) out.push({ from: map[from], to: map[to], src: /תנן|תנינא/.test(m[1]) ? "mishnah" : "baraita" });
    INTRO.lastIndex = Math.max(to, m.index + 1);
  }
  return out;
}
// The quotes of every line of an amud (seg.quotes). A source that runs to the end of its line can
// go on in the next ones: "״של זו בזו...״", "רבי יעקב אומר: ...". Then only its last line closes it.
function setQuotes(segs) {
  let open = null;
  for (const s of segs) {
    s.quotes = s.kind === "mishnah" || s.hadran ? [] : quoteRanges(s.txt);
    const bare = s.txt.replace(NIKUD, "");
    const more = open && !s.fresh && !s.hadran && s.kind !== "mishnah" && !(s.cues[0] && s.cues[0].at === 0) && !(s.quotes[0] && s.quotes[0].from < 25) &&
      (/^״/.test(bare) || /^ו?(\S+ ){1,5}?(אומר|אומרים)(:|\s)/.test(bare)) && !/[?!]/.test(bare.split(/[.:]/)[0]);
    if (more) {
      BACK.lastIndex = 0;
      const b = BACK.exec(bare), end = b ? b.index + (b[0][0] === " " ? 0 : 1) : bare.length;
      let to = 0;               // the same place in the pointed text
      for (let n = 0; to < s.txt.length && n < end; to++) if (!/[\u0591-\u05C7]/.test(s.txt[to])) n++;
      while (to < s.txt.length && /[\u0591-\u05C7]/.test(s.txt[to])) to++;
      open.goesOn = true;
      s.quotes = s.quotes.filter(q => q.from >= to);
      s.quotes.unshift({ from: 0, to, src: open.src, goneOn: true });
    }
    const last = s.quotes.at(-1);
    open = last && !s.txt.slice(last.to).trim() ? last : null;
  }
}

// The end of one perek (הדרן) and the start of the next stand out from the text around them.
const perekClass = seg => seg.hadran ? " hadran" : seg.opening ? " perek-start" : "";

// The line of Gemara, colored part by part, with corner brackets around quoted sources
// (the same marks as the tikkun's half-page corners): gold for a mishnah, purple for a baraita.
function coloredLine(seg) {
  const ps = partsOf(seg), qs = S.structure || S.colorText ? seg.quotes || [] : [];
  const cuts = new Set([0, seg.txt.length]);
  let at = 0;
  const spans = ps.map(([txt, k]) => { const p = { a: at, b: at + txt.length, k }; at = p.b; cuts.add(p.a); return p; });
  qs.forEach(q => { cuts.add(q.from); cuts.add(q.to); });
  const open = seg.opening ? seg.txt.indexOf(seg.opening) : -1;
  if (open >= 0) { cuts.add(open); cuts.add(open + seg.opening.length); }
  const pos = [...cuts].sort((x, y) => x - y), out = [];
  const mark = (x, end) => qs.filter(q => (end ? q.to : q.from) === x && !(end ? q.goesOn : q.goneOn))
    .forEach(q => out.push(el("span", { class: `qb ${end ? "close" : "open"} q-${q.src}`, "aria-hidden": "true" })));
  for (let j = 0; j < pos.length - 1; j++) {
    const x = pos[j], y = pos[j + 1];
    mark(x, true); mark(x, false);
    const k = spans.find(p => p.a <= x && x < p.b).k;
    const bit = gemaraLine(seg.txt.slice(x, y));
    out.push(el("span", { class: "part k-" + k }, x === open ? el("strong", { class: "perek-open" }, bit) : bit));
  }
  mark(seg.txt.length, true);
  return out;
}

// "אמר רב יהודה אמר שמואל: ..." -> who said it, and what
function speaker(txt) {
  const m = txt.match(/^ו?(?:אמר|אמרי)\s+([^:?!]{2,60}?):\s*(.+)$/);
  if (!m || /^(ליה|להו|לה|לך|מר|ליה רב)(\s|$)/.test(m[1]) || m[1].split(" ").length > 8) return null;
  return { who: m[1].trim(), said: m[2].split(" ").slice(0, 14).join(" ") };
}

async function loadAmud(ref) {
  const u = ref.replace(/ (\d+[ab])$/, ".$1").replace(/ /g, "_");
  const opt = url => getJSON(url).catch(() => null);
  const before = neighbour(ref, -1);
  const [base, st, ra, to, end] = await Promise.all([
    getJSON(gemaraUrl(u)),
    opt(`${API}/v3/texts/Steinsaltz_on_${u}`),
    opt(`${API}/v3/texts/Rashi_on_${u}`),
    opt(`${API}/v3/texts/Tosafot_on_${u}`),
    before && parseRef(before).m === parseRef(ref).m ? amudEnd(before).catch(() => null) : null,
  ]);
  const ver = (d, lang) => d && (d.versions || []).find(v => v.language === lang);
  const he = ver(base, "he"), en = ver(base, "en");
  if (!he || !Array.isArray(he.text) || !he.text.length) throw new Error("no text");
  const st0 = ver(st, "he"), ra0 = ver(ra, "he"), to0 = ver(to, "he");
  const list = x => Array.isArray(x) ? x.flat(Infinity).filter(Boolean) : x ? [x] : [];
  let mode = end ? end.mode : startMode(ref);
  const segs = he.text.map((h, i) => {
    const txt = plain(h), core0 = txt.replace(NIKUD, "");
    const enHtml = en && en.text[i] || "";
    mode = modeOf(mode, core0, enHtml);
    // Sefaria sets "הדרן עלך..." as a line of its own, and the first words of a perek in <big>
    // (מתני׳ and גמ׳ are in <big> too, so skip those)
    const hadran = /^הדרן/.test(core0);
    const big = (h.match(/<big>.*?<\/big>/g) || []).map(plain).find(b => !/^(מתני|גמ)/.test(b.replace(NIKUD, "")));
    const opening = !hadran && big && txt.includes(big) ? big : null;
    return {
      // Steinsaltz numbers its paragraphs with a big Hebrew letter ("<big>ב גמרא</big>"); drop it
      i, txt, en: enHtml, st: (st0 && st0.text[i] || "")
        .replace(/(<big>(?:<[^>]+>)*)[א-ת]{1,3}(?:\s+|(?=<))/g, "$1").replace(/<big>(<[^>]+>)*(<\/[^>]+>)*<\/big>\s*/g, ""),
      rashi: list(ra0 && ra0.text[i]), tosafot: list(to0 && to0.text[i]),
      hadran, opening,
      kind: hadran ? "plain" : classify(core0, mode), speaker: mode === "gemara" ? speaker(core0) : null,
    };
  });
  settle(segs, end && end.mode === "gemara" ? end.prev : null);
  setQuotes(segs);
  return { ref: (base.ref || ref).replace(/:.*$/, ""), segs };
}

// ---------- where the student stopped ----------

// the last 10 amudim opened, newest first (older saves kept only the last one)
const P0 = store.get("progress", {});
let P = { recent: (P0.recent || (P0.last ? [P0.last] : [])).slice(0, 10) };
function opened(ref) {
  P.recent = [ref, ...P.recent.filter(r => r !== ref)].slice(0, 10);
  store.set("progress", P);
}

// ---------- views ----------

const view = () => $("#view");
function setView(...kids) { const v = view(); v.replaceChildren(...kids); window.scrollTo(0, 0); }
const loadingBox = () => el("p", { class: "muted center" }, t("loading"));

async function homeView() {
  // the daf yomi and where the student stopped sit in a margin beside the tractate list
  const daf = el("section", { class: "card today" }, el("h2", {}, t("dafYomi")), loadingBox());
  const [last, ...older] = P.recent;
  const go = el("section", { class: "card go" },
    el("h2", {}, t("continue")),
    last ? [el("p", { class: "go-name" }, refName(last)), el("a", { class: "btn", href: "#daf/" + toRoute(last) }, t("continueBtn"))]
      : el("p", { class: "muted" }, t("noLast")),
    older.length ? [el("h3", {}, t("recent")),
      el("ol", { class: "recent" }, older.map(ref => el("li", {}, el("a", { href: "#daf/" + toRoute(ref) }, refName(ref)))))] : null);

  setView(el("div", { class: "home" }, el("aside", { class: "home-side" }, daf, go), shasList()));
  // "#shas" (the old tab, and the link back from a tractate) opens home at the tractate list
  if (location.hash === "#shas") $("#shas").scrollIntoView();

  try {
    const cal = await getJSON(`${API}/calendars?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jerusalem")}`);
    const item = cal.calendar_items.find(i => i.title.en === "Daf Yomi");
    const name = item.ref;   // "Bekhorot 27"
    daf.replaceChildren(el("h2", {}, t("dafYomi")),
      el("p", { class: "daf-name" }, S.lang === "he" ? item.displayValue.he : item.displayValue.en),
      el("div", { class: "amud-btns" }, ["a", "b"].map(a => {
        const ref = `${name}${a}`;
        return el("a", { class: "btn big", href: "#daf/" + toRoute(ref) }, t(a === "a" ? "amudA" : "amudB"));
      })));
    prefetchUpcoming();
  } catch (err) {
    daf.replaceChildren(el("h2", {}, t("dafYomi")), el("p", { class: "muted" }, navigator.onLine ? t("loadFail") : t("offlineFail")),
      el("a", { href: "#shas" }, t("browse")));
  }
}



// Save the next two days' dafim on the device, so the student can learn offline.
async function prefetchUpcoming() {
  if (!navigator.onLine || !("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
  for (const off of [1, 2]) {
    const [y, m, d] = today(off).split("-");
    try {
      const cal = await getJSON(`${API}/calendars?year=${+y}&month=${+m}&day=${+d}`);
      const item = cal.calendar_items.find(i => i.title.en === "Daf Yomi");
      for (const a of ["a", "b"]) await loadAmud(item.ref + a).catch(() => {});
    } catch (err) { return; }
  }
}

let shownRef = null;
async function amudView(ref) {
  if (ref !== shownRef) resetFolds();   // a new amud; switching views keeps what was folded
  shownRef = ref;
  pageWords = null;
  setView(loadingBox());
  let amud;
  try { amud = await loadAmud(ref); }
  catch (err) {
    setView(el("section", { class: "card" }, el("h2", {}, refName(ref)),
      el("p", {}, navigator.onLine ? t("loadFail") : t("offlineFail")),
      el("a", { class: "btn", href: `https://www.sefaria.org/${toRoute(ref)}`, rel: "noopener", target: "_blank" }, t("openSefaria")),
      navButtons(ref)));
    return;
  }
  opened(ref);
  const sum = await getJSON(summaryUrl(ref)).catch(() => null);
  MUSAGIM = ((sum && sum.musagim) || []).filter(m => m.amud === parseRef(ref).amud);

  const head = el("div", { class: "reader-head" }, el("h2", {}, refName(ref)), ravButton(ref), fullButton());
  const views = el("div", { class: "reader-views" },
    el("div", { class: "seg-switch view-switch" }, [["lines", t("viewLines")], ["page", t("viewPage")]].map(([v, label]) =>
      el("button", { type: "button", class: S.view === v ? "on" : "", onclick: () => { S.view = v; saveSettings(); amudView(ref); } }, label))),
    el("button", { type: "button", class: "btn ghost", onclick: () => scanSheet(ref) }, t("printed")));

  if (S.view === "page") {
    const here = location.hash, moved = () => location.hash !== here || S.view !== "page";
    const show = page => {
      setView(el("section", { class: "reader" + (S.colorText ? " colortext" : "") }, head, views, page.tools || null, readerMain(ref, [colorKey(), page.el]), navButtons(ref)));
      return page.draw();
    };
    const layout = await torahLayout(ref);
    if (moved()) return;
    if (layout) {
      try { await show(torahView(amud, ref, layout)); return; }
      catch (err) { console.warn("daf layout", err); if (moved()) return; }
    }
    // no layout (offline, or the page isn't published): the page made from the scan, or the computed one
    const vilna = await getJSON(vilnaUrl(ref)).catch(() => null);
    if (moved()) return;
    show(vilna ? vilnaView(amud, ref, vilna) : dafView(amud, ref));
    return;
  }
  const lineBody = () => {
    const segs = el("div", { class: "segs" + (S.structure ? " structured" : "") }, amud.segs.map(seg => segView(seg)));
    linkCommentary(amud, segs);
    return el("div", { class: "reader-body" + (S.structure ? "" : " no-flow") }, S.structure ? flowMap(amud) : null, segs);
  };
  let body = lineBody();
  // the explanation, Rashi and Tosafot belong to the line-by-line view, so they are chosen here
  // (not in ⚙); a change redraws the lines in place
  const redo = () => { const b = lineBody(); body.replaceWith(b); body = b; };
  const set = (key, val, btns) => { S[key] = val; saveSettings(); btns(); redo(); };
  const explainBtns = [["open", t("sExplainOpen")], ["tap", t("sExplainTap")], ["off", t("sExplainOff")]].map(([v, label]) =>
    el("button", { type: "button", "data-v": v, onclick: () => set("explain", v, mark) }, label));
  const layerBtns = ["rashi", "tosafot"].map(k =>
    el("button", { type: "button", "data-k": k, onclick: () => set(k, !S[k], mark) }, t(k)));
  const mark = () => {
    explainBtns.forEach(b => b.classList.toggle("on", S.explain === b.dataset.v));
    layerBtns.forEach(b => { b.classList.toggle("on", !!S[b.dataset.k]); b.setAttribute("aria-pressed", String(!!S[b.dataset.k])); });
  };
  mark();
  const opts = el("div", { class: "line-opts" },
    el("span", { class: "line-opts-label" }, t("explain")), el("div", { class: "seg-switch" }, explainBtns),
    el("div", { class: "seg-switch" }, layerBtns));
  setView(el("section", { class: "reader" + (S.colorText ? " colortext" : "") }, head, views, opts, readerMain(ref, [S.structure ? null : colorKey(), body]), navButtons(ref)));
}

// צורת הדף: the amud laid out like the Vilna page (daf-layout.js). Every line of the
// Gemara opens its explanation.
// `opt` (used by rav.js): pick(seg) is called on a tap instead of opening the explanation; plain
// leaves the colors out. Each page view also gives words(i): where line i is on the page.
function dafView(amud, ref, opt = {}) {
  const tap = opt.pick || lineSheet;
  const page = el("div", { class: "daf-page" });
  const wrap = el("div", { class: "daf-wrap" }, page,
    el("p", { class: "daf-note" }, t("pageNote")));

  function nodes() {
    const main = el("span", {}, amud.segs.map(seg => [
      markMusagim(el("span", { class: "dseg k-" + seg.kind + perekClass(seg), "data-i": seg.i, onclick: () => tap(seg) },
        S.structure && !opt.plain ? el("span", { class: "dot", title: KINDS[seg.kind][S.lang] }) : null,
        opt.plain ? gemaraLine(seg.txt) : coloredLine(seg)), seg.i), " "]));
    const comments = key => el("span", {}, amud.segs.flatMap(seg => seg[key].map((c, k) => {
      const p = plain(c), cut = p.search(/\s[–-]\s/);
      return [el("span", { class: "cm", "data-c": `${key}-${seg.i}-${k}` }, cut > 0 ? [el("b", {}, p.slice(0, cut)), p.slice(cut)] : p), " "];
    })));
    return { main, inner: comments("rashi"), outer: comments("tosafot") };
  }

  function draw() {
    if (!page.isConnected) return;
    // a printed page has a fixed shape: below ~560px it scrolls sideways rather than squeezing
    const width = Math.min(Math.max(wrap.clientWidth - 32, 560), 860), k = width / 600;
    const serif = getComputedStyle(document.documentElement).getPropertyValue("--serif").trim();
    const n = nodes();
    const ok = DafLayout.render(page, n, parseRef(ref).amud === "b", {
      width, mainWidth: 0.5, halfway: 0.5, padH: 16 * k, padV: 10 * k, sidePad: 4,
      font: { main: serif, side: serif },
      size: { main: 15 * k, side: 10.5 * k }, lh: { main: 19 * k, side: 14 * k },
    });
    if (!ok) {
      // too little Rashi/Tosafot on this amud to make the page's shape: three plain columns
      page.replaceChildren(el("div", { class: "daf-fallback" }, el("div", {}, n.inner), el("div", {}, n.main), el("div", {}, n.outer)));
      page.style.height = "";
    }
    linkCommentary(amud, page);
  }
  let timer;
  window.addEventListener("resize", function again() {
    if (!page.isConnected) return window.removeEventListener("resize", again);
    clearTimeout(timer); timer = setTimeout(draw, 200);
  });
  const words = i => [...page.querySelectorAll(`.dseg[data-i="${i}"]`)].map(w => ({ w }));
  return { el: wrap, draw, words };
}

// ---- the printed page from TorahApp's Daf Layout API (https://torahlm.org/daf/api) ----
// Their script draws the page; this colors the Gemara's words by what they do and opens the
// explanation on a tap. Their terms: fetch a page when it is shown, never save it (so not
// getJSON's cache, not sw.js, and no copy in this repo) and keep the credit line at the page's
// foot, which mountDaf draws. The Gemara's text there is CC-BY-NC.
const TORAHAPP = "https://daf.torahapp.org";
let dafScript = null;
function loadDafScript() {
  return dafScript ||= new Promise((resolve, reject) => {
    const css = el("link", { rel: "stylesheet", href: TORAHAPP + "/html/daf.css" }), js = el("script", { src: TORAHAPP + "/html/daf.js" });
    let settled = false;       // once it has loaded, nothing may take the styles away again
    const fail = () => { if (settled) return; settled = true; clearTimeout(timer); css.remove(); js.remove(); dafScript = null; reject(new Error("daf.js")); };
    const ready = Promise.all([css, js].map(x => new Promise(ok => { x.addEventListener("load", ok); x.addEventListener("error", fail); })));
    const timer = setTimeout(fail, 10000);
    ready.then(() => {
      if (settled) return;
      if (typeof mountDaf !== "function") return fail();
      settled = true; clearTimeout(timer); resolve();
    });
    document.head.append(css, js);
  });
}
async function torahLayout(ref) {
  if (!navigator.onLine) return null;
  const p = parseRef(ref), get = url => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
    return fetch(url, { signal: stop.signal }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(timer));
  };
  try {
    const [page, chapters] = await Promise.all([
      get(`https://torahlm.org/json/daf/${p.m.toLowerCase().replace(/ /g, "_")}/${p.daf}${p.amud}`),
      get(TORAHAPP + "/data/chapters.json").catch(() => null), loadDafScript()]);
    return page.data && page.data.blocks ? { page: page.data, chapters } : null;
  } catch (err) { return null; }
}
// The page shows Sefaria's punctuation in full (the user's choice). daf.js takes the commas,
// quotation marks, "?" and "!" out to look like the print, unless it is asked to keep the nikud
// (points); so the nikud is taken out here and mountDaf is called with points. It drops a dash
// even then, so each one is put on the end of the word before it: as U+2015, since the page's font has
// the other dashes blank, after two hair spaces, which don't stretch when the line is justified.
function allPunctuation(page, segOf) {
  const bare = x => {
    if (typeof x === "string") return x.replace(NIKUD, "");
    if (x && typeof x === "object") for (const k of Object.keys(x)) x[k] = bare(x[k]);
    return x;
  };
  bare(page);
  const DASH = "\u200a\u200a\u2015";
  for (const b of page.blocks) if (b.role === "gemara")
    for (const l of b.sections.flatMap(x => x.lines || [])) if (l.text) {
      const words = l.text.split(" ");
      words.forEach((w, i) => {
        if (/^[—–-]$/.test(w)) { if (i && !words[i - 1].endsWith(DASH)) words[i - 1] += DASH; }
        else if (w.includes("—")) words[i] = w.replace(/—/g, "\u2015");
      });
      // the layout's text leaves a dash out where a line of the page ends
      const [book, ref, , to] = (l.sourceRanges || []).at(-1) || [], seg = book && segOf(book, ref), end = words.length - 1;
      if (seg && !/[—–\u2015-]$/.test(words[end])) {
        const m = new RegExp(`^(?:[^א-ת]*[א-ת]){${to}}([^א-ת]*)`).exec(seg.txt);
        if (m && /[—–]/.test(m[1])) words[end] += DASH;
      }
      l.text = words.join(" ");
    }
}
const letterCount = s => (s.match(/[א-ת]/g) || []).length;
function torahView(amud, ref, { page, chapters }, opt = {}) {
  const box = el("div", { class: "tl-daf", dir: "ltr" });
  const wrap = el("div", { class: "tl-wrap" }, box, el("p", { class: "daf-note" }, t("torahNote")));
  const { daf, amud: side } = parseRef(ref), book = page.pageId.split("/")[0];
  // "2b:3" -> the third line of this amud
  const segOf = (b, r) => { const m = String(r).match(/^(\d+[ab]):(\d+)/); return b === book && m && m[1] === `${daf}${side}` ? amud.segs[m[2] - 1] : null; };
  allPunctuation(page, segOf);
  const ends = new Map();        // a line's parts as [the letter it ends at, kind]
  const kindAt = (seg, n) => {
    if (!ends.has(seg)) { let at = 0; ends.set(seg, partsOf(seg).map(([txt, k]) => [at += letterCount(txt), k])); }
    const hit = ends.get(seg).find(([end]) => n < end) || ends.get(seg).at(-1);
    return hit && hit[1] || seg.kind;
  };
  // A printed line says which letters of which lines it holds (sourceRanges), so each word's
  // kind is found by its middle letter. Words of one kind in a row are wrapped together.
  let spots = [];                // the Gemara's words on the page: { w: element, seg, at: its middle letter in the line }
  function color() {
    spots = [];
    const lines = new Map(page.blocks.filter(b => b.blockId.startsWith("gemara"))
      .map(b => [b.blockId, b.sections.flatMap(s => s.lines && s.lines.length ? s.lines.slice(0, s.lineCount) : [])]));
    for (const p of box.querySelectorAll(".g[data-b] p[data-l]")) {
      const line = (lines.get(p.closest("[data-b]").dataset.b) || [])[p.dataset.l];
      if (!line || !line.sourceRanges) continue;
      const words = line.text.split(" ");
      for (const a of line.abbreviations || []) if (a.expansion && a.word < words.length) words[a.word] = a.expansion;
      let at = 0;
      const kinds = words.map((w, i) => {
        const n = letterCount(w); let mid = at + n / 2; at += n;
        if (!n) return null;
        for (const [b, r, from, to] of line.sourceRanges) {
          if (mid < to - from) {
            const seg = segOf(b, r), e = seg && p.querySelector(`[data-w="${i}"]:not([data-q])`);
            if (e) spots.push({ w: e, seg, at: from + mid });
            return seg && !seg.hadran ? kindAt(seg, from + mid) : null;
          }
          mid -= to - from;
        }
        return null;
      });
      kinds.forEach((k, i) => { if (!k && !letterCount(words[i])) kinds[i] = kinds[i - 1] || null; });   // a dash goes with the word before
      if (S.colorText && !opt.plain) for (const run of p.querySelectorAll("[data-r]")) {
        let group = null, kind = null, spaces = [];
        for (const n of [...run.childNodes]) {
          if (n.nodeType === 3 && !n.textContent.trim()) { spaces.push(n); continue; }
          const k = n.nodeType === 1 && n.dataset.w != null && n.dataset.q == null ? kinds[n.dataset.w] : null;
          if (k && k === kind) group.append(...spaces, n);
          else if (k) { group = el("span", { class: "tk k-" + k }); n.before(group); group.append(n); }
          kind = k; spaces = [];
        }
      }
    }
  }
  async function draw() {
    box.classList.toggle("square", !S.rashiScript);
    const done = mountDaf(box, page, { select: true, points: true, chapters, onSelect: sel => {
      const seg = sel && !sel.comment && sel.passage && segOf(sel.passage.book, sel.passage.ref);
      if (seg) (opt.pick || lineSheet)(seg);
    } });
    const first = box.querySelector(".daf-frame p");
    if (!first) throw new Error("a newer page format");
    // an old browser without style-src-attr drops the lines' places, and they would pile up
    if (!first.style.width) throw new Error("no style attributes");
    color();
    // with the Rav (plain), a tap takes the whole line, and brackets would give its role away
    if (!opt.plain) { if (S.structure || S.colorText) brackets(); terms(); }
    link();
    await done;
  }

  // the corner brackets around a quoted mishnah or baraita (as in coloredLine), drawn beside the
  // quote's first and last words so that they take no room in the printed line
  function brackets() {
    const bySeg = new Map();
    for (const x of spots) { if (!bySeg.has(x.seg)) bySeg.set(x.seg, []); bySeg.get(x.seg).push(x); }
    for (const [seg, list] of bySeg) {
      list.sort((x, y) => x.at - y.at);
      for (const q of seg.quotes || []) {
        const a = letterCount(seg.txt.slice(0, q.from)), b = letterCount(seg.txt.slice(0, q.to));
        const inside = list.filter(x => x.at > a && x.at < b);
        if (!inside.length) continue;
        if (!q.goneOn) inside[0].w.classList.add("qo", "qo-" + q.src);
        if (!q.goesOn) inside.at(-1).w.classList.add("qc", "qc-" + q.src);
      }
    }
  }

  // The daf's key terms (MUSAGIM): their words are underlined, and a tap opens the term's
  // explanation instead of the line's.
  let termOf = new Map();        // word element -> its term
  function terms() {
    termOf = new Map();
    const wordsOfLine = n => spots.filter(x => x.seg === amud.segs[n - 1]).sort((x, y) => x.at - y.at);
    for (const m of MUSAGIM) for (const anchor of m.anchors) {
      const seg = amud.segs[m.line - 1], hit = seg && anchorRange(seg.txt, anchor);
      if (!hit) continue;
      const [a, b] = hit.map(x => letterCount(seg.txt.slice(0, x)));
      for (const x of wordsOfLine(m.line)) if (x.at > a && x.at < b) {
        x.w.classList.add("musag-w"); x.w.title = m[S.lang === "he" ? "he" : "en"].term; termOf.set(x.w, m);
      }
    }
    pageWords = (n, term) => {
      const own = term ? [...termOf].filter(([, m]) => m === term).map(([w]) => w) : [];
      return own.length ? own : wordsOfLine(n).map(x => x.w);
    };
  }
  // before daf.js's own click, which would open the line
  box.addEventListener("click", e => {
    const m = termOf.get(e.target.closest("[data-w]"));
    if (m) { e.stopPropagation(); musagSheet(m); }
  }, true);

  // Pointing at a comment lights all of it and the Gemara's words it opens with (the whole line
  // when they aren't found); pointing at those words lights the comment, and at other words of
  // the Gemara their line. On a touch screen a tap does it for a moment.
  let targets = new Map();       // element -> everything that lights with it
  function link() {
    targets = new Map();
    const comments = new Map();  // "rashi_on_temurah 2b:1:2" -> its pieces, line by line
    for (const p of box.querySelectorAll(".c p[data-refs]")) {
      const refs = p.dataset.refs.split(" ");
      for (const x of p.querySelectorAll("[data-r]")) {
        const key = `${refs[x.dataset.r * 2]} ${refs[x.dataset.r * 2 + 1]}`;
        if (!comments.has(key)) comments.set(key, []);
        comments.get(key).push(x);
      }
    }
    const lineWords = new Map();
    for (const x of spots) { if (!lineWords.has(x.seg)) lineWords.set(x.seg, []); lineWords.get(x.seg).push(x); }
    for (const list of lineWords.values()) { const all = list.map(x => x.w); all.forEach(w => targets.set(w, all)); }
    for (const [key, pieces] of comments) {
      const [name, at] = key.split(" "), [d, n, k] = at.split(":");
      const seg = d === `${daf}${side}` ? amud.segs[n - 1] : null, list = lineWords.get(seg) || [];
      const text = seg && (name.startsWith("rashi_on") ? seg.rashi : name.startsWith("tosafot_on") ? seg.tosafot : [])[k - 1];
      const hit = text && findWords(el("span", {}, seg.txt), openingWords(text));
      const [a, b] = hit ? hit.map(x => letterCount(seg.txt.slice(0, x))) : [0, 0];
      const words = list.filter(x => x.at > a && x.at < b).map(x => x.w);
      const both = [...pieces, ...(words.length ? words : list.map(x => x.w))];
      pieces.forEach(x => targets.set(x, both));
      words.forEach(w => {       // Rashi and Tosafot on the same words light together
        const had = linked.get(w) || []; linked.set(w, [...had, ...both]); targets.set(w, linked.get(w));
      });
    }
    linked = new Map();
  }
  let linked = new Map(), lit = [], timer = 0;
  const light = list => { lit.forEach(x => x.classList.remove("lit")); lit = list || []; lit.forEach(x => x.classList.add("lit")); };
  const under = e => targets.get(e.target.closest(".g [data-w]")) || targets.get(e.target.closest(".c [data-r]"));
  box.addEventListener("pointerover", e => { if (e.pointerType !== "touch") { clearTimeout(timer); light(under(e)); } });
  box.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") light(); });
  box.addEventListener("click", e => { clearTimeout(timer); light(under(e)); timer = setTimeout(light, 2500); });
  const btns = [[false, t("squareLetters")], [true, t("rashiLetters")]].map(([v, label]) =>
    el("button", { type: "button", class: S.rashiScript === v ? "on" : "", onclick: e => {
      S.rashiScript = v; saveSettings();
      btns.forEach(b => b.classList.toggle("on", b === e.currentTarget));
      draw();
    } }, label));
  const tools = el("div", { class: "line-opts" }, el("span", { class: "line-opts-label" }, `${t("rashi")} · ${t("tosafot")}`), el("div", { class: "seg-switch" }, btns));
  const words = i => spots.filter(x => x.seg.i === i).map(x => ({ w: x.w, at: x.at, kind: kindAt(x.seg, x.at) }));
  return { el: wrap, draw, tools, words };
}

// The page exactly as printed: data/vilna/<Masechet>-<amud>.json, written from Sefaria's scan of
// the Vilna page by scripts/vilna_page.py, gives every printed line (Gemara "g", Rashi "r",
// Tosafot "t"), where it sits on the page (in the scan's pixels) and its words. The lines are
// placed there and their words spread to the line's printed width.
const vilnaUrl = ref => { const p = parseRef(ref); return `data/vilna/${p.m.replace(/ /g, "_")}-${p.daf}${p.amud}.json`; };

function vilnaView(amud, ref, data, opt = {}) {
  const page = el("div", { class: "vl-page", style: `width:${data.w}px;height:${data.h}px;--fg:${data.font.g}px;--fc:${data.font.c}px;--fh:${data.font.h || data.font.g}px` });
  const box = el("div", { class: "vl-box" }, page);
  const wrap = el("div", { class: "daf-wrap vl-wrap" }, box, el("p", { class: "daf-note" }, t("vilnaNote")));
  const groups = new Map();       // "g3" or "r-2-0": every word of that Gemara line or comment
  const add = (key, w) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(w); };
  const light = (keys, on) => keys.forEach(k => (groups.get(k) || []).forEach(w => w.classList.toggle("lit", on)));
  const line = (cls, x, w, y, kids) => el("div", { class: "vl-line " + cls, style: `left:${x}px;width:${w}px;--y:${y}px` }, kids);

  // A line of the Gemara often asks and then answers; each word takes the color of its piece
  // (parts, as in the line view), found by where it falls in its line's text.
  const total = new Map(), seen = new Map(), cuts = new Map();
  for (const l of data.lines) if (l.k === "g") for (const id of l.ids) if (id != null) total.set(id, (total.get(id) || 0) + 1);
  const kindOf = (seg) => {
    const j = seen.get(seg.i) || 0; seen.set(seg.i, j + 1);
    if (!cuts.has(seg.i)) {
      let at = 0;
      const ps = partsOf(seg).map(([txt, k]) => [at += txt.replace(NIKUD, "").length, k]);
      cuts.set(seg.i, ps.map(([end, k]) => [end / at, k]));
    }
    const where = (j + 0.5) / total.get(seg.i);
    return (cuts.get(seg.i).find(([end]) => where <= end) || cuts.get(seg.i).at(-1))[1] || seg.kind;
  };

  for (const h of data.head) page.append(line("vl-h", h.x, h.w, h.y, [h.t].flat().map(w => el("span", {}, w))));
  for (const l of data.lines) {
    const words = l.words.map((w, j) => {
      const id = l.ids[j];
      if (l.k === "g") {
        const seg = id == null ? null : amud.segs[id];
        if (!seg) return el("span", { class: "vw" }, w);        // the catchword
        const span = el("span", { class: "vw dseg k-" + kindOf(seg), onclick: () => (opt.pick || lineSheet)(seg) }, w);
        add("g" + id, span);
        span.addEventListener("mouseenter", () => light(["g" + id], true));
        span.addEventListener("mouseleave", () => light(["g" + id], false));
        return span;
      }
      if (id == null) return el("span", { class: "vw cm" }, w);    // carried over from the amud before
      const key = `${l.k}-${id[0]}-${id[1]}`, keys = [key, "g" + id[0]];
      const span = el("span", { class: "vw cm" + (l.k === "t" && (l.first || []).includes(j) ? " dh" : "") }, w);
      add(key, span);
      span.addEventListener("mouseenter", () => light(keys, true));
      span.addEventListener("mouseleave", () => light(keys, false));
      span.addEventListener("click", () => { light(keys, true); setTimeout(() => light(keys, false), 2500); });
      return span;
    });
    const div = line("vl-" + l.k, l.x, l.w, l.y, words);
    if (l.big) { div.classList.add("vl-big"); div.style.setProperty("--fb", l.big + "px"); }
    page.append(div);
  }

  // Each line's baseline goes where the print's is; a line whose words come out wider than the
  // printed line (our font, or Sefaria's spelling) is narrowed to fit.
  async function fit() {
    try { await Promise.all(["400 40px VilnaSquare", "500 40px VilnaSquare", "700 40px VilnaSquare"].map(f => document.fonts.load(f, "א"))); }
    catch (err) { /* draw with the fallback fonts */ }
    const base = {};
    for (const cls of ["vl-g", "vl-r", "vl-h", "vl-big"]) {
      // a plain block, not the lines' flex row: there the mark would sit at the top, not on the baseline
      const probe = el("div", { class: "vl-line " + cls, style: "left:0;top:0;display:block;--fb:var(--fg)" }, el("span", {}, "מ"), el("i", { class: "vl-mark" }));
      page.append(probe);
      base[cls] = probe.lastChild.offsetTop;
      probe.remove();
    }
    page.classList.add("vl-measure");     // the words at their own width, not grown to fill the line
    for (const div of page.querySelectorAll(".vl-line")) {
      const cls = ["vl-big", "vl-h", "vl-g"].find(c => div.classList.contains(c)) || "vl-r";
      const b = cls === "vl-big" ? base[cls] * parseFloat(div.style.getPropertyValue("--fb")) / data.font.g : base[cls];
      div.style.top = `calc(var(--y) - ${b}px)`;
      const kids = [...div.children], gap = parseFloat(getComputedStyle(div).fontSize) * 0.2;
      const natural = kids.reduce((n, k) => n + k.offsetWidth, 0) + gap * (kids.length - 1);
      const width = div.clientWidth;
      if (natural > width) {
        div.style.width = natural + "px";
        div.style.left = `${parseFloat(div.style.left) - (natural - width)}px`;
        div.style.transform = `scaleX(${width / natural})`;
      }
    }
    page.classList.remove("vl-measure");
  }
  function scale() {
    if (!box.isConnected) return window.removeEventListener("resize", scale);
    // a printed page keeps its shape: on a narrow screen it scrolls sideways rather than shrink past reading
    const k = Math.max(wrap.clientWidth - 26, 680) / data.w;
    page.style.transform = `scale(${k})`;
    box.style.width = data.w * k + "px";
    box.style.height = data.h * k + "px";
  }
  window.addEventListener("resize", scale);
  return { el: wrap, draw: () => { scale(); fit(); }, words: i => (groups.get("g" + i) || []).map(w => ({ w })) };
}

// On TorahApp's page a line of the Gemara is words here and there in the printed lines, not an
// element: torahView sets this to a function giving the words of line n (or of a term in it).
let pageWords = null;
// Scroll to a line of the Gemara (line view or page view) and flash it.
function jumpToLine(n, term) {
  const words = pageWords ? pageWords(n, term) : [];
  if (words.length) {
    words[0].scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    words.forEach(w => w.classList.add("flash-word"));
    setTimeout(() => words.forEach(w => w.classList.remove("flash-word")), 3500);
    return;
  }
  const seg = document.getElementById("s" + (n - 1)) || document.querySelector(`.dseg[data-i="${n - 1}"]`);
  if (!seg) return;
  seg.scrollIntoView({ behavior: "smooth", block: "center" });
  seg.classList.add("flash-line");
  setTimeout(() => seg.classList.remove("flash-line"), 1600);
}

// The text, with a column beside it on a wide screen (above it on a phone) for the daf's summary,
// when it has one (summaryPanel marks the column has-sum once the summary is there).
function readerMain(ref, text) {
  return el("div", { class: "reader-main" }, el("div", { class: "reader-text" }, text),
    el("div", { class: "side" }, foldButton("side"), summaryPanel(ref)));
}

// ---------- musagim: the key terms of the daf, marked in the Gemara ----------

// The terms of the amud on screen (from the daf's summary file), set by amudView.
let MUSAGIM = [];
const summaryUrl = ref => { const p = parseRef(ref); return `data/summaries/${p.m.replace(/ /g, "_")}-${p.daf}.json`; };

// Match an anchor in the vocalized text: drop nikud, the vowel letters ו and י, spaces and
// punctuation, keeping a map back to the original characters (as on the Mishnah site).
const isMark = c => c >= "\u0591" && c <= "\u05C7";
function squash(text) {
  const chars = [], map = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (isMark(c) || c === "ו" || c === "י" || !/[א-ת]/.test(c)) continue;
    chars.push(c); map.push(i);
  }
  return { s: chars.join(""), map };
}

// [start, end] of an anchor's words in `full`, or null
function anchorRange(full, anchor) {
  const { s, map } = squash(full), needle = squash(anchor).s, at = needle ? s.indexOf(needle) : -1;
  if (at < 0) return null;
  // the match skips ו and י, so take back any that open or close the phrase's words
  const skipped = c => isMark(c) || c === "ו" || c === "י";
  let start = map[at], end = map[at + needle.length - 1] + 1;
  while (start > 0 && skipped(full[start - 1])) start--;
  while (end < full.length && skipped(full[end])) end++;
  return [start, end];
}

// Wrap each term's anchor words in line i of the Gemara (inside root) in a clickable mark.
function markMusagim(root, i) {
  const list = MUSAGIM.filter(m => m.line === i + 1);
  if (!list.length) return root;
  const nodes = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let full = "";
  while (walker.nextNode()) { nodes.push({ n: walker.currentNode, at: full.length }); full += walker.currentNode.data; }
  const hits = [];
  for (const m of list) for (const a of m.anchors) {
    const hit = anchorRange(full, a);
    if (hit) hits.push([...hit, m]);
  }
  // last hit first, and within it the last text node first, so earlier offsets stay valid
  hits.sort((x, y) => y[0] - x[0]);
  for (const [a, b, m] of hits) for (const { n, at } of nodes.slice().reverse()) {
    const from = Math.max(a, at), to = Math.min(b, at + n.data.length);
    if (from >= to) continue;
    const r = document.createRange();
    r.setStart(n, from - at); r.setEnd(n, to - at);
    const mark = el("mark", { class: "musag", title: m[S.lang === "he" ? "he" : "en"].term });
    mark.addEventListener("click", e => { e.stopPropagation(); musagSheet(m); });
    r.surroundContents(mark);
  }
  return root;
}

// ---------- Rashi and Tosafot linked to their words in the Gemara ----------

// Every comment opens by quoting the Gemara (the dibur hamatchil). Find those words in its
// line (or the line before or after), so hovering one lights up the other in light grey.
// About nine in ten are found word for word; the rest light up their whole line.

// the opening words of a comment, without "גמ׳", "ה״ג" and the like, up to "וכו׳"
function openingWords(c) {
  const p = plain(c), dash = p.search(/\s[–-]\s/);
  let d = dash > 0 ? p.slice(0, dash) : p.split(/[.:]/)[0].slice(0, 60);
  d = d.replace(/^((גמ|מתני|ה"ג|ה״ג|בא"ד|בא״ד)['׳"״]?\s*)+/, "");
  return d.split(/\s(?:וכו|כו|וגו)['׳]/)[0].split(/\s+/).filter(Boolean);
}

function textIndex(root) {
  const nodes = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let full = "";
  while (walker.nextNode()) { nodes.push({ n: walker.currentNode, at: full.length }); full += walker.currentNode.data; }
  return { nodes, full };
}

// [start, end] in root's text of the longest opening run of `words`, or null
function findWords(root, words) {
  const { full } = textIndex(root), { s, map } = squash(full);
  const vowel = c => c === "ו" || c === "י";
  for (let n = words.length; n > 0; n--) {
    const needle = squash(words.slice(0, n).join(" ")).s;
    if (needle.length < (n === words.length ? 3 : 4)) continue;
    const at = s.indexOf(needle);
    if (at < 0) continue;
    let a = map[at], b = map[at + needle.length - 1] + 1;
    while (a > 0 && (isMark(full[a - 1]) || vowel(full[a - 1]))) a--;
    while (b < full.length && (isMark(full[b]) || vowel(full[b]))) b++;
    return [a, b];
  }
  return null;
}

// wrap root's text between a and b, one piece per text node; returns the wrappers
function wrapRange(root, a, b, make) {
  const out = [];
  for (const { n, at } of textIndex(root).nodes.reverse()) {
    const from = Math.max(a, at), to = Math.min(b, at + n.data.length);
    if (from >= to) continue;
    const r = document.createRange();
    r.setStart(n, from - at); r.setEnd(n, to - at);
    const w = make(); r.surroundContents(w); out.unshift(w);
  }
  return out;
}

// root holds both the Gemara and the comments (marked data-c="rashi-<line>-<n>").
function linkCommentary(amud, root) {
  const lineEl = j => root.querySelector(`#s${j} .gemara`) || root.querySelector(`.dseg[data-i="${j}"]`);
  for (const key of ["rashi", "tosafot"]) amud.segs.forEach((seg, i) => seg[key].forEach((c, k) => {
    const id = `${key}-${i}-${k}`, comment = root.querySelector(`[data-c="${id}"]`);
    if (!comment) return;
    let words = [];
    for (const j of [i, i - 1, i + 1]) {
      const line = lineEl(j), hit = line && findWords(line, openingWords(c));
      if (hit) { words = wrapRange(line, hit[0], hit[1], () => el("span", { class: "cref" })); break; }
    }
    const targets = words.length ? words : [lineEl(i)].filter(Boolean);
    // in the line view the comment may sit in a folded Rashi/Tosafot section: light its heading too
    const folded = comment.closest("details");
    const heading = folded && folded.querySelector("summary");
    const both = [comment, ...targets, heading].filter(Boolean);
    const on = () => both.forEach(x => x.classList.add("lit")), off = () => both.forEach(x => x.classList.remove("lit"));
    for (const x of [comment, ...words]) { x.addEventListener("mouseenter", on); x.addEventListener("mouseleave", off); }
    // no hover on a touch screen: a tap on the comment lights them for a moment
    comment.addEventListener("click", () => { on(); setTimeout(off, 2500); });
    // in the line view, a click on the words opens the section and shows the comment
    if (folded) words.forEach(w => w.addEventListener("click", e => {
      if (e.target.closest("mark.musag")) return;
      folded.open = true; on(); setTimeout(off, 2500);
      comment.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
  }));
}

function musagBody(m) {
  const L = S.lang === "he" ? "he" : "en";
  return [
    el("p", {}, m[L].explanation),
    el("p", { class: "musag-src" }, el("b", {}, m.source.who[L]), ": ",
      el("span", { lang: "he", dir: "rtl" }, `״${m.source.quote}״`), " ",
      el("a", { class: "small", href: `https://www.sefaria.org/${encodeURIComponent(m.source.ref.replace(/ /g, "_"))}`, target: "_blank", rel: "noopener" }, t("mfOpen")))];
}

function musagSheet(m) {
  const L = S.lang === "he" ? "he" : "en";
  $("#sheet").replaceChildren(el("div", { class: "sheet-inner line" },
    el("button", { type: "button", class: "iconbtn close", "aria-label": t("close"), onclick: closeSheet }, "✕"),
    el("p", { class: "tag" }, t("musagim")),
    el("h3", {}, m[L].term),
    musagBody(m)));
  $("#sheet").hidden = false;
}

// ---------- the written summary of the Rishonim and Acharonim on a daf ----------

// data/summaries/<Masechet>-<daf>.json, written per daf (only some dafim have one).
// Each topic: the Gemara, the Rishonim, the Acharonim and the halakha, each opinion
// linked to its source on Sefaria.
function summaryPanel(ref) {
  const p = parseRef(ref);
  const box = el("section", { class: "card sum", hidden: true });
  getJSON(summaryUrl(ref)).then(d => {
    const L = S.lang === "he" ? "he" : "en";
    const here = d.topics.filter(tp => tp.amud.includes(p.amud));
    const other = d.topics.filter(tp => !tp.amud.includes(p.amud));
    // a topic covers lines [from, to] of its amud, or runs from line `from` of amud a to line `to` of amud b
    const lines = tp => tp.amud.length > 1
      ? [[tp.lines[0], tp.amud[0]], [tp.lines[1], tp.amud[1]]]
      : Array.from({ length: tp.lines[1] - tp.lines[0] + 1 }, (_, k) => [tp.lines[0] + k, tp.amud]);
    const line = ([n, amud], term) => {
      const label = `${amud === "a" ? (L === "he" ? "ע״א" : "a") : (L === "he" ? "ע״ב" : "b")} ${n}`;
      return amud === p.amud
        ? el("button", { type: "button", class: "chip-btn", onclick: () => jumpToLine(n, term) }, label)
        : el("span", { class: "chip-btn off" }, label);
    };
    const opinion = o => el("li", {},
      el("b", {}, o.who[L]), " — ", o[L], " ",
      el("a", { class: "small", href: `https://www.sefaria.org/${encodeURIComponent(o.ref.replace(/ /g, "_"))}`, target: "_blank", rel: "noopener" }, t("mfOpen")));
    const topic = (tp, open) => el("details", { class: "sum-topic", open },
      el("summary", {}, tp[L].title),
      el("div", { class: "sum-lines" }, lines(tp).map(x => line(x))),
      el("p", { class: "sum-gemara" }, el("b", {}, t("sumGemara")), " ", tp[L].gemara),
      tp.rishonim.length ? [el("h4", {}, t("rishonim")), el("ul", {}, tp.rishonim.map(opinion))] : null,
      tp.acharonim.length ? [el("h4", {}, t("acharonim")), el("ul", {}, tp.acharonim.map(opinion))] : null,
      tp[L].halakha ? el("p", { class: "sum-halakha" }, el("b", {}, t("sumHalakha")), " ", tp[L].halakha) : null);
    // the מושגים and the סוגיות each fold away as a whole, and start closed: on opening a daf
    // only the summary itself is showing
    const group = (key, title, kids) => el("details", { class: "sum-group" }, el("summary", {}, title), kids);
    box.replaceChildren(
      // the card is called סיכום on every daf, whatever title the file carries
      el("h2", {}, L === "he" ? `סיכום — ${(masechet(p.m) || { he: p.m }).he} ${gem(p.daf)}` : `Summary — ${p.m} ${p.daf}`),
      el("p", {}, d[L].overview),
      d.musagim && d.musagim.length ? group("musagim", `${t("musagim")} (${d.musagim.length})`,
        d.musagim.map(m => el("details", { class: "sum-topic" },
          el("summary", {}, m[L].term),
          el("div", { class: "sum-lines" }, line([m.line, m.amud], m)),
          musagBody(m)))) : null,
      group("sugyot", `${t("sugyot")} (${d.topics.length})`, [
        here.map(tp => topic(tp, false)),
        other.length ? el("details", { class: "sum-other" }, el("summary", {}, t("sumOther")), other.map(tp => topic(tp, false))) : null]),
      el("p", { class: "note" }, t("sumNote")));
    box.hidden = false;
    // on a wide screen the summary becomes a column beside the text (app.css); the page view
    // then has less room, so let it lay itself out again
    const main = box.closest(".reader-main"); if (main) main.classList.add("has-sum");
    window.dispatchEvent(new Event("resize"));
  }).catch(() => { /* no summary for this daf */ });
  return box;
}

// A one-line key to the colors, for when the text is colored without the structure map beside it.
function colorKey() {
  if (!S.colorText) return null;
  return el("div", { class: "color-key" }, Object.entries(KINDS).filter(([k]) => k !== "plain").map(([k, v]) =>
    el("span", { class: "k-" + k, title: S.lang === "he" ? v.dHe : v.dEn }, el("span", { class: "dot" }), v[S.lang])),
    ["mishnah", "baraita"].map(src => el("span", { class: "qkey", title: t("q_" + src + "D") }, bracketIcon(src), t("q_" + src))));
}
const bracketIcon = src => el("span", { class: "qicon q-" + src, "aria-hidden": "true" },
  el("span", { class: "qb open" }), el("span", { class: "qb close" }));

function lineSheet(seg) {
  const html = S.lang === "he" ? (seg.st || seg.en) : (seg.en || seg.st), isHe = html === seg.st;
  $("#sheet").replaceChildren(el("div", { class: "sheet-inner line" },
    el("button", { type: "button", class: "iconbtn close", "aria-label": t("close"), onclick: closeSheet }, "✕"),
    el("p", { class: "seg-kind" }, kindTags(seg)),
    el("p", { class: "gemara", lang: "he", dir: "rtl" }, S.nikud ? seg.txt : seg.txt.replace(NIKUD, "")),
    html ? el("div", { class: "layer-body", lang: isHe ? "he" : "en", dir: isHe ? "rtl" : "ltr" }, clean(html)) : null));
  $("#sheet").hidden = false;
}

// The printed Vilna page: Sefaria's scan of the Romm edition (National Library of Israel).
async function scanSheet(ref) {
  const sheet = $("#sheet");
  const box = el("div", { class: "sheet-inner scan" },
    el("button", { type: "button", class: "iconbtn close", "aria-label": t("close"), onclick: closeSheet }, "✕"),
    el("p", { class: "muted" }, t("loading")));
  sheet.replaceChildren(box);
  sheet.hidden = false;
  let url = `https://manuscripts.sefaria.org/vilna-romm/${toRoute(ref).replace(".", "_")}.jpg`;
  try {
    const list = await getJSON(`${API}/manuscripts/${toRoute(ref)}`);
    const vilna = list.find(m => /vilna/i.test(m.manuscript_slug || ""));
    if (vilna) url = vilna.image_url;
  } catch (err) { /* the usual address is right for almost every amud */ }
  const img = el("img", { src: url, alt: refName(ref) });
  img.addEventListener("click", () => box.classList.toggle("zoom"));
  img.addEventListener("error", () => img.replaceWith(el("p", {}, navigator.onLine ? t("scanFail") : t("offlineFail"))));
  box.replaceChildren(box.firstChild, el("p", { class: "seg-kind" }, refName(ref)), img, el("p", { class: "credit" }, t("scanCredit")));
}

// ---------- full screen: only the daf, in one tap ----------

// The button sits at the top left of the daf. It hides everything but the text (the top bar,
// the view choices, the side column, the structure map) and, where the browser allows it
// (iPad, computers; not iPhone), also hides the browser's own bars with the Fullscreen API.
// The same button, then pinned to the top left corner, brings everything back.
const isFull = () => document.documentElement.classList.contains("focus");
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
function setFull(on) {
  document.documentElement.classList.toggle("focus", on);
  const root = document.documentElement;
  try {
    if (on && !fsElement()) {
      const go = root.requestFullscreen || root.webkitRequestFullscreen;
      if (go) { const p = go.call(root); if (p && p.catch) p.catch(() => {}); }
    } else if (!on && fsElement()) {
      const leave = document.exitFullscreen || document.webkitExitFullscreen;
      if (leave) { const p = leave.call(document); if (p && p.catch) p.catch(() => {}); }
    }
  } catch (err) { /* the text-only view still works without the Fullscreen API */ }
  document.querySelectorAll(".fs-btn").forEach(paintFull);
  window.dispatchEvent(new Event("resize"));   // the page view lays itself out again
}
function paintFull(b) {
  const label = t(isFull() ? "fullOff" : "fullOn");
  b.title = label; b.setAttribute("aria-label", label); b.setAttribute("aria-pressed", String(isFull()));
  b.replaceChildren(el("span", { class: "fs-icon", "aria-hidden": "true" }, isFull() ? "✕" : "⛶"), el("span", { class: "fs-label" }, label));
}
function fullButton() {
  const b = el("button", { type: "button", class: "fs-btn", onclick: () => setFull(!isFull()) });
  paintFull(b);
  return b;
}
// leaving the browser's full screen (Esc, or the iPad's own control) leaves the text-only view too
for (const ev of ["fullscreenchange", "webkitfullscreenchange"])
  document.addEventListener(ev, () => { if (!fsElement() && isFull()) setFull(false); });

// ---------- the side panels fold into a thin strip (as on the Shnayim LaYom site) ----------

// The summary/words column and the structure map each have a button at their top that folds
// them away, so on a tablet the daf can take the whole width.
const FOLDS = ["side", "flow"];
// Every amud opens with the summary column showing and the structure map folded (amudView).
function resetFolds() {
  document.documentElement.classList.remove("side-folded");
  document.documentElement.classList.add("flow-folded");
}
const isFolded = key => document.documentElement.classList.contains(key + "-folded");
function paintFold(b) {
  const key = b.dataset.fold, folded = isFolded(key);
  const label = t((folded ? "show" : "hide") + key[0].toUpperCase() + key.slice(1));
  b.title = label; b.setAttribute("aria-expanded", String(!folded));
  b.querySelector(".fold-label").textContent = label;
}
function foldButton(key) {
  const b = el("button", { type: "button", class: "foldbtn", "data-fold": key, onclick: () => {
    const folded = !isFolded(key);
    document.documentElement.classList.toggle(key + "-folded", folded);
    document.querySelectorAll(`.foldbtn[data-fold="${key}"]`).forEach(paintFold);
    window.dispatchEvent(new Event("resize"));   // the page view lays itself out again
  } }, el("span", { class: "fold-label" }), el("span", { class: "arrow", "aria-hidden": "true" }, "❯"));
  paintFold(b);
  return b;
}

function navButtons(ref) {
  const prev = neighbour(ref, -1), next = neighbour(ref, 1);
  return el("nav", { class: "amud-nav" },
    prev ? el("a", { class: "btn ghost", href: "#daf/" + toRoute(prev) }, (S.lang === "he" ? "→ " : "← ") + refName(prev)) : el("span"),
    next ? el("a", { class: "btn ghost", href: "#daf/" + toRoute(next) }, refName(next) + (S.lang === "he" ? " ←" : " →")) : el("span"));
}

function flowMap(amud) {
  return el("nav", { class: "flow", "aria-label": t("flow") },
    foldButton("flow"),
    el("h3", {}, t("flow")),
    el("ol", {}, amud.segs.map(seg => el("li", {},
      el("a", { href: "#", class: "k-" + seg.kind, onclick: e => { e.preventDefault(); document.getElementById("s" + seg.i).scrollIntoView({ behavior: "smooth", block: "center" }); } },
        el("span", { class: "dot" }), el("b", {}, KINDS[seg.kind][S.lang]), " ",
        el("span", { class: "gist" }, seg.txt.replace(NIKUD, "").split(/\s+/).slice(0, 4).join(" ")))))),
    el("details", { class: "legend" }, el("summary", {}, t("legend")),
      el("dl", {}, Object.entries(KINDS).map(([k, v]) => [
        el("dt", { class: "k-" + k }, el("span", { class: "dot" }), v[S.lang]),
        el("dd", {}, S.lang === "he" ? v.dHe : v.dEn)]),
        ["mishnah", "baraita"].map(src => [
          el("dt", {}, bracketIcon(src), t("q_" + src)),
          el("dd", {}, t("q_" + src + "D"))]))),
    el("p", { class: "note" }, t("flowNote")));
}

// A label for every kind of part in the line, in order: a line that asks and answers gets
// both שאלה / קושיא and תירוץ (the same pieces coloredLine colors).
function kindTags(seg) {
  const kinds = [...new Set(partsOf(seg).map(p => p[1]))];
  const shown = kinds.length > 1 ? kinds.filter(k => k !== "plain") : kinds;
  return shown.map(k => el("span", { class: "kind-tag k-" + k }, el("span", { class: "dot" }), KINDS[k][S.lang]));
}

function segView(seg) {
  const art = el("article", { class: "seg k-" + seg.kind + perekClass(seg), id: "s" + seg.i },
    S.structure ? el("div", { class: "seg-kind" }, kindTags(seg)) : null,
    markMusagim(el("p", { class: "gemara", lang: "he", dir: "rtl" }, coloredLine(seg)), seg.i));

  if (S.explain !== "off") {
    const html = S.lang === "he" ? (seg.st || seg.en) : (seg.en || seg.st);
    const isHe = html === seg.st;
    if (html) art.append(el("details", { class: "layer explain", open: S.explain === "open" },
      el("summary", {}, t("explain")), el("div", { class: "layer-body", lang: isHe ? "he" : "en", dir: isHe ? "rtl" : "ltr" }, clean(html))));
  }
  for (const [key, on] of [["rashi", S.rashi], ["tosafot", S.tosafot]]) {
    if (!on || !seg[key].length) continue;
    art.append(el("details", { class: "layer " + key },
      el("summary", {}, `${t(key)} (${seg[key].length})`),
      el("div", { class: "layer-body", lang: "he", dir: "rtl" }, seg[key].map((c, k) => {
        const p = plain(c), cut = p.search(/\s[–-]\s/);
        return el("p", { "data-c": `${key}-${seg.i}-${k}` }, cut > 0 ? [el("b", {}, p.slice(0, cut)), p.slice(cut)] : p);
      }))));
  }
  return art;
}

// The line of Gemara, with or without nikud.
const gemaraLine = txt => S.nikud ? txt : txt.replace(NIKUD, "").replace(/־/g, " ");

function closeSheet() { $("#sheet").hidden = true; }

// ---------- Shas browser ----------

function shasView(en) {
  if (en) {
    const m = masechet(en);
    if (!m) return shasView();
    const first = parseRef(`x ${m.first}`).idx, last = parseRef(`x ${m.last}`).idx;
    const dafs = [];
    for (let d = Math.floor(first / 2) + 1; d <= Math.floor(last / 2) + 1; d++) {
      dafs.push(el("div", { class: "daf" },
        el("span", { class: "dn" }, S.lang === "he" ? gem(d, false) : d),
        ["a", "b"].map(a => {
          const idx = (d - 1) * 2 + (a === "b" ? 1 : 0), ref = `${en} ${d}${a}`;
          if (idx < first || idx > last) return el("span", { class: "am empty" });
          return el("a", { class: "am", href: "#daf/" + toRoute(ref), title: refName(ref) }, a === "a" ? "." : ":");
        })));
    }
    setView(el("section", { class: "shas" },
      el("p", {}, el("a", { href: "#shas" }, "‹ " + t("shas"))),
      el("h2", {}, S.lang === "he" ? m.he : m.en),
      el("div", { class: "daf-grid" }, dafs)));
    return;
  }
  return homeView();
}

// Every tractate, seder by seder; it sits on the home page under the daf yomi.
function shasList() {
  const bySeder = new Map();
  for (const m of MASECHTOT) { if (!bySeder.has(m.seder)) bySeder.set(m.seder, []); bySeder.get(m.seder).push(m); }
  const boxes = new Map();
  const list = el("section", { class: "shas", id: "shas" }, el("h2", {}, t("browse")),
    [...bySeder.values()].map(list => el("div", { class: "card seder" },
      el("h3", {}, S.lang === "he" ? list[0].heSeder : list[0].seder),
      el("div", { class: "mas-list" }, list.map(m => {
        const box = el("div", { class: "mas" },
          el("a", { class: "mas-link", href: "#shas/" + m.en.replace(/ /g, "_") }, el("b", {}, S.lang === "he" ? m.he : m.en)));
        boxes.set(m.en, box);
        return box;
      })))));
  // a masechet with written summaries gets a small ס button to its running summaries
  sumIndex().then(days => new Set(days.map(d => d.masechet)).forEach(en => {
    const box = boxes.get(en);
    if (box) box.append(el("a", { class: "mas-sum", href: "#sum/" + en.replace(/ /g, "_"), title: t("sumTip"), "aria-label": t("sumTip") }, t("sumBtn")));
  })).catch(() => {});
  return list;
}

// ---------- the running summaries of a masechet ----------

// Only each daf's summary (overview), at the user's request; the daf's own card has the rest.

// site/data/summaries/index.json: every daf the routine has summarized (scripts/add_summary.py)
const sumIndex = () => getJSON("data/summaries/index.json").then(d => d.days);

async function sumView(en) {
  const m = masechet(en);
  if (!m) return homeView();
  const L = S.lang === "he" ? "he" : "en", name = L === "he" ? m.he : m.en;
  const box = el("section", { class: "sums" },
    el("p", {}, el("a", { href: "#shas" }, "‹ " + t("shas"))),
    el("h2", {}, t("sumsOf", name)), loadingBox());
  setView(box);
  const days = (await sumIndex().catch(() => [])).filter(d => d.masechet === en).sort((x, y) => x.daf - y.daf);
  const all = await Promise.all(days.map(d => getJSON(summaryUrl(`${d.masechet} ${d.daf}a`)).catch(() => null)));
  if (location.hash.split("/")[0] !== "#sum") return;
  box.lastChild.remove();
  if (!days.length) return box.append(el("p", { class: "muted" }, t("noSums")));
  days.forEach((d, i) => {
    const s = all[i];
    if (!s) return;
    const daf = L === "he" ? `${m.he} ${gem(d.daf)}` : `${m.en} ${d.daf}`;
    box.append(el("details", { class: "card sum-day", open: true },
      el("summary", {}, el("b", {}, daf), el("span", { class: "muted small" }, d.date)),
      el("p", {}, s[L].overview),
      el("a", { class: "btn ghost", href: "#daf/" + toRoute(`${d.masechet} ${d.daf}a`) }, t("toDaf"))));
  });
}

// ---------- settings ----------

function settingsView() {
  const d = $("#settings");
  const toggle = (key, label) => el("label", { class: "toggle" },
    el("input", { type: "checkbox", checked: !!S[key], onchange: e => { S[key] = e.target.checked; saveSettings(); route(); } }), label);
  d.replaceChildren(el("div", { class: "drawer-inner" },
    el("div", { class: "drawer-head" }, el("h2", {}, t("settings")),
      el("button", { type: "button", class: "iconbtn", "aria-label": t("close"), onclick: () => { d.hidden = true; } }, "✕")),
    el("h3", {}, t("tools")),
    toggle("structure", t("sStructure")), toggle("colorText", t("sColorText")), toggle("nikud", t("sNikud"))));
}

// ---------- shell ----------

function chrome() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === "he" ? "rtl" : "ltr";
  $("#title").textContent = t("title");
  $("#subtitle").textContent = t("subtitle");
  document.querySelectorAll(".langswitch button").forEach(b => b.classList.toggle("on", b.dataset.lang === S.lang));
  const here = location.hash.split("/")[0] || "#";
  $("#tabs").replaceChildren(el("a", { href: "#home", class: here === "#" || here === "#home" || here === "#shas" ? "on" : "" }, t("home")));
  $("#settings-btn").setAttribute("aria-label", t("settings"));
}

function route() {
  closeSheet();
  chrome();
  const [name, arg] = location.hash.slice(1).split("/");
  ravLeave();
  document.body.classList.toggle("rav-on", name === "rav" && !!arg);
  if (name !== "daf") { shownRef = null; if (isFull()) setFull(false); }
  if (name === "daf" && arg) return amudView(fromRoute(decodeURIComponent(arg)));
  if (name === "rav" && arg) return ravView(fromRoute(decodeURIComponent(arg)));
  if (name === "shas") return shasView(arg && decodeURIComponent(arg).replace(/_/g, " "));
  if (name === "sum" && arg) return sumView(decodeURIComponent(arg).replace(/_/g, " "));
  return homeView();
}

async function start() {
  MASECHTOT = await getJSON("data/masechtot.json");
  document.querySelectorAll(".langswitch button").forEach(b => b.addEventListener("click", () => {
    S.lang = b.dataset.lang; saveSettings(); route(); if (!$("#settings").hidden) settingsView();
  }));
  $("#settings-btn").addEventListener("click", () => { const d = $("#settings"); if (d.hidden) { settingsView(); d.hidden = false; } else d.hidden = true; });
  $("#sheet").addEventListener("click", e => { if (e.target.id === "sheet") closeSheet(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeSheet(); $("#settings").hidden = true; } });
  window.addEventListener("hashchange", route);
  // A bare visit opens today's daf yomi (amud a); home is "#home"
  if (!location.hash) await openDafYomi();
  route();
}

// Today's daf yomi from Sefaria's calendar, kept for the day so a second visit opens at once.
// If it can't be found (offline on a new day), the page opens at home as before.
async function openDafYomi() {
  const date = today();
  let c = store.get("dafyomi", null);
  if (!c || c.date !== date) {
    setView(loadingBox());
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jerusalem";
      const cal = await getJSON(`${API}/calendars?timezone=${encodeURIComponent(tz)}`);
      const item = cal.calendar_items.find(i => i.title.en === "Daf Yomi");
      c = { date, ref: item.ref };
      store.set("dafyomi", c);
    } catch (err) { return; }
  }
  history.replaceState(null, "", "#daf/" + toRoute(c.ref + "a"));
}
start();
