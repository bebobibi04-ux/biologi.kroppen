/* Motion: reveal on scroll, answer feedback, flashcard swap, confetti, menus. */
(function(){
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ON = !RM && !!Element.prototype.animate && "IntersectionObserver" in window;
  const loadT = Date.now();
  if(ON) document.documentElement.classList.add("fx-on");

  const TARGETS = "section.ch>.head, header.hero>*, .howto>div, .stats>*, figure, .key, .trick, .cheat>div, .journey>.step, .panel, .qq, .lab, table.cmp, .tree>li, .card3d, .fcbar, dl.gl>div, .kan";
  let io = null;
  function reveal(root){
    if(!ON) return;
    if(!io){
      io = new IntersectionObserver(entries => {
        /* big elements (long tables) may never reach 8 % visible, so 80 px visible also counts */
        const vis = entries.filter(e => e.isIntersecting && (e.intersectionRatio >= .08 || e.intersectionRect.height >= 80)).map(e => e.target);
        vis.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top - rb.top || ra.left - rb.left; });
        vis.forEach((el, i) => {
          el.style.setProperty("--d", Math.min(i * 0.07, 0.42) + "s");
          el.classList.add("in");
          io.unobserve(el);
          setTimeout(() => { el.classList.remove("rv", "in"); el.style.removeProperty("--d"); }, 1500 + i * 70);
        });
      }, {rootMargin:"0px 0px -8% 0px", threshold:[0, .01, .02, .04, .08]});
    }
    (root || document).querySelectorAll(TARGETS).forEach(el => {
      if(el.classList.contains("rv") || el.dataset.rvDone) return;
      if(el.parentElement && el.parentElement.closest(".rv")) return;
      el.dataset.rvDone = "1";
      el.classList.add("rv");
      io.observe(el);
    });
  }

  function anim(el, frames, opts){ if(ON && el && el.animate) return el.animate(frames, opts); return null; }

  /* Feedback on class and content changes */
  let liveQueued = new Set();
  function feedback(){
    if(!ON) return;
    new MutationObserver(muts => {
      muts.forEach(m => {
        const el = m.target;
        if(m.type === "attributes" && m.attributeName === "class" && el.classList){
          const old = m.oldValue || "";
          if(el.classList.contains("right") && !/\bright\b/.test(old))
            anim(el, [{transform:"scale(1)", boxShadow:"0 0 0 0 transparent"},{transform:"scale(1.03)", boxShadow:"0 0 0 5px var(--good-soft)"},{transform:"scale(1)", boxShadow:"0 0 0 0 transparent"}], {duration:520, easing:"cubic-bezier(.22,1,.36,1)"});
          if(el.classList.contains("wrong") && !/\bwrong\b/.test(old))
            anim(el, [{transform:"translateX(0)"},{transform:"translateX(-8px)"},{transform:"translateX(7px)"},{transform:"translateX(-5px)"},{transform:"translateX(3px)"},{transform:"translateX(0)"}], {duration:460, easing:"cubic-bezier(.22,1,.36,1)"});
          if(el.classList.contains("step") && el.classList.contains("on") && !/\bon\b/.test(old))
            anim(el, [{transform:"translateY(0) scale(.97)"},{transform:"translateY(-2px) scale(1)"}], {duration:480, easing:"cubic-bezier(.34,1.4,.55,1)"});
        }
        if(m.type === "childList" || m.type === "characterData"){
          const node = m.target.nodeType === 3 ? m.target.parentElement : m.target;
          if(!node || !node.closest) return;
          const sc = node.closest(".score");
          if(sc){ anim(sc, [{transform:"scale(1)"},{transform:"scale(1.08)"},{transform:"scale(1)"}], {duration:420, easing:"cubic-bezier(.34,1.4,.55,1)"}); return; }
          const box = node.closest("[aria-live], .panel");
          if(box && !box.closest(".stats") && !liveQueued.has(box)){
            liveQueued.add(box);
            requestAnimationFrame(() => { liveQueued.delete(box); anim(box, [{opacity:0, transform:"translateY(8px)"},{opacity:1, transform:"none"}], {duration:420, easing:"cubic-bezier(.22,1,.36,1)"}); });
          }
        }
      });
    }).observe(document.body, {subtree:true, attributes:true, attributeFilter:["class"], attributeOldValue:true, childList:true, characterData:true});
  }

  /* Flashcard swap */
  const OUT = {next:"translateX(-70px) rotate(-5deg)", prev:"translateX(70px) rotate(5deg)", know:"translate(90px,-14px) rotate(8deg)", again:"translate(-90px,10px) rotate(-8deg)", restart:"translateY(26px) scale(.86)", shuffle:"scale(.9) rotate(-3deg)", mode:"translateY(10px) scale(.96)"};
  const IN = {next:"translateX(70px) rotate(4deg)", prev:"translateX(-70px) rotate(-4deg)", know:"translateX(70px) rotate(4deg)", again:"translateX(70px) rotate(4deg)", restart:"translateY(-30px) scale(.9)", shuffle:"scale(.9) rotate(3deg)", mode:"translateY(10px) scale(.96)"};
  let running = null;
  function swap(el, dir, update){
    if(!ON){ update(); return; }
    if(running){ running.cancel(); running = null; }
    const outF = [{transform:"none", opacity:1},{transform:OUT[dir], opacity:0}];
    if(dir === "know") { outF[0].boxShadow = "0 0 0 0 transparent"; outF[1].boxShadow = "0 0 0 6px var(--good)"; }
    if(dir === "again"){ outF[0].boxShadow = "0 0 0 0 transparent"; outF[1].boxShadow = "0 0 0 6px var(--mito-btn)"; }
    const a = el.animate(outF, {duration: dir === "restart" ? 240 : 190, easing:"cubic-bezier(.55,0,1,.45)", fill:"forwards"});
    running = a;
    let done = false;
    const fin = () => {
      if(done) return; done = true;
      update();
      a.cancel();
      running = el.animate([{transform:IN[dir], opacity:0},{transform:"none", opacity:1}], {duration: dir === "restart" ? 620 : 460, easing:"cubic-bezier(.34,1.4,.55,1)"});
    };
    a.onfinish = fin; a.oncancel = fin;
  }

  function confetti(fromEl){
    if(!ON || Date.now() - loadT < 1200) return;
    const r = fromEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const layer = document.createElement("div");
    layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
    const cols = ["var(--membrane)","var(--protein)","var(--good)","var(--mito)"];
    for(let i = 0; i < 36; i++){
      const p = document.createElement("i");
      const circle = i % 3 === 2;
      p.style.cssText = "position:absolute;left:" + cx + "px;top:" + cy + "px;width:9px;height:" + (circle ? 9 : 14) + "px;border-radius:" + (circle ? "50%" : "2px") + ";background:" + cols[i % 4];
      layer.appendChild(p);
      const ang = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 220;
      const dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp - 140, rot = (Math.random() * 720 - 360);
      p.animate([
        {transform:"translate(-50%,-50%) rotate(0)", opacity:1},
        {transform:"translate(calc(-50% + " + dx * .7 + "px), calc(-50% + " + dy * .7 + "px)) rotate(" + rot * .6 + "deg)", opacity:1, offset:.45},
        {transform:"translate(calc(-50% + " + dx + "px), calc(-50% + " + (dy + 260) + "px)) rotate(" + rot + "deg)", opacity:0}
      ], {duration:1300 + Math.random() * 700, easing:"cubic-bezier(.2,.7,.4,1)", fill:"forwards"});
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 2300);
  }

  /* Accessible popup menu */
  function menu(btn, box){
    const items = () => [...box.querySelectorAll('[role="menuitem"]')];
    function open(){ box.hidden = false; btn.setAttribute("aria-expanded", "true"); const f = items()[0]; if(f) f.focus(); }
    function close(focus){ box.hidden = true; btn.setAttribute("aria-expanded", "false"); if(focus) btn.focus(); }
    btn.addEventListener("click", e => { e.stopPropagation(); box.hidden ? open() : close(); });
    box.addEventListener("keydown", e => {
      const it = items(), i = it.indexOf(document.activeElement);
      if(e.key === "ArrowDown"){ e.preventDefault(); it[(i + 1) % it.length].focus(); }
      else if(e.key === "ArrowUp"){ e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
      else if(e.key === "Escape"){ e.preventDefault(); close(true); }
    });
    document.addEventListener("click", e => { if(!box.hidden && !box.contains(e.target) && e.target !== btn) close(); });
    return {open, close};
  }

  document.addEventListener("DOMContentLoaded", () => { reveal(); feedback(); });
  window.FX = {ON, reveal, swap, confetti, menu, anim};
})();
