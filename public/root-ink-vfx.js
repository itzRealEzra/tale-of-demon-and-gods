// Asset-backed root ritual layers. The page owns layout and root visibility;
// this painter only animates the two black-keyed overlays on a transparent canvas.
const VFX = Object.freeze({
  cloud: "./assets/root-reroll/vfx/cloud_vortex.jpg",
  burst: "./assets/root-reroll/vfx/ink_burst.jpg",
});
const TOTAL_SECONDS = 2.85;
const CHARGE_END = 1.05;
const PINCH_END = 1.56;
const BURST_END = 2.45;
const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => a + (b - a) * t;
const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
const inCubic = t => Math.pow(clamp(t), 3);
const outExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t));

let loadedAssets = null;
let loadingAssets = null;

function loadImage(path) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Root VFX asset failed to load: ${path}`));
    image.src = new URL(path, import.meta.url).href;
    if (image.complete) {
      if (image.naturalWidth) resolve(image);
      else reject(new Error(`Root VFX asset failed to load: ${path}`));
    }
  });
}

export function warm() {
  if (!loadingAssets) {
    loadingAssets = Promise.all(Object.entries(VFX).map(async ([name, path]) => [name, await loadImage(path)]))
      .then(entries => {
        loadedAssets = Object.fromEntries(entries);
        return loadedAssets;
      });
  }
  return loadingAssets;
}

function drawSprite(g, image, x, y, size, rotation, alpha) {
  if (!image?.complete || !image.naturalWidth || alpha <= 0.002) return;
  g.save();
  g.globalCompositeOperation = "screen";
  g.globalAlpha = clamp(alpha);
  g.translate(x, y);
  g.rotate(rotation);
  g.drawImage(image, -size / 2, -size / 2, size, size);
  g.restore();
}

function drawGlow(g, x, y, radius, alpha) {
  if (radius <= 0 || alpha <= 0.002) return;
  const glow = g.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(255,246,211,${alpha})`);
  glow.addColorStop(0.16, `rgba(248,207,132,${alpha * 0.7})`);
  glow.addColorStop(0.48, `rgba(199,137,78,${alpha * 0.24})`);
  glow.addColorStop(1, "rgba(199,137,78,0)");
  g.save();
  g.globalCompositeOperation = "screen";
  g.fillStyle = glow;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  g.restore();
}

function drawQiMotes(g, x, y, unit, elapsed, alpha) {
  if (alpha <= 0.005) return;
  g.save();
  g.globalCompositeOperation = "screen";
  for (let index = 0; index < 24; index += 1) {
    const seed = index * 2.399963229728653;
    const orbit = unit * (0.11 + (index % 7) * 0.032);
    const angle = seed + elapsed * (index % 2 ? 0.56 : -0.43);
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.3 + seed * 1.7);
    const size = unit * (0.002 + pulse * 0.0035);
    g.globalAlpha = alpha * (0.2 + pulse * 0.55);
    g.fillStyle = index % 4 === 0 ? "#fff9df" : "#ebc786";
    g.beginPath();
    g.arc(x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit * 0.86, size, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function phaseWeights(elapsed) {
  if (elapsed < CHARGE_END) {
    const p = elapsed / CHARGE_END;
    return {
      cloudAlpha: lerp(0.12, 0.88, outCubic(p)),
      cloudScale: lerp(1.12, 0.84, outCubic(p)),
      cloudSpin: lerp(0.25, 1.35, p),
      glowAlpha: lerp(0.28, 0.58, outCubic(p)),
      burstAlpha: 0,
      burstScale: 0.12,
      burstSpin: 0,
      moteAlpha: 0.42,
    };
  }
  if (elapsed < PINCH_END) {
    const p = (elapsed - CHARGE_END) / (PINCH_END - CHARGE_END);
    return {
      cloudAlpha: lerp(0.9, 1, p),
      cloudScale: lerp(0.84, 0.44, inCubic(p)),
      cloudSpin: lerp(1.35, 3.8, p),
      glowAlpha: lerp(0.58, 0.92, outCubic(p)),
      burstAlpha: 0,
      burstScale: 0.12,
      burstSpin: 0,
      moteAlpha: 0.7,
    };
  }
  if (elapsed < BURST_END) {
    const p = (elapsed - PINCH_END) / (BURST_END - PINCH_END);
    return {
      cloudAlpha: lerp(0.96, 0.22, outCubic(p)),
      cloudScale: lerp(0.48, 0.92, outExpo(p)),
      cloudSpin: lerp(3.8, 1.5, p),
      glowAlpha: lerp(1, 0.18, outCubic(p)),
      burstAlpha: Math.pow(1 - p, 1.18),
      burstScale: lerp(0.16, 0.98, outExpo(p)),
      burstSpin: p * 0.48,
      moteAlpha: 0.88 * (1 - p * 0.7),
    };
  }
  const p = (elapsed - BURST_END) / (TOTAL_SECONDS - BURST_END);
  return {
    cloudAlpha: lerp(0.22, 0.04, p),
    cloudScale: lerp(0.92, 0.98, p),
    cloudSpin: lerp(1.5, 0.3, p),
    glowAlpha: lerp(0.18, 0.04, p),
    burstAlpha: 0,
    burstScale: 0.98,
    burstSpin: 0.48,
    moteAlpha: 0.18 * (1 - p),
  };
}

export function draw(ctx, progress) {
  if (!loadedAssets) throw new Error("Root VFX assets are not ready");
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const unit = Math.min(width, height);
  const x = width / 2;
  const y = height / 2;
  const elapsed = clamp(progress) * TOTAL_SECONDS;
  const weights = phaseWeights(elapsed);
  const time = elapsed;

  // A restrained pearl appears first; the cloud-scroll contracts around it,
  // then the feathered ink burst opens without exposing its JPEG corners.
  drawGlow(ctx, x, y, unit * (0.09 + weights.glowAlpha * 0.2), weights.glowAlpha);
  drawSprite(ctx, loadedAssets.cloud, x, y, unit * 0.9 * weights.cloudScale,
    time * weights.cloudSpin * 0.76, weights.cloudAlpha);
  if (elapsed >= CHARGE_END * 0.48) {
    drawSprite(ctx, loadedAssets.cloud, x, y, unit * 0.62 * weights.cloudScale,
      -time * weights.cloudSpin * 0.97 + 0.9, weights.cloudAlpha * 0.58);
  }
  if (weights.burstAlpha > 0.002) {
    drawSprite(ctx, loadedAssets.burst, x, y, unit * 0.94 * weights.burstScale,
      weights.burstSpin, weights.burstAlpha);
    drawSprite(ctx, loadedAssets.burst, x, y, unit * 0.72 * weights.burstScale,
      -weights.burstSpin * 1.45 + 1.15, weights.burstAlpha * 0.58);
  }
  drawQiMotes(ctx, x, y, unit, time, weights.moteAlpha);
}

globalThis.RootInkVfx = Object.freeze({ draw, warm });
