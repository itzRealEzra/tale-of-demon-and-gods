// Root rerolls are painted directly into the transparent Canvas surface.
// The animation owns no image, sprite-sheet, or texture dependencies.
const ROOTS = ["cloud", "flame", "frost", "mountain", "heaven", "star"];
const PALETTES = [
  { core:"#f5fff9", light:"#c3e5dc", qi:"#81bcb0", ink:"#527775", shade:"#294b52", accent:"#a9cbd0" },
  { core:"#fff8ed", light:"#edc5a1", qi:"#c9826b", ink:"#815a55", shade:"#4c3d47", accent:"#f0d1a5" },
  { core:"#f7ffff", light:"#c5dfea", qi:"#81adbf", ink:"#547588", shade:"#334c60", accent:"#d9eced" },
  { core:"#fffdf2", light:"#ded0a6", qi:"#a89868", ink:"#6f6953", shade:"#474943", accent:"#ecdfb5" },
  { core:"#fbfff3", light:"#d0e0b8", qi:"#91b77e", ink:"#5e795f", shade:"#394d46", accent:"#e8edcd" },
  { core:"#fff9ff", light:"#d7c8ee", qi:"#a997d0", ink:"#74658b", shade:"#49435e", accent:"#e8ddfa" },
];

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (start, end, value) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const pulse = (start, peak, end, value) => ease(start, peak, value) * (1 - ease(peak, end, value));

function rootIndex(subject) {
  const key = String(subject?.id || subject?.grade || subject || "cloud").toLowerCase();
  const index = ROOTS.indexOf(key);
  if (index >= 0) return index;
  return ({ common:0, uncommon:1, rare:2, epic:3, heavenly:4, mythic:5 })[key] ?? 0;
}

