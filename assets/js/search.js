/* Global search across every chapter's sections and glossary. Index is built on first use. */
(function(){
  const q = document.getElementById("gq"), res = document.getElementById("gres");
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  let index = null, building = null, hits = [], sel = -1, timer = 0;

  function textOf(el){
    const c = el.cloneNode(true);
    c.querySelectorAll("svg,script,style,canvas,.head .pp").forEach(n => n.remove());
    c.querySelectorAll("td,th,li,p,h3,dt,dd").forEach(n => n.append(" "));
    return c.textContent.replace(/\s+/g, " ").trim();
  }

  function build(){
    if(building) return building;
    building = Shell.ready.then(list => Promise.all(list.filter(c => c.id !== "begrepp").map(c =>
      Promise.all([
        fetch("chapters/" + c.id + ".html").then(r => r.ok ? r.text() : "").catch(() => ""),
        fetch("content/" + c.id + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({}))
      ]).then(([html, data]) => {
        const out = [];
        const doc = new DOMParser().parseFromString(html, "text/html");
        doc.querySelectorAll("section.ch[id]").forEach(s => {
          const h2 = s.querySelector("h2");
          if(!h2) return;
          const hc = h2.cloneNode(true); hc.querySelectorAll(".pp").forEach(n => n.remove());
          const x = textOf(s);
          if(x.length < 20) return;
          out.push({t:c.id, s:s.id, h:hc.textContent.trim(), x, c:c.title});
        });
        (data.glossary || []).forEach(g => out.push({t:c.id, s:"ord", h:g[0], x:g[2], g:1, c:c.title}));
        return out;
      })
    ))).then(parts => { index = parts.flat(); index.forEach(e => { e.nh = norm(e.h); e.nx = norm(e.x); }); return index; });
    return building;
  }

  function search(query){
    const nq = norm(query).trim();
    const words = nq.split(/\s+/).filter(Boolean);
    if(!words.length || nq.length < 2) return [];
    const out = [];
    for(const e of index){
      let score = 0, ok = true;
      for(const w of words){
        const ih = e.nh.indexOf(w), ix = e.nx.indexOf(w);
        if(ih < 0 && ix < 0){ ok = false; break; }
        if(ih === 0) score += e.g ? 40 : 25; else if(ih > 0) score += 15;
        if(ix >= 0){ let n = 0, p = -1; while((p = e.nx.indexOf(w, p + 1)) >= 0 && n < 5) n++; score += 3 + Math.min(5, n); }
      }
      if(!ok) continue;
      if(e.g && e.nh === words.join(" ")) score += 60;
      out.push({e, score});
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 30).map(o => o.e);
  }

  function mark(text, words){
    let html = esc(text);
    const nt = norm(text);
    const ranges = [];
    words.forEach(w => { let p = -1; while((p = nt.indexOf(w, p + 1)) >= 0) ranges.push([p, p + w.length]); });
    if(!ranges.length) return html;
    ranges.sort((a, b) => a[0] - b[0]);
    let out = "", last = 0;
    const merged = [];
    ranges.forEach(r => { if(merged.length && r[0] <= merged[merged.length - 1][1]) merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]); else merged.push(r.slice()); });
    merged.forEach(([a, b]) => { out += esc(text.slice(last, a)) + "<mark>" + esc(text.slice(a, b)) + "</mark>"; last = b; });
    return out + esc(text.slice(last));
  }

  function snippet(e, words){
    if(e.g) return e.x.length > 200 ? e.x.slice(0, 200) + "…" : e.x;
    let first = -1;
    words.forEach(w => { const p = e.nx.indexOf(w); if(p >= 0 && (first < 0 || p < first)) first = p; });
    if(first < 0) first = 0;
    const a = Math.max(0, first - 60), b = Math.min(e.x.length, first + 150);
    return (a > 0 ? "…" : "") + e.x.slice(a, b) + (b < e.x.length ? "…" : "");
  }

  function render(query){
    const words = norm(query).trim().split(/\s+/).filter(Boolean);
    hits = search(query); sel = -1;
    if(!query.trim()){ close(); return; }
    if(!hits.length){ res.innerHTML = '<div class="gempty">Inga träffar. Testa ett annat ord.</div>'; open(); return; }
    const chap = Object.fromEntries(Shell.chapters.map(c => [c.id, c.title]));
    res.innerHTML = hits.map((e, i) =>
      '<a role="option" data-i="' + i + '"><div class="gt"><b>' + mark(e.h, words) + "</b><span>" + esc(chap[e.t] || "") + "</span>" + (e.g ? "<i>begrepp</i>" : "") + "</div><p>" + mark(snippet(e, words), words) + "</p></a>"
    ).join("");
    open();
  }
  function open(){ res.hidden = false; q.setAttribute("aria-expanded", "true"); }
  function close(){ res.hidden = true; q.setAttribute("aria-expanded", "false"); sel = -1; }
  function setSel(i){
    const items = res.querySelectorAll("a");
    if(!items.length) return;
    sel = (i + items.length) % items.length;
    items.forEach((a, k) => a.classList.toggle("on", k === sel));
    items[sel].scrollIntoView({block:"nearest"});
  }

  function run(){ const v = q.value; build().then(() => render(v)); }
  q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  q.addEventListener("focus", () => { build(); if(q.value.trim()) run(); });
  q.addEventListener("keydown", ev => {
    if(ev.key === "ArrowDown"){ ev.preventDefault(); setSel(sel + 1); }
    else if(ev.key === "ArrowUp"){ ev.preventDefault(); setSel(sel - 1); }
    else if(ev.key === "Enter"){ ev.preventDefault(); const e = hits[sel >= 0 ? sel : 0]; if(e) openHit(e, q.value); }
    else if(ev.key === "Escape"){ close(); q.blur(); }
  });
  res.addEventListener("mousedown", ev => ev.preventDefault());
  res.addEventListener("click", ev => { const a = ev.target.closest("a[data-i]"); if(a) openHit(hits[+a.dataset.i], q.value); });
  document.addEventListener("click", ev => { if(!ev.target.closest(".gsearch")) close(); });
  document.addEventListener("keydown", ev => {
    if(ev.key === "/" && !/^(input|textarea|select)$/i.test(document.activeElement.tagName)){ ev.preventDefault(); q.focus(); q.select(); }
  });

  function openHit(e, query){
    close(); q.blur();
    Shell.go(e.t);
    const words = norm(query).trim().split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length);
    const t0 = Date.now();
    (function poll(){
      const f = Shell.frames[e.t];
      let doc = null; try{ doc = f && f.contentDocument; }catch(err){}
      const ready = doc && doc.readyState === "complete" && doc.getElementById(e.s) && (!e.g || doc.querySelector("dl.gl > div"));
      if(!ready){ if(Date.now() - t0 < 6000) setTimeout(poll, 80); return; }
      const target = doc.getElementById(e.s);
      if(e.g){ const gs = doc.getElementById("glSearch"); if(gs){ gs.value = e.h; gs.dispatchEvent(new Event("input", {bubbles:true})); } }
      doc.documentElement.style.scrollBehavior = "auto";
      target.scrollIntoView({block:"start"});
      doc.documentElement.style.scrollBehavior = "";
      target.querySelectorAll(".rv").forEach(n => n.classList.add("in"));
      if(!e.g && words[0]) flash(doc, target, words[0]);
    })();
  }

  function flash(doc, root, word){
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement.closest("svg,script,style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    let n;
    while((n = walker.nextNode())){
      const p = norm(n.nodeValue).indexOf(word);
      if(p < 0) continue;
      const range = doc.createRange();
      range.setStart(n, p); range.setEnd(n, p + word.length);
      const m = doc.createElement("mark");
      m.style.cssText = "background:#F5C542;color:#111;border-radius:3px;padding:0 2px;transition:background-color 1.5s";
      range.surroundContents(m);
      m.scrollIntoView({block:"center"});
      setTimeout(() => { m.style.background = "transparent"; }, 2600);
      setTimeout(() => { const par = m.parentNode; if(!par) return; while(m.firstChild) par.insertBefore(m.firstChild, m); par.removeChild(m); par.normalize(); }, 4300);
      return;
    }
  }
})();
