// Copy the original Gemini Studio animation and sound into the game painter.
// The game owns the roll, DOM, shared sound bus, and frame clock.
import { readFileSync, writeFileSync } from "node:fs";

const studio = readFileSync(new URL("../gemini/root-reroll-animation/reroll_vfx_studio.html", import.meta.url), "utf8").replace(/\r\n/g, "\n");
function between(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  if (first < 0 || last < 0) throw Error("Gemini studio changed: " + start);
  return source.slice(first, last).trimEnd();
}
function replaceOnce(source, previous, next) {
  if (!source.includes(previous) || source.indexOf(previous) !== source.lastIndexOf(previous)) throw Error("Gemini studio changed: " + previous);
  return source.replace(previous, next);
}
const moves = between(studio, "  const TL = {", "  class AudioFX").trimEnd().replace(/\n\s*\/\* [\s\S]*$/, "");
const mirrorPaths = [
  "vfx/sanctuary_stage.jpg", "vfx/cloud_vortex.jpg", "vfx/ink_burst.jpg",
  "roots/azure_cloud.webp", "roots/vermilion_flame.webp", "roots/frost_moon.webp",
  "roots/golden_mountain.webp", "roots/fivefold_heaven.webp", "roots/primordial_star.webp",
];
let mirrored = 0;
const assets = between(studio, "  const VFX_ASSETS = {", "  // Preload all 10 painted images")
  .replace(/src: 'data:image\/(?:jpeg|webp);base64,([A-Za-z0-9+/=]+)'/g, (_, data) => {
    const path = mirrorPaths[mirrored++];
    if (!path) throw Error("Unexpected embedded Studio art");
    const bytes = Buffer.from(data, "base64");
    for (const folder of [
      "../gemini/root-reroll-animation/assets/", "../public/assets/root-reroll/",
    ]) {
      if (!bytes.equals(readFileSync(new URL(folder + path, import.meta.url)))) {
        throw Error("Studio art and mirror differ: " + path);
      }
    }
    return "src: './assets/" + path + "'";
  });
if (mirrored !== mirrorPaths.length) throw Error("Studio art manifest is incomplete");
let audioFX = between(studio, "  class AudioFX {", "  /* ==========================================================================\n     STATE & CANVAS");
const localAudioHost = between(audioFX, "    constructor()", "    playVortexSwell");
audioFX = replaceOnce(audioFX, localAudioHost,
  "    constructor(channel) { this.channel = channel; }\n" +
  "    ensure() { return this.channel?.ready() ? this.channel.context : null; }");
audioFX = replaceOnce(audioFX, "src.connect(bp); bp.connect(g); g.connect(ctx.destination);",
  "src.connect(bp); bp.connect(g); g.connect(this.channel.output); this.channel.track(src, bp, g);");
const oscillatorOutput = "osc.connect(g); g.connect(ctx.destination);";
if (audioFX.split(oscillatorOutput).length !== 3) throw Error("Studio oscillator routing changed");
audioFX = audioFX.replaceAll(oscillatorOutput,
  "osc.connect(g); g.connect(this.channel.output); this.channel.track(osc, g);");
const particles = between(studio, "  function initEmbers() {", "  function rollWeighted()");
const cover = between(studio, "  function drawCover(", "  /* ==========================================================================\n     UPDATE & RENDER");
const update = between(studio, "  function update(rawDt) {", "  function render() {");
let advance = [
  "  function update(rawDt) {",
  between(update, "    const dt =", "    state.fpsFrames++"),
  between(update, "    for (const e of state.embers)", "    phaseText.textContent"),
  "  }",
].join("\n");
for (const studioLine of [
  "          updatePlaque(state.currentRoot);\n",
  "          recordHistory(state.currentRoot);\n",
  "        rollBtn.disabled = false;\n",
  "        keepBtn.disabled = false;\n",
]) advance = replaceOnce(advance, studioLine, "");
let paint = between(studio, "  function render() {", "  /* ==========================================================================\n     UI SETUP");
paint = replaceOnce(paint, "ctx.clearRect(0, 0, w, h);", "ctx.clearRect(0, 0, w, h);\n    // Keep the screen-blended black sprite corners neutral even when the stage shakes.\n    ctx.fillStyle = '#1d0d13';\n    ctx.fillRect(0, 0, w, h);");
paint = replaceOnce(paint, "drawCover(ctx, vfxImgs.sanctuary, w, h);", "drawStage(vfxImgs.sanctuary, w, h);");
paint = replaceOnce(paint, "const rImg = rootImgs[root.id];", "const rImg = root && rootImgs[root.id];");
const header = `// Generated from gemini/root-reroll-animation/reroll_vfx_studio.html.
 // Run node scripts/sync_root_reroll_renderer.mjs after changing the original.\n`.replace("\n ", "\n");
