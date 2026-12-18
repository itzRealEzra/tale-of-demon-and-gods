// Three authored cel layers share one origin so the pearl, ink and radiance
// read as one ritual instead of three loosely stacked GIFs.
const CELL = 512;
const SHEET_SIZE = CELL * 4;
const ROOTS = ["cloud", "flame", "frost", "mountain", "heaven", "star"];
const PALETTES = [
  { glow: "#b9d9c8", core: "#edf4dc", ink: "#526c68" },
  { glow: "#edb389", core: "#fff0c8", ink: "#76534b" },
  { glow: "#bfdce8", core: "#f1f5f5", ink: "#506877" },
  { glow: "#d4bf91", core: "#fff0cb", ink: "#6f624d" },
  { glow: "#b9d5a7", core: "#f6f4dc", ink: "#536b58" },
  { glow: "#cab7e9", core: "#f1e8ff", ink: "#625874" },
];
const ASSETS = Object.freeze({
  pearl: "./assets/root-vfx/qi-orb-sheet.webp?v=roots-rebuild-2",
  ink: "./assets/root-vfx/ink-wash-sheet.webp?v=roots-rebuild-2",
  radiance: "./assets/root-vfx/radiance-sheet.webp?v=roots-rebuild-2",
});
const cache = new Map();
const clamp = value => Math.max(0, Math.min(1, value));
const ease = (start, end, value) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function rootIndex(subject) {
  const key = String(subject?.id || subject?.grade || subject || "cloud").toLowerCase();
  const index = ROOTS.indexOf(key);
  if (index >= 0) return index;
  return ({ common: 0, uncommon: 1, rare: 2, epic: 3, heavenly: 4, mythic: 5 })[key] ?? 0;
}

function load(name) {
  let record = cache.get(name);
  if (record) return record.promise;
  record = { image: null, promise: null };
  record.promise = new Promise(resolve => {
    if (typeof Image !== "function") { resolve(null); return; }
    const image = new Image();
    image.decoding = "async";
    image.onload = () => { record.image = image; resolve(image); };
    image.onerror = () => resolve(null);
    image.src = new URL(ASSETS[name], import.meta.url).href;
    if (image.complete && image.naturalWidth) { record.image = image; resolve(image); }
  });
  cache.set(name, record);
  return record.promise;
}

function paintCel(g, name, progress, x, y, size, alpha, composite = "source-over", rotation = 0) {
  const record = cache.get(name);
  const image = record?.image;
  if (!image?.complete || image.naturalWidth !== SHEET_SIZE || alpha <= 0.002) return false;

  const frame = clamp(progress) * 15;
  const first = Math.floor(frame);
  const second = Math.min(15, first + 1);
  const blend = frame - first;
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.globalCompositeOperation = composite;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  const drawFrame = (index, weight) => {
    if (weight <= 0.002) return;
    g.globalAlpha = alpha * weight;
    g.drawImage(image, (index % 4) * CELL, Math.floor(index / 4) * CELL, CELL, CELL,
      -size / 2, -size / 2, size, size);
  };
  drawFrame(first, 1 - blend);
  if (second !== first) drawFrame(second, blend);
  g.restore();
  return true;
}

function radial(g, x, y, radius, stops, alpha = 1) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = gradient;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  g.restore();
}

function drawPearlFallback(g, x, y, s, progress, palette, alpha) {
  const radius = s * mix(0.045, 0.15, ease(0, 1, progress));
  radial(g, x, y, radius * 2.8, [[0, palette.core + "dc"], [0.22, palette.glow + "a8"], [1, palette.glow + "00"]], alpha);
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = palette.core;
  g.lineWidth = Math.max(1.2, s * 0.006);
  for (let loop = 0; loop < 4; loop += 1) {
    g.beginPath();
    g.ellipse(x, y, radius * (1.25 + loop * 0.18), radius * (0.42 + loop * 0.16),
      progress * 2.1 + loop * 0.8, Math.PI * 0.1, Math.PI * 1.75);
    g.stroke();
  }
  g.restore();
}

