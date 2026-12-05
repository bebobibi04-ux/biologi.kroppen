/* Chapter runtime: state, rail, checklists, hero stats, explorers, steppers, labs. */
(function(){
  const id = document.body.dataset.chapter;
  const state = Store.load(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const totals = {cards:0, cardsKnown:0, quiz:0, quizRight:0};
  const data = id === "begrepp" ? Promise.resolve({}) :
    fetch("../content/" + id + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({}));

  const Chapter = window.Chapter = {id, state, data, totals, esc,
    save(){ Store.save(id, state); },
    updateStats
  };

  /* Rail: scrollspy and smooth anchors */
  function rail(){
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const links = [...document.querySelectorAll("nav.rail a[href^='#']")];
    const targets = links.map(a => document.getElementById(a.getAttribute("href").slice(1)));
    let ticking = false, last = -1;
    const railEl = document.querySelector("nav.rail");
    function spy(){
      ticking = false;
      let cur = 0;
      targets.forEach((t, i) => { if(t && t.getBoundingClientRect().top < 140) cur = i; });
      links.forEach((a, i) => a.classList.toggle("on", i === cur));
      /* Improvement 2: keep the active chip visible when the rail is a horizontal chip bar */
      if(cur !== last && railEl && links[cur] && railEl.scrollWidth > railEl.clientWidth + 2){
        const a = links[cur];
        const left = Math.max(0, a.offsetLeft - (railEl.clientWidth - a.offsetWidth) / 2);
        railEl.scrollTo({left, behavior: (last === -1 || RM) ? "auto" : "smooth"});
      }
      last = cur;
    }
    addEventListener("scroll", () => { if(!ticking){ ticking = true; requestAnimationFrame(spy); } }, {passive:true});
    spy();
    document.addEventListener("click", e => {
      const a = e.target.closest("a[href^='#']");
      if(!a) return;
      const t = document.getElementById(a.getAttribute("href").slice(1));
      if(!t) return;
      e.preventDefault();
      t.scrollIntoView({behavior: RM ? "auto" : "smooth", block:"start"});
    }, true);
  }

  /* "Kan du…?" checklists */
  function checklists(){
    document.querySelectorAll(".kan[data-sec]").forEach(box => {
      const sec = box.dataset.sec;
      box.querySelectorAll("li").forEach((li, n) => {
        if(li.querySelector("input")) return;
        const cid = "k-" + sec + "-" + n;
        const text = li.innerHTML;
        li.innerHTML = '<label><input type="checkbox" id="' + cid + '"><span>' + text + "</span></label>";
        const cb = li.querySelector("input");
        cb.checked = !!state.checks[cid];
        cb.addEventListener("change", () => {
          if(cb.checked) state.checks[cid] = 1; else delete state.checks[cid];
          Chapter.save(); updateKan(); updateStats();
        });
      });
    });
    updateKan();
  }
  function updateKan(){
    document.querySelectorAll(".kan[data-sec]").forEach(box => {
      const all = box.querySelectorAll("input"), done = box.querySelectorAll("input:checked").length;
      const lab = box.querySelector(".kh .mono");
      if(lab) lab.textContent = done + " / " + all.length + " klara";
      const rp = document.querySelector('nav.rail a[data-sec="' + box.dataset.sec + '"] .rp');
      if(rp){ rp.textContent = done === all.length && all.length ? "✓" : done + "/" + all.length; rp.classList.toggle("done", done === all.length && all.length > 0); }
    });
  }

  /* Hero stats */
  function updateStats(){
    const box = document.querySelector(".stats[data-stats]");
    if(!box) return;
    const kAll = document.querySelectorAll(".kan input").length, kDone = document.querySelectorAll(".kan input:checked").length;
    const rows = [["Kan du-punkter", kDone, kAll], ["Flashcards som sitter", totals.cardsKnown, totals.cards], ["Quiz, rätt svar", totals.quizRight, totals.quiz]];
    /* Improvement 7: remember totals so the home cards can show progress */
    const tot = {kan:kAll, kanDone:kDone, cards:totals.cards, cardsKnown:totals.cardsKnown};
    if(totals.cards && JSON.stringify(tot) !== JSON.stringify(state.tot)){ state.tot = tot; Chapter.save(); }
    if(!box.children.length) box.innerHTML = rows.map(() => '<div class="stat"><span class="mono"></span><b></b><div class="bar"><i></i></div></div>').join("");
    [...box.children].forEach((el, i) => {
      const [label, a, b] = rows[i];
      el.querySelector(".mono").textContent = label;
      el.querySelector("b").textContent = a + " / " + b;
      el.querySelector(".bar i").style.width = (b ? Math.round(a / b * 100) : 0) + "%";
    });
  }

  /* Explorer: clickable diagram + panel + chips */
  function explorers(d){
    document.querySelectorAll("[data-explorer]").forEach(root => {
      const cfg = (d.explorers || {})[root.dataset.explorer];
      if(!cfg) return;
      const panel = root.querySelector(".panel"), chips = root.querySelector(".chips");
      const ids = Object.keys(cfg.items);
      if(chips) chips.innerHTML = ids.map(k => '<button type="button" data-id="' + k + '">' + esc(cfg.items[k][0]) + "</button>").join("");
      function pick(k){
        const it = cfg.items[k]; if(!it) return;
        panel.innerHTML = '<span class="mono">' + esc(cfg.tag || "") + '</span><h3 style="margin-top:0">' + esc(it[0]) + "</h3><p>" + it[1] + "</p>";
        root.querySelectorAll(".org").forEach(o => o.classList.toggle("sel", o.dataset.id === k));
        if(chips) chips.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.id === k));
      }
      root.querySelectorAll(".org").forEach(o => {
        o.setAttribute("role", "button"); o.setAttribute("tabindex", "0");
        if(cfg.items[o.dataset.id]) o.setAttribute("aria-label", cfg.items[o.dataset.id][0]);
        o.addEventListener("click", () => pick(o.dataset.id));
        o.addEventListener("keydown", e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); pick(o.dataset.id); } });
      });
      if(chips) chips.addEventListener("click", e => { const b = e.target.closest("button"); if(b) pick(b.dataset.id); });
      pick(cfg.first || ids[0]);
    });
  }

  /* Stepper: ordered steps with optional SVG highlighting */
  function steppers(d){
    document.querySelectorAll("[data-stepper]").forEach(root => {
      const steps = (d.steppers || {})[root.dataset.stepper];
      if(!steps) return;
      const j = root.querySelector(".journey"), next = root.querySelector("[data-next]"), reset = root.querySelector("[data-reset]"), count = root.querySelector("[data-count]"), cap = root.querySelector("[data-cap]");
      const scope = root.dataset.svg ? document.getElementById(root.dataset.svg) : root;
      j.innerHTML = steps.map((s, i) => '<div class="step" data-i="' + i + '"><span class="n">Steg ' + (i + 1) + "</span><b>" + esc(s[0]) + '</b><span class="d">' + s[1] + "</span></div>").join("");
      let cur = -1;
      function show(i){
        cur = i;
        j.querySelectorAll(".step").forEach((el, k) => { el.classList.toggle("on", k === i); el.classList.toggle("seen", k <= i); });
        if(count) count.textContent = i < 0 ? "Tryck för att börja" : (i + 1) + " / " + steps.length;
        if(next) next.textContent = i >= steps.length - 1 ? "Klart ✓" : "Nästa steg";
        if(cap) cap.innerHTML = i < 0 ? "Tryck på Nästa steg." : "<b>" + esc(steps[i][0]) + '</b><span class="an">' + steps[i][1] + "</span>";
        if(scope) scope.querySelectorAll(".hs[data-steps]").forEach(el => {
          const on = el.dataset.steps.split(",").map(Number).includes(i + 1);
          el.classList.toggle("dim", i >= 0 && !on);
        });
      }
      if(next) next.addEventListener("click", () => { if(cur < steps.length - 1) show(cur + 1); });
      if(reset) reset.addEventListener("click", () => show(-1));
      j.addEventListener("click", e => { const s = e.target.closest(".step"); if(s) show(+s.dataset.i); });
      show(-1);
    });
  }

  /* Lab: segmented controls -> meter, outcome and SVG state */
  function labs(d){
    document.querySelectorAll("[data-lab]").forEach(root => {
      const cfg = (d.labs || {})[root.dataset.lab];
      if(!cfg) return;
      const left = root.querySelector(".lab-controls");
      const pick = cfg.controls.map(c => c.start || 0);
      left.innerHTML = '<span class="mono">Testa själv</span>' + cfg.controls.map((c, ci) =>
        '<div style="font-size:.9rem;font-weight:700;margin-top:8px">' + esc(c.label) + '</div><div class="seg" data-c="' + ci + '">' +
        c.options.map((o, oi) => '<button type="button" data-o="' + oi + '" aria-pressed="false">' + esc(o) + "</button>").join("") + "</div>").join("") +
        '<span class="mono" style="display:block;margin-top:6px">' + esc(cfg.question || "") + '</span><div class="meter"><i></i></div><div class="labout" aria-live="polite"></div><p></p>';
      function update(){
        left.querySelectorAll(".seg").forEach(sg => sg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.o === pick[+sg.dataset.c] ? "true" : "false")));
        const key = pick.join("|"), out = cfg.outcomes[key] || [0, "", ""];
        left.querySelector(".meter i").style.width = out[0] + "%";
        left.querySelector(".labout").textContent = out[1];
        left.querySelector("p").innerHTML = out[2];
        root.querySelectorAll("[data-state]").forEach(el => el.style.display = el.dataset.state.split(" ").includes(key) ? "" : "none");
      }
      left.addEventListener("click", e => { const b = e.target.closest("button[data-o]"); if(!b) return; pick[+b.closest(".seg").dataset.c] = +b.dataset.o; update(); });
      update();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    rail(); checklists(); updateStats();
    data.then(d => { explorers(d); steppers(d); labs(d); });
  });
})();
