// Lotus at moonrise. Coordinates are in a square, 512-unit artboard.
// Frames are pure functions of normalized time; repeating a roll never needs a reset.
const TAU = 2 * Math.PI;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const { sin, cos, pow, PI } = Math;
const ink = '#152c3b', blue = '#6597ac', light = '#cbe2e7';
const pearl = '#fff5d8', gilt = '#ebc388';

function mist(c, x, y, w, h, color, opacity) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  c.globalAlpha *= opacity;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function dab(c, x, y, w, h, angle, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  c.fill();
}

// A laid brush: uneven edge, thinning tip and a finer split bristle.
function brush(c, path, width, color, opacity, drift = 0) {
  if (!opacity || path.length < 2) return;
  c.save();
  c.globalAlpha *= opacity;
  c.fillStyle = color;
  c.beginPath();
  for (const side of [1, -1]) {
    for (let i = 0; i < path.length; i++) {
      const [x,y,nx,ny,r] = path[side === 1 ? i : path.length - i - 1];
      const d = (side * width * (1 + 0.09 * sin(i * 0.91 + side)) + drift) * r;
      c.lineTo(x + nx * d, y + ny * d);
    }
  }
  c.closePath();
  c.fill();
  c.restore();
}

// Each sweep follows its own asymmetric arc; the brush lifts as the lotus opens.
function sweep(c, p, warm) {
  if (!p || p >= 1) return;
  c.save();
  c.globalAlpha *= ease(0, 0.07, p) * (1 - ease(0.67, 1, p));
  const path = [];
  const turn = 1 - pow(1 - p, 2.55);
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    const a = (warm ? 0.21 : PI + 0.16) + 4.8 * turn - (1 - t) * 3.98 * turn;
    const nx = cos(a), ny = sin(a);
    const radius = 180 + (warm ? 7 : -6) + 16 * (t - 0.6) + 5 * sin(3.0 * a);
    const r = pow(sin(PI * t), 0.7) * (0.45 + 0.85 * t);
    path.push([nx * radius, ny * radius, nx, ny, r]);
  }
  brush(c, path, 27, ink, 0.35);
  brush(c, path, 18, warm ? '#866c55' : ink, 0.76);
  brush(c, path, 12, warm ? '#dec195' : blue, 0.76, -4);
  brush(c, path, 4, warm ? pearl : light, 0.94, -10);
  brush(c, path, 1.4, pearl, 0.72, 19);
  brush(c, path, 1.2, pearl, 0.6, -21);
  for (let i = 7; i < 70; i += 3) {
    const [x,y,nx,ny,r] = path[i];
    const offset = (i % 2 ? 1 : -1) * (25 + 15 * sin(i * 3.74)) * r;
    dab(c, x + nx * offset, y + ny * offset, 1.2 + sin(i), 1.4 + cos(i), i, i % 5 ? pearl : ink);
  }
  const [x,y] = path[72];
  mist(c, x, y, 37, 37, warm ? gilt : light, 0.92);
  dab(c, x, y, 4, 5, 0, pearl);
  c.restore();
}

// Irregular calligraphic roots; each offshoot starts where its parent passes.
const roots = [
  [0, 0, 2, 53, -39, 43, -11, 93, 10, 0],
  [-11, 93, 12, 127, -23, 131, -10, 165, 4, 0.42],
  [-17, 77, -20, 113, -56, 102, -67, 140, 3, 0.38],
  [-12, 95, 17, 118, 42, 97, 48, 144, 2, 0.42],
  [0, 0, 14, 71, 87, 40, 92, 107, 7, 0.05],
  [8, 26, 23, 87, 53, 72, 39, 126, 4, 0.23],
  [1, 0, 40, 50, 91, 12, 128, 60, 5, 0.15],
  [-3, 5, -24, 50, -97, 38, -93, 106, 7, 0.09],
  [-5, 9, -65, 46, -92, -1, -144, 46, 4, 0.22],
  [-64, 52, -128, 67, -118, 43, -148, 61, 2.5, 0.35],
  [44, 58, 76, 67, 112, 51, 133, 84, 2.2, 0.32],
];

function rootwork(c, p) {
  for (const [x0,y0,x1,y1,x2,y2,x3,y3,w,delay] of roots) {
    const u = ease(delay, delay + 0.55, p);
    if (!u) continue;
    const path = [];
    for (let i = 0; i <= 26; i++) {
      const t = u * i / 26, v = 1 - t;
      const x = v*v*v*x0 + 3*v*v*t*x1 + 3*v*t*t*x2 + t*t*t*x3;
      const y = v*v*v*y0 + 3*v*v*t*y1 + 3*v*t*t*y2 + t*t*t*y3;
      const a = Math.atan2(v*v*(y1-y0) + 2*v*t*(y2-y1) + t*t*(y3-y2),
                           v*v*(x1-x0) + 2*v*t*(x2-x1) + t*t*(x3-x2));
      path.push([x,y,-sin(a),cos(a),pow(1 - i / 26, 0.58)]);
    }
    brush(c, path, w * 1.7, ink, 0.82);
    brush(c, path, w, blue, 0.92);
    brush(c, path, w * 0.37, light, 0.95, -w * 0.6);
    if (u < 1) {
      const [x,y] = path[path.length - 1];
      mist(c, x, y, 17, 17, gilt, 1 - u);
      dab(c, x, y, 2, 2, 0, pearl);
    }
  }
}

