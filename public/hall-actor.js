// Painted 2.5D presentation: one Canvas2D composite of the current illustration.
// Continuous, overlapping motion weights separate chest, sleeves, and loose hair.
// No cutout, geometry, texture upload, nor game state depending on this renderer.
const FRAME_MS = 1000 / 24;
const MAX_DPR = 1.55;
const MAX_PIXELS = 155000;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const pinAt = (value, fallback) => Number.isFinite(value) ? clamp(value, .02, .98) : fallback;
const ramp = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Coordinates are top-origin in the fitted painting, not in the host box.
// Sparse weights taper to zero before the face, Dantian, and support line.
export function actorMotionWeights(u, v, waistX = .5, waistY = .70, seated = true) {
  const x = u - waistX, y = v - waistY, side = Math.abs(x);
  const anchor = ramp(.086, .182, Math.hypot(x, y * 1.16));
  const hem = seated ? 1 - ramp(.82, .91, v) : 1 - ramp(.83, .91, v);
  const retain = anchor * hem;
  const chest = retain * ramp(.31, .45, v) * (1 - ramp(waistY - .11, waistY + .018, v))
    * (1 - ramp(.20, .38, side));
  const sleeve = retain * ramp(seated ? .39 : .36, seated ? .52 : .47, v)
    * ramp(.125, .285, side) * (1 - ramp(seated ? .75 : .68, seated ? .895 : .845, v));
  const hair = retain * ramp(.216, .35, v) * (1 - ramp(.54, .68, v)) * ramp(.13, .30, side);
  return [chest, sleeve, hair];
}

function positionOffset(token, axis, gap) {
  if (token === 'center') return gap / 2;
  if (token === (axis === 'x' ? 'left' : 'top')) return 0;
  if (token === (axis === 'x' ? 'right' : 'bottom')) return gap;
  if (token?.endsWith('%')) return gap * (parseFloat(token) || 0) / 100;
  if (token?.endsWith('px')) return parseFloat(token) || 0;
  return gap / 2;
}

function artworkRect(style, cssWidth, cssHeight, image, width, height) {
  const fx = cssWidth / image.naturalWidth, fy = cssHeight / image.naturalHeight;
  let sx, sy;
  switch (style.objectFit) {
    case 'cover': sx = sy = Math.max(fx, fy); break;
    case 'none': sx = sy = 1; break;
    case 'scale-down': sx = sy = Math.min(1, fx, fy); break;
    case 'fill': sx = fx; sy = fy; break;
    default: sx = sy = Math.min(fx, fy);
  }
  const w = image.naturalWidth * sx, h = image.naturalHeight * sy;
  const [x, y] = style.objectPosition.split(/\s+/);
  const scaleX = width / cssWidth, scaleY = height / cssHeight;
  return { left: positionOffset(x, 'x', cssWidth - w) * scaleX,
    top: positionOffset(y, 'y', cssHeight - h) * scaleY, w: w * scaleX, h: h * scaleY };
}

// Build sparse per-row coverage from the original alpha. Leave enough margin
// for the warp to move a soft silhouette without cutting it off.
function prepare(context, image, plate, width, height, waistX, waistY, seated) {
  context.clearRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, plate.left, plate.top, plate.w, plate.h);
  const base = context.getImageData(0, 0, width, height);
  const output = context.createImageData(width, height);
  output.data.set(base.data);
  const spans = [], pad = Math.ceil(3 + plate.w * .025);
  const alpha = base.data;
  let amount = 0;
  for (let y = clamp(Math.floor(plate.top), 0, height); y < height && y < plate.top + plate.h; y++) {
    const v = (y + .5 - plate.top) / plate.h;
    if (v < .216 || v >= .91) continue;
    let left = width, right = -1;
    for (let scan = Math.max(0, y - pad); scan <= Math.min(height - 1, y + pad); scan++) {
      const offset = scan * width;
      for (let x = 0; x < left; x++) if (alpha[(offset + x) * 4 + 3]) { left = x; break; }
      for (let x = width - 1; x > right; x--) if (alpha[(offset + x) * 4 + 3]) { right = x; break; }
    }
    if (right < left) continue;
    left = Math.max(0, left - pad); right = Math.min(width - 1, right + pad);
    spans.push({ y, v, left, right, offset: amount });
    amount += right - left + 1;
  }
  const weights = new Float32Array(amount * 3);
  for (const { v, left, right, offset } of spans) {
    for (let x = left; x <= right; x++) {
      const u = (x + .5 - plate.left) / plate.w;
      if (u >= 0 && u <= 1) weights.set(actorMotionWeights(u, v, waistX, waistY, seated), (offset + x - left) * 3);
    }
  }
  return { width, height, plate, spans, weights, base, output,
    originalWords: new Uint32Array(base.data.buffer), outputWords: new Uint32Array(output.data.buffer) };
}

