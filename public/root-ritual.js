// The painted inks are transparent, row-major 4 x 4 exposures. Their pixels,
// not paths drawn by the renderer, contain the changing silhouettes. The
// score is presentation-only: it cannot roll, spend Qi, or commit an outcome.
const timing = (film, durationMs, revealAt) => Object.freeze({film, durationMs, revealAt});
const ROOT = {
  ordinary: timing("root-ordinary", 2200, .65),
  epic: timing("root-epic", 2400, .67),
  heavenly: timing("root-heavenly", 2750, .69),
  mythic: timing("root-mythic", 3050, .71)
};
const HALL = {
  minor: timing("bt-minor", 1730, .77),
  major: timing("bt-major", 2750, .79),
  failure: timing("bt-failure", 1460, .76)
};
export function rootRitualTiming(root) {
  const key = String((root && (root.id || root.grade)) || root || "").toLowerCase();
  return key === "star" || key === "mythic" ? ROOT.mythic
    : key === "heaven" || key === "heavenly" ? ROOT.heavenly
    : key === "mountain" || key === "epic" ? ROOT.epic : ROOT.ordinary;
}
export function breakthroughTiming({major = false, success = true} = {}) {
  return !success ? HALL.failure : major ? HALL.major : HALL.minor;
}
const films = new Map();
const filmIds = new Set([...Object.values(ROOT), ...Object.values(HALL)].map(x => x.film));
const soft = value => { const t = Math.min(1,Math.max(0,value)); return t*t*(3-2*t); };
const GRID = 4, LAST = 15, MAX_WAIT = 1250, FALLBACK_MS = 420;

// Keep up to three decoded atlases, not all 112 animation cels in separate
// images. Demand for an in-flight low-priority sheet upgrades the same request.
function acquireFilm(id, warm) {
  if (!filmIds.has(id) || typeof Image === "undefined") return null;
  if (warm && globalThis.navigator?.connection?.saveData) return null;
  let item = films.get(id);
  if (item && (item.status !== "failed" || (warm && Date.now() - item.failedAt < 15000))) {
    films.delete(id); films.set(id,item);
    if (!warm && item.status === "loading") item.image.fetchPriority = "high";
    return item;
  }
  if (item) films.delete(id);
  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = warm ? "low" : "high";
  item = {id, image, status:"loading", cell:0, failedAt:0};
  films.set(id,item);
  while (films.size > 3) films.delete(films.keys().next().value);
  const finish = loaded => {
    image.onload = image.onerror = null;
    if (loaded && image.naturalWidth === image.naturalHeight &&
        image.naturalWidth >= GRID*128 && image.naturalWidth % GRID === 0) {
      item.cell = image.naturalWidth / GRID;
      item.status = "ready";
    } else {
      item.status = "failed";
      item.failedAt = Date.now();
    }
  };
  image.onerror = () => finish(false);
  image.onload = () => {
    // Safari may reject decode() for a usable image. The validated natural
    // dimensions and a guarded drawImage keep that case on the painted path.
    if (typeof image.decode !== "function") { finish(true); return; }
    image.decode().then(() => finish(true), () => finish(image.complete));
  };
  image.src = new URL("./assets/divine-ink/" + id + ".webp", import.meta.url).href;
  return item;
}
export function warmRitual(timing) { return acquireFilm(timing.film,true); }
export function newInkPlayback(timing, ctx) {
  const sheet = ctx ? acquireFilm(timing.film,false) : null;
  if (ctx?.canvas?.dataset) {
    ctx.canvas.dataset.atlas = timing.film;
    ctx.canvas.dataset.inkState = "waiting";
    delete ctx.canvas.dataset.cel;
  }
  return {timing, ctx, sheet, last:null, elapsed:0, waited:0, state:"waiting", redraw:""};
}

