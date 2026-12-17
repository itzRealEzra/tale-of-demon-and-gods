// Presentation only. The game chooses/settles its outcome before it asks for
// a film. Every cell has the same optical registration and a zero-alpha gutter.
const film = (id, cols, rows, frames, cell, durationMs, revealAt=1) =>
  Object.freeze({film:id,cols,rows,frames,cell,durationMs,revealAt});
const ROOT = {
  ordinary: film("root-ordinary",12,11,132,176,2200,.65),
  epic: film("root-epic",12,12,144,176,2400,.67),
  heavenly: film("root-heavenly",15,11,165,176,2750,.69),
  mythic: film("root-mythic",14,14,183,176,3050,.71)
};
const HALL = {
  minor: film("bt-minor",10,10,96,192,1600,.77),
  major: film("bt-major",12,12,144,192,2400,.79),
  foundation: film("bt-major-foundation",12,12,144,192,2400,.79),
  failure: film("bt-failure",10,10,84,192,1400,.76),
  greenFailure: film("bt-failure-green",10,10,84,192,1400,.76)
};
const AMBIENT = {
  mortal: film("dantian-mortal",12,10,120,96,2000),
  refinement: film("dantian-refinement",12,10,120,96,2000)
};
export const RITUAL_FILMS = Object.freeze(Object.fromEntries(
  [...Object.values(ROOT),...Object.values(HALL),...Object.values(AMBIENT)].map(s=>[s.film,s])
));
export function rootRitualTiming(root) {
  const key=String((root && (root.id || root.grade)) || root || "").toLowerCase();
  return key==="star" || key==="mythic" ? ROOT.mythic :
    key==="heaven" || key==="heavenly" ? ROOT.heavenly :
    key==="mountain" || key==="epic" ? ROOT.epic : ROOT.ordinary;
}
export function realmBand(index) {
  return index < 0 ? "mortal" : index === 0 ? "refinement" : "foundation";
}
export function breakthroughTiming({major=false,success=true,realmIndex=-1}={}) {
  if (!success) return realmIndex < 0 ? HALL.failure : HALL.greenFailure;
  if (!major) return HALL.minor;
  return realmIndex < 0 ? HALL.major : HALL.foundation;
}
export function dantianTiming(band) {
  return band === "mortal" ? AMBIENT.mortal : AMBIENT.refinement;
}
const base = new URL("./assets/solar-ink/",import.meta.url);
const sheets = new Map();
const bytes = s => s.cols*s.rows*s.cell*s.cell*4;
const DECODE_BUDGET = 52*1024*1024, MAX_WAIT = 1250, FALLBACK_MS = 420;
const bound = (x,min=0,max=1) => Math.max(min,Math.min(max,x));
const smooth = x => {const t=bound(x); return t*t*(3-2*t);};
export function ritualArtUrl(name) { return new URL(name+".webp",base).href; }

// Limit reserved decoded memory as well as the number of simultaneous sheets.
// A running player holds its own reference even when another sheet leaves LRU.
function acquireFilm(s,warm) {
  if (!s || !RITUAL_FILMS[s.film] || typeof Image==="undefined" ||
      (warm && globalThis.navigator?.connection?.saveData)) return null;
  let item=sheets.get(s.film);
  if (item && (item.status!=="failed" || (warm && Date.now()-item.failedAt<15000))) {
    sheets.delete(s.film); sheets.set(s.film,item);
    if (!warm && item.status==="loading") item.image.fetchPriority="high";
    return item;
  }
  const image=new Image();
  image.decoding="async";
  image.fetchPriority=warm ? "low" : "high";
  item={id:s.film,score:s,image,status:"loading",failedAt:0};
  sheets.delete(s.film); sheets.set(s.film,item);
  let reserved=0;
  for (const it of sheets.values()) reserved+=bytes(it.score);
  while (sheets.size>1 && (sheets.size>3 || reserved>DECODE_BUDGET)) {
    const [key,oldest]=sheets.entries().next().value;
    reserved-=bytes(oldest.score); sheets.delete(key);
  }
  const finish=ok=>{
    image.onload=image.onerror=null;
    if (ok && image.naturalWidth===s.cols*s.cell && image.naturalHeight===s.rows*s.cell)
      item.status="ready";
    else {item.status="failed";item.failedAt=Date.now();}
  };
  image.onerror=()=>finish(false);
  image.onload=()=>{
    if (typeof image.decode!=="function") {finish(true);return;}
    image.decode().then(()=>finish(true),()=>finish(image.complete));
  };
  image.src=ritualArtUrl(s.film);
  return item;
}
export function warmRitual(s) {return acquireFilm(s,true);}