// Keep the seated breath quiet without damping breakthrough recoil.
export function actorChestOffsets(width, height, breath, attention, recoil, seated) {
  const respiration = seated ? breath * .48 : breath;
  return [
    width * respiration * (.025 + .018 * attention),
    height * (respiration * (.0062 + .0048 * attention) - recoil * .006)
  ];
}

// Inverse-sample a single illustration instead of overlapping cropped strips.
// Premultiplied interpolation keeps translucent hair and ink edges free from halos.
function composite(context, data, clock, phase, attention, recoil, waistX, seated) {
  const { width, height, plate, spans, weights, base, output, originalWords, outputWords } = data;
  const { data: src } = base, { data: dst } = output;
  const open = ramp(.04, .42, clock), breath = Math.sin(phase * Math.PI * 2) * open;
  const [chestX, chestY] = actorChestOffsets(plate.w, plate.h, breath, attention, recoil, seated);
  const hairX = plate.w * (.0067 + .0027 * attention) * open;
  const hairY = plate.h * .0026 * open;
  const sleeveX = plate.w * (.010 + .0047 * attention) * open;
  const sleeveY = plate.h * .0052 * open;
  const centerX = plate.left + waistX * plate.w;
  let anyMotion = false;
  for (const { y, v, left, right, offset } of spans) {
    const row = y * width;
    const loose = clock * 1.04 + v * 4.72;
    const drape = clock * 1.43 + v * 3.3;
    const looseL = Math.sin(loose - .8), looseR = Math.sin(loose + .64);
    const drapeL = Math.sin(drape - .75), drapeR = Math.sin(drape + .71);
    const settle = recoil * plate.w * .0054;
    for (let x = left, k = offset * 3; x <= right; x++, k += 3) {
      const c = weights[k], s = weights[k + 1], h = weights[k + 2], i = row + x;
      const u = (x - centerX) / plate.w, negative = u < 0;
      const trail = negative ? looseL : looseR, fold = negative ? drapeL : drapeR;
      const dx = c * u * chestX + trail * h * hairX + s * (fold * sleeveX + (negative ? -settle : settle));
      const dy = c * chestY + trail * h * hairY + s * (fold * sleeveY - recoil * plate.h * .0025);
      if (Math.abs(dx) + Math.abs(dy) < .022) { outputWords[i] = originalWords[i]; continue; }
      anyMotion = true;
      const px = clamp(x - dx, 0, width - 1), py = clamp(y + dy, 0, height - 1);
      const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
      const a = (y0 * width + x0) * 4, b = a + (x0 + 1 < width ? 4 : 0);
      const c0 = a + (y0 + 1 < height ? width * 4 : 0), d = c0 + b - a, at = i * 4;
      const aW = (1 - fx) * (1 - fy), bW = fx * (1 - fy), cW = (1 - fx) * fy, dW = fx * fy;
      const aa = src[a + 3], ba = src[b + 3], ca = src[c0 + 3], da = src[d + 3];
      if (aa === 255 && ba === 255 && ca === 255 && da === 255) {
        dst[at] = src[a] * aW + src[b] * bW + src[c0] * cW + src[d] * dW;
        dst[at + 1] = src[a + 1] * aW + src[b + 1] * bW + src[c0 + 1] * cW + src[d + 1] * dW;
        dst[at + 2] = src[a + 2] * aW + src[b + 2] * bW + src[c0 + 2] * cW + src[d + 2] * dW;
        dst[at + 3] = 255;
      } else {
        const aP = aa * aW, bP = ba * bW, cP = ca * cW, dP = da * dW, total = aP + bP + cP + dP;
        if (total < .5) { outputWords[i] = 0; continue; }
        dst[at] = (src[a] * aP + src[b] * bP + src[c0] * cP + src[d] * dP) / total;
        dst[at + 1] = (src[a + 1] * aP + src[b + 1] * bP + src[c0 + 1] * cP + src[d + 1] * dP) / total;
        dst[at + 2] = (src[a + 2] * aP + src[b + 2] * bP + src[c0 + 2] * cP + src[d + 2] * dP) / total;
        dst[at + 3] = total;
      }
    }
  }
  context.putImageData(output, 0, 0);
  return anyMotion;
}

