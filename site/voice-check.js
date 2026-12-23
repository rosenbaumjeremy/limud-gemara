"use strict";
// For choosing how the Rav's Hebrew is said (draft only): the same words four ways. Uses the code this device remembers.
{
  const full = "אֵלּוּ מְצִיאוֹת שֶׁלּוֹ, וְאֵלּוּ חַיָּיב לְהַכְרִיז. מָה זֶה סִימָן?";
  // [text, what else is sent]: exact sounds made from the nikud, two ways of saying the chet, and Google's older Hebrew men
  const ways = { A: [full, { sounds: "h" }], B: [full, { sounds: "x" }], C: [full, { voice: "Wavenet-B" }], D: [full, { voice: "Wavenet-D" }] };
  const $ = id => document.getElementById(id), note = s => { $("vc-say").textContent = s; };
  let code = ""; try { code = JSON.parse(localStorage.getItem("gemara-rav") || "{}").code || ""; } catch (err) { /* none */ }
  let ctx = null, playing = null, turn = 0; const made = new Map();
  if (!code) note("Open the Rav once on this device and type the family code, then come back here.");
  fetch("api/rav").then(r => r.json()).then(d => {
    for (const v of d.voices.he) { const o = document.createElement("option"); o.textContent = o.value = v; $("vc-voice").append(o); }
  }).catch(() => note("The voice can't be reached right now."));
  for (const k of Object.keys(ways)) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = k; $("vc-buttons").append(b);
    b.onclick = async () => {
      ctx ||= new AudioContext(); ctx.resume(); const mine = ++turn, voice = $("vc-voice").value, key = voice + k;
      if (playing) { playing.stop(); playing = null; }
      document.querySelectorAll("#vc-buttons button").forEach(x => x.classList.toggle("on", x === b)); note("…");
      try {
        if (!made.has(key)) {
          const r = await fetch("api/rav/say", { method: "POST", headers: { "content-type": "application/json", "x-rav-code": encodeURIComponent(code) }, body: JSON.stringify({ text: ways[k][0], lang: "he", voice, ...ways[k][1] }) });
          if (!r.ok) throw new Error((await r.json()).error);
          made.set(key, await ctx.decodeAudioData(await r.arrayBuffer()));
        }
        if (mine !== turn) return;
        playing = ctx.createBufferSource(); playing.buffer = made.get(key); playing.connect(ctx.destination); playing.start(); note(`${k}`);
      } catch (err) { if (mine === turn) note(err.message === "code" ? "Open the Rav once on this device and type the family code, then come back here." : "That didn't play. Try again."); }
    };
  }
}