// Pure continuous time; no held exposure, time quantization or stepped alpha.
// The last ambient exposure interpolates directly into the first, not a copy.
export function inkExposure(id,t,loop=false) {
  const s=RITUAL_FILMS[id];
  const p=loop ? ((t%1)+1)%1 : bound(t);
  const x=loop ? p*s.frames : Math.min(s.frames-1,p*s.frames);
  const n=Math.min(s.frames-1,Math.floor(x)), mix=x-n;
  return {n, next:loop ? (n+1)%s.frames : Math.min(n+1,s.frames-1), mix,
    opacity:loop ? 1 : smooth(p/.035)*(1-smooth((p-.965)/.035))};
}
function drawExposure(ctx,item,t,loop=false) {
  const s=item.score, {n,next,mix,opacity}=inkExposure(s.film,t,loop);
  const surface=ctx.canvas, w=surface.width,h=surface.height,size=Math.min(w,h);
  const x=(w-size)/2,y=(h-size)/2,cell=s.cell;
  if (surface.dataset && surface.dataset.cel!==String(n)) surface.dataset.cel=String(n);
  ctx.save();
  try {
    if (ctx.isContextLost?.()) throw Error("Ink surface unavailable");
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,w,h);
    if (!size || !opacity) return;
    ctx.imageSmoothingEnabled=true;
    ctx.globalCompositeOperation="source-over";
    const stamp=(cel,alpha)=>{
      ctx.globalAlpha=alpha;
      ctx.drawImage(item.image,(cel%s.cols)*cell,Math.floor(cel/s.cols)*cell,cell,cell,x,y,size,size);
    };
    stamp(n,opacity*(1-mix));
    if (mix>0) {
      // Linear combination in premultiplied-alpha space, including empty ink.
      // Nothing ever fills or tints the rectangular canvas or moves its origin.
      ctx.globalCompositeOperation="lighter"; stamp(next,opacity*mix);
    }
  } finally {ctx.restore();}
}
function enter(p,state) {
  p.state=state;
  if (p.ctx?.canvas?.dataset) p.ctx.canvas.dataset.inkState=state;
  if (state==="fallback" && p.ctx?.canvas) p.ctx.canvas.hidden=true;
}
export function newInkPlayback(s,ctx) {
  const p={timing:s,ctx,sheet:ctx?acquireFilm(s,false):null,elapsed:0,waited:0,last:null,state:"waiting"};
  if (ctx?.canvas?.dataset) {ctx.canvas.dataset.atlas=s.film;delete ctx.canvas.dataset.cel;}
  enter(p,"waiting");
  return p;
}
export function nextInkFrame(p,now) {
  const dt=Math.max(0,now-(p.last??now));p.last=now;
  if (p.state==="waiting") {
    p.waited+=dt;
    // A late atlas can finish warming the shared cache; it cannot extend
    // this presentation's wait or start playing over an already shown result.
    if (!p.sheet || p.sheet.status==="failed" || p.waited>=MAX_WAIT) enter(p,"fallback");
    else if (p.sheet.status==="ready") enter(p,"painting");
    else return -1;
    p.elapsed=0;
  } else p.elapsed+=dt;
  const t=Math.min(1,p.elapsed/(p.state==="fallback"?FALLBACK_MS:p.timing.durationMs));
  if (p.state==="painting") {
    try {drawExposure(p.ctx,p.sheet,t);}
    catch {enter(p,"fallback");p.elapsed=0;return 0;}
  }
  return t;
}

// The still is transparent, separately downloadable, and stays present before
// decode, when motion is reduced, and if a canvas or image is unavailable.
export function mountDantian(scope) {
  const still=scope.querySelector("img"), surface=scope.querySelector("canvas");
  let ctx=null;
  try {ctx=surface.getContext("2d",{alpha:true});} catch { /* still */ }
  let band=null, score=null, sheet=null, frame=null, last=null, elapsed=0, active=false, failed=false;
  function drawing(on) {
    if (surface.hidden===on) surface.hidden=!on;
    const mode=on?"painting":"still";
    if (scope.dataset.mode!==mode) scope.dataset.mode=mode;
  }
  function stopClock() {if (frame!==null) cancelAnimationFrame(frame);frame=null;last=null;}
  function tick(now) {
    frame=null;
    if (!active || !ctx || failed) return;
    if (sheet.status==="failed") {failed=true;drawing(false);return;}
    if (sheet.status==="ready") {
      elapsed=(elapsed+Math.max(0,now-(last??now)))%score.durationMs;
      try {drawExposure(ctx,sheet,elapsed/score.durationMs,true);drawing(true);}
      catch {failed=true;drawing(false);return;}
      last=now;
    }
    if (!failed) frame=requestAnimationFrame(tick);
  }
  return {
    sync(nextBand,visible,reduced) {
      const nextScore=dantianTiming(nextBand);
      if (nextBand!==band) {
        band=nextBand;scope.dataset.realm=band;
        if (nextScore!==score) {
          score=nextScore;sheet=null;failed=false;last=null;drawing(false);
          still.src=ritualArtUrl(score.film+"-still");
        }
      }
      active=visible && !reduced;
      if (!active || !ctx || failed) {stopClock();if (reduced || !ctx || failed) drawing(false);return;}
      if (!sheet) sheet=acquireFilm(score,false);
      if (!sheet) {failed=true;drawing(false);return;}
      if (frame===null) frame=requestAnimationFrame(tick);
    },
    destroy() {active=false;stopClock();sheet=null;ctx=null;}
  };
}
