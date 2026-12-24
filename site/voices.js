"use strict";
// Draft only: choosing the Rav's Hebrew voice. A and B are Google's (worker/voice.js), C is Microsoft's Avri, built into Edge.
{
  const text = "מָצָא פֵּירוֹת מְפוּזָּרִין. וְכַמָּה? אָמַר רַבִּי יִצְחָק: קַב בְּאַרְבַּע אַמּוֹת. הַגְּמָרָא שואלת, כמה פירות נקראים מפוזרים? רַבִּי יִצְחָק עונה: קַב אחד, בשטח של אַרְבַּע אַמּוֹת. זה מעט מאוד פירות על הרבה מקום, ולכן הם שֶׁלּוֹ.";
  const $ = id => document.getElementById(id), note = s => { $("vc-say").textContent = s; };
  $("vc-text").textContent = text;
  const player = new Audio(); let turn = 0;
  const code = () => { try { return JSON.parse(localStorage.getItem("gemara-rav") || "{}").code || ""; } catch { return ""; } };
  async function google(soft) {
    const mine = ++turn; note("…");
    if (!code()) return note("Open the Rav on this device first and type the family code, then come back here.");
    const r = await fetch("api/rav/say", { method: "POST", headers: { "content-type": "application/json", "x-rav-code": encodeURIComponent(code()) }, body: JSON.stringify({ text, lang: "he", voice: "Wavenet-D", soft }) }).catch(() => null);
    if (mine !== turn) return;
    if (!r || !r.ok) return note("That didn't play. Try again.");
    player.src = URL.createObjectURL(await r.blob()); note(""); player.play().catch(() => note("Press once more."));
  }
  function avri() {
    turn++;
    const v = window.speechSynthesis && speechSynthesis.getVoices().find(v => /avri/i.test(v.name));
    if (!v) return note("C plays only in Microsoft Edge on a computer. Open this page there.");
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; note("");
    u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) note("That didn't play. Try again."); };
    speechSynthesis.speak(u);
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  [["A", "as he is now", () => google(false)], ["B", "slower and softer", () => google(true)], ["C", "Avri (in Edge)", avri]].forEach(([l, what, go]) => {
    const b = document.createElement("button"), big = document.createElement("b"); b.type = "button"; big.textContent = l; b.append(big, what);
    b.onclick = () => { player.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); $("vc-buttons").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); go(); };
    $("vc-buttons").append(b);
  });
}
