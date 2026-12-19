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

export function hallAtmosphereBeat(raw, { revealAt = .78, success = true } = {}) {
  const t = unit(raw);
  const opening = ease(.015, .25, t);
  const pressure = ease(.24, revealAt, t);
  const revealed = t >= revealAt;
  const tail = revealed ? unit((t - revealAt) / (1 - revealAt)) : 0;
  const dispersal = revealed ? 1 - ease(.1, .96, tail) : 1;
  return {
    t, phase: revealed ? (success ? "burst" : "disperse") : t < .26 ? "draw" : "pressure",
    draw: opening * dispersal,
    pressure: revealed ? 1 - ease(0, .66, tail) : pressure,
    shock: revealed && success ? (.25 + .75 * ease(0, .17, tail)) * (1 - ease(.38, .99, tail)) : 0,
    tail,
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

function paintRear(ctx, art, beat, center, size, width, height) {
  const {x,y} = center;
  const {t,tail,phase,draw,pressure,shock} = beat;
  ctx.clearRect(0, 0, width, height);
  if (draw < .002 && shock < .002) return;
  const collapse = phase === "disperse" ? ease(0,.95,tail) : 0;
  const orbit = mix(.22,.012,ease(.02,.70,t)) * (1 - collapse);
  const radius = size * (phase === "disperse" ? mix(.66,.18,collapse) : mix(1.34,.66,pressure));
  const wind = t*5.6;

  // Big rear ink banks counter-rotate; the fixed seat occludes this whole pass.
  plate(ctx,art.vortex,x + size*orbit,y + size*(.13+.09*collapse),radius*1.32,wind*.80-.23,draw*.80,"source-over",1.04);
  plate(ctx,art.vortex,x - size*orbit,y - size*(.1-.16*collapse),radius, -wind*1.27+.36,draw*.91,"source-over",.88);
  plate(ctx,art.vortex,x + Math.sin(wind*2)*size*(.18*(1-pressure)),y+Math.sin(wind)*size*.08,radius*.64,wind*1.66,draw*(.38+.18*pressure),"screen");
  if (!shock) return;
  const spread = ease(0,.85,tail);
  plate(ctx,art.burst,x,y,size*mix(.49,1.70,spread),-.12+spread*.40,shock*.96);
  plate(ctx,art.burst,x,y-size*.10,size*mix(.60,1.46,spread),Math.PI*.54-spread*.44,shock*.70);
}

const LOWERVORTEX = [.05,.50,.90,.46];
const LOWERWAVE = [.06,.51,.88,.44];
const FLECK = [.12,.67,.20,.26];
function paintFront(ctx, art, beat, center, size, width, height) {
  const {x,y} = center;
  const {t,tail,phase,draw,pressure,shock} = beat;
  ctx.clearRect(0, 0, width, height);
  if (draw < .002 && shock < .002) return;

  // Only the near, lower folds of the real bitmap cross the seat. The
  // full rings stay behind the sitter so a shockwave never masks the face.
  const collapse = phase === "disperse" ? ease(0,.95,tail) : 0;
  const fan = phase === "disperse" ? mix(.75,.30,collapse) : mix(1.09,.76,pressure);
  const sway = Math.sin(t*7.2) * (.046 - .024*pressure) * (1-collapse);
  fragment(ctx,art.vortex,LOWERVORTEX,x+sway*size,y+size*(.047+.015*pressure),size*fan,
    Math.sin(t*7.2)*.22-.12,draw*(.46+.12*pressure),.49);

  if (shock) {
    const spread = ease(0,.85,tail), flash = 1 - ease(.10,.66,tail);
    fragment(ctx,art.burst,LOWERWAVE,x,y+size*.058,size*mix(.51,1.30,spread),spread*.30-.12,shock*.79,.55);
    for (let i=0;i<5;i++) {
      const side = i%2 ? 1 : -1;
      const reach = size*spread*(.20+i*.067);
      const lift = size*spread*(.06+(i%3)*.035);
      fragment(ctx,art.burst,FLECK,x+side*reach,y+size*.09-lift,size*mix(.10,.23,spread),
        side*(i*.46+spread),shock*flash*(.47-(i%3)*.08),1.18);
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
