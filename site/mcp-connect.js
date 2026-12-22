// "Connect to Claude": the Daily Learning MCP connector (same block on every Daily Learning site).
// In a file of its own because this site's Content-Security-Policy (_headers) blocks inline scripts.
(() => {
  const URL = "https://learning-mcp.dailylearning.workers.dev/mcp";
  const T = {
    he: { btn: "חברו ל־AI", short: "AI", h: "לימוד יומי בתוך ה־Claude שלכם",
      p: "אפשר לחבר את כל אתרי לימוד יומי ל־Claude שלכם כמחבר (MCP connector), ולשאול עליהם מכל שיחה. ב־Claude פתחו Settings ← Connectors ← Add custom connector, והדביקו את הכתובת:",
      copy: "העתקה", ok: "הועתק ✓", note: "מתאים גם לכל עוזר AI אחר שתומך ב־MCP.", close: "סגירה" },
    en: { btn: "Connect to AI", short: "AI", h: "Daily Learning in your own Claude",
      p: "Connect all the Daily Learning sites to your own Claude as an MCP connector, and ask about them from any chat. In Claude, open Settings → Connectors → Add custom connector and paste this address:",
      copy: "Copy", ok: "Copied ✓", note: "Also works with any other AI assistant that supports MCP.", close: "Close" }
  };
  const L = () => T[(document.documentElement.lang || "he").startsWith("he") ? "he" : "en"];

  // one button after each "Ask Claude" link; with none, before the home icon
  const asks = ["asklink", "ask", "m-ask", "home-ask"].map(id => document.getElementById(id)).filter(Boolean);
  const spots = asks.length ? asks.map(a => [a, "afterend", a.className])
    : [...document.querySelectorAll(".homelink")].slice(0, 1).map(h => [h, "beforebegin", "mcpown"]);
  const opener = document.getElementById("mcp-open");  // a page's own "connect" button (the home site)
  if (!spots.length && !opener) return;

  const dlg = document.createElement("dialog");
  dlg.className = "mcpdlg";
  dlg.innerHTML = '<button type="button" class="mcpx">×</button><h2></h2><p class="mcpp"></p>' +
    '<div class="mcprow"><input readonly dir="ltr" aria-label="MCP connector URL"><button type="button" class="mcpgo"></button></div><p class="mcpnote"></p>';
  document.body.appendChild(dlg);
  const inp = dlg.querySelector("input"), go = dlg.querySelector(".mcpgo"), x = dlg.querySelector(".mcpx");
  inp.value = URL;

  const btns = spots.map(([el, where, cls]) => {
    const b = document.createElement("a");
    b.href = "#"; b.setAttribute("role", "button");
    b.className = (cls || "") + " mcpbtn";
    b.innerHTML = '<svg class="mcpi" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0V7zM12 17v5"/></svg><span class="mcpl"></span><span class="mcps"></span>';
    b.addEventListener("click", e => { e.preventDefault(); open(); });
    b.addEventListener("keydown", e => { if (e.key === " ") { e.preventDefault(); open(); } });
    el.insertAdjacentElement(where, b);
    place(b, el);
    return b;
  });

  // keep a little space from the neighbour; a home icon pinned in a corner gets the button pinned beside it
  function place(b, el) {
    const ps = getComputedStyle(el.parentElement), pos = getComputedStyle(el).position;
    if (pos === "absolute" || pos === "fixed") {
      const fit = () => {
        const rtl = getComputedStyle(el).direction === "rtl", w = el.offsetParent ? el.offsetParent.clientWidth : innerWidth;
        b.style.position = pos; b.style.zIndex = 2;
        b.style.top = (el.offsetTop + (el.offsetHeight - b.offsetHeight) / 2) + "px";
        if (rtl) { b.style.left = (el.offsetLeft + el.offsetWidth + 10) + "px"; b.style.right = "auto"; }
        else { b.style.right = (w - el.offsetLeft + 10) + "px"; b.style.left = "auto"; }
      };
      fit(); addEventListener("resize", fit); setTimeout(fit, 300);
    } else if (el.id !== "m-ask" && !/flex|grid/.test(ps.display) || !parseFloat(ps.columnGap)) {
      b.style[el.classList.contains("homelink") ? "marginInlineEnd" : "marginInlineStart"] = "8px";
    }
  }
  const paint = () => {
    const t = L(), he = t === T.he;
    btns.forEach(b => { b.querySelector(".mcpl").textContent = t.btn; b.querySelector(".mcps").textContent = t.short; b.title = t.h; });
    dlg.dir = he ? "rtl" : "ltr"; dlg.lang = he ? "he" : "en";
    dlg.querySelector("h2").textContent = t.h; dlg.querySelector(".mcpp").textContent = t.p;
    dlg.querySelector(".mcpnote").textContent = t.note; go.textContent = t.copy; x.setAttribute("aria-label", t.close);
  };
  function open() {
    paint();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    inp.scrollLeft = 0; go.focus();
  }
  const shut = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); };
  if (opener) opener.addEventListener("click", e => { e.preventDefault(); open(); });
  x.addEventListener("click", shut);
  dlg.addEventListener("click", e => { if (e.target === dlg) shut(); });
  inp.addEventListener("focus", () => inp.select());
  go.addEventListener("click", () => {
    const ok = () => { go.textContent = L().ok; setTimeout(() => { go.textContent = L().copy; }, 1800); };
    const old = () => { inp.focus(); inp.select(); try { if (document.execCommand("copy")) ok(); } catch (e) {} };
    try { navigator.clipboard.writeText(URL).then(ok, old); } catch (e) { old(); }
  });
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
