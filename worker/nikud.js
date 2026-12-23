// What the voice reads. The Rav writes ordinary Hebrew, which the voice reads well by itself; it
// stumbles on Gemara words. So a word that is on the amud is given the nikud printed there, and
// abbreviations are written out.
const MARKS = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, WORD = /[\u05d0-\u05ea\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+(?:[\u05f4"][\u05d0-\u05ea\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+|[\u05f3'])?/g;
const bare = s => s.replace(MARKS, "").replace(/'/g, "\u05f3").replace(/"/g, "\u05f4");
// abbreviations are said in full
const FULL = { "רש״י": "רַשִׁי", "רשב״ם": "רַשְׁבַּם", "תוס׳": "תּוֹסָפוֹת", "גמ׳": "גְּמָרָא", "מתני׳": "מַתְנִיתִין", "ר׳": "רַבִּי", "א״ר": "אָמַר רַבִּי", "ת״ש": "תָּא שְׁמַע", "ת״ר": "תָּנוּ רַבָּנַן", "ה׳": "הַשֵּׁם", "ע״א": "עַמּוּד אָלֶף", "ע״ב": "עַמּוּד בֵּית", "וכו׳": "וְכוּלֵּי", "ק״ו": "קַל וָחוֹמֶר", "הגמרא": "הַגְּמָרָא", "בגמרא": "בַּגְּמָרָא", "המשנה": "הַמִּשְׁנָה", "במשנה": "בַּמִּשְׁנָה", "תיקו": "תֵּיקוּ", "הפקר": "הֶפְקֵר", "ייאוש": "יֵאוּשׁ", "קושיא": "קֻשְׁיָא", "תירוץ": "תֵּרוּץ", "ברייתא": "בָּרַיְיתָא", "סוגיה": "סוּגְיָה", "אמורא": "אָמוֹרָא", "תנא": "תַּנָּא", "סימן": "סִימָן", "סימנים": "סִימָנִים", "מציאה": "מְצִיאָה", "מציאות": "מְצִיאוֹת", "חייב": "חַיָּב", "פטור": "פָּטוּר", "מותר": "מֻתָּר", "אסור": "אָסוּר", "חזרה": "חֲזָרָה", "סברא": "סְבָרָא", "מחלוקת": "מַחֲלוֹקֶת", "פשט": "פְּשָׁט" };

// The voice was heard reading a dotted שׁ as שׂ (salo for shelo). Without a dot a ש is read "sh", so that dot
// is left out for it; the vowels and the dot of a שׂ stay.
const tidy = w => w.replace(/[\u05bd\u05c1]/g, "");
// everyday words that the voice reads rightly by itself
const EASY = new Set(["של", "שלו", "שלה", "שלי", "שלך", "שלהם", "שלנו", "שאין", "שיש", "יש", "אין", "איש", "אישה", "שני", "שתי"]);

export function reader(here, lines, amud = []) {
  const known = new Map(), add = text => { for (const w of text.replace(/\u05be/g, " ").match(WORD) || []) if (w !== bare(w)) { const k = bare(w); known.set(k, known.has(k) && known.get(k) !== w ? null : w); } };
  amud.length ? amud.forEach(add) : lines.forEach(l => add(l.gemara));
  if (here) { const own = new Map(known); known.clear(); add(here.gemara); for (const [k, w] of own) if (!known.has(k)) known.set(k, w); }     // the line itself comes first
  return say => say.replace(WORD, w => EASY.has(bare(w)) ? w : tidy(known.get(bare(w)) || FULL[bare(w)] || w));
}

// Gemara words that the Rav still wrote in English letters go into Hebrew ones, or the English voice would read them.
const LATIN = { siman: "סימן", simanim: "סימנים", metziah: "מציאה", metzia: "מציאה", metziot: "מציאות", metzios: "מציאות", eilu: "אלו", "ve-eilu": "ואלו", "ve'eilu": "ואלו", "v'eilu": "ואלו", veeilu: "ואלו", shelo: "שלו", chayav: "חייב", patur: "פטור", mutar: "מותר", assur: "אסור", asur: "אסור", lehakhriz: "להכריז", lehachriz: "להכריז", "l'hachriz": "להכריז", hefker: "הפקר", "ye'ush": "ייאוש", yeush: "ייאוש", kushya: "קושיא", teiku: "תיקו", pshat: "פשט", machloket: "מחלוקת", machlokes: "מחלוקת", baraita: "ברייתא", sugya: "סוגיה" };
export const hebrewLetters = s => s.replace(/[a-z]+(?:['’-][a-z]+)*/gi, w => LATIN[w.toLowerCase().replace(/’/g, "'")] || w);