const wrapper = `
const vfxImgs = {}, rootImgs = {};
const ids = {cloud:"azure_cloud",flame:"vermilion_flame",frost:"frost_moon",mountain:"golden_mountain",heaven:"fivefold_heaven",star:"primordial_star"};
const rolls = new WeakMap();
const imageJobs = new Map();

function load(src) {
  const cached = imageJobs.get(src);
  if (cached) return cached.ready;
  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = "high";
  const ready = new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => {
      imageJobs.delete(src);
      reject(Error("Gemini root VFX asset failed to load: " + src));
    };
  });
  // Own the Image until its load callback runs; retries never reuse a failed request.
  imageJobs.set(src, {image, ready});
  image.src = new URL(src.replace("./assets/", "./assets/root-reroll/") + "?v=root-gemini-pack-2", import.meta.url).href;
  return ready;
}

function visibleRoots(subject) {
  if (!subject) return [];
  return [...new Set([ids[subject.previousId], ids[subject.id] || ROOTS[0].id].filter(Boolean))];
}

export function warm(subject) {
  const visible = new Set(visibleRoots(subject));
  return Promise.all([
    ...Object.entries(VFX_ASSETS).map(async ([id, item]) => {vfxImgs[id] = await load(item.src);}),
    ...ROOTS.filter(root => visible.has(root.id)).map(async root => {rootImgs[root.id] = await load(root.src);}),
  ]);
}
function studioAudio(channel) {
  const audio = new AudioFX(channel);
  const cue = (method, value) => {
    try { audio[method](value); } catch { channel?.stop(); }
  };
  return {
    playVortexSwell: duration => cue("playVortexSwell", duration),
    playReveal: root => cue("playReveal", root),
  };
}
export function revealNow(channel, id) {
  const root = ROOTS.find(item => item.id === ids[id]) || ROOTS[0];
  studioAudio(channel).playReveal(root);
}
function makeRoll(ctx, subject) {
  const audio = studioAudio(subject.sound);
  const state = {
    w:0, h:0, dpr:1, cx:0, cy:0, idleTime:0, playing:true, t:0,
    currentRoot:ROOTS.find(root => root.id === ids[subject.previousId]) || null,
    nextRoot:ROOTS.find(root => root.id === ids[subject.id]) || ROOTS[0],
    phase:"VORTEX", swellPlayed:false, burstPlayed:false,
    embers:[], sparks:[], flashAlpha:0, shakeMag:0, shakeX:0, shakeY:0,
    speed:1, glow:1, artScale:1,
    shakeScale:1, showCloud:true, showBurst:true,
  };
  function syncLayout() {
    const layout = subject.layout ?? {};
    const dpr = layout.dpr || 1;
    const w = ctx.canvas.width / dpr, h = ctx.canvas.height / dpr;
    const cx = layout.centerX ?? w / 2, cy = layout.centerY ?? h / 2;
    if (state.w && state.h && (w !== state.w || h !== state.h)) {
      for (const ember of state.embers) {
        ember.x *= w / state.w;
        ember.y *= h / state.h;
      }
    }
    if (cx !== state.cx || cy !== state.cy) {
      for (const spark of state.sparks) {
        spark.x += cx - state.cx;
        spark.y += cy - state.cy;
      }
    }
    const baseSize = Math.min(350, Math.min(w, h) * 0.6);
    const artScale = layout.artPixels ? Math.min(layout.artPixels, w, h) / baseSize : 1;
    Object.assign(state,{w,h,dpr,cx,cy,artScale});
  }
  function drawStage(image, w, h) {
    // Match CSS object-fit: cover, with just enough edge bleed for the original shake.
    const pad = Math.ceil(Math.max(Math.abs(state.shakeX), Math.abs(state.shakeY)));
    ctx.save();
    ctx.translate(-pad, -pad);
    drawCover(ctx, image, w + pad * 2, h + pad * 2);
    ctx.restore();
  }

__GEMINI_PARTICLES__

__GEMINI_UPDATE__

__GEMINI_PAINT__

  syncLayout();
  initEmbers();
  return {paintAt(time) {
    syncLayout();
    while (state.t + 0.000001 < time) {
      update(Math.min(0.05, time - state.t));
      if (!state.playing) break;
    }
    render();
  }};
}
export function draw(ctx, progress, subject) {
  if (Object.keys(VFX_ASSETS).some(id => !vfxImgs[id]) || visibleRoots(subject).some(id => !rootImgs[id])) {
    throw Error("Gemini root VFX assets are not ready");
  }
  let roll = rolls.get(ctx.canvas);
  if (!roll) {
    roll = makeRoll(ctx, subject);
    rolls.set(ctx.canvas, roll);
  }
  roll.paintAt(ease.clamp01(progress) * TL.TOTAL);
}
globalThis.RootInkVfx = Object.freeze({draw, warm, revealNow});
`.replace("__GEMINI_PARTICLES__", particles).replace("__GEMINI_UPDATE__", advance).replace("__GEMINI_PAINT__", paint);
export const renderer = [header, assets, moves, audioFX, cover, wrapper].join("\n\n");
const output = new URL("../public/root-ink-vfx.js", import.meta.url);
if (process.argv.includes("--stdout")) {
  process.stdout.write(renderer);
} else if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8").replace(/\r\n/g, "\n") !== renderer) throw Error("Generated root reroll painter is out of date");
} else {
  writeFileSync(output, renderer);
}