// Folded lotus petals are painted from back to front; the inner pale face
// opens after the blue outer petals have already begun to fan out.
const lotus = [
  [-0.54, 132, 32], [0.60, 125, 31], [-0.05, 148, 30],
  [-1.15, 132, 28], [1.09, 142, 30], [-0.74, 106, 28], [0.66, 111, 27],
  [-1.50, 106, 19], [1.53, 98, 19], [0.08, 91, 26],
];
function blossom(c, p, lift) {
  lotus.forEach(([spread, h, w], i) => {
    const t = ease(i * 0.033, 0.686 + i * 0.033, p);
    if (!t) return;
    c.save();
    c.rotate(spread * (0.21 + 0.79 * t) + lift * sin(i) * 0.5);
    c.translate(0, -lift * (46 + 24 * cos(i)));
    c.scale((i % 2 ? -1 : 1) * t, t);
    const wash = c.createLinearGradient(-w, 0, w * 0.6, -h);
    wash.addColorStop(0, ink);
    wash.addColorStop(0.46, i < 3 ? '#4e768a' : '#789db0');
    wash.addColorStop(0.85, light);
    wash.addColorStop(1, pearl);
    c.fillStyle = wash;
    c.beginPath();
    c.moveTo(0, 4);
    c.bezierCurveTo(-1.18*w, -0.32*h, -1.24*w, -0.62*h, 0, -h);
    c.bezierCurveTo(0.16*w, -0.75*h, 2.18*w, -0.56*h, 0, 4);
    c.fill();
    c.strokeStyle = '#e1eeecbc';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#fdf3cc88';
    c.beginPath();
    c.moveTo(0, -h);
    c.bezierCurveTo(-0.68*w, -0.6*h, 0.41*w, -0.48*h, 0, -5);
    c.bezierCurveTo(0.03*w, -0.54*h, -0.93*w, -0.5*h, 0, -h);
    c.fill();
    c.fillStyle = '#2a536440';
    c.beginPath();
    c.moveTo(w * 0.08, -h * 0.87);
    c.bezierCurveTo(w * 0.38, -h * 0.58, w * 1.22, -h * 0.49, 0, -1);
    c.quadraticCurveTo(w * 0.72, -h * 0.35, w * 0.08, -h * 0.87);
    c.fill();
    c.restore();
  });
}

export function drawRootRitual(ctx, progress) {
  const p = clamp(progress);
  const c = ctx;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  if (p === 1) {
    c.restore();
    return;
  }
  c.scale(c.canvas.width / 512, c.canvas.height / 512);
  c.translate(256, 256);

  const release = ease(0.73, 0.94, p);
  const wake = ease(0, 0.21, p);
  const fall = ease(0, 0.137, p);
  const bloom = ease(0.32, 0.75, p);
  const lightUp = ease(0.61, 0.81, p) * (1 - ease(0.81, 0.97, p));

  // The first falling droplet breaks a still pool, even with a cold cache.
  if (fall < 1) {
    const y = -148 * (1 - fall * fall);
    mist(c, 0, y, 30, 52, light, 0.74);
    dab(c, 0, y, 10, 13 + 9 * fall, 0, ink);
    dab(c, -3, y, 5, 8, 0, pearl);
  }
  mist(c, 0, 0, 252, 232, ink, 0.93 * wake * (1 - release));
  mist(c, 0, 0, 215, 207, ink, 0.79 * wake * (1 - release));
  for (let i = 0; i < 3; i++) {
    const u = clamp((p - 0.115 - i * 0.042) / 0.35);
    if (!u || u === 1) continue;
    c.save();
    c.globalAlpha = (1 - u) * 0.93;
    c.beginPath();
    c.ellipse(0, 0, 218 * Math.sqrt(u), 58 * Math.sqrt(u), -0.05, 0, TAU);
    c.strokeStyle = i === 1 ? gilt : light;
    c.lineWidth = 1 + 5 * (1 - u);
    c.stroke();
    c.restore();
  }

  c.save();
  c.rotate(-0.63 + p * 0.85);
  sweep(c, clamp((p - 0.125) / 0.79), false);
  sweep(c, clamp((p - 0.153) / 0.77), true);
  c.restore();

  c.save();
  c.globalAlpha = 1 - release;
  c.translate(0, 13 * bloom);
  rootwork(c, clamp((p - 0.243) / 0.44));
  blossom(c, clamp((p - 0.32) / 0.395), release);
  c.restore();

  // A warm flash from inside the seed breaks into drifting pollen.
  const seed = ease(0.1, 0.19, p) * (1 - ease(0.80, 0.91, p));
  mist(c, 0, 0, 76 + lightUp * 136, 73 + lightUp * 139, gilt, 0.87 * seed);
  mist(c, 0, 0, 20 + lightUp * 201, 20 + lightUp * 172, pearl, lightUp);
  mist(c, 0, 0, 86 + lightUp * 165, 4 + lightUp * 18, pearl, seed);
  if (seed) dab(c, 0, 0, seed * 7, seed * 9, 0.17, pearl);
  for (let i = 0; i < 38; i++) {
    const u = clamp((p - 0.39 - 0.31 * (0.5 + 0.5 * sin(57 * i))) / 0.42);
    if (!u || u === 1) continue;
    const angle = i * 2.399 + u * 0.43;
    const r = (100 + 49 * sin(i * 17) + 64 * release) * Math.sqrt(u);
    c.globalAlpha = sin(PI * u) * (1 - ease(0.91, 1, p));
    const x = r * cos(angle), y = r * sin(angle) - 18 * u;
    if (i % 4 === 1) mist(c, x, y, 12, 12, gilt, 0.76);
    dab(c, x, y, 1.65 + sin(i), 3.7 + 2.2 * sin(i), angle + 0.7, i % 3 ? pearl : gilt);
  }
  c.restore();
}

