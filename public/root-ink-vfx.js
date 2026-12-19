// Generated from gemini/root-reroll-animation/reroll_vfx_studio.html.
// Run node scripts/sync_root_reroll_renderer.mjs after changing the original.


  const VFX_ASSETS = {
    sanctuary: { name: 'Sanctuary Stage', kind: '16:9 Background', src: './assets/vfx/sanctuary_stage.jpg' },
    cloudVortex: { name: 'Cloud-Scroll Vortex', kind: 'Additive Sprite', src: './assets/vfx/cloud_vortex.jpg' },
    inkBurst: { name: 'Ink-Burst Shockwave', kind: 'Additive Sprite', src: './assets/vfx/ink_burst.jpg' }
  };

  const ROOTS = [
    {
      id: 'azure_cloud', name: 'Azure Cloud Root', rarity: 'COMMON', stars: 1, kanji: '雲', labelCn: '青云灵根',
      odds: 40, oddsLabel: '40%', elements: 'Wind · Water',
      quote: 'A quiet current gathers where others see only empty air.',
      hex: '#67d3e8', dark: '#102833', glow: 'rgba(103, 211, 232, 0.55)',
      src: './assets/roots/azure_cloud.webp', scale: [293.66, 329.63, 440.0]
    },
    {
      id: 'vermilion_flame', name: 'Vermilion Flame Root', rarity: 'UNCOMMON', stars: 2, kanji: '炎', labelCn: '朱雀炎根',
      odds: 30, oddsLabel: '30%', elements: 'Fire · Yang',
      quote: 'A restless spark kindles inside the dantian with every breath.',
      hex: '#fb8532', dark: '#361309', glow: 'rgba(251, 133, 50, 0.65)',
      src: './assets/roots/vermilion_flame.webp', scale: [293.66, 369.99, 440.0, 587.33]
    },
    {
      id: 'frost_moon', name: 'Frost Moon Root', rarity: 'RARE', stars: 3, kanji: '月', labelCn: '寒月冰根',
      odds: 18, oddsLabel: '18%', elements: 'Ice · Yin',
      quote: 'Cold light settles into the meridians with patient precision.',
      hex: '#93c5fd', dark: '#11213d', glow: 'rgba(147, 197, 253, 0.72)',
      src: './assets/roots/frost_moon.webp', scale: [329.63, 440.0, 493.88, 659.25]
    },
    {
      id: 'golden_mountain', name: 'Golden Mountain Root', rarity: 'EPIC', stars: 4, kanji: '岳', labelCn: '金岳灵根',
      odds: 9, oddsLabel: '9%', elements: 'Earth · Metal',
      quote: 'Unshaken stone and burnished vein anchor the soul against thunder.',
      hex: '#f5c24b', dark: '#302008', glow: 'rgba(245, 194, 75, 0.85)',
      src: './assets/roots/golden_mountain.webp', scale: [293.66, 369.99, 440.0, 587.33, 739.99]
    },
    {
      id: 'fivefold_heaven', name: 'Fivefold Heaven Root', rarity: 'LEGENDARY', stars: 5, kanji: '五', labelCn: '五行天根',
      odds: 2.5, oddsLabel: '2.5%', elements: 'Wood · Fire · Earth · Metal · Water',
      quote: 'Five currents turn as one unbroken wheel beneath the dome of heaven.',
      hex: '#5eead4', dark: '#102923', glow: 'rgba(244, 210, 130, 0.9)',
      src: './assets/roots/fivefold_heaven.webp', scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 739.99]
    },
    {
      id: 'primordial_star', name: 'Primordial Star Root', rarity: 'MYTHIC', stars: 6, kanji: '星', labelCn: '太初星根',
      odds: 0.5, oddsLabel: '0.5%', elements: 'Astral · Void',
      quote: 'Before the first lantern was lit, starlight already knew your name.',
      hex: '#f9d78c', dark: '#2b0b16', glow: 'rgba(249, 215, 140, 0.95)',
      src: './assets/roots/primordial_star.webp', scale: [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66]
    }
  ];

  const TL = {
    CHARGE_END: 1.05,   // Stage dims, painted cloud vortex & gold mountains surge in
    PINCH_END: 1.56,    // Vortex compresses tight at core, screen trembles
    BURST_START: 1.56,  // Painted ink-burst shockwave detonates + root artifact blooms!
    BURST_END: 2.45,
    TOTAL: 2.85
  };

  const ease = {
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inCubic: t => t * t * t,
    inOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    outExpo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    clamp01: v => Math.max(0, Math.min(1, v)),
    lerp: (a, b, t) => a + (b - a) * t
  };

  class AudioFX {
    constructor(channel) { this.channel = channel; }
    ensure() { return this.channel?.ready() ? this.channel.context : null; }
    playVortexSwell(dur = 1.45) {
      const ctx = this.ensure(); if (!ctx) return;
      const now = ctx.currentTime;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.8;
      bp.frequency.setValueAtTime(220, now);
      bp.frequency.exponentialRampToValueAtTime(1180, now + dur * 0.85);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp); bp.connect(g); g.connect(this.channel.output); this.channel.track(src, bp, g);
      src.start(now);
    }
    playReveal(root) {
      const ctx = this.ensure(); if (!ctx) return;
      const now = ctx.currentTime;
      const base = root.stars >= 5 ? 104 : 138.6;
      [1, 1.503, 2.02].forEach((m, idx) => {
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(base * m, now);
        const dur = (root.stars >= 4 ? 1.9 : 1.15) / (1 + idx * 0.28);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((0.12 / (idx + 1)) * (0.7 + root.stars * 0.08), now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        osc.connect(g); g.connect(this.channel.output); this.channel.track(osc, g);
        osc.start(now); osc.stop(now + dur + 0.05);
      });
      root.scale.forEach((f, i) => {
        const t0 = now + i * 0.056;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 1.005, t0 + 0.03);
        osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.14);
        const dur = root.stars >= 4 ? 1.2 : 0.78;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.075, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
        osc.connect(g); g.connect(this.channel.output); this.channel.track(osc, g);
        osc.start(t0); osc.stop(t0 + dur + 0.05);
      });
    }
  }

  function drawCover(c, img, w, h) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = w / h;
    let dw = w, dh = h, dx = 0, dy = 0;
    if (cr > ir) { dh = w / ir; dy = (h - dh) / 2; }
    else { dw = h * ir; dx = (w - dw) / 2; }
    c.drawImage(img, dx, dy, dw, dh);
  }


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

  function initEmbers() {
    state.embers = Array.from({ length: 44 }, () => ({
      x: Math.random() * state.w,
      y: Math.random() * state.h,
      r: 0.9 + Math.random() * 2.3,
      vx: (Math.random() - 0.5) * 16,
      vy: -16 - Math.random() * 34,
      a: 0.25 + Math.random() * 0.55,
      ph: Math.random() * Math.PI * 2
    }));
  }

  function spawnSparks(root) {
    const n = 58 + root.stars * 18;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 140 + Math.random() * (390 + root.stars * 48);
      state.sparks.push({
        x: state.cx, y: state.cy,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35,
        size: 1.8 + Math.random() * 3.4,
        col: i % 3 === 0 ? '#fff7dc' : (i % 2 === 0 ? '#eab85e' : root.hex),
        life: 0, maxLife: 0.65 + Math.random() * 0.85,
        drag: 0.95, grav: 58
      });
    }
    state.flashAlpha = 0.48 + root.stars * 0.06;
    state.shakeMag = (9 + root.stars * 2.8) * state.shakeScale;
  }

  function update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    state.idleTime += dt;
    for (const e of state.embers) {
      e.y += e.vy * dt;
      e.x += (e.vx + Math.sin(state.idleTime * 1.4 + e.ph) * 14) * dt;
      if (e.y < -12) { e.y = state.h + 12; e.x = Math.random() * state.w; }
      if (e.x < -12) e.x = state.w + 12;
      if (e.x > state.w + 12) e.x = -12;
    }

    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) { state.sparks.splice(i, 1); continue; }
      s.vx *= Math.pow(s.drag, dt * 60);
      s.vy = s.vy * Math.pow(s.drag, dt * 60) + s.grav * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }

    if (state.playing) {
      state.t += dt * state.speed;
      if (state.t < TL.CHARGE_END) {
        state.phase = 'VORTEX';
        if (!state.swellPlayed) { audio.playVortexSwell(1.5 / Math.max(0.4, state.speed)); state.swellPlayed = true; }
      } else if (state.t < TL.PINCH_END) {
        state.phase = 'CONVERGE';
        state.shakeMag = Math.max(state.shakeMag, 3.2 * state.shakeScale);
      } else if (state.t < TL.BURST_END) {
        state.phase = 'BURST';
        if (!state.burstPlayed) {
          state.burstPlayed = true;
          state.currentRoot = state.nextRoot;
          spawnSparks(state.currentRoot);
          audio.playReveal(state.currentRoot);
        }
      } else if (state.t < TL.TOTAL) {
        state.phase = 'SETTLE';
      } else {
        state.playing = false;
        state.phase = 'SANCTUARY';
        state.t = TL.TOTAL;
      }
    }

    state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.0);
    state.shakeMag *= Math.pow(0.84, dt * 60);
    if (state.shakeMag > 0.15) {
      state.shakeX = (Math.random() * 2 - 1) * state.shakeMag;
      state.shakeY = (Math.random() * 2 - 1) * state.shakeMag;
    } else { state.shakeX = 0; state.shakeY = 0; state.shakeMag = 0; }
  }

  function render() {
    const w = state.w, h = state.h, cx = state.cx, cy = state.cy;
    ctx.save();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Keep the screen-blended black sprite corners neutral even when the stage shakes.
    ctx.fillStyle = '#1d0d13';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(state.shakeX, state.shakeY);

    // 1. LAYER: Painted Backlit Sanctuary Stage Asset
    drawStage(vfxImgs.sanctuary, w, h);

    // Compute animation weights
    let dimAmt = 0.08;
    let cloudAlpha = 0.22, cloudScale = 1.15, cloudSpin = state.idleTime * 0.18;
    let burstAlpha = 0.0, burstScale = 0.15, burstRot = 0;
    let rootAlpha = 1.0, rootScale = 1.0;

    if (state.playing) {
      if (state.t < TL.CHARGE_END) {
        const p = state.t / TL.CHARGE_END;
        dimAmt = ease.lerp(0.1, 0.84, ease.outCubic(p));
        cloudAlpha = ease.lerp(0.25, 0.96, ease.outCubic(p));
        cloudScale = ease.lerp(1.75, 0.98, ease.outCubic(p));
        cloudSpin = state.idleTime * (1.2 + p * 2.2);
        rootAlpha = Math.max(0, 1 - p * 3.0);
      } else if (state.t < TL.PINCH_END) {
        const p = (state.t - TL.CHARGE_END) / (TL.PINCH_END - TL.CHARGE_END);
        dimAmt = 0.86;
        cloudAlpha = 1.0;
        cloudScale = ease.lerp(0.98, 0.42, ease.inCubic(p));
        cloudSpin = state.idleTime * 4.2;
        rootAlpha = 0.0;
      } else if (state.t < TL.BURST_END) {
        const p = (state.t - TL.BURST_START) / (TL.BURST_END - TL.BURST_START);
        dimAmt = ease.lerp(0.86, 0.16, ease.outCubic(p));
        cloudAlpha = ease.lerp(0.9, 0.28, ease.outCubic(p));
        cloudScale = ease.lerp(0.55, 1.55, ease.outExpo(p));
        cloudSpin = state.idleTime * (2.6 - p * 1.8);
        burstAlpha = Math.max(0, 1.0 - Math.pow(p, 1.25));
        burstScale = ease.lerp(0.22, 2.05, ease.outExpo(p));
        burstRot = p * 0.55;
        rootScale = ease.outBack(Math.min(1, p * 1.6));
        rootAlpha = ease.outCubic(Math.min(1, p * 2.2));
      } else {
        const p = (state.t - TL.BURST_END) / (TL.TOTAL - TL.BURST_END);
        dimAmt = ease.lerp(0.16, 0.10, p);
        cloudAlpha = ease.lerp(0.28, 0.22, p);
        cloudScale = 1.15;
        rootAlpha = 1.0; rootScale = 1.0;
      }
    }

    // Subtle dark vignette/dimmer so golden VFX assets glow crisply over the bright backlit paper
    ctx.fillStyle = `rgba(10, 5, 4, ${dimAmt})`;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // 3. LAYER: Twin Counter-Rotating Painted Cloud-Scroll Vortex Assets!
    if (state.showCloud && cloudAlpha > 0.01 && vfxImgs.cloudVortex.complete) {
      const baseV = Math.min(w, h) * 0.92 * cloudScale;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Primary vortex
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cloudSpin);
      ctx.globalAlpha = Math.min(1, cloudAlpha * 0.92 * state.glow);
      ctx.drawImage(vfxImgs.cloudVortex, -baseV / 2, -baseV / 2, baseV, baseV);
      ctx.restore();

      // Secondary smaller counter-rotating inner vortex during active roll
      if (state.playing) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-cloudSpin * 1.35 + 1.1);
        ctx.globalAlpha = Math.min(1, cloudAlpha * 0.65 * state.glow);
        const iv = baseV * 0.72;
        ctx.drawImage(vfxImgs.cloudVortex, -iv / 2, -iv / 2, iv, iv);
        ctx.restore();
      }
      ctx.restore();
    }

    // 4. LAYER: Explosive Painted Ink-Burst Shockwave Asset (dual staggered waves!)
    if (state.showBurst && burstAlpha > 0.01 && vfxImgs.inkBurst.complete) {
      const bs = Math.min(w, h) * 0.85 * burstScale;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(burstRot);
      ctx.globalAlpha = Math.min(1, burstAlpha * state.glow);
      ctx.drawImage(vfxImgs.inkBurst, -bs / 2, -bs / 2, bs, bs);
      ctx.restore();

      // Trailing offset burst ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-burstRot * 1.6 + 1.5);
      ctx.globalAlpha = Math.min(1, burstAlpha * 0.62 * state.glow);
      const bs2 = bs * 0.78;
      ctx.drawImage(vfxImgs.inkBurst, -bs2 / 2, -bs2 / 2, bs2, bs2);
      ctx.restore();

      ctx.restore();
    }

    // 5. LAYER: Bespoke Generated Spirit Root Artwork!
    const root = state.currentRoot;
    const rImg = root && rootImgs[root.id];
    if (rootAlpha > 0.01 && rImg && rImg.complete) {
      const artSize = Math.min(350, Math.min(w, h) * 0.6) * state.artScale;
      const bob = Math.sin(state.idleTime * 2.0) * 5;
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(rootScale, rootScale);
      ctx.globalAlpha = rootAlpha;

      // 100% opaque Spirit Root drawn with normal source-over compositing (transparent RGBA WebP)
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = rootAlpha;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 24;
      ctx.drawImage(rImg, -artSize / 2, -artSize / 2, artSize, artSize);
      ctx.restore();

      // Vertical Chinese calligraphy title beside the artifact
      ctx.save();
      ctx.font = '700 18px "Noto Serif SC", Georgia, serif';
      ctx.fillStyle = 'rgba(255, 240, 198, 0.9)';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
      root.labelCn.split('').forEach((ch, idx) => {
        ctx.fillText(ch, -artSize * 0.55, -artSize * 0.22 + idx * 24);
      });
      ctx.restore();

      ctx.restore();
    }

    // 6. Subtle Ambient Embers & Breakthrough Sparks
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of state.embers) {
      ctx.globalAlpha = e.a * (0.45 + 0.55 * Math.sin(state.idleTime * 2.8 + e.ph));
      ctx.fillStyle = '#fae1a5';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const s of state.sparks) {
      const tn = s.life / s.maxLife;
      ctx.globalAlpha = Math.max(0, 1 - tn * tn);
      ctx.strokeStyle = s.col;
      ctx.lineWidth = Math.max(1, s.size * (1 - tn * 0.5));
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.045, s.y - s.vy * 0.045); ctx.stroke();
    }
    ctx.restore();

    // 7. Reveal Flash
    if (state.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillStyle = '#fae6b6';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.restore();
  }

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
