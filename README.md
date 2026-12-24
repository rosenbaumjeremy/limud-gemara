# לומדים גמרא — Learning Gemara

A study companion for the daily daf. It is a static site
(`site/`), served by Cloudflare Workers like the other study sites (`wrangler.jsonc`).

## What it does

- **Today's daf.** The site opens straight on today's Daf Yomi, amud a (from Sefaria's calendar, kept for the day in `localStorage`; offline on a new day it opens at home). Home is `#home`, and it shows the current Daf Yomi too. The Shas page
  can open any amud in the Bavli.
- **Reader.** Each line of the vocalized Aramaic (William Davidson edition) has, under it, the
  Steinsaltz explanation (Hebrew) or the Davidson English, plus Rashi and Tosafot, all from Sefaria's API.
- **צורת הדף (page view).** The reader's second view: the Vilna page line for line, from TorahApp's
  [Daf Layout API](https://torahlm.org/daf/api) (`torahView` in `app.js`), drawn by their `daf.js`, with the
  questions and answers colored and a tap opening the explanation. Rashi and Tosafot are in square
  letters (the user's choice), with a switch to Rashi script. The Gemara shows Sefaria's punctuation in
  full, without nikud (`allPunctuation`; the user's choice). **Their terms:** fetch a page only when
  it is shown, never save or copy it (so it isn't kept offline or in this repo), and keep the
  TorahApp credit at the page's foot. Their Gemara text is CC-BY-NC: non-commercial only. Niddah
  isn't there yet (2026-12-22).
- **צורת הדף, fallback.** Offline, or when TorahApp has no page. For an amud that has
  `site/data/vilna/<Masechet>-<daf><amud>.json`, it is the Vilna page exactly as printed: every line
  of the Gemara, Rashi and Tosafot in its place on the page, with the words of the printed line, the
  running head, the catchword and Tosafot's big opening words, all in square letters (Frank Ruhl
  Libre, `site/fonts`, OFL; the user chose square letters over Rashi script for the commentary). `scripts/vilna_page.py <Masechet> <daf>` makes the file: it
  straightens Sefaria's scan of the Romm Vilna page, finds each printed line (gutters, letter
  thickness and height tell Gemara from commentary), and splits Sefaria's text (Wikisource for the
  Gemara, whose abbreviations match the print) over those lines by word count, ink width and the
  widths of each line's first and last words. On Bekhorot 33a it matched all 43 Gemara lines and
  nearly every Rashi and Tosafot line; where Sefaria's text differs from the print (it spells out
  references, e.g. "(בכורות דף כח.)" for "(דף כח:)") a word can move to the next line for a line or two.
  A page that doesn't come out right (an unusual layout, or Sefaria's commentary not matching the
  printed amud) gets no file, about a third of the amudim tried; the margins (עין משפט, מסורת הש״ס,
  רבינו גרשום, the notes under the page) are not drawn. Since 2026-10-21 the daily routine makes the
  day's two files (`ROUTINE.md`, step 1b). An amud without a file falls back to the computed layout:
  `site/daf-layout.js`, adapted from [daf-renderer](https://github.com/GT-Jewish-DH/daf-renderer) (MIT,
  Dan Jutan & Shaun Regenbaum), with its styles in `app.css` because the CSP blocks injected
  `<style>`; its line breaks don't match the printed page, and when an amud has too little
  commentary for the shape it falls back to three columns. Tap a line for its explanation.
- **Written summary of the Rishonim and Acharonim.** For a daf that has `site/data/summaries/<Masechet>-<daf>.json`,
  a card above the text gives each sugya: the Gemara, the Rishonim, the Acharonim and the halakha,
  in Hebrew and English, each opinion linked to its source. To write one, gather the sources
  with `python scripts/gather_meforshim.py Bekhorot 27` (every Rishon and Acharon Sefaria links to the daf, by line,
  with long pieces cut to the passages citing it). Every `ref` in the summary
  should be one of the gathered refs. The file also holds 5–8 `musagim` (key terms): an explanation,
  the exact words in one line of the Gemara (`anchors`, marked in the text and clickable), and one
  mefaresh with a quote. On a tablet or computer the card sits in a column on the left.
  First one: Bekhorot 27 (2026-10-15). Since 2026-10-16 a cloud routine writes one every day at
  03:00 Israel time for the Daf Yomi (`ROUTINE.md`: `scripts/add_summary.py --info`, then
  `gather_meforshim.py`, then `scripts/check_summary.py`, which drops any opinion or key term whose
  quote isn't in its Sefaria source, then `add_summary.py` files it and updates
  `site/data/summaries/index.json`). A masechet with summaries gets a small ס (S) button on its box
  on the home page (its tooltip says סיכום), which opens all of that masechet's summaries in order.
- **Printed page.** A button opens Sefaria's scan of the Romm Vilna page (National Library of Israel),
  from `manuscripts.sefaria.org`. The scans aren't saved offline (about 800 KB each).
- **Tools.** Each tool below can be switched on or off on its own (⚙). The explanation, Rashi and
  Tosafot are chosen in a row under "line by line" instead, since only that view shows them.