function drawInkFallback(g, x, y, s, progress, palette, alpha) {
  const radius = s * mix(0.08, 0.43, progress);
  g.save();
  g.globalAlpha *= alpha;
  g.lineCap = "round";
  for (let strand = 0; strand < 9; strand += 1) {
    const start = strand * Math.PI * 2 / 9 + progress * 1.3;
    const sweep = 0.8 + (strand % 3) * 0.22;
    g.beginPath();
    g.moveTo(x + Math.cos(start) * radius * 0.16, y + Math.sin(start) * radius * 0.16);
    g.bezierCurveTo(
      x + Math.cos(start + sweep * 0.25) * radius * 0.42,
      y + Math.sin(start + sweep * 0.25) * radius * 0.34,
      x + Math.cos(start + sweep * 0.75) * radius * 0.83,
      y + Math.sin(start + sweep * 0.75) * radius * 0.76,
      x + Math.cos(start + sweep) * radius,
      y + Math.sin(start + sweep) * radius * 0.9,
    );
    g.strokeStyle = palette.ink + (strand % 3 === 0 ? "a0" : "64");
    g.lineWidth = Math.max(1.5, s * (strand % 3 === 0 ? 0.018 : 0.009));
    g.stroke();
  }
  g.restore();
}

function drawFilaments(g, x, y, s, t, palette, alpha) {
  if (alpha <= 0.005) return;
  g.save();
  g.translate(x, y);
  g.rotate((t - 0.4) * -0.48);
  g.globalAlpha *= alpha;
  for (let strand = 0; strand < 7; strand += 1) {
    const angle = strand * Math.PI * 2 / 7;
    const inner = s * (0.19 + (strand % 2) * 0.035);
    const outer = s * (0.43 + (strand % 3) * 0.025);
    const startX = Math.cos(angle) * inner;
    const startY = Math.sin(angle) * inner;
    g.beginPath();
    g.moveTo(startX, startY);
    g.quadraticCurveTo(Math.cos(angle + 0.32) * outer, Math.sin(angle + 0.32) * outer,
      Math.cos(angle + 0.74) * outer, Math.sin(angle + 0.74) * outer);
    g.strokeStyle = palette.ink + (strand % 2 ? "55" : "88");
    g.lineWidth = Math.max(0.8, s * (strand % 3 === 0 ? 0.004 : 0.0024));
    g.stroke();
  }
  g.restore();
}

function drawOrbit(g, x, y, s, t, palette, alpha) {
  if (alpha <= 0.005) return;
  g.save();
  g.translate(x, y);
  g.rotate((t - 0.5) * 1.35);
  g.globalAlpha *= alpha;
  const ringSizes = [0.23, 0.31, 0.405];
  for (let ring = 0; ring < ringSizes.length; ring += 1) {
    const radius = s * ringSizes[ring];
    g.beginPath();
    g.ellipse(0, 0, radius, radius * (0.86 + ring * 0.045), ring * 0.22 - 0.24,
      -0.64 + ring * 0.24, Math.PI * 1.53 + ring * 0.35);
    g.strokeStyle = ring === 1 ? palette.core + "91" : palette.glow + "70";
    g.lineWidth = Math.max(1, s * (ring === 1 ? 0.006 : 0.003));
    g.stroke();
  }
  g.restore();
}

