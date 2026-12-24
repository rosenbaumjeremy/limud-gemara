"use strict";
// Draft only: choosing the Rav's Hebrew voice. A and B are Google's (worker/voice.js), C is Microsoft's Avri, built into Edge.
{
  const text = "מָצָא פֵּירוֹת מְפוּזָּרִין. וְכַמָּה? אָמַר רַבִּי יִצְחָק: קַב בְּאַרְבַּע אַמּוֹת. הַגְּמָרָא שואלת, כמה פירות נקראים מפוזרים? רַבִּי יִצְחָק עונה: קַב אחד, בשטח של אַרְבַּע אַמּוֹת. זה מעט מאוד פירות על הרבה מקום, ולכן הם שֶׁלּוֹ.";
  const $ = id => document.getElementById(id), note = s => { $("vc-say").textContent = s; };
  $("vc-text").textContent = text;
  let turn = 0, sound = null, playing = null; const saved = {};
  const hush = () => { turn++; if (playing) { try { playing.stop(); } catch { /* over */ } playing = null; } if (window.speechSynthesis) speechSynthesis.cancel(); };
  const mem = () => { try { return JSON.parse(localStorage.getItem("gemara-rav") || "{}"); } catch { return {}; } };
  $("vc-form").onsubmit = e => {
    e.preventDefault(); const code = $("vc-code").value.trim(); if (!code) return;
    try { localStorage.setItem("gemara-rav", JSON.stringify({ ...mem(), code })); } catch { /* not kept */ }
    $("vc-form").hidden = true; note("Saved. Now press A or B.");
  };
  const askCode = why => { note(why); $("vc-form").hidden = false; $("vc-code").focus(); };
  async function google(soft) {
    const mine = turn, code = mem().code;
    // woken by the tap itself, or a phone would block the sound that comes later
    sound ||= new (window.AudioContext || window.webkitAudioContext)(); sound.resume().catch(() => {});
    if (!code) return askCode("A and B need the family code. Type it here:");
    note("Loading…");
    try {
      if (!saved[soft]) {
        const r = await fetch("api/rav/say", { method: "POST", headers: { "content-type": "application/json", "x-rav-code": encodeURIComponent(code) }, body: JSON.stringify({ text, lang: "he", voice: "Wavenet-D", soft }) });
        if (r.status === 401) { if (mine === turn) askCode("That family code isn't right. Type it again:"); return; }
        if (!r.ok) throw new Error("server " + r.status);
        saved[soft] = await sound.decodeAudioData(await r.arrayBuffer());
      }
      if (mine !== turn) return;
      playing = sound.createBufferSource(); playing.buffer = saved[soft]; playing.connect(sound.destination); playing.onended = () => { if (mine === turn) note("Finished."); }; playing.start();
      note(sound.state === "running" ? "Playing…" : "The browser is blocking sound. Press once more.");
    } catch (err) { if (mine === turn) note("That didn't play (" + (err.message || err) + ")."); }
  }
  function avri() {
    const mine = turn, all = window.speechSynthesis ? speechSynthesis.getVoices() : [], v = all.find(v => /avri|אברי/i.test(v.name + " " + v.voiceURI));
    if (!v) return note(/Edg\//.test(navigator.userAgent) ? `This Edge doesn't offer Avri (${all.length} voices, Hebrew: ${all.filter(v => /^(he|iw)/i.test(v.lang)).map(v => v.name).join(", ") || "none"}).` : "C plays only in Microsoft Edge on a computer. This is a different browser.");
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; note("Loading…");
    u.onstart = () => { if (mine === turn) note("Playing…"); }; u.onend = () => { if (mine === turn) note("Finished."); };
    u.onerror = e => { if (mine === turn && !/cancel|interrupt/.test(e.error)) note("That didn't play (" + e.error + ")."); };
    speechSynthesis.speak(u);
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  [["A", "as he is now", () => google(false)], ["B", "slower and softer", () => google(true)], ["C", "Avri (in Edge)", avri]].forEach(([l, what, go]) => {
    const b = document.createElement("button"), big = document.createElement("b"); b.type = "button"; big.textContent = l; b.append(big, what);
    b.onclick = () => { hush(); $("vc-form").hidden = true; $("vc-buttons").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); go(); };
    $("vc-buttons").append(b);
  });
}
