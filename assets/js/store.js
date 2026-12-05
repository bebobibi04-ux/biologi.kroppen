/* Progress storage. One key per chapter: <slug>-<chapterId>-v1. Falls back to memory. */
(function(){
  const mem = {};
  const slug = () => (window.ATLAS && ATLAS.slug) || "atlas";
  const key = id => slug() + "-" + id + "-v1";
  const blank = () => ({v:1, t:0, checks:{}, cards:{}, star:[], quiz:{}, open:{}, src:"with", dir:"term"});
  function load(id){
    let s = null;
    try{ const raw = localStorage.getItem(key(id)); if(raw) s = JSON.parse(raw); }catch(e){ s = mem[id] || null; }
    return Object.assign(blank(), s || {});
  }
  function save(id, state){
    state.t = Date.now();
    try{ localStorage.setItem(key(id), JSON.stringify(state)); }catch(e){ mem[id] = JSON.parse(JSON.stringify(state)); }
  }
  function getTab(){ try{ return localStorage.getItem(slug() + "_tab") || ""; }catch(e){ return mem._tab || ""; } }
  function setTab(v){ try{ localStorage.setItem(slug() + "_tab", v); }catch(e){ mem._tab = v; } }
  window.Store = {load, save, getTab, setTab, key};
})();
