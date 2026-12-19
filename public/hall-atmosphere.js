/* The animated Hall plates are bitmap-only, separate from game state and sound. */
const ROOT = new URL("./assets/gemini/", import.meta.url);
const FILES = Object.freeze({
  vortex: "hall-breakthrough-cloud-vortex.webp",
  burst: "hall-breakthrough-ink-shockwave.webp",
});
const CACHE_KEY = "hall-painted-depth-1";

let images = null;
let loading = null;
function image(name) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = async () => {
      try { await img.decode?.(); } catch { /* load already confirmed the source */ }
      if (img.naturalWidth && img.naturalHeight) resolve(img);
      else reject(new Error("Empty Hall art: " + name));
    };
    img.onerror = () => reject(new Error("Missing Hall art: " + name));
    img.src = new URL(name + "?v=" + CACHE_KEY, ROOT).href;
  });
}
export function warmHallAtmosphere() {
  if (loading) return loading;
  loading = Promise.all(Object.entries(FILES).map(async ([slot, name]) => [slot, await image(name)]))
    .then(entries => (images = Object.fromEntries(entries)))
    .catch(() => { loading = null; return null; });
  return loading;
}
const unit = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => {
  const t = unit((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function hallAtmosphereBeat(raw, { revealAt = .78, durationMs = 7800, success = true } = {}) {
  const t = unit(raw);
  const intake = unit(t / revealAt);
  const opening = ease(.018, .23, t);
  const pressure = .25 * ease(.10, .57, intake) + .75 * ease(.39, 1, intake);
  const revealed = t >= revealAt;
  const tail = revealed ? unit((t - revealAt) / (1 - revealAt)) : 0;
  const afterMs = revealed ? (t - revealAt) * durationMs : 0;
  const dispersal = revealed ? 1 - ease(.07, success ? .80 : .94, tail) : 1;
  // One pressure release: the broad edge opens first. The inside fold
  // peels after 180 ms, independent of a minor or major rite's duration.
  const shock = revealed && success
    ? (.23 + .77*ease(0,122,afterMs)) * (1-ease(.39,.98,tail))
    : 0;
  const fold = revealed && success ? ease(180,298,afterMs) * (1-ease(.51,.98,tail)) : 0;
  const spill = shock ? .71*ease(0,260,afterMs) + .29*ease(0,.96,tail) : 0;
  const collapse = revealed && !success ? ease(0,.92,tail) : 0;
  return { t, intake, tail, shock, fold, spill, collapse,
    phase: revealed ? (success ? "burst" : "disperse") : t < .26 ? "draw" : "pressure",
    draw: opening * dispersal,
    pressure: revealed ? pressure * (1 - ease(0,.69,tail)) : pressure,
  };
}
function plate(ctx, img, x, y, span, turn, opacity, mode = "source-over", squash = 1) {
  if (opacity < .002) return;
  const h = span * img.naturalHeight / img.naturalWidth * squash;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = mode;
  ctx.drawImage(img, -span * .5, -h * .5, span, h);
  ctx.restore();
}
function fragment(ctx, img, source, x, y, span, turn, opacity, squash = 1) {
  if (opacity < .002) return;
  const [sx,sy,sw,sh] = source;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const h = span * (ih * sh) / (iw * sw) * squash;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(img, iw*sx, ih*sy, iw*sw, ih*sh, -span*.5, -h*.5, span, h);
  ctx.restore();
}

// Existing Gemini source crops. The front contains only shallow angled
// paint folds; drawing these crops never adds a ring, stroke, or flash.
const LOWERVORTEX = [.05,.50,.90,.46];
const LOWERWAVE = [.06,.51,.88,.44];
const FLECK = [.12,.67,.20,.26];
function paintRear(ctx, art, beat, center, size, width, height) {
  const {x,y} = center;
  const {intake,t,tail,phase,draw,pressure,shock,fold,spill,collapse} = beat;
  ctx.clearRect(0, 0, width, height);
  if (draw < .002 && shock < .002 && fold < .002) return;
  const wrapped = ease(.12,.91,intake);
  const orbit = mix(.31,.026,wrapped) * (1-.9*collapse);
  const radius = (phase === "disperse"
    ? mix(.55,.15,collapse) : mix(1.48,.55,pressure + (1-pressure)*ease(0,.26,tail))) * size;
  const wind = (t*1.35+intake*4.35+wrapped*.65) * (1-.2*collapse);
  const second = ease(.075,.32,t);

  // Fog is pulled in from both sides, with one bank following the other.
  // The original dark folds remain visible, under the fixed sitter.
  plate(ctx,art.vortex,x+size*orbit,y+size*(.16-.075*wrapped+.12*collapse),radius*1.26,
    wind*.77-.37,draw*.76,"source-over",1.03);
  plate(ctx,art.vortex,x-size*orbit,y-size*(.14-.083*wrapped-.14*collapse),radius,
    -wind*1.19+.58,draw*second*.92,"source-over",.89);
  plate(ctx,art.vortex,x+Math.sin(wind)*size*.10*(1-pressure),y-size*.025,radius*.59,
    wind*1.52,draw*(.24+.20*pressure)*(1-collapse),"screen");

  // One broad shell takes the first beat. The smaller fold follows, not a
  // duplicated full ring; both move and fade instead of blinking off.
  if (shock) plate(ctx,art.burst,x,y-size*mix(.018,.092,spill),size*mix(.62,1.79,spill),
    -.19+spill*.34,shock*.98,"source-over",.93);
  if (fold) fragment(ctx,art.burst,LOWERWAVE,x,y-size*mix(.04,.18,spill),size*mix(.67,1.46,spill),
    -1.12+spill*.31,fold*.72,.82);
}

function paintFront(ctx, art, beat, center, size, width, height) {
  const {x,y} = center;
  const {intake,tail,phase,draw,pressure,shock,fold,spill,collapse} = beat;
  ctx.clearRect(0, 0, width, height);
  if (draw < .002 && shock < .002 && fold < .002) return;

  // One near curl actually travels across the sleeves toward the waist.
  // A low folded return stays below the navel and doesn't mirror it.
  const reach = ease(.18,.72,intake);
  const seat = ease(.65,1,intake);
  const gather = ease(.09,.37,intake);
  const drift = (mix(-.40,.21,reach)*(1-seat)+Math.sin(reach*3.1)*.022)*(1-collapse);
  const wrapped = phase === "disperse" ? mix(.69,.25,collapse)
    : mix(.82,1.06,gather)*(1-.32*pressure-.18*ease(0,.42,tail));
  fragment(ctx,art.vortex,LOWERVORTEX,x+size*drift,y+size*(mix(.091,.036,reach)+.13*collapse),
    size*wrapped,mix(-.29,.16,reach)-seat*.23,draw*gather*(.52+.12*pressure),.52);
  // Failed pressure folds down into the lap, without using the shock image.
  const sink = draw * ease(.12,.40,intake) * (phase === "disperse" ? .35*ease(0,.21,tail) : .12);
  fragment(ctx,art.vortex,FLECK,x+size*(.14-.13*seat)*(1-collapse),y+size*(.15+.13*collapse),
    size*mix(.60,.25,collapse),.18+collapse*.32,sink,.82);

  // The cut foreground fold appears on the delayed inside beat, crossing
  // the waistline with its own contour; a few painted fringes drift away.
  if (fold) {
    fragment(ctx,art.burst,LOWERWAVE,x-size*.047*(1-spill),y+size*mix(.035,.105,spill),
      size*mix(.49,1.26,spill),-.18+spill*.39,fold*.86,.58);
    const loose = fold*(1-ease(.39,.92,tail));
    for (let i=0;i<3;i++) {
      const side = i%2 ? 1 : -1;
      const spread = spill*(.20+i*.069);
      fragment(ctx,art.burst,FLECK,x+side*size*spread,y+size*(.075+spill*i*.032),
        size*mix(.09,.20,spill),side*(i*.36+spill*.92),loose*(.43-i*.07),1.10);
    }
  }

  // Feather the waist/lap band in this transparent surface only. Using the
  // fixed registration here keeps all near ink below the chest and away
  // from labels even during scaling, without an obvious clipping edge.
  const veil=ctx.createLinearGradient(0,y-size*.14,0,y+size*.29);
  veil.addColorStop(0,"rgba(0,0,0,0)");
  veil.addColorStop(.21,"rgba(0,0,0,.86)");
  veil.addColorStop(.43,"#000");
  veil.addColorStop(.70,"rgba(0,0,0,.92)");
  veil.addColorStop(1,"rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation="destination-in";
  ctx.fillStyle=veil;
  ctx.fillRect(0,0,width,height);
  ctx.restore();
}

function layer(surface) {
  const canvas=surface?.querySelector("canvas");
  if (!canvas) return null;
  let ctx;
  try { ctx=canvas.getContext("2d"); } catch { return null; }
  return ctx ? {surface,canvas,ctx} : null;
}
export function mountHallAtmosphere(rearSurface, frontSurface, origin) {
  const rear=layer(rearSurface), front=layer(frontSurface);
  if (!rear || !front) return null;
  let showing=false, frame=-1;
  return {
    paint(t,timing) {
      if (!images || (!showing && (t < .045 || t > .38))) return false;
      if (!showing) {
        rear.surface.hidden=false;
        front.surface.hidden=false;
        showing=true;
      }
      const bounds=rear.canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return false;
      const dpr=Math.min(1.45,globalThis.devicePixelRatio||1,1220/Math.max(bounds.width,bounds.height));
      const width=Math.max(1,Math.round(bounds.width*dpr)), height=Math.max(1,Math.round(bounds.height*dpr));
      const slot=Math.floor(t*timing.durationMs*(timing.frameRate||24)/1000);
      if (rear.canvas.width===width && rear.canvas.height===height && front.canvas.width===width
          && front.canvas.height===height && frame===slot) return true;
      for (const {canvas} of [rear,front]) {
        if (canvas.width!==width) canvas.width=width;
        if (canvas.height!==height) canvas.height=height;
      }
      frame=slot;
      const beat=hallAtmosphereBeat(t,timing), registration=origin?.getBoundingClientRect();
      const center=registration ? {
        x:width*unit((registration.left-bounds.left)/bounds.width),
        y:height*unit((registration.top-bounds.top)/bounds.height),
      } : {x:width*.5,y:height*.52};
      const size=Math.min(width,height*.85);
      rear.surface.dataset.inkPhase=beat.phase;
      front.surface.dataset.inkPhase=beat.phase;
      paintRear(rear.ctx,images,beat,center,size,width,height);
      paintFront(front.ctx,images,beat,center,size,width,height);
      return true;
    },
    destroy() {
      for (const {ctx,canvas,surface} of [rear,front]) {
        ctx.clearRect(0,0,canvas.width,canvas.height);
        surface.hidden=true;
        delete surface.dataset.inkPhase;
      }
    }
  };
}