function rgba(hex, alpha) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${value >> 16},${(value >> 8) & 255},${value & 255},${clamp(alpha)})`;
}

function hash(value) {
  let result = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function unitNoise(seed, index) {
  let value = seed ^ Math.imul(index + 1, 0x9e3779b1);
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d);
  value ^= value >>> 15;
  value = Math.imul(value, 0x846ca68b);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function glow(g, x, y, radius, palette, alpha) {
  if (radius <= 0 || alpha <= 0.002) return;
  const gradient = g.createRadialGradient(x, y, radius * 0.02, x, y, radius);
  gradient.addColorStop(0, rgba(palette.core, alpha * 0.92));
  gradient.addColorStop(0.18, rgba(palette.light, alpha * 0.62));
  gradient.addColorStop(0.53, rgba(palette.qi, alpha * 0.25));
  gradient.addColorStop(1, rgba(palette.qi, 0));
  g.save();
  g.globalCompositeOperation = "screen";
  g.fillStyle = gradient;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  g.restore();
}

function ellipseStroke(g, x, y, rx, ry, rotation, start, end, color, width, alpha, dash = []) {
  if (alpha <= 0.002) return;
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, start, end);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.globalAlpha *= alpha;
  if (dash.length) g.setLineDash(dash);
  g.stroke();
  g.restore();
}

function cubicPoint(points, t) {
  const v = 1 - t;
  const a = v * v * v;
  const b = 3 * v * v * t;
  const c = 3 * v * t * t;
  const d = t * t * t;
  return [
    points[0][0] * a + points[1][0] * b + points[2][0] * c + points[3][0] * d,
    points[0][1] * a + points[1][1] * b + points[2][1] * c + points[3][1] * d,
  ];
}

function taperedRibbon(g, controls, width, color, alpha, seed = 0, highlight = null) {
  if (alpha <= 0.002 || width <= 0.5) return;
  const points = [];
  const steps = 28;
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const point = cubicPoint(controls, t);
    const before = cubicPoint(controls, Math.max(0, t - 0.006));
    const after = cubicPoint(controls, Math.min(1, t + 0.006));
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    const envelope = Math.pow(Math.sin(Math.PI * t), 0.72) * (0.82 + 0.18 * Math.sin(t * 5.1 + seed));
    const half = width * envelope * 0.5;
    const nx = -dy / length;
    const ny = dx / length;
    points.push([[point[0] + nx * half, point[1] + ny * half], [point[0] - nx * half, point[1] - ny * half]]);
  }

  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(points[0][0][0], points[0][0][1]);
  for (let i = 1; i <= steps; i += 1) g.lineTo(points[i][0][0], points[i][0][1]);
  for (let i = steps; i >= 0; i -= 1) g.lineTo(points[i][1][0], points[i][1][1]);
  g.closePath();
  g.fillStyle = color;
  g.fill();

  if (highlight) {
    g.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const x = (points[i][0][0] + points[i][1][0]) * 0.5;
      const y = (points[i][0][1] + points[i][1][1]) * 0.5;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = highlight;
    g.globalAlpha *= 0.34;
    g.lineWidth = Math.max(0.8, width * 0.075);
    g.lineCap = "round";
    g.stroke();
  }
  g.restore();
}

function drawTonalDots(g, x, y, unit, phase, palette, alpha, seed) {
  if (alpha <= 0.005) return;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = palette.light;
  g.beginPath();
  let index = 0;
  for (let band = 0; band < 3; band += 1) {
    const radius = unit * (0.66 + band * 0.083);
    const count = 28 + band * 8;
    for (let dot = 0; dot < count; dot += 1) {
      const noise = unitNoise(seed + band * 97, dot);
      if (noise < 0.32) continue;
      const angle = (dot / count) * Math.PI * 2 + seed * 0.000002 + band * 0.17 + phase * 0.12;
      const variedRadius = radius + (noise - 0.5) * unit * 0.028;
      const px = x + Math.cos(angle) * variedRadius;
      const py = y + Math.sin(angle) * variedRadius * 0.94;
      const dotSize = unit * (0.003 + noise * 0.0032);
      g.moveTo(px + dotSize, py);
      g.arc(px, py, dotSize, 0, Math.PI * 2);
      index += 1;
    }
  }
  if (index) g.fill();
  g.restore();
}

function drawHatching(g, x, y, unit, phase, palette, alpha, seed) {
  if (alpha <= 0.005) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = palette.light;
  g.lineWidth = Math.max(0.8, unit * 0.003);
  g.lineCap = "round";
  g.beginPath();
  for (let group = 0; group < 8; group += 1) {
    const base = (group / 8) * Math.PI * 2 + seed * 0.000003 + phase * 0.14;
    const middle = unit * (0.74 + 0.025 * Math.sin(phase * 4 + group));
    for (let line = 0; line < 3; line += 1) {
      const angle = base + (line - 1) * 0.025;
      const radius = middle + line * unit * 0.016;
      const length = unit * (0.018 + line * 0.004);
      g.moveTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      g.lineTo(x + Math.cos(angle + 0.13) * (radius + length), y + Math.sin(angle + 0.13) * (radius + length));
    }
  }
  g.stroke();
  g.restore();
}

function drawSpeedLines(g, x, y, unit, phase, palette, charge, burst, seed) {
  const count = 26;
  for (let i = 0; i < count; i += 1) {
    const noise = unitNoise(seed, i);
    const angle = i / count * Math.PI * 2 + seed * 0.000004;
    const base = mix(0.28, 0.52, noise) * unit;
    const reach = unit * (0.2 + 0.2 * noise) * (charge * 0.65 + burst * 0.9);
    const inner = base - reach * 0.58;
    const outer = base + reach * 0.44;
    const bend = (noise - 0.5) * unit * 0.055;
    const px = -Math.sin(angle) * bend;
    const py = Math.cos(angle) * bend;
    const controls = [
      [x + Math.cos(angle) * inner, y + Math.sin(angle) * inner],
      [x + Math.cos(angle + 0.035) * (inner + reach * 0.35) + px, y + Math.sin(angle + 0.035) * (inner + reach * 0.35) + py],
      [x + Math.cos(angle - 0.02) * (outer - reach * 0.25) + px * 0.4, y + Math.sin(angle - 0.02) * (outer - reach * 0.25) + py * 0.4],
      [x + Math.cos(angle) * outer, y + Math.sin(angle) * outer],
    ];
    const alpha = (0.18 + 0.2 * noise) * Math.max(charge, burst);
    taperedRibbon(g, controls, unit * (0.005 + noise * 0.008), noise > 0.72 ? palette.accent : palette.light, alpha, i, noise > 0.72 ? palette.core : null);
  }
}

function drawInkCurrents(g, x, y, unit, phase, palette, charge, release, wash, seed) {
  if (wash <= 0.002) return;
  const size = unit * (0.34 + 0.52 * charge + 0.22 * release);
  const turn = phase * Math.PI * 3.25 + seed * 0.000002;
  for (let strand = 0; strand < 7; strand += 1) {
    const noise = unitNoise(seed + 11, strand);
    const startAngle = turn + strand * Math.PI * 2 / 7 + (noise - 0.5) * 0.34;
    const direction = strand % 2 ? -1 : 1;
    const startRadius = size * (0.17 + (strand % 3) * 0.035);
    const endRadius = size * (0.63 + (strand % 4) * 0.085);
    const sweep = direction * (1.3 + noise * 0.96);
    const p0 = [x + Math.cos(startAngle) * startRadius, y + Math.sin(startAngle) * startRadius * 0.86];
    const p1 = [x + Math.cos(startAngle + sweep * 0.35) * endRadius * 1.02, y + Math.sin(startAngle + sweep * 0.35) * endRadius * 0.80];
    const p2 = [x + Math.cos(startAngle + sweep * 0.76) * endRadius * 1.12, y + Math.sin(startAngle + sweep * 0.76) * endRadius * 0.92];
    const p3 = [x + Math.cos(startAngle + sweep) * endRadius, y + Math.sin(startAngle + sweep) * endRadius * 0.72];
    const controls = [p0, p1, p2, p3];
    const width = unit * (0.075 + (strand % 3) * 0.024) * (0.72 + release * 0.38);
    const bodyAlpha = wash * (0.56 + charge * 0.22 + release * 0.12);
    taperedRibbon(g, controls, width * 1.7, palette.ink, bodyAlpha * 0.54, strand * 0.41);
    taperedRibbon(g, controls, width * 0.82, strand % 3 === 0 ? palette.light : palette.qi, bodyAlpha * 0.86, strand * 0.71, palette.core);
    taperedRibbon(g, controls, width * 0.12, palette.core, bodyAlpha * 0.52, strand * 1.13);

    if (strand % 2 === 0) {
      const glintControls = controls.map(([px, py]) => [x + (px - x) * 0.83, y + (py - y) * 0.83]);
      taperedRibbon(g, glintControls, width * 0.18, palette.light, 0.38 + release * 0.24, strand * 1.17, palette.core);
    }
  }
}

function drawRings(g, x, y, unit, phase, palette, charge, release, tail) {
  const radius = unit * (0.24 + charge * 0.22 + release * 0.2);
  const rotation = -phase * 2.8;
  ellipseStroke(g, x, y, radius, radius * 0.67, rotation, -0.35, Math.PI * 1.53, palette.ink, unit * 0.004, tail * (0.2 + charge * 0.23), [unit * 0.024, unit * 0.012]);
  ellipseStroke(g, x, y, radius * 1.1, radius * 0.83, -rotation * 0.65, Math.PI * 0.12, Math.PI * 1.76, palette.light, unit * 0.006, tail * (0.18 + release * 0.25));
  ellipseStroke(g, x, y, radius * 1.17, radius * 0.52, rotation * 0.72, Math.PI * 1.08, Math.PI * 2.68, palette.accent, unit * 0.003, tail * 0.26, [unit * 0.01, unit * 0.04]);
}

function drawTonalFrame(g, x, y, unit, phase, palette, charge, release, tail, seed) {
  drawTonalDots(g, x, y, unit, phase, palette, tail * (0.16 + charge * 0.16), seed);
  drawHatching(g, x, y, unit, phase, palette, tail * (0.13 + release * 0.19), seed);
}

function drawBurstRay(g, x, y, angle, inner, outer, width, color, alpha, bend) {
  if (alpha <= 0.003) return;
  const mid = (inner + outer) * 0.5;
  const offsetX = -Math.sin(angle) * bend;
  const offsetY = Math.cos(angle) * bend;
  const normalX = -Math.sin(angle) * width * 0.5;
  const normalY = Math.cos(angle) * width * 0.5;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
  g.lineTo(x + Math.cos(angle) * mid + offsetX * 0.3 + normalX, y + Math.sin(angle) * mid + offsetY * 0.3 + normalY);
  g.lineTo(x + Math.cos(angle) * outer + offsetX, y + Math.sin(angle) * outer + offsetY);
  g.lineTo(x + Math.cos(angle) * mid - offsetX * 0.3 - normalX, y + Math.sin(angle) * mid - offsetY * 0.3 - normalY);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

function drawAnimeBurst(g, x, y, unit, phase, palette, strength, seed) {
  if (strength <= 0.005) return;
  for (let ray = 0; ray < 22; ray += 1) {
    const noise = unitNoise(seed + 23, ray);
    const angle = ray / 22 * Math.PI * 2 + seed * 0.000002;
    const inner = unit * (0.10 + noise * 0.055);
    const outer = unit * (0.42 + noise * 0.34) * (0.72 + strength * 0.28);
    const width = unit * (0.014 + noise * 0.03);
    const color = ray % 5 === 0 ? palette.core : ray % 3 === 0 ? palette.light : palette.accent;
    drawBurstRay(g, x, y, angle, inner, outer, width, color, strength * (0.16 + noise * 0.24), (noise - 0.5) * unit * 0.045);
  }
  const ring = unit * (0.16 + strength * 0.48);
  ellipseStroke(g, x, y, ring, ring * 0.96, 0, 0, Math.PI * 2, palette.core, unit * 0.009, strength * 0.5);
  ellipseStroke(g, x, y, ring * 1.15, ring * 0.84, phase * 1.2, 0.2, Math.PI * 1.94, palette.light, unit * 0.005, strength * 0.34);
}

function drawOrb(g, x, y, unit, phase, palette, alpha, seed) {
  if (alpha <= 0.002) return;
  const breathe = 0.84 + 0.16 * Math.sin(phase * Math.PI * 11 + seed * 0.00001);
  const radius = unit * (0.028 + 0.055 * ease(0.04, 0.34, phase)) * breathe;
  glow(g, x, y, radius * 5.4, palette, alpha * 0.7);

  const surface = g.createRadialGradient(x - radius * 0.32, y - radius * 0.36, radius * 0.025, x, y, radius);
  surface.addColorStop(0, palette.core);
  surface.addColorStop(0.26, palette.core);
  surface.addColorStop(0.58, palette.light);
  surface.addColorStop(0.84, palette.qi);
  surface.addColorStop(1, rgba(palette.ink, 0.24));
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = surface;
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = rgba(palette.core, 0.76);
  g.lineWidth = Math.max(1, unit * 0.004);
  g.beginPath();
  g.ellipse(x, y, radius * 1.28, radius * 0.39, -phase * 5.2, 0.2, Math.PI * 1.63);
  g.stroke();
  g.strokeStyle = rgba(palette.accent, 0.54);
  g.lineWidth = Math.max(0.8, unit * 0.0024);
  g.beginPath();
  g.ellipse(x, y, radius * 1.47, radius * 0.55, phase * 4.3, Math.PI * 1.12, Math.PI * 2.36);
  g.stroke();
  g.fillStyle = rgba("#ffffff", 0.92);
  g.beginPath();
  g.ellipse(x - radius * 0.29, y - radius * 0.35, radius * 0.13, radius * 0.075, -0.52, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawFragments(g, x, y, unit, phase, palette, alpha, seed) {
  if (alpha <= 0.004) return;
  g.save();
  g.globalAlpha *= alpha;
  for (let i = 0; i < 16; i += 1) {
    const noise = unitNoise(seed + 31, i);
    const angle = i * 2.399963 + seed * 0.000003 + phase * (i % 2 ? 1.1 : -0.85);
    const travel = unit * (0.32 + ease(0.24, 0.74, phase) * (0.28 + noise * 0.2));
    const px = x + Math.cos(angle) * travel;
    const py = y + Math.sin(angle) * travel * 0.88;
    const r = unit * (0.006 + noise * 0.008);
    const tail = unit * (0.018 + noise * 0.018);
    g.strokeStyle = i % 4 === 0 ? palette.core : palette.accent;
    g.lineWidth = Math.max(0.9, r * 0.44);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(px - Math.cos(angle) * tail, py - Math.sin(angle) * tail);
    g.lineTo(px, py);
    g.stroke();
    g.fillStyle = i % 3 === 0 ? palette.core : palette.light;
    g.beginPath();
    g.moveTo(px, py - r);
    g.lineTo(px + r * 0.55, py);
    g.lineTo(px, py + r);
    g.lineTo(px - r * 0.55, py);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function draw(g, phase, subject) {
  if (!g?.canvas || !Number.isFinite(phase) || phase <= 0 || phase >= 1) return;
  const width = g.canvas.width;
  const height = g.canvas.height;
  const unit = Math.min(width, height) * 0.5;
  if (unit <= 0) return;

  const index = rootIndex(subject);
  const palette = PALETTES[index];
  const seed = hash(ROOTS[index]);
  const x = width * 0.5;
  const y = height * 0.5;
  const inEase = ease(0.015, 0.13, phase);
  const charge = ease(0.11, 0.49, phase);
  const impact = pulse(0.55, 0.67, 0.81, phase);
  const release = ease(0.55, 0.86, phase);
  const inkWash = ease(0.18, 0.39, phase) * (1 - ease(0.78, 0.94, phase));
  const tail = 1 - ease(0.81, 0.985, phase);
  const orbFade = 1 - ease(0.69, 0.86, phase);
  const energy = Math.max(charge * 0.8, impact);

  g.save();
  g.beginPath();
  g.arc(x, y, unit * 0.965, 0, Math.PI * 2);
  g.clip();

  glow(g, x, y, unit * (0.42 + release * 0.25), palette, inEase * tail * (0.24 + energy * 0.22));
  drawTonalFrame(g, x, y, unit, phase, palette, charge, release, tail, seed);
  drawRings(g, x, y, unit, phase, palette, charge, release, tail);
  drawSpeedLines(g, x, y, unit, phase, palette, charge, impact, seed);
  drawInkCurrents(g, x, y, unit, phase, palette, charge, release, inkWash, seed);
  drawAnimeBurst(g, x, y, unit, phase, palette, impact, seed);
  drawFragments(g, x, y, unit, phase, palette, tail * (0.22 + release * 0.5), seed);
  drawOrb(g, x, y, unit, phase, palette, inEase * orbFade, seed);
  g.restore();
}

function warm() {
  return Promise.resolve();
}

globalThis.RootInkVfx = Object.freeze({ draw, warm });
