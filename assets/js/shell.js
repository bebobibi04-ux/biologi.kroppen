/* Shell: tabs, home cards, hash routing, lazily created chapter iframes.
   Includes improvements 1 (readable accent text), 2 (tab autoscroll), 3 (back button),
   7 (progress on home cards) and 8 (export/import progress). */
(function(){
  const $ = s => document.querySelector(s);
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const A = window.ATLAS;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

  $("#brand").textContent = A.brandMain + A.brandEm;
  document.title = A.brandMain + A.brandEm;
  $("#htitle").innerHTML = esc(A.brandMain) + "<em>" + esc(A.brandEm) + "</em>";
  $("#eyebrow").textContent = A.subject + " · alla dina studiesidor på ett ställe";
  $("#hlead").textContent = A.lead;

  const frames = {};
  let chapters = [];
  let current = null;

  function animateIn(el){
    if(RM || !el.animate) return;
    el.animate([{opacity:0, transform:"translateY(10px)"},{opacity:1, transform:"none"}], {duration:420, easing:"cubic-bezier(.22,1,.36,1)"});
  }

  /* Improvement 2: scroll the tab row so the active tab is visible (container only, never the page) */
  function revealTab(id){
    const row = $("#tabs");
    const b = row && row.querySelector('button[data-id="' + id + '"]');
    if(!b || row.scrollWidth <= row.clientWidth + 2) return;
    const left = Math.max(0, b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2);
    row.scrollTo({left, behavior: RM ? "auto" : "smooth"});
  }

  /* how: "push" for a user click, "replace" for start-up, "none" when the browser already moved (back/forward) */
  function go(id, how){
    how = how || "push";
    if(id && !chapters.some(c => c.id === id)) id = "";
    if(id === current) return;
    current = id;
    const home = $("#home");
    home.hidden = !!id;
    Object.entries(frames).forEach(([k, f]) => f.hidden = (k !== id));
    let shown = home;
    if(id){
      if(!frames[id]){
        const c = chapters.find(x => x.id === id);
        const f = document.createElement("iframe");
        f.src = "chapters/" + id + ".html";
        f.title = c.title;
        f.dataset.id = id;
        $("#main").appendChild(f);
        frames[id] = f;
      }
      shown = frames[id];
    } else {
      renderProgress();
    }
    animateIn(shown);
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.id === id ? "true" : "false"));
    revealTab(id);
    Store.setTab(id);
    const url = id ? "#" + id : location.pathname + location.search;
    /* Improvement 3: real history entries so the back gesture returns to the previous tab */
    if(how === "push") history.pushState({tab:id}, "", url);
    else if(how === "replace") history.replaceState({tab:id}, "", url);
  }

  /* Improvement 7: "{k}/{N} kort · {c}/{n} kan du" + 4 px bar on each card */
  function renderProgress(){
    document.querySelectorAll("#cards .card").forEach(k => {
      const p = k.querySelector(".prog");
      if(!p) return;
      const s = Store.load(k.dataset.id);
      const t = s.tot;
      if(!t || !t.cards){ p.querySelector("span").textContent = "Inte påbörjad"; p.querySelector("i").style.width = "0%"; return; }
      p.querySelector("span").textContent = t.cardsKnown + "/" + t.cards + " kort" + (t.kan ? " · " + t.kanDone + "/" + t.kan + " kan du" : "");
      const all = t.cards + (t.kan || 0), done = t.cardsKnown + (t.kanDone || 0);
      p.querySelector("i").style.width = (all ? Math.round(done / all * 100) : 0) + "%";
    });
  }

  const ready = fetch("content/chapters.json").then(r => r.json()).then(list => {
    chapters = list;
    const tabs = $("#tabs"), cards = $("#cards");
    list.forEach((c, i) => {
      const col = "var(--" + c.accent + ")";
      const txt = "var(--" + c.accent + "-text, " + col + ")"; /* Improvement 1 */
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "tab"); b.dataset.id = c.id;
      b.style.setProperty("--c", col);
      b.innerHTML = "<i></i>" + esc(c.title);
      b.addEventListener("click", () => go(c.id));
      tabs.appendChild(b);
      const k = document.createElement("button");
      k.type = "button"; k.className = "card"; k.dataset.id = c.id;
      k.style.setProperty("--c", col); k.style.setProperty("--ct", txt); k.style.setProperty("--i", i);
      k.innerHTML = '<span class="mono">' + esc(c.sub) + "</span><b>" + esc(c.title) + "</b><p>" + esc(c.desc) + "</p>" +
        (c.id === "begrepp" ? "" : '<span class="prog"><span class="mono"></span><span class="pbar"><i></i></span></span>') +
        '<span class="go">Öppna →</span>';
      k.addEventListener("click", () => go(c.id));
      cards.appendChild(k);
    });
    const start = location.hash.slice(1) || Store.getTab();
    current = null;
    go(start, "replace");
    renderProgress();
    return list;
  });

  $("#brand").addEventListener("click", () => go(""));
  addEventListener("popstate", () => go(location.hash.slice(1), "none"));
  addEventListener("hashchange", () => go(location.hash.slice(1), "replace"));

  /* Improvement 8: export and import progress (all keys that belong to this site) */
  const slug = A.slug;
  const mine = k => k === slug + "_tab" || (k.indexOf(slug + "-") === 0 && /-v1$/.test(k));
  function exportProgress(){
    const data = {};
    try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(mine(k)) data[k] = localStorage.getItem(k); } }catch(e){}
    const blob = new Blob([JSON.stringify({app:slug, v:1, saved:new Date().toISOString(), data}, null, 1)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = slug + "-framsteg-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    msg("Sparat som " + a.download + ". Spara filen, så kan du läsa in den på en annan enhet.");
  }
  let pending = null;
  function msg(t, ask){
    const m = $("#dataMsg"); if(!m) return;
    m.textContent = t;
    $("#dataConfirm").hidden = !ask;
  }
  function readFile(file){
    const r = new FileReader();
    r.onload = () => {
      try{
        const j = JSON.parse(r.result);
        if(!j || j.app !== slug || typeof j.data !== "object") throw 0;
        const keys = Object.keys(j.data).filter(mine);
        if(!keys.length) throw 0;
        pending = j.data;
        msg("Filen innehåller framsteg för " + keys.filter(k => k !== slug + "_tab").length + " kapitel (sparad " + String(j.saved || "").slice(0, 10) + "). Det skriver över det som finns i den här webbläsaren.", true);
      }catch(e){ pending = null; msg("Den filen gick inte att läsa. Välj en fil som du har exporterat härifrån."); }
    };
    r.readAsText(file);
  }
  function applyImport(){
    if(!pending) return;
    try{
      for(let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if(mine(k)) localStorage.removeItem(k); }
      Object.keys(pending).filter(mine).forEach(k => localStorage.setItem(k, pending[k]));
      msg("Klart! Laddar om…");
      setTimeout(() => location.reload(), 500);
    }catch(e){ msg("Det gick inte att spara i den här webbläsaren."); }
  }
  const ex = $("#dataExport"), im = $("#dataImport"), file = $("#dataFile");
  if(ex) ex.addEventListener("click", exportProgress);
  if(im) im.addEventListener("click", () => file.click());
  if(file) file.addEventListener("change", () => { if(file.files[0]) readFile(file.files[0]); file.value = ""; });
  const yes = $("#dataYes"), no = $("#dataNo");
  if(yes) yes.addEventListener("click", applyImport);
  if(no) no.addEventListener("click", () => { pending = null; msg(""); });

  window.Shell = {go, frames, ready, get chapters(){ return chapters; }, get current(){ return current; }};
})();
