// Presentation only. Results, costs, focus and announcements belong to app.js.
const ROOTS = Object.freeze({
  cloud:"Common", flame:"Uncommon", frost:"Rare",
  mountain:"Epic", heaven:"Heavenly", star:"Mythic"
});
const ROOT_FRAME_RATE = 24;
const ROOT_DURATION_MS = 2850;
const ROOT_CHARGE_END_MS = 1050;
const ROOT_REVEAL_MS = 1560;
const ROOT_REVEAL_FADE_MS = 180;
const realmNames = {mortal:"Mortal",refinement:"Qi Refinement",foundation:"Foundation Establishment",core:"Core Formation",nascent:"Nascent Soul"};

export function rootRitualTiming(root) {
  const key=String(root?.id || root?.grade || root || "").toLowerCase();
  const id=Object.keys(ROOTS).find(id=>id===key || ROOTS[id].toLowerCase()===key) || "cloud";
  return {type:"root",id,durationMs:ROOT_DURATION_MS,
    chargeEndAt:ROOT_CHARGE_END_MS/ROOT_DURATION_MS,
    revealAt:ROOT_REVEAL_MS/ROOT_DURATION_MS,
    revealDuration:ROOT_REVEAL_FADE_MS/ROOT_DURATION_MS,
    frameRate:ROOT_FRAME_RATE};
}
export function realmBand(index) {return index<0?"mortal":index===0?"refinement":index===1?"foundation":index===2?"core":"nascent";}
export function breakthroughTiming({major=false,success=true,realmIndex=-1,toRealmIndex=realmIndex}={}) {
  const kind=success?(major?"major":"minor"):"failure";
  const realm=realmNames[realmBand(realmIndex)];
  // A higher realm can show only when the engine really granted a major.
  return {type:"breakthrough",kind,realm,major,success,fromRealm:realmIndex,
    toRealm:major && success ? toRealmIndex : realmIndex,
    durationMs:!success ? 4800 : major ? 7800 : 4200,
    revealAt:major && success ? .78 : .75,frameRate:ROOT_FRAME_RATE};
}

// Root VFX assets, Hall lighting and intertitles share the visible clock.
export function breakthroughPhase(t) {
  return t < .26 ? "gather" : t < .63 ? "pressure" : t < .84 ? "release" : "settle";
}