// A cel is exposed for most of its interval. A short optical dissolve at
// the edge joins adjacent pencil drawings without making double silhouettes.
// The crest is held; the last exposures lift the pigment off the real scene.
const STANDARD = [0,.055,.115,.175,.232,.292,.35,.407,.452,.502,.598,.669,.733,.799,.867,.94,1];
const CEREMONIAL = [0,.055,.12,.188,.254,.312,.363,.413,.453,.50,.604,.674,.751,.817,.88,.946,1];
const FAULT = [0,.06,.129,.198,.268,.334,.393,.437,.48,.526,.59,.659,.731,.808,.877,.94,1];
export function inkExposure(id,t) {
  const marks = id === HALL.failure.film ? FAULT :
    id === HALL.major.film || id === ROOT.heavenly.film || id === ROOT.mythic.film ? CEREMONIAL : STANDARD;
  let n = 0; while (n < LAST && t >= marks[n+1]) n++;
  const dwell = Math.min(1,Math.max(0,(t-marks[n])/(marks[n+1]-marks[n])));
  const mix = n === LAST ? 0 : Math.round(soft((dwell-.55)/.45)*8)/8;
  const opacity = Math.round(soft(t/.045)*(1-soft((t-.92)/.08))*24)/24;
  return {n, mix, opacity};
}
function drawCel(player,t) {
  const {ctx:c,sheet} = player, {n,mix,opacity} = inkExposure(sheet.id,t);
  const canvas = c.canvas, w = canvas.width, h = canvas.height, size = Math.min(w,h);
  const key = [w,h,n,mix,opacity].join(":");
  if (player.redraw === key) return;
  player.redraw = key;
  const cell = sheet.cell, x = (w-size)/2, y = (h-size)/2;
  c.save();
  try {
    if (c.isContextLost?.()) throw new Error("Ink surface unavailable");
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,w,h);
    if (canvas.dataset) canvas.dataset.cel = String(n);
    if (!opacity || !size) return;
    c.imageSmoothingEnabled = true;
    c.globalCompositeOperation = "source-over";
    const draw = (cel,alpha) => {
      if (alpha <= 0) return;
      c.globalAlpha = alpha;
      c.drawImage(sheet.image, (cel % GRID)*cell, Math.floor(cel/GRID)*cell, cell,cell, x,y,size,size);
    };
    draw(n,opacity*(1-mix));
    if (mix) {
      // Both weights together never exceed one. On a cleared transparent
      // canvas, additive premultiplied pixels give a true alpha crossfade.
      c.globalCompositeOperation = "lighter";
      draw(n+1,opacity*mix);
    }
  } finally { c.restore(); }
}
function enter(player, state) {
  player.state = state;
  const canvas = player.ctx?.canvas;
  if (canvas?.dataset) canvas.dataset.inkState = state;
  if (state === "fallback" && canvas) {
    // The game already has the real emblem / seated cultivator and exact
    // outcome. Never replace them with a different rarity's animation.
    canvas.hidden = true;
  }
}
// Returns -1 while warming; otherwise progress on the current presentation
// clock. Callers reset last=null while hidden, so neither time budget runs
// under the orientation curtain or in another tab. Every new attempt gets a
// fresh state, including a second roll of precisely the same root.
export function nextInkFrame(player, now) {
  const dt = Math.max(0,now - (player.last ?? now));
  player.last = now;
  if (player.state === "waiting") {
    player.waited += dt;
    if (player.sheet?.status === "ready") enter(player,"painting");
    else if (!player.sheet || player.sheet.status === "failed" || player.waited >= MAX_WAIT) enter(player,"fallback");
    else return -1;
    player.elapsed = 0;
  } else player.elapsed += dt;
  let t = Math.min(1,player.elapsed / (player.state === "fallback" ? FALLBACK_MS : player.timing.durationMs));
  if (player.state === "painting") {
    try { drawCel(player,t); }
    catch {
      // A lost drawing context must not strand a committed breakthrough.
      enter(player,"fallback");
      player.elapsed = 0;
      t = 0;
    }
  }
  return t;
}
