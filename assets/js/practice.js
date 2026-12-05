/* Practice: glossary, cheat sheet, flashcards, quiz (levels + open questions), sorter, "Alla begrepp". */
(function(){
  const C = window.Chapter, S = C.state, esc = C.esc;
  const hash = s => { let h = 2166136261; for(const ch of String(s)){ h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (arr, r = Math.random) => { const a = arr.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = n => n;

  /* ---------- Glossary ---------- */
  function glossary(entries, withChapter){
    const dl = document.querySelector("#ord dl.gl"), input = document.getElementById("glSearch"), count = document.querySelector("[data-glcount]");
    if(!dl) return;
    const list = entries.slice().sort((a, b) => a.term.localeCompare(b.term, "sv"));
    dl.innerHTML = list.map(e => "<div><dt>" + esc(e.term) + "<span>" + (withChapter ? esc(e.chap) + " · " : "") + (/^\d/.test(e.page) ? "s. " : "") + esc(e.page) + "</span></dt><dd>" + e.def + "</dd></div>").join("");
    const rows = [...dl.children];
    function filter(){
      const v = (input ? input.value : "").trim().toLowerCase();
      let n = 0;
      rows.forEach((r, i) => { const e = list[i]; const ok = !v || e.term.toLowerCase().includes(v) || e.def.toLowerCase().includes(v); r.hidden = !ok; if(ok) n++; });
      if(count) count.textContent = v ? n + " av " + list.length + " ord" : list.length + " ord";
    }
    if(input) input.addEventListener("input", filter);
    filter();
    if(window.FX) FX.reveal(dl.parentElement);
  }

  /* ---------- Cheat sheet ---------- */
  function cheat(rows){
    const box = document.querySelector("[data-cheat]");
    if(!box || !rows) return;
    box.innerHTML = rows.map(r => "<div><b>" + esc(r[0]) + "</b>" + r[1] + "</div>").join("");
    if(window.FX) FX.reveal(box.parentElement);
  }

  /* ---------- Flashcards ---------- */
  function flashcards(root, cards, opt){
    const secondFrom = opt.secondFrom == null ? cards.length : opt.secondFrom;
    const hasSecond = secondFrom < cards.length;
    const srcName = opt.secondName || "PowerPoint";
    const types = opt.types || [...new Set(cards.map(c => c[1]))];
    const keyOf = i => "c" + hash(cards[i][2]);
    const modes = opt.modes || [["all","Alla kort"],["left","Bara de jag inte kan"],["again",'Bara "öva mer"'],["until","Kör tills jag kan alla"],["star","★ Markerade"]];
    let mode = "all", type = "all", order = cards.map((_, i) => i), pos = 0, round = 1, untilOrder = null, doneShown = false;
    const starSet = new Set(S.star || []);
    if(!S.src) S.src = "with";

    const seg = (id, label, items, cur) => '<div class="seg" id="' + id + '" role="group" aria-label="' + label + '">' + items.map(([v, t]) => '<button type="button" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '">' + esc(t) + "</button>").join("") + "</div>";
    root.innerHTML =
      '<div class="fcbar">' +
        seg("deckMode", "Visa kort", modes, mode) +
        seg("deckType", opt.typeAria || "Korttyp", [["all", opt.typeAll || "Alla typer"]].concat(types.map(t => [t, t])), type) +
        (hasSecond ? seg("deckSrc", "Källa", [["without","Utan " + srcName],["with","Med " + srcName],["only","Bara " + srcName]], S.src) : "") +
        (opt.dirToggle ? seg("deckDir", "Riktning", [["term","Begrepp först"],["def","Förklaring först"]], S.dir || "term") : "") +
      "</div>" +
      '<div class="row"><button type="button" class="btn ghost" data-a="shuffle">Blanda</button>' +
        '<div class="fc-restart"><button type="button" class="btn ghost" id="fcRestart" aria-haspopup="true" aria-expanded="false" aria-controls="fcRestartMenu">↺ Börja om</button>' +
        '<div class="fc-menu" id="fcRestartMenu" role="menu" hidden>' +
          '<button type="button" role="menuitem" data-r="soft"><b>Börja om från första kortet</b><span>Samma kortlek i ursprunglig ordning. Det du kan och dina ★-markerade kort sparas.</span></button>' +
          '<button type="button" role="menuitem" data-r="hard" class="danger"><b>Nollställ allt</b><span>Rensar vad du kan och filtren (★-markerade kort sparas) och visar alla kort från början.</span></button>' +
        "</div></div>" +
        '<span class="mono" id="fcStat"></span></div>' +
      '<div class="card3d"><div class="flash" id="flash" tabindex="0" role="button" aria-label="Vänd kortet">' +
        '<div class="face front"><span class="mono" id="fcTag"></span><span class="st" hidden></span><div class="q" id="fcQ"></div></div>' +
        '<div class="face back"><span class="mono">Svar</span><div class="a" id="fcA"></div></div>' +
      "</div></div>" +
      '<div class="fcprog" aria-hidden="true"><i></i></div>' +
      '<div class="row"><button type="button" class="btn ghost" data-a="prev">← Förra</button>' +
        '<button type="button" class="btn know" data-a="know">Jag kan den ✓</button>' +
        '<button type="button" class="btn again" data-a="again">Öva mer</button>' +
        '<button type="button" class="btn ghost star" data-a="star" aria-pressed="false" title="Markera kortet för att plugga det senare (M)">☆ Markera</button>' +
        '<button type="button" class="btn ghost" data-a="next">Nästa →</button></div>' +
      '<div class="fc-done" hidden><p>Varvet klart!</p><button type="button" class="btn" data-a="again-round">↺ Kör igen</button><button type="button" class="btn ghost" data-a="until">Kör tills jag kan alla</button></div>' +
      '<p class="mono fc-hint">Tangentbord: mellanslag vänder · ← → bläddrar · M markerar · R börjar om</p>';

    const $ = s => root.querySelector(s);
    const flash = $("#flash"), card3d = $(".card3d"), done = $(".fc-done");
    const st = k => S.cards[keyOf(k)];

    function base(){
      return order.filter(i => (S.src === "without" ? i < secondFrom : S.src === "only" ? i >= secondFrom : true) && (type === "all" || cards[i][1] === type));
    }
    function deck(){
      const b = base();
      if(mode === "left") return b.filter(i => st(i) !== "k");
      if(mode === "again") return b.filter(i => st(i) === "o");
      if(mode === "star") return b.filter(i => starSet.has(keyOf(i)));
      if(mode === "until"){
        if(!untilOrder) untilOrder = shuffle(b.filter(i => st(i) !== "k"));
        return untilOrder.filter(i => st(i) !== "k");
      }
      return b;
    }
    function unflip(){ flash.style.transition = "none"; flash.classList.remove("flip"); void flash.offsetWidth; flash.style.transition = ""; }
    function totals(){
      C.totals.cards = cards.length;
      C.totals.cardsKnown = cards.reduce((n, _, i) => n + (st(i) === "k" ? 1 : 0), 0);
      C.updateStats();
    }
    let curCard = -1, endState = false;
    function render(){
      unflip();
      const d = deck(), b = base();
      const known = b.filter(i => st(i) === "k").length;
      $("#fcStat").textContent = "Kan: " + known + " av " + b.length + " · ★ " + starSet.size;
      const stEl = root.querySelector(".st");
      stEl.hidden = true; curCard = -1; endState = false;
      done.hidden = true;
      $(".btn.star").disabled = false;
      const showDone = text => { done.hidden = false; done.querySelector("p").textContent = text; done.querySelector('[data-a="until"]').hidden = !(mode === "all" && known < b.length); if(!doneShown){ doneShown = true; if(window.FX) FX.confetti(card3d); } };
      if(mode === "star" && !d.length){
        $("#fcTag").textContent = ""; $("#fcQ").textContent = "Inga markerade kort än."; $("#fcA").textContent = "Tryck på ☆ Markera (eller M) på ett kort du vill plugga senare.";
        $(".fcprog i").style.width = "0%"; $(".btn.star").disabled = true; endState = true;
      } else if(!d.length){
        $("#fcTag").textContent = ""; $("#fcQ").textContent = "Du kan alla kort här!"; $("#fcA").textContent = "Tryck på Börja om för att köra igen, eller gör quizet.";
        $(".fcprog i").style.width = "100%"; endState = true; showDone("Du kan alla kort här!");
      } else if(pos >= d.length){
        $("#fcTag").textContent = "Klart"; $("#fcQ").textContent = "Varvet är klart!"; $("#fcA").textContent = "Du har gått igenom alla " + d.length + " kort. Kan: " + known + " av " + b.length + ".";
        $(".fcprog i").style.width = "100%"; endState = true; showDone("Varvet klart! Kan: " + known + " av " + b.length);
      } else {
        const i = d[pos]; curCard = i;
        const c = cards[i];
        const flipDir = opt.dirToggle && S.dir === "def";
        const parts = [c[0]]; if(c[1] && c[1] !== c[0]) parts.push(c[1]);
        if(i >= secondFrom && c[0] !== "PPT") parts.splice(1, 0, "PPT");
        let tag = parts.join(" · ") + " · " + (pos + 1) + "/" + d.length + (st(i) === "k" ? " · ✓" : "");
        if(mode === "until") tag += " · Varv " + round + " · " + d.length + " kvar";
        $("#fcTag").textContent = tag;
        $("#fcQ").innerHTML = flipDir ? c[3] : c[2];
        $("#fcA").innerHTML = flipDir ? c[2] : c[3];
        if(st(i)){ stEl.hidden = false; stEl.className = "st " + st(i); stEl.textContent = st(i) === "k" ? "✓ kan" : "öva"; }
        $(".fcprog i").style.width = Math.round((pos + 1) / d.length * 100) + "%";
      }
      const sb = $(".btn.star"), on = curCard >= 0 && starSet.has(keyOf(curCard));
      sb.setAttribute("aria-pressed", on ? "true" : "false"); sb.textContent = on ? "★ Markerad" : "☆ Markera";
      if(curCard < 0 && !(mode === "star" && !d.length)) sb.disabled = true;
      totals();
    }
    const go = (dir, fn) => { if(window.FX) FX.swap(card3d, dir, () => { fn(); render(); }); else { fn(); render(); } };
    function soft(){ order = cards.map((_, i) => i); pos = 0; round = 1; untilOrder = null; doneShown = false; }
    function act(a){
      const d = deck();
      if(a === "prev") go("prev", () => { pos = Math.max(0, Math.min(pos, d.length) - 1); });
      else if(a === "next") go("next", () => {
        if(mode === "until"){ pos++; if(pos >= deck().length){ round++; untilOrder = null; pos = 0; } return; }
        if(pos >= d.length) soft(); else pos++;
      });
      else if(a === "know" && curCard >= 0) go("know", () => { S.cards[keyOf(curCard)] = "k"; C.save(); if(mode === "all" || mode === "star") pos++; else if(mode === "until" && pos >= deck().length){ round++; untilOrder = null; pos = 0; } });
      else if(a === "again" && curCard >= 0) go("again", () => { S.cards[keyOf(curCard)] = "o"; C.save(); pos++; if(mode === "until" && pos >= deck().length){ round++; untilOrder = null; pos = 0; } });
      else if(a === "star" && curCard >= 0){ const k = keyOf(curCard); starSet.has(k) ? starSet.delete(k) : starSet.add(k); S.star = [...starSet]; C.save(); render(); }
      else if(a === "shuffle") go("shuffle", () => { order = shuffle(cards.map((_, i) => i)); pos = 0; untilOrder = null; doneShown = false; });
      else if(a === "again-round") go("restart", soft);
      else if(a === "until") go("mode", () => { mode = "until"; setPressed("deckMode", "until"); pos = 0; round = 1; untilOrder = null; doneShown = false; });
    }
    function setPressed(id, v){ const g = root.querySelector("#" + id); if(g) g.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v ? "true" : "false")); }
    root.addEventListener("click", e => {
      const b = e.target.closest("button"); if(!b) return;
      const sg = b.closest(".seg");
      if(sg){
        const v = b.dataset.v;
        go("mode", () => {
          if(sg.id === "deckMode") mode = v;
          if(sg.id === "deckType") type = v;
          if(sg.id === "deckSrc"){ S.src = v; C.save(); }
          if(sg.id === "deckDir"){ S.dir = v; C.save(); }
          setPressed(sg.id, v); pos = 0; round = 1; untilOrder = null; doneShown = false;
        });
        return;
      }
      if(b.dataset.a) act(b.dataset.a);
    });
    flash.addEventListener("click", () => { if(!endState) flash.classList.toggle("flip"); });
    flash.addEventListener("keydown", e => {
      if(e.key === " " || e.key === "Enter"){ e.preventDefault(); if(!endState) flash.classList.toggle("flip"); }
      else if(e.key === "ArrowRight"){ e.preventDefault(); act("next"); }
      else if(e.key === "ArrowLeft"){ e.preventDefault(); act("prev"); }
      else if(e.key.toLowerCase() === "m"){ act("star"); }
      else if(e.key.toLowerCase() === "r"){ go("restart", soft); }
    });
    const m = FX.menu($("#fcRestart"), $("#fcRestartMenu"));
    $("#fcRestartMenu").addEventListener("click", e => {
      const b = e.target.closest("[data-r]"); if(!b) return;
      m.close(true);
      if(b.dataset.r === "soft") go("restart", soft);
      else go("restart", () => { S.cards = {}; C.save(); mode = "all"; type = "all"; setPressed("deckMode", "all"); setPressed("deckType", "all"); soft(); });
    });
    render();
    if(window.FX) FX.reveal(root.parentElement);
  }

  /* ---------- Quiz ---------- */
  function quiz(root, levels, opt){
    opt = opt || {};
    const store = opt.persist === false ? {quiz:{}, open:{}} : S;
    const multi = levels.length > 1;
    const sub = document.querySelector("[data-quizsub]");
    if(sub) sub.textContent = multi ? "förklaring direkt efter varje svar" : "provfrågor";
    let cur = 0;
    const kwHits = (txt, groups) => groups.map(g => { const t = txt.toLowerCase(); return g[1].some(s => t.includes(String(s).toLowerCase())); });
    function levelScore(L){
      if(L.open){ let a = 0; L.qs.forEach((q, i) => { const o = store.open[L.id + "-" + i]; if(o && o.rate != null) a += o.rate; }); return {a, b:L.qs.length * 2}; }
      let r = 0, d = 0; L.qs.forEach((q, i) => { const v = store.quiz[L.id + "-" + i]; if(v != null){ d++; if(v === q[2]) r++; } }); return {r, d, n:L.qs.length};
    }
    function totals(){
      let r = 0, t = 0; levels.forEach(L => { if(!L.open){ const s = levelScore(L); r += s.r; t += s.n; } });
      if(opt.persist !== false){ C.totals.quiz = t; C.totals.quizRight = r; C.updateStats(); }
      return {r, t};
    }
    root.innerHTML = (multi ? '<div class="row"><span class="score" id="qTotal"></span></div><div class="qtabs" role="tablist" id="qTabs"></div>' : "") +
      '<div class="row"><span class="score" id="qScore"></span><button type="button" class="btn ghost" id="qReset">' + (multi ? "Gör om nivån" : "Gör om quizet") + '</button></div><div id="qList"></div>';
    const $ = s => root.querySelector(s);
    function header(){
      const L = levels[cur], s = levelScore(L);
      if(L.open) $("#qScore").textContent = s.a + " av " + s.b + " poäng (du bedömer själv)";
      else $("#qScore").textContent = s.r + " rätt av " + s.d + (multi ? " besvarade" : "") + (s.d >= s.n ? " · klart!" : " · " + (s.n - s.d) + " kvar");
      if(multi){
        const t = totals(); let oa = 0, ob = 0; levels.forEach(X => { if(X.open){ const o = levelScore(X); oa += o.a; ob += o.b; } });
        $("#qTotal").textContent = "Totalt: " + t.r + " rätt av " + t.t + " flervalsfrågor" + (ob ? " · " + oa + " av " + ob + " p på de öppna frågorna" : "");
        $("#qTabs").innerHTML = levels.map((X, i) => { const o = levelScore(X); return '<button type="button" role="tab" aria-selected="' + (i === cur) + '" data-i="' + i + '"><b>' + esc(X.name) + "</b>" + esc(X.sub || "") + "<br><span>" + (X.open ? o.a + " / " + o.b + " p" : o.r + " rätt av " + o.n) + "</span></button>"; }).join("");
      } else totals();
    }
    function mcHTML(L, q, i){
      const order = shuffle(q[1].map((_, k) => k), rng(hash(q[0])));
      const v = store.quiz[L.id + "-" + i];
      const ans = v != null;
      const btns = order.map(k => '<button type="button" data-k="' + k + '"' + (ans ? " disabled" : "") + ' class="' + (ans && k === q[2] ? "right" : ans && k === v ? "wrong" : "") + '">' + q[1][k] + "</button>").join("");
      const why = ans ? (v === q[2] ? '<div class="why ok"><b>Rätt!</b> ' + q[3] + "</div>" : '<div class="why no"><b>Inte riktigt.</b> Rätt svar: ' + q[1][q[2]] + ". " + q[3] + "</div>") : "";
      return '<div class="qq" data-i="' + i + '">' + (multi ? '<span class="lvl">' + esc(L.name) + " · fråga " + (i + 1) + "</span>" : "") + '<p class="t">' + (multi ? "" : (i + 1) + ". ") + q[0] + '</p><div class="opts">' + btns + '</div><div class="whybox" aria-live="polite">' + why + "</div></div>";
    }
    function openHTML(L, q, i){
      const o = store.open[L.id + "-" + i] || {};
      const hits = kwHits(o.txt || "", q[2]);
      return '<div class="qq" data-i="' + i + '"><span class="lvl">' + esc(L.name) + " · provfråga " + (i + 1) + '</span><p class="t">' + q[0] + '</p><textarea placeholder="Skriv ditt svar här…" aria-label="Ditt svar på fråga ' + (i + 1) + '">' + esc(o.txt || "") + "</textarea>" +
        '<div class="row"><button type="button" class="btn" data-reveal>Visa modellsvar</button><span class="mono kwc">' + hits.filter(Boolean).length + " av " + q[2].length + " nyckelord</span></div>" +
        '<div class="reveal"' + (o.shown ? "" : " hidden") + '><div class="kw">' + q[2].map((g, k) => '<span class="' + (hits[k] ? "hit" : "") + '">' + (hits[k] ? "✓ " : "") + esc(g[0]) + "</span>").join("") + '</div><div class="model"><span class="mono">Modellsvar</span><p>' + q[1] + "</p></div>" +
        '<div class="row"><span style="font-size:.9rem">Hur gick det?</span>' + [[2,"Jag hade med det mesta (2 p)"],[1,"Delvis (1 p)"],[0,"Inte än (0 p)"]].map(([p, t]) => '<button type="button" class="btn ghost rate' + (o.rate === p ? " sel" : "") + '" data-p="' + p + '">' + t + "</button>").join("") + '</div><p class="mono">' + (o.rate != null ? "Din bedömning: " + o.rate + " p" : "") + "</p></div></div>";
    }
    function list(){
      const L = levels[cur];
      $("#qList").innerHTML = (L.open ? '<p class="txt">Skriv ditt svar som på ett prov. Tryck sedan på <b>Visa modellsvar</b>. Nyckelorden du fått med blir gröna. Bedöm dig själv till sist.</p>' : "") +
        L.qs.map((q, i) => L.open ? openHTML(L, q, i) : mcHTML(L, q, i)).join("");
      header();
      if(window.FX) FX.reveal(root);
    }
    root.addEventListener("click", e => {
      const L = levels[cur];
      const tab = e.target.closest(".qtabs button");
      if(tab){ cur = +tab.dataset.i; list(); return; }
      if(e.target.closest("#qReset")){
        Object.keys(store.quiz).forEach(k => { if(k.startsWith(L.id + "-")) delete store.quiz[k]; });
        Object.keys(store.open).forEach(k => { if(k.startsWith(L.id + "-")) delete store.open[k]; });
        if(opt.persist !== false) C.save();
        if(opt.regen){ levels = opt.regen(); }
        list(); return;
      }
      const qq = e.target.closest(".qq"); if(!qq) return;
      const i = +qq.dataset.i, q = L.qs[i], key = L.id + "-" + i;
      const ob = e.target.closest(".opts button");
      if(ob && !ob.disabled){
        const k = +ob.dataset.k; store.quiz[key] = k; if(opt.persist !== false) C.save();
        qq.querySelectorAll(".opts button").forEach(b => { b.disabled = true; const bk = +b.dataset.k; if(bk === q[2]) b.classList.add("right"); else if(bk === k) b.classList.add("wrong"); });
        qq.querySelector(".whybox").innerHTML = k === q[2] ? '<div class="why ok"><b>Rätt!</b> ' + q[3] + "</div>" : '<div class="why no"><b>Inte riktigt.</b> Rätt svar: ' + q[1][q[2]] + ". " + q[3] + "</div>";
        header(); return;
      }
      if(e.target.closest("[data-reveal]")){ const o = store.open[key] = store.open[key] || {}; o.shown = true; o.txt = qq.querySelector("textarea").value; if(opt.persist !== false) C.save(); qq.outerHTML = openHTML(L, q, i); return; }
      const rb = e.target.closest(".rate");
      if(rb){ const o = store.open[key] = store.open[key] || {}; o.rate = +rb.dataset.p; if(opt.persist !== false) C.save(); qq.outerHTML = openHTML(L, q, i); header(); }
    });
    let typing = 0;
    root.addEventListener("input", e => {
      if(e.target.tagName !== "TEXTAREA") return;
      const L = levels[cur], qq = e.target.closest(".qq"), i = +qq.dataset.i, q = L.qs[i], key = L.id + "-" + i;
      const hits = kwHits(e.target.value, q[2]);
      qq.querySelector(".kwc").textContent = hits.filter(Boolean).length + " av " + q[2].length + " nyckelord";
      const kw = qq.querySelectorAll(".kw span"); kw.forEach((s, k) => { s.classList.toggle("hit", hits[k]); s.textContent = (hits[k] ? "✓ " : "") + q[2][k][0]; });
      clearTimeout(typing);
      typing = setTimeout(() => { const o = store.open[key] = store.open[key] || {}; o.txt = e.target.value; if(opt.persist !== false) C.save(); }, 800);
    });
    list();
  }

  /* ---------- Sorter game ---------- */
  function sorter(root, cfg){
    let order, idx, right, doneN, answered;
    root.innerHTML = '<span class="mono" data-count></span><p class="verdict"></p><div class="route"></div><div class="whybox" aria-live="polite"></div><div class="row"><button type="button" class="btn" data-next>Nästa påstående</button><span class="score"></span></div>';
    const $ = s => root.querySelector(s);
    function reset(){ order = shuffle(cfg.rows.map((_, i) => i)); idx = 0; right = 0; doneN = 0; show(); }
    function show(){
      const r = cfg.rows[order[idx]]; answered = false;
      $("[data-count]").textContent = (cfg.label || "Påstående") + " " + (idx + 1) + " av " + order.length;
      $(".verdict").textContent = r[0];
      $(".route").innerHTML = cfg.groups.map((g, k) => '<button type="button" data-k="' + k + '">' + esc(g) + "</button>").join("");
      $(".whybox").innerHTML = "";
      $("[data-next]").textContent = idx >= order.length - 1 ? "Börja om" : "Nästa påstående";
      $(".score").textContent = right + " / " + doneN;
    }
    root.addEventListener("click", e => {
      const b = e.target.closest(".route button");
      if(b && !answered){
        answered = true; const r = cfg.rows[order[idx]], k = +b.dataset.k;
        doneN++; if(k === r[1]) right++;
        root.querySelectorAll(".route button").forEach(x => { x.disabled = true; const xk = +x.dataset.k; if(xk === r[1]) x.classList.add("right"); else if(xk === k) x.classList.add("wrong"); });
        $(".whybox").innerHTML = '<div class="why ' + (k === r[1] ? "ok" : "no") + '">' + (k === r[1] ? "<b>Rätt!</b> " : "<b>Inte riktigt.</b> ") + r[2] + "</div>";
        $(".score").textContent = right + " / " + doneN;
        return;
      }
      if(e.target.closest("[data-next]")){ if(idx >= order.length - 1) reset(); else { idx++; show(); } }
    });
    reset();
  }

  /* ---------- Boot ---------- */
  function bootChapter(d){
    glossary((d.glossary || []).map(g => ({term:g[0], page:g[1], def:g[2]})), false);
    cheat(d.cheat);
    const fc = document.querySelector("[data-flashcards]");
    if(fc && d.cards && d.cards.length) flashcards(fc, d.cards, {secondFrom:d.secondSourceFrom, secondName:d.secondSourceName});
    const qz = document.querySelector("[data-quiz]");
    if(qz && d.quiz){ const levels = Array.isArray(d.quiz) ? [{id:"1", name:"Quiz", qs:d.quiz}] : d.quiz.levels; quiz(qz, levels); }
    document.querySelectorAll("[data-sorter]").forEach(el => { const cfg = (d.sorters || {})[el.dataset.sorter]; if(cfg) sorter(el, cfg); });
  }

  function bootBegrepp(){
    fetch("../content/chapters.json").then(r => r.json()).then(list => {
      const chs = list.filter(c => c.id !== "begrepp");
      return Promise.all(chs.map(c => fetch("../content/" + c.id + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => ({c, d}))));
    }).then(all => {
      const entries = [];
      all.forEach(({c, d}) => (d.glossary || []).forEach(g => entries.push({term:g[0], page:g[1], def:g[2], chap:c.title})));
      const cnt = document.querySelector("[data-begrepp-count]"); if(cnt) cnt.textContent = entries.length;
      const hc = document.querySelector("[data-begrepp-cheat]");
      if(hc) hc.innerHTML = all.map(({c, d}) => "<div><b>" + esc(c.title) + "</b>" + (d.glossary || []).length + " begrepp</div>").join("");
      glossary(entries, true);
      const fc = document.querySelector("[data-flashcards]");
      if(fc && entries.length) flashcards(fc, entries.map(e => [e.chap, e.chap, e.term, e.def]), {
        types: all.map(x => x.c.title), typeAll: "Alla kapitel", typeAria: "Kapitel", dirToggle: true,
        modes: [["all","Alla kort"],["left","Bara de jag inte kan"],["until","Kör tills jag kan alla"],["star","★ Markerade"]]
      });
      const qz = document.querySelector("[data-quiz]");
      const gen = () => {
        const pool = shuffle(entries).slice(0, Math.min(20, entries.length));
        return [{id:"1", name:"Quiz", qs: pool.map(e => {
          const same = entries.filter(x => x.chap === e.chap && x.term !== e.term);
          const other = entries.filter(x => x.term !== e.term);
          const distract = shuffle(same.length >= 3 ? same : other).slice(0, 3).map(x => x.term);
          const opts = shuffle([e.term].concat(distract));
          return ["Vilket begrepp beskrivs? " + e.def, opts, opts.indexOf(e.term), esc(e.term) + " · " + esc(e.chap) + "."];
        })}];
      };
      if(qz && entries.length >= 4) quiz(qz, gen(), {persist:false, regen:gen});
      if(window.FX) FX.reveal();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    if(C.id === "begrepp") bootBegrepp(); else C.data.then(bootChapter);
  });
})();
