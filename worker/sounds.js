// From nikud to sounds. Google's English voices take exact sounds (IPA) for a word, its Hebrew ones
// don't, so the Gemara's words can be said as they are pointed by the English voice of the same man.
// sounds(word) -> { ipa, latin }; latin stands in the text for the word and is what is read if the sounds are ignored.
const VOWEL = { "\u05b1": "e", "\u05b2": "a", "\u05b3": "o", "\u05b4": "i", "\u05b5": "ei", "\u05b6": "e", "\u05b7": "a", "\u05b8": "a", "\u05b9": "o", "\u05ba": "o", "\u05bb": "u", "\u05c7": "o" };
const IPA = { a: "ɑː", e: "ɛ", ei: "eɪ", i: "iː", o: "oʊ", u: "uː", "'": "ə", ai: "aɪ", oi: "ɔɪ" };
const HARD = { "ב": ["b", "v"], "כ": ["k", "ch"], "ך": ["k", "ch"], "פ": ["p", "f"], "ף": ["p", "f"] };
const SOFT = { "ג": "g", "ד": "d", "ה": "h", "ו": "v", "ז": "z", "ח": "ch", "ט": "t", "י": "y", "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "צ": "tz", "ץ": "tz", "ק": "k", "ר": "r", "ת": "t", "א": "", "ע": "" };
const CONS = { g: "ɡ", y: "j", r: "ɹ", sh: "ʃ", tz: "ts" };

export function sounds(word, ch = "h") {
  const c = [...word.normalize("NFC").matchAll(/([\u05d0-\u05ea])([\u0591-\u05c7]*)/g)].map(m => ({ l: m[1], m: m[2], dot: m[2].includes("\u05bc"), v: [...m[2]].map(x => VOWEL[x]).find(Boolean), shva: m[2].includes("\u05b0") }));
  const out = [];           // [consonant, vowel]
  c.forEach((x, i) => {
    const prev = c[i - 1], last = i === c.length - 1, open = out.at(-1);
    if (x.l === "ו" && prev && prev.l === "א" && !prev.v && !prev.shva && ((x.dot && !x.v && !x.shva) || x.v === "o")) { out.push(["", x.v || "u"]); return; }       // metziot, yeush
    if (x.l === "י" && prev && prev.l === "י" && !x.v && !x.shva) return;       // chayav
    if (x.l === "ו" && prev && !prev.v && !prev.shva && open && !open[1]) {
      if (x.dot && !x.v && !x.shva) { open[1] = "u"; return; }
      if (x.v === "o") { open[1] = "o"; return; }
    }
    if (x.l === "ו" && x.dot && !x.v && !prev) { out.push(["", "u"]); return; }            // the vav at the head of a word: u
    if (x.l === "י" && !x.v && !x.shva && !x.dot && open) { if (open[1] === "a" && last) open[1] = "ai"; else if (open[1] === "o" && last) open[1] = "oi"; if (/^(i|e|ei|ai|oi)$/.test(open[1] || "")) return; }
    if ((x.l === "א" || (x.l === "ה" && last && !x.dot)) && !x.v && !x.shva) return;
    const con = x.l === "ש" ? (x.m.includes("\u05c2") ? "s" : "sh") : HARD[x.l] ? HARD[x.l][x.dot ? 0 : 1] : SOFT[x.l];
    if (last && x.v === "a" && x.m.includes("\u05b7") && (x.l === "ח" || x.l === "ע") && i) { out.push(["", "a", "slip"]); if (con) out.push([con, ""]); return; }      // ruach
    // a shva is heard at the head of a word, under a doubled letter, and after another shva
    const heard = x.shva && !last && (!i || (x.dot && prev.v) || (prev.shva && !out.at(-1)[1]));
    out.push([con, x.v || (heard ? "'" : "")]);
  });
  // the stress: on the last vowel, or the one before in words like melech and ruach
  const full = out.map((x, i) => i).filter(i => out[i][1] && out[i][1] !== "'"), z = full.at(-1), y = full.at(-2);
  const stress = z != null && y != null && (out[z][2] || (out[z][1] === "e" && /^(e|ei|o)$/.test(out[y][1]) && z < out.length - 1 && c.at(-1).l !== "ה" && !/[\u05d5\u05d9]/.test(c.slice(0, -1).map(k => k.l).join("").slice(1)))) ? y : z;
  return {
    ipa: out.map(([k, v], i) => (i === stress && full.length > 1 ? "ˈ" : "") + (k === "ch" ? ch : CONS[k] ?? k) + (v ? IPA[v] : "")).join(""),
    latin: out.map(([k, v]) => k + (v || "")).join("").replace(/'/g, "e") || "a",
  };
}
// a text with pointed Hebrew in it -> what Google is given: the text in English letters and each word's sounds
export function spoken(text, ch) {
  const said = new Map();
  const plain = text.replace(/[\u05d0-\u05ea][\u0591-\u05bd\u05bf-\u05c7\u05d0-\u05ea]*/g, w => { const s = sounds(w, ch); said.set(s.latin, s.ipa); return s.latin; }).replace(/\u05be/g, " ");
  return { text: plain, customPronunciations: { pronunciations: [...said].map(([phrase, pronunciation]) => ({ phrase, phoneticEncoding: "PHONETIC_ENCODING_IPA", pronunciation })) } };
}