function drawMotes(g, x, y, s, t, palette, alpha) {
  const reveal = ease(0.08, 0.35, t) * (1 - ease(0.79, 0.96, t));
  if (reveal <= 0.003) return;
  g.save();
  g.globalAlpha *= alpha * reveal;
  for (let i = 0; i < 18; i += 1) {
    const seed = i * 2.399963229728653;
    const orbit = s * (0.11 + (i % 6) * 0.065);
    const angle = seed + t * (1.3 + (i % 4) * 0.22) * (i % 2 ? 1 : -1);
    const drift = Math.sin(t * 7 + i * 1.7) * s * 0.012;
    const px = x + Math.cos(angle) * (orbit + drift);
    const py = y + Math.sin(angle * 0.93) * (orbit * 0.86 + drift);
    const size = s * (0.003 + (i % 4) * 0.0015);
    const glow = g.createRadialGradient(px, py, 0, px, py, size * 5.4);
    glow.addColorStop(0, palette.core + "ec");
    glow.addColorStop(0.24, palette.glow + "b0");
    glow.addColorStop(1, palette.glow + "00");
    g.fillStyle = glow;
    g.fillRect(px - size * 5.4, py - size * 5.4, size * 10.8, size * 10.8);
  }
  g.restore();
}

function draw(g, t, subject) {
  if (!g?.canvas || !Number.isFinite(t)) return;
  const { width, height } = g.canvas;
  const size = Math.min(width, height);
  if (size <= 0 || t <= 0 || t >= 1) return;
  const palette = PALETTES[rootIndex(subject)];
  const x = width / 2;
  const y = height / 2;
  const enter = ease(0.015, 0.105, t);
  const settle = 1 - ease(0.88, 1, t);

  radial(g, x, y, size * 0.47, [[0, palette.glow + "35"], [0.28, palette.glow + "18"], [1, palette.glow + "00"]], enter * settle);

  const pearlProgress = ease(0.025, 0.47, t);
  const pearlAlpha = enter * (1 - ease(0.39, 0.62, t));
  const pearlSize = size * mix(0.70, 0.94, ease(0.05, 0.40, t));
  const pearlReady = paintCel(g, "pearl", pearlProgress, x, y, pearlSize, pearlAlpha, "lighter");
  if (!pearlReady) drawPearlFallback(g, x, y, size, pearlProgress, palette, pearlAlpha);

  const inkProgress = ease(0.22, 0.84, t);
  const inkAlpha = ease(0.21, 0.36, t) * (1 - ease(0.79, 0.96, t));
  const inkSize = size * mix(0.72, 1.11, ease(0.27, 0.72, t));
  const inkReady = paintCel(g, "ink", inkProgress, x, y, inkSize, inkAlpha * 0.88, "source-over", (t - 0.2) * -0.18);
  if (!inkReady) drawInkFallback(g, x, y, size, inkProgress, palette, inkAlpha * 0.78);
  drawFilaments(g, x, y, size, t, palette, inkAlpha * 0.42);

  const radianceProgress = ease(0.44, 0.97, t);
  const radianceAlpha = ease(0.45, 0.63, t) * (1 - ease(0.87, 0.99, t));
  const radianceSize = size * mix(0.81, 1.18, ease(0.52, 0.84, t));
  const radianceReady = paintCel(g, "radiance", radianceProgress, x, y, radianceSize, radianceAlpha * 0.74, "lighter", (t - 0.5) * 0.09);
  if (!radianceReady) {
    radial(g, x, y, size * 0.46, [[0, palette.core + "a0"], [0.12, palette.glow + "68"], [0.68, palette.glow + "12"], [1, palette.glow + "00"]], radianceAlpha * 0.68);
  }
  drawOrbit(g, x, y, size, t, palette, ease(0.45, 0.64, t) * (1 - ease(0.82, 0.98, t)));
  drawMotes(g, x, y, size, t, palette, settle);

  const centerAlpha = ease(0.53, 0.72, t) * (1 - ease(0.84, 0.96, t));
  const coreRadius = size * (0.027 + 0.009 * Math.sin(t * Math.PI * 8));
  radial(g, x, y, coreRadius * 5.3, [[0, palette.core + "e8"], [0.17, palette.glow + "ae"], [1, palette.glow + "00"]], centerAlpha);
}

function warm() {
  return Promise.all(Object.keys(ASSETS).map(load)).then(() => undefined);
}

globalThis.RootInkVfx = Object.freeze({ draw, warm });
