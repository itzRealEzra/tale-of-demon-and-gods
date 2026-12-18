/* Native MP3 transport for mobile WebKit and browsers without Web Audio.
 * Each lane reuses one element, including after a scene change. The first
 * authorized tap is the one that calls play(); no page-load autoplay. */
const SILENCE = new URL("./assets/audio/unlock-silence.mp3",import.meta.url).href;
export function createMediaTransport(host, tracks, mayPlay, onBed) {
  const lanes = new Map();
  let room = "welcome", enabled = false, all = false;
  const media = () => new host.Audio();
  let possible = false;
  try { const el = media(); possible = typeof el.play === "function" && (!el.canPlayType || !!el.canPlayType("audio/mpeg")); } catch {}
  const url = id => new URL("./assets/audio/" + tracks[id][0] + ".mp3", import.meta.url).href;
  const alive = () => possible && enabled && mayPlay();
  function slot(name) {
    if (!lanes.has(name)) {
      const el=media();
      el.preload="none"; el.playsInline=true; el.setAttribute?.("playsinline","");
      const s={el,id:null,serial:0,pending:null,primed:false,watch:null,retry:false};
      if (name==="bed") {
        const interrupted=()=>{ if (s.id && alive() && (el.paused || el.error)) { s.retry=true;onBed("retry"); } };
        el.addEventListener?.("pause",interrupted);el.addEventListener?.("error",interrupted);
        el.addEventListener?.("waiting",()=>{if(alive() && s.id && !s.retry) monitor(s,s.serial);});
      }
      lanes.set(name,s);
    }
    return lanes.get(name);
  }
  function clearWatch(s) {
    if (s.watch!=null) host.clearTimeout?.(s.watch);
    s.watch=null;
  }
  function pause(s) {
    s.serial++; s.pending=null; s.retry=false; clearWatch(s);
    try { s.el.pause(); } catch {}
  }
  function monitor(s, ticket) {
    clearWatch(s); if (!host.setTimeout || !alive() || ticket!==s.serial) return;
    const t=s.el.currentTime;
    s.watch=host.setTimeout(()=>{
      if (ticket!==s.serial || !alive()) return;
      if (s.el.paused || Math.abs(s.el.currentTime-t)<.004) {
        // A suspended or disconnected media renderer may resolve play() but
        // never advance. Do not start another copy; explicitly retry on input.
        pause(s); s.retry=true; onBed("retry");
      } else { s.retry=false; onBed("playing"); }
    },2100);
  }
  function run(s, id, looping, bed=false) {
    if (!alive()) return false;
    if (s.id===id && looping && !s.retry && (s.pending!=null || !s.el.paused)) return true;
    const same = s.id===id;
    const ticket=++s.serial; clearWatch(s); s.retry=false;
    try {
      if (!same) { s.el.src=url(id); s.id=id; }
      else if (!looping) { s.el.currentTime=0; }
      s.el.loop=looping; s.el.volume=.86*tracks[id][1];
      const started=s.el.play(); // directly in caller's gesture stack when available
      const done=Promise.resolve(started).then(()=>{
        if (s.serial!==ticket || !alive()) return false;
        s.primed=true;
        if (bed) { onBed("playing"); monitor(s,ticket); }
        return true;
      },()=>{
        if (s.serial===ticket) { s.retry=true; if (bed) onBed("retry"); }
        return false;
      }).finally(()=>{ if(s.serial===ticket) s.pending=null; });
      s.pending=done; return done;
    } catch { if (bed) onBed("retry"); return false; }
  }
  function prime(name) {
    const s=slot(name);
    if (s.id || s.primed || s.pending) return;
    const ticket=++s.serial;
    try {
      s.el.src=SILENCE;
      // Do not play an audible action merely for visiting a page. This short
      // silent MP3 clip grants each reusable lane permission on strict WebKit.
      s.pending=Promise.resolve(s.el.play()).then(()=>{
        if (ticket===s.serial) {s.primed=true; s.el.pause();}
      },()=>{}).finally(()=>{if(ticket===s.serial)s.pending=null;});
    } catch {}
  }
  function refresh(gesture=false) {
    if (!alive()) return;
    if (gesture && all) { prime("room"); prime("action"); prime("accent"); }
    run(slot("bed"),"music",true,true);
    if (!all) return;
    const s=slot("room");
    if (room==="hall" || room==="valley") run(s,room,true);
    else if(s.id) { pause(s); s.id=null; }
  }
  return {
    possible,
    activate(full,gesture=false) { enabled=true; all=full; refresh(gesture); },
    scene(next) { room=next; for(const name of ["action","accent"]) {const s=lanes.get(name); if(s && s.id && s.id!=="button") pause(s);} refresh(); },
    cue(id) { if(!all || !alive()) return false;return run(slot(id==="realmAdvance"?"accent":"action"),id,false); },
    stop() { enabled=false; for(const s of lanes.values()) pause(s); },
    destroy() { this.stop(); for(const {el} of lanes.values()) { try {el.removeAttribute("src"); el.load();} catch {} } lanes.clear(); }
  };
}