// Welcome does not download a VFX library. Load a small, local drawing module
// when approaching its scene; dynamic import is memoized and never fetches art
// from another origin. A broken drawing cannot hold the underlying game hostage.
const artists=Object.freeze({
  root:["RootInkVfx",()=>import("./root-ink-vfx.js?v=root-studio-audio-1")],
  breakthrough:["BreakthroughSolar",()=>import("./breakthrough-solar.js?v=divine-qi-24fps-1")],
  dantian:["DantianInkVfx",()=>import("./dantian-ink-vfx.js?v=mountain-chronicle-3")]
});
const loading=new Map();
function painter(type) {
  const artist=globalThis[artists[type]?.[0]];
  return typeof artist?.draw==="function" ? artist : null;
}
export function warmInk(type) {
  let entry=loading.get(type);
  if (!entry) {
    const recipe=artists[type];
    entry={failed:false,ready:null};
    entry.ready=painter(type)?Promise.resolve():recipe[1]().then(()=>{
      entry.failed=!painter(type);
      if (entry.failed) console.error("Ink ritual module did not register its painter.", type);
    },(error)=>{
      entry.failed=true;
      console.error("Ink ritual module failed to load.", type, error);
    });
    loading.set(type,entry);
  }
  return entry;
}
function paint(ctx,artist,phase,subject) {
  if (ctx.isContextLost?.()) throw Error("Ink surface unavailable");
  const {width:w,height:h}=ctx.canvas;
  ctx.save();
  try {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation="source-over";
    ctx.clearRect(0,0,w,h);
    artist.draw(ctx,phase,subject);
  } finally {ctx.restore();}
}
function enter(p,state) {
  p.state=state;
  if (p.ctx?.canvas?.dataset) p.ctx.canvas.dataset.inkState=state;
  if (state==="fallback" && p.ctx?.canvas) p.ctx.canvas.hidden=true;
}
export function newInkPlayback(timing,ctx) {
  const {type}=timing;
  const subject=type==="root" ? {
    id:timing.id, previousId:timing.previousId, layout:timing.layout, sound:timing.sound,
  } : {
    kind:timing.kind,realm:timing.realm,major:timing.major,success:timing.success,
    fromRealm:timing.fromRealm,toRealm:timing.toRealm,durationMs:timing.durationMs,
    x:(ctx?.canvas.width||0)/2,y:(ctx?.canvas.height||0)/2
  };
  const p={timing,ctx,subject,entry:ctx?warmInk(type):null,elapsed:0,waited:0,last:null,
    frameAccumulator:0,paintedFrame:false};
  enter(p,"waiting");
  return p;
}
export function nextInkFrame(p,now) {
  const resumed=p.last===null;
  const dt=Math.max(0,now-(p.last??now));p.last=now;
  if (p.state==="fallback") return 1;
  if (p.state==="waiting") {
    p.waited+=dt;
    const assetWaitMs = p.timing.assetWaitMs;
    if (!p.ctx || p.entry.failed || (!p.warmStarted && p.waited >= (assetWaitMs ?? 1250))) {enter(p,"fallback");return 1;}
    p.artist=painter(p.timing.type);
    if (!p.artist) return -1;
    // Do not spend the first beat playing an empty canvas while local VFX
    // images decode. Warm this performance and allow a bounded slow-device wait.
    if (!p.warmStarted) {
      p.warmStarted=true; p.warmWait=0; p.warmDone=false;
      try {
        const job=p.artist.warm?.(p.subject);
        if (job?.then) Promise.resolve(job).then(()=>{p.warmDone=true;},()=>{p.warmDone=true;});
        else p.warmDone=true;
      } catch {p.warmDone=true;}
    } else p.warmWait+=dt;
    if (!p.warmDone && p.warmWait < (assetWaitMs ?? 500)) return -1;
    enter(p,"painting");
  } else {
    p.elapsed+=dt;
    if (p.paintedFrame && p.timing.frameRate) {
      const frameInterval=1000/p.timing.frameRate;
      if (resumed) p.frameAccumulator=0;
      else {
        p.frameAccumulator+=dt;
        if (p.frameAccumulator+0.001 < frameInterval) return -1;
        p.frameAccumulator=p.frameAccumulator < frameInterval ? 0 : p.frameAccumulator%frameInterval;
      }
    }
  }
  const phase=Math.min(1,p.elapsed/p.timing.durationMs);
  try {paint(p.ctx,p.artist,phase,p.subject);}
  catch (error) {
    console.error("Ink ritual renderer failed; skipping its paint layer.", error);
    enter(p,"fallback");return 1;
  }
  p.paintedFrame=true;
  return phase;
}

// The six coordinates measured on the seated paintings are set by the Hall.
// Only the ink in this small transparent surface moves, never its DOM origin.
const LOOP_MS=3200, STILL_PHASE=.34;
export function mountDantian(scope) {
  const surface=scope.querySelector("canvas");
  let ctx=null;
  try {ctx=surface.getContext("2d",{alpha:true});} catch { /* quiet CSS ember */ }
  let band,visible=false,reduced=false,frame=null,last=null,elapsed=0,dead=false,failed=false,entry;
  let stillBand=null;
  function mode(value) {
    if (scope.dataset.mode!==value) scope.dataset.mode=value;
    surface.hidden=value==="fallback";
  }
  function stop() {
    if (frame!==null) cancelAnimationFrame(frame);
    frame=null;last=null;
  }
  function drawAt(phase) {
    const art=painter("dantian");
    if (!art || !ctx) return false;
    try {paint(ctx,art,phase,realmNames[band]);return true;}
    catch {failed=true;mode("fallback");return false;}
  }
  function tick(now) {
    frame=null;
    if (!visible || reduced || dead || failed) return;
    elapsed=(elapsed+Math.max(0,now-(last??now)))%LOOP_MS;
    last=now;
    if (drawAt(elapsed/LOOP_MS)) {
      mode("painting");frame=requestAnimationFrame(tick);
    }
  }
  function apply() {
    if (!visible || dead || failed || !ctx) {stop();return;}
    if (!painter("dantian")) {
      if (!entry) {entry=warmInk("dantian");entry.ready.then(()=>{if (!entry.failed) apply();});}
      return;
    }
    if (reduced) {
      stop();
      if (stillBand!==band && drawAt(STILL_PHASE)) {stillBand=band;mode("still");}
    } else {
      stillBand=null;
      if (frame===null) frame=requestAnimationFrame(tick);
    }
  }
  return {
    sync(nextBand,shown,still) {
      if (dead) return;
      if (nextBand!==band) {band=nextBand;scope.dataset.realm=band;}
      visible=shown;reduced=still;apply();
    },
    destroy() {dead=true;visible=false;stop();ctx=null;}
  };
}