export function mountHallActor({ image, host, x = .5, y = .70, mode = 'seated', onMode } = {}) {
  const doc = image?.ownerDocument, view = doc?.defaultView;
  if (!view || host?.ownerDocument !== doc) {
    return { sync() {}, destroy() {}, metrics: () => ({ mode: 'static', frames: 0 }) };
  }
  const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  const src = image.getAttribute('src');
  const seated = mode !== 'standing';
  const state = { active: false, reduced: false, cultivating: false, breakthrough: '' };
  let waistX = pinAt(x, .5), waistY = pinAt(y, .70);
  let canvas, ctx, surface, observer, frame = null, reported = '', frames = 0, movingFrames = 0;
  let dead = false, failed = false, dirty = true, emptySize = false, dpr = 0;
  let clock = 0, phase = 0, attention = 0, previous = null, paintedAt = -Infinity;
  let recoilAge = Infinity, strength = 0, lastFrameMs = 0;
  const accepted = () => image.getAttribute('src') === src
    && (!surface || surface.imageSrc === (image.currentSrc || image.src));

  function report(next) {
    if (reported === next) return;
    host.dataset.actorMode = reported = next;
    try { onMode?.(next); } catch { /* observers do not own rendering */ }
  }
  function enabled() {
    return !dead && !failed && state.active && !state.reduced && !media?.matches
      && !doc.hidden && host.isConnected && image.isConnected;
  }
  function stop() {
    if (frame !== null) view.cancelAnimationFrame(frame);
    frame = null; previous = null;
  }
  function release() {
    if (canvas) {
      canvas.removeEventListener('contextlost', lost);
      canvas.remove();
      canvas.width = canvas.height = 1;
    }
    canvas = ctx = surface = null; dirty = true;
  }
  function fail() { failed = true; stop(); report('static'); release(); }
  function lost(event) { event.preventDefault(); fail(); }
  function configure() {
    const { width: cssWidth, height: cssHeight } = host.getBoundingClientRect();
    if (cssWidth < 1 || cssHeight < 1) { emptySize = true; report('static'); return false; }
    if (!canvas) {
      canvas = doc.createElement('canvas');
      canvas.className = 'hall-actor-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
      ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
      if (!ctx) { fail(); return false; }
      canvas.addEventListener('contextlost', lost);
      host.append(canvas);
    }
    const ratio = Math.min(MAX_DPR, dpr, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)));
    const width = Math.max(1, Math.floor(cssWidth * ratio)), height = Math.max(1, Math.floor(cssHeight * ratio));
    canvas.width = width; canvas.height = height;
    surface = prepare(ctx, image, artworkRect(view.getComputedStyle(image), cssWidth, cssHeight, image, width, height),
      width, height, waistX, waistY, seated);
    surface.imageSrc = image.currentSrc || image.src;
    dirty = false; emptySize = false;
    return true;
  }
  function tick(now) {
    frame = null;
    if (!enabled()) { previous = null; return; }
    if (!accepted()) { fail(); return; }
    const dt = previous === null ? 0 : clamp((now - previous) / 1000, 0, .085);
    previous = now; clock += dt; recoilAge += dt;
    const goal = Number(state.cultivating);
    attention += (goal - attention) * (1 - Math.exp(-2.2 * dt));
    phase = (phase + dt * (.158 + .063 * attention)) % 1;
    const ratio = view.devicePixelRatio || 1;
    if (ratio !== dpr) { dpr = ratio; dirty = true; }
    const elapsed = now - paintedAt;
    if (dirty || elapsed >= FRAME_MS - .05) {
      const start = view.performance.now();
      try {
        if (dirty && !configure()) return;
        if (ctx.isContextLost?.()) { fail(); return; }
        const t = Math.min(1, recoilAge / .74);
        const recoil = t < 1 ? Math.sin(Math.PI * t) * Math.exp(-1.8 * t) * strength : 0;
        if (composite(ctx, surface, clock, phase, attention, recoil, waistX, seated)) ++movingFrames;
        ++frames; report('canvas2d');
        lastFrameMs = view.performance.now() - start;
        paintedAt = !Number.isFinite(elapsed) ? now
          : elapsed < FRAME_MS ? Math.max(now, paintedAt + FRAME_MS) : now - (elapsed % FRAME_MS);
      } catch { fail(); return; }
    }
    if (enabled()) frame = view.requestAnimationFrame(tick);
  }
  function reconcile() {
    if (dead) return;
    if (state.reduced || media?.matches) { stop(); report('static'); release(); return; }
    if (!enabled() || !image.complete || !image.naturalWidth || !image.naturalHeight) { stop(); return; }
    if (!accepted()) { fail(); return; }
    if (frame === null && !emptySize) frame = view.requestAnimationFrame(tick);
  }
  function resized() { dirty = true; emptySize = false; reconcile(); }
  function sync(values = {}) {
    if (dead) return;
    for (const key of ['active', 'cultivating', 'reduced']) if (key in values) state[key] = !!values[key];
    const px = pinAt(values.x, waistX), py = pinAt(values.y, waistY);
    if (px !== waistX || py !== waistY) { waistX = px; waistY = py; dirty = true; }
    if ('breakthrough' in values) {
      const next = values.breakthrough === true ? 'gather' : (typeof values.breakthrough === 'string' ? values.breakthrough : '');
      if (state.breakthrough !== next) {
        strength = next === 'release' ? 1 : next === 'gather' ? .33 : 0;
        if (strength) recoilAge = 0;
        state.breakthrough = next;
      }
    }
    reconcile();
  }
  function destroy() {
    if (dead) return;
    dead = true; stop(); observer?.disconnect();
    if (!observer) view.removeEventListener('resize', resized);
    doc.removeEventListener('visibilitychange', reconcile);
    image.removeEventListener('load', reconcile); image.removeEventListener('error', fail);
    if (media?.removeEventListener) media.removeEventListener('change', reconcile);
    else media?.removeListener?.(reconcile);
    report('static'); release();
  }
  report('static');
  if (view.ResizeObserver) { observer = new view.ResizeObserver(resized); observer.observe(host); }
  else view.addEventListener('resize', resized, { passive: true });
  doc.addEventListener('visibilitychange', reconcile);
  image.addEventListener('load', reconcile); image.addEventListener('error', fail);
  if (media?.addEventListener) media.addEventListener('change', reconcile);
  else media?.addListener?.(reconcile);
  return { sync, destroy, metrics: () => ({ mode: reported, frames, movingFrames,
    width: canvas?.width ?? 0, height: canvas?.height ?? 0, waist: [waistX, waistY], lastFrameMs }) };
}
