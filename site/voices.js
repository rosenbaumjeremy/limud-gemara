"use strict";
// Draft only: hear Microsoft's many-language men, which the Edge browser has built in, before setting them up.
{
  const text = "Very good! אֵלּוּ מְצִיאוֹת שֶׁלּוֹ means the finder may keep them. וְאֵלּוּ חַיָּיב לְהַכְרִיז, and these he must announce. So what is a סִימָן?";
  const box = document.getElementById("vc-buttons"), note = s => { document.getElementById("vc-say").textContent = s; };
  const men = /Andrew|Brian|Remy|Florian|Giuseppe|Hyunsu/i;
  function draw() {
    const all = speechSynthesis.getVoices().filter(v => /multilingual/i.test(v.name) && men.test(v.name));
    box.replaceChildren(...all.map(v => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = (/Microsoft (\w+?)Multilingual/i.exec(v.name) || [0, v.name])[1];
      b.onclick = () => {
        speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang;
        box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); note(b.textContent);
        u.onerror = e => { if (!/cancel|interrupt/.test(e.error)) note("That didn't play. Try again."); };
        speechSynthesis.speak(u);
      };
      return b;
    }));
    note(all.length ? "" : "This browser doesn't have these voices. Open this page in Microsoft Edge on a computer.");
  }
  if (window.speechSynthesis) { draw(); speechSynthesis.onvoiceschanged = draw; } else note("Open this page in Microsoft Edge on a computer.");
}
