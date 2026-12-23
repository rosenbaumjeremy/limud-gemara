// What the voice reads. Hebrew without vowels makes it guess, so the Rav also writes his answer
// with nikud ("aloud"), and every word that is in the Gemara lines gets the nikud printed there.
const MARKS = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, WORD = /[\u05d0-\u05ea\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+(?:[\u05f4"][\u05d0-\u05ea\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+|[\u05f3'])?/g;
const bare = s => s.replace(MARKS, "").replace(/'/g, "\u05f3").replace(/"/g, "\u05f4");
// abbreviations are said in full
const FULL = { "רש״י": "רַשִׁי", "רשב״ם": "רַשְׁבַּם", "תוס׳": "תּוֹסָפוֹת", "גמ׳": "גְּמָרָא", "מתני׳": "מַתְנִיתִין", "ר׳": "רַבִּי", "א״ר": "אָמַר רַבִּי", "ת״ש": "תָּא שְׁמַע", "ת״ר": "תָּנוּ רַבָּנַן", "ה׳": "הַשֵּׁם", "ע״א": "עַמּוּד אָלֶף", "ע״ב": "עַמּוּד בֵּית", "וכו׳": "וְכוּלֵּי", "ק״ו": "קַל וָחוֹמֶר" };

export function aloud(say, written, here, lines) {
  const n = s => (bare(s || "").match(/[\u05d0-\u05ea]/g) || []).length;
  // his version with nikud must be the same answer; otherwise the plain one is used
  const ok = written && n(written) >= n(say) * .85 && n(written) <= n(say) * 1.5;
  const known = new Map(), add = text => { for (const w of text.replace(/\u05be/g, " ").match(WORD) || []) if (w !== bare(w)) { const k = bare(w); known.set(k, known.has(k) && known.get(k) !== w ? null : w); } };
  for (const l of lines) add(l.gemara);
  if (here) { const own = new Map(known); known.clear(); add(here.gemara); for (const [k, w] of own) if (!known.has(k)) known.set(k, w); }     // the line itself comes first
  return (ok ? written : say).replace(WORD, w => FULL[bare(w)] || known.get(bare(w)) || w);
}