- **Sugya structure.** Each line is colored by what it does (משנה, ציטוט משנה/ברייתא, מימרא, שאלה/קושיא,
  תירוץ, ראיה), with a side map of the sugya's flow. The colors come from the explanation: the
  Steinsaltz says "ושואלים", "ומשיבים" and the like right before the Gemara's words (in bold), and
  `cuesOf` in `app.js` finds those words in the line (the English does the same at a line's start).
  Where the explanation says nothing, the key words decide (`classify`). A new section ("§" in the
  English, "שנינו במשנה" in the Hebrew) opens as a statement, and an answer that brings a source is a
  proof (`proofs`), but a verse that is itself the reply to a question is an answer. Corner brackets mark a quoted mishnah or baraita (`quoteRanges`, `setQuotes`), in
  both views. It is a guide, and the page says so.
- **No Aramaic word list.** It was removed on 2026-10-21 (the user found it no help); don't bring it back.
- **Continue.** A margin on the right of the home page holds the daf yomi and the last 10 amudim opened (kept in `localStorage`, on that device only).
- **Offline.** `sw.js` saves the site, every amud opened, and the next two days' dafim.

- **Say it to the Rav** (`#rav/<amud>`, draft). For adults only (18 and over), reviewing: the daf (the same page view) is on one
  side and the Rav on the other. A line is pulled out of the daf, the learner explains it aloud or by typing, and the
  Rav (Claude) says what was right and asks about what is missing. An amud is cut into pieces and a long line into
  parts automatically (`ravPieces`, `ravParts`). The daf beside him keeps the reader's own colors and nikud.
  Asked to teach lines (a button, or "תלמד אותי שורות 1 עד 5"), he reads and explains them one after another (`ravTeach`,
  `TEACH` in `worker/rules.js`), and then it is the learner's turn. ⛶ fills the screen with the structure
  of the sugya on one side (`ravMap`): a tap on a part opens it with the Rav. The button shows only where the server below is set up, so the live site is unchanged without it.

## The Rav's server (draft)

`worker/index.js` answers `/api/rav`; `worker/rules.js` is how he judges and speaks. The page sends only the place on the
daf and the learner's words; the server reads the text, explanation and Rashi (Rashbam from Bava Batra 29a) from Sefaria
itself. It needs a code, takes 240 requests a minute from one address, and stores and logs nothing the learner says.

It runs as its own Worker, `limud-gemara-draft`, beside the live site. From a computer with Node:

```sh
git clone -b rav-draft https://github.com/rosenbaumjeremy/limud-gemara && cd limud-gemara
npx wrangler deploy --env draft
npx wrangler secret put ANTHROPIC_API_KEY --env draft   # from platform.claude.com; set a monthly spend limit there
npx wrangler secret put RAV_CODE --env draft            # the code, given only to adults
```

Better ears: the secret `GOOGLE_SPEECH_JSON`, the key file of a Google Cloud service account with only the role
"Cloud Speech Client", makes him hear with Google's Chirp 3 (`worker/google.js`), Hebrew and English together. Otherwise:
`worker/voice.js` is his ears and voice, on Cloudflare Workers AI: Whisper turns a recording into words (nothing is kept) and
Aura speaks, in English only. With the secret `GOOGLE_TTS_KEY` (a Google Cloud API key
restricted to Cloud Text-to-Speech) he speaks with Google's voices: Charon on the English page, and on the
Hebrew page the older Wavenet men, who read nikud rightly. With `GEMINI_API_KEY` Hebrew is read by Rami, from Gemini's voice library (`STYLE` in `worker/voice.js` tells him how; another voice's id goes in
`GEMINI_VOICE`). Google's terms bar Gemini from any app that people under 18 are likely to use, so the page asks for the age and the server refuses without it. With `AZURE_SPEECH_KEY`
(a Speech resource, free plan F0, West Europe; another region goes in `AZURE_SPEECH_REGION`) Hebrew is read by Microsoft's Avri; in Edge
he is built into the browser and needs no key. On the English page the Gemara's words are shown, with nikud, and not said.
For now the Rav is in Hebrew only, whichever language the site is in (`RAV_LANG` in `site/rav.js`).

In `wrangler.jsonc`, `RAV_MODEL` is the model (Haiku 5.5, or `claude-sonnet-5-6`) and `RAV_CLOSED` the masechtot he doesn't teach.
To try it locally, put the two secrets in `.dev.vars` (never committed) and run `npx wrangler dev --env draft`.

It must stay for adults: the terms of Gemini (his voice) forbid it for anyone under 18. Before opening it widely, see also the non-commercial license of the Davidson/Steinsaltz text and of TorahApp's page.

## Files

- `site/rav.js`, `site/rav.css`: the Rav's page

- `site/app.js`: the whole app (views, Sefaria loading, classifier, summaries and musagim, progress)
- `site/data/masechtot.json`: Bavli tractates and their first and last amud, built by `scripts/build_masechtot.py`
- `scripts/vilna_page.py`: the printed page's lines (needs `pip install numpy scipy pillow`)
- `site/sw.js` + `site/offline.js`: the offline copy (same pattern as the other study sites)

Local preview: `python -m http.server 8140 --directory site`
