function syncVisualViewportHeight() {
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  document.documentElement.style.setProperty("--app-viewport-height", Math.round(viewportHeight) + "px");
}

syncVisualViewportHeight();
window.addEventListener("resize", syncVisualViewportHeight, { passive: true });
window.visualViewport?.addEventListener("resize", syncVisualViewportHeight, { passive: true });

const PATHS = Object.freeze({
  orthodox: { label: "Orthodox", tone: "The measured way" },
  demonic: { label: "Demonic", tone: "Power without apology" },
  unorthodox: { label: "Unorthodox", tone: "A road of your own" },
});

const ROOT_POOL = Object.freeze([
  { id: "cloud", color: "#416f83", name: "Azure Cloud Root", grade: "Common", affinity: "Wind · Water", chance: 40, description: "A quiet current gathers where others see only empty air." },
  { id: "flame", color: "#a13f38", name: "Vermilion Flame Root", grade: "Uncommon", affinity: "Fire", chance: 30, description: "A stubborn spark answers the pulse beneath your ribs." },
  { id: "frost", color: "#426d97", name: "Frost Moon Root", grade: "Rare", affinity: "Ice · Yin", chance: 18, description: "Cold light settles into the meridians with patient precision." },
  { id: "mountain", color: "#786235", name: "Golden Mountain Root", grade: "Epic", affinity: "Earth · Metal", chance: 9, description: "A heavy, steady force takes shape like a peak above the clouds." },
  { id: "heaven", color: "#3e7562", name: "Fivefold Heaven Root", grade: "Heavenly", affinity: "Five Elements", chance: 2.5, description: "Five currents turn together, each one holding the others in balance." },
  { id: "star", color: "#654884", name: "Primordial Star Root", grade: "Mythic", affinity: "Void · Stars", chance: 0.5, description: "An ancient light wakes beyond the reach of ordinary senses." },
]);

const state = {
  screen: "welcome",
  characterStep: "identity",
  name: "",
  gender: "female",
  path: "orthodox",
  root: null,
  rolls: 0,
  kept: false,
  pending: null,
  history: [],
  skipReveal: false,
};

const app = document.querySelector("#game");
const announcer = document.querySelector("#announcer");
let preparedRollArt = false;

function prepareRollArt() {
  if (preparedRollArt) return;
  preparedRollArt = true;
  for (const root of ROOT_POOL) {
    const showcase = new Image();
    showcase.src = rootArt(root, "showcase");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

function portraitPath() {
  return "./assets/roll-cultivators/" + state.path + "-" + state.gender + ".webp";
}

function portraitAlt() {
  return state.gender === "female" ? "Female" : "Male";
}

function formatChance(chance) {
  return Number.isInteger(chance) ? chance + "%" : chance.toFixed(1) + "%";
}

function render() {
  app.dataset.screen = state.screen;
  app.dataset.path = state.path;
  const accents = { orthodox: "#718f83", demonic: "#9a403b", unorthodox: "#53727a" };
  app.style.setProperty("--accent", accents[state.path]);
  if (state.screen === "welcome") app.innerHTML = renderWelcome();
  else if (state.screen === "character") app.innerHTML = renderCharacter();
  else app.innerHTML = renderRoot();
}

function renderWelcome() {
  return `
    <section class="screen-view welcome-view" aria-labelledby="welcome-title">
      <div class="welcome-panel">
        <header class="welcome-plaque"><h1 id="welcome-title">Tale of Demon and Gods</h1></header>
        <details class="welcome-notes" open>
          <summary>Patch Notes <span aria-hidden="true"></span></summary>
          <ul>
            <li>Choose your gender and cultivation path.</li>
            <li>Roll one spiritual root at a time. Rerolls are free until you keep one.</li>
          </ul>
        </details>
        <button class="art-button welcome-continue" type="button" data-action="continue-game">Continue to Game <span aria-hidden="true">→</span></button>
      </div>
    </section>
  `;
}

function renderCharacter() {
  const currentName = escapeHtml(state.name);
  const safePath = escapeHtml(state.path);
  const safeGender = escapeHtml(state.gender);
  const identityStep = state.characterStep === "identity";
  const panel = identityStep
    ? renderIdentityPanel(currentName, safeGender)
    : renderPathPanel(safePath);

  return [
    '<section class="screen-view character-view" aria-labelledby="character-title">',
    '<div class="screen-heading"><div>',
    '<p class="eyebrow">' + (identityStep ? "Your first breath" : "Three roads · one destiny") + '</p>',
    '<h1 id="character-title" tabindex="-1">' + (identityStep ? "Shape your cultivator" : "Choose your path") + '</h1>',
    '<p class="screen-lead">' + (identityStep ? "A name. A form. The beginning of a legend." : "Each path has its own robes. All share the same spiritual-root pool.") + '</p>',
    '</div>',
    identityStep ? '<span class="step-sigil" aria-hidden="true">壹</span>' : '<button class="text-button back-button" type="button" data-action="back-identity"><span aria-hidden="true">←</span> Name & Gender</button>',
    '</div>',
    '<div class="creation-layout">',
    '<aside class="cultivator-display" aria-label="Cultivator preview">',
    '<div class="portrait-stage"><span class="portrait-stage__halo" aria-hidden="true"></span><span class="portrait-stage__brush portrait-stage__brush--one" aria-hidden="true"></span><span class="portrait-stage__brush portrait-stage__brush--two" aria-hidden="true"></span>',
    '<img id="character-portrait" src="' + portraitPath() + '" alt="' + portraitAlt() + ' cultivator wearing ' + PATHS[state.path].label + ' robes" fetchpriority="high">',
    '<span class="portrait-stage__seal" aria-hidden="true">初</span></div>',
    '<div class="cultivator-display__caption"><span class="path-caption">' + (identityStep ? "Your path awaits" : PATHS[state.path].tone) + '</span>',
    '<strong id="character-name">' + (currentName || "Unnamed Disciple") + '</strong>',
    '<span id="character-caption">' + (identityStep ? "FORM · " + safeGender : PATHS[state.path].label + " · " + safeGender) + '</span></div>',
    '</aside>',
    panel,
    '</div>',
    '<div class="step-track" role="progressbar" aria-label="Character creation progress" aria-valuemin="1" aria-valuemax="2" aria-valuenow="' + (identityStep ? "1" : "2") + '" aria-valuetext="' + (identityStep ? "Step 1 of 2: Name and gender" : "Step 2 of 2: Cultivation path") + '"><span class="step-track__dot ' + (identityStep ? "is-active" : "is-complete") + '"></span><span class="step-track__line"></span><span class="step-track__dot ' + (!identityStep ? "is-active" : "") + '"></span></div>',
    '</section>',
  ].join("");
}

function renderIdentityPanel(currentName, safeGender) {
  return [
    '<form class="creation-panel identity-panel" id="character-form" novalidate>',
    '<label class="field-label" for="cultivator-name">Enter a name</label>',
    '<input id="cultivator-name" name="cultivatorName" type="text" maxlength="24" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Enter a name" value="' + currentName + '" aria-describedby="name-hint name-error" required>',
    '<div class="field-meta"><span id="name-hint">Up to 24 characters</span><span id="name-count">' + state.name.length + '/24</span></div>',
    '<p class="field-error" id="name-error" aria-live="polite"></p>',
    '<fieldset class="choice-fieldset gender-fieldset"><legend>Select gender</legend><div class="choice-row" role="radiogroup" aria-label="Gender">',
    '<label class="choice-card"><input type="radio" name="gender" value="female" ' + (safeGender === "female" ? "checked" : "") + '><span>Female</span></label>',
    '<label class="choice-card"><input type="radio" name="gender" value="male" ' + (safeGender === "male" ? "checked" : "") + '><span>Male</span></label>',
    '</div></fieldset>',
    '<button class="primary-button form-submit" type="submit"><span>Continue · Select Path</span><span aria-hidden="true">→</span></button>',
    '</form>',
  ].join("");
}

function renderPathPanel(safePath) {
  return [
    '<section class="creation-panel path-panel" id="path-panel" aria-labelledby="path-title">',
    '<div class="path-panel__heading"><h2 id="path-title">Select Path</h2><p>Choose the road your spirit will follow.</p></div>',
    '<fieldset class="choice-fieldset path-fieldset" aria-label="Cultivation path"><div class="path-options" role="radiogroup" aria-label="Cultivation path">',
    '<label class="path-option path-option--orthodox"><input type="radio" name="path" value="orthodox" ' + (safePath === "orthodox" ? "checked" : "") + '><img class="path-option__art" src="./assets/paths/orthodox-banner.webp" alt="" width="512" height="768"><span class="path-option__details"><span class="path-option__name">Orthodox</span><span class="path-option__desc">Order · discipline</span></span></label>',
    '<label class="path-option path-option--demonic"><input type="radio" name="path" value="demonic" ' + (safePath === "demonic" ? "checked" : "") + '><img class="path-option__art" src="./assets/paths/demonic-banner.webp" alt="" width="512" height="768"><span class="path-option__details"><span class="path-option__name">Demonic</span><span class="path-option__desc">Will · force</span></span></label>',
    '<label class="path-option path-option--unorthodox"><input type="radio" name="path" value="unorthodox" ' + (safePath === "unorthodox" ? "checked" : "") + '><img class="path-option__art" src="./assets/paths/unorthodox-banner.webp" alt="" width="512" height="768"><span class="path-option__details"><span class="path-option__name">Unorthodox</span><span class="path-option__desc">Instinct · change</span></span></label>',
    '</div></fieldset>',
    '<p class="creation-note"><span aria-hidden="true">✦</span> All three paths share the same spiritual-root pool.</p>',
    '<button class="primary-button form-submit" type="button" data-action="seek-root"><span>Seek a Spiritual Root</span><span aria-hidden="true">→</span></button>',
    '</section>',
  ].join("");
}

function rootArt(root, size) {
  return "./assets/roots/" + root.id + "-" + size + ".webp";
}

function rootRank(root) {
  return ROOT_POOL.indexOf(root) + 1;
}

function renderRootResult() {
  const root = state.root;
  if (state.pending) return '<p class="root-placeholder root-placeholder--status" tabindex="-1" role="status">Gathering qi…</p><canvas class="root-vfx" id="root-vfx" aria-hidden="true"></canvas>';
  if (!root) return '<p class="root-placeholder" tabindex="-1">Roll to awaken your first spiritual root.</p>';
  const rank = rootRank(root);
  return `
    <article class="root-reveal" style="--root-color:${root.color}">
      <img class="root-showcase" src="${rootArt(root, "showcase")}" alt="">
      <div class="result-plaque">
        <p class="root-grade">${root.grade} · <span aria-label="${rank} of 6 stars">${"★".repeat(rank)}</span></p>
        <h2 id="root-name" tabindex="-1">${root.name}</h2>
        <p class="root-affinity">${root.affinity} · ${formatChance(root.chance)} odds</p>
        <p class="root-description">${root.description}</p>
        ${state.kept ? '<strong class="kept-stamp">✓ Kept for this session</strong>' : ""}
      </div>
    </article>`;
}

function renderRoot() {
  const busy = Boolean(state.pending);
  const blocked = busy || state.kept ? "disabled" : "";
  return `
    <section class="screen-view root-view" aria-labelledby="root-title">
      <header class="root-header">
        <div><h1 id="root-title" tabindex="-1">Spiritual Roots</h1><p>${state.rolls} ${state.rolls === 1 ? "roll" : "rolls"} · Shared pool</p></div>
        <div class="root-toolbar">
          ${state.kept ? "" : `<button class="seal-button" type="button" data-action="back-character" aria-label="Edit cultivator" title="Edit cultivator" ${busy ? "disabled" : ""}>←</button>`}
          <button class="seal-button" type="button" data-action="root-history" aria-label="Roll history" title="Roll history" ${busy ? "disabled" : ""}>◷</button>
          <button class="seal-button" type="button" data-action="root-settings" aria-label="Roll settings" title="Roll settings" ${busy ? "disabled" : ""}>⚙</button>
        </div>
      </header>
      <div class="root-layout">
        <div class="root-panel" aria-busy="${busy}">
          <div class="root-result-slot">${renderRootResult()}</div>
          <div class="root-actions">
            <button class="seal-button" type="button" data-action="reroll" ${blocked}>${state.root ? "Reroll Root" : "Roll Root"}</button>
            <button class="seal-button seal-button--confirm" type="button" data-action="keep" ${blocked || !state.root ? "disabled" : ""}>${state.kept ? "Root Kept ✓" : "Keep Root"}</button>
          </div>
        </div>
      </div>
      <dialog class="root-dialog" id="root-dialog" aria-labelledby="root-dialog-title"></dialog>
    </section>`;
}

function openRootDialog(kind, trigger) {
  const dialog = app.querySelector("#root-dialog");
  const contents = {
    history: () => `<h2 id="root-dialog-title">Roll History</h2>
      ${state.history.length ? `<ol class="root-history">${state.history.map(({ root, number }) => `
        <li><img src="${rootArt(root, "chip")}" alt=""><span>${root.name}<small>${root.grade}</small></span><span>#${number}</span></li>`).join("")}</ol>`
        : "<p>Your rolls will appear here.</p>"}`,
    settings: () => `<h2 id="root-dialog-title">Roll Settings</h2>
      <label class="root-setting"><input type="checkbox" name="skip-root-reveal" ${state.skipReveal ? "checked" : ""}> Skip roll animation</label>
      <h3>Shared pool odds</h3>
      <ul class="root-history root-odds">${ROOT_POOL.map((root) => `<li><img src="${rootArt(root, "chip")}" alt=""><span>${root.name}</span><span>${formatChance(root.chance)}</span></li>`).join("")}</ul>`,
  };
  dialog.innerHTML = `<form method="dialog"><button class="seal-button root-dialog__close" value="close" aria-label="Close dialog">×</button></form>${contents[kind]()}`;
  dialog.addEventListener("close", () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.showModal();
}

const REVEAL_DURATION_MS = 2700;
const ROOT_VFX_LAYERS = Object.freeze([
  { key: "orb", src: "./assets/root-vfx/qi-orb-sheet.webp", start: 0, duration: 760, opacity: .92, scale: .46, offsetX: 0, offsetY: 0, rotation: 0 },
  { key: "ink-back", src: "./assets/root-vfx/ink-wash-sheet.webp", start: 280, duration: 1660, opacity: .42, scale: 1.14, offsetX: -.035, offsetY: .018, rotation: -.12, frameOffset: 2 },
  { key: "ink-front", src: "./assets/root-vfx/ink-wash-sheet.webp", start: 440, duration: 1480, opacity: .56, scale: 1.1, offsetX: .035, offsetY: -.025, rotation: .1 },
  { key: "radiance", src: "./assets/root-vfx/radiance-sheet.webp", start: 1220, duration: 900, opacity: .66, scale: 1.12, offsetX: 0, offsetY: 0, rotation: 0 },
]);
const rootVfxCache = new Map();

function loadRootVfxImage(src) {
  if (!rootVfxCache.has(src)) {
    rootVfxCache.set(src, new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    }));
  }
  return rootVfxCache.get(src);
}

function smoothStep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function resizeRootCanvas(canvas, context) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const backingWidth = Math.max(1, Math.round(width * pixelRatio));
  const backingHeight = Math.max(1, Math.round(height * pixelRatio));
  if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
    canvas.width = backingWidth;
    canvas.height = backingHeight;
  }
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { width, height };
}

function drawRootVfxFrame(context, image, elapsed, layer, width, height, progressOverride, still = false) {
  if (!image) return;
  const progress = progressOverride ?? (elapsed - layer.start) / layer.duration;
  if (progress < 0 || progress >= 1) return;
  const frame = (Math.floor(progress * 16) + (layer.frameOffset || 0)) % 16;
  const cellWidth = image.naturalWidth / 4;
  const cellHeight = image.naturalHeight / 4;
  const fade = smoothStep(progress / .16) * smoothStep((1 - progress) / .2);
  const pulse = Math.sin(Math.PI * progress);
  // The slot clips overflow, so keep the feathered wash inside its narrow axis.
  const size = Math.min(width, height) * .72 * layer.scale * (.94 + .1 * pulse);
  const drift = still ? 0 : Math.sin(progress * Math.PI * 2) * width * .028;
  const lift = still ? 0 : Math.sin(progress * Math.PI) * height * .045;

  context.save();
  context.globalAlpha = layer.opacity * fade;
  context.translate(
    width / 2 + width * layer.offsetX + drift,
    height / 2 + height * layer.offsetY - lift,
  );
  if (!still) context.rotate(layer.rotation * pulse);
  context.drawImage(
    image,
    (frame % 4) * cellWidth,
    Math.floor(frame / 4) * cellHeight,
    cellWidth,
    cellHeight,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  context.restore();
}

function drawRootEmblem(context, emblem, root, progress, width, height, still = false) {
  if (!emblem || progress < 0 || progress >= 1) return;
  const reveal = smoothStep(progress);
  const fade = smoothStep(progress * 3.5);
  const size = Math.min(width, height) * (.68 + .18 * reveal);
  const centerY = height / 2 - (still ? 0 : Math.sin(progress * Math.PI) * height * .018);
  const glowRadius = Math.min(width, height) * .48;
  const glow = context.createRadialGradient(width / 2, centerY, 0, width / 2, centerY, glowRadius);
  glow.addColorStop(0, "rgba(255,255,255,.84)");
  glow.addColorStop(.28, root.color);
  glow.addColorStop(1, "rgba(255,255,255,0)");

  context.save();
  context.globalCompositeOperation = "screen";
  context.globalAlpha = .34 * fade;
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = fade;
  context.shadowColor = root.color;
  context.shadowBlur = still ? 12 : 24;
  context.drawImage(emblem, (width - size) / 2, centerY - size / 2, size, size);
  context.restore();
}

async function playRootReveal(root, reducedMotion = false) {
  const canvas = app.querySelector("#root-vfx");
  const context = canvas?.getContext("2d", { alpha: true });
  if (!canvas || !context) {
    const duration = reducedMotion ? 850 : REVEAL_DURATION_MS;
    await new Promise((resolve) => window.setTimeout(resolve, duration));
    return;
  }

  const [layers, emblem] = await Promise.all([
    Promise.all(ROOT_VFX_LAYERS.map(({ src }) => loadRootVfxImage(src))),
    loadRootVfxImage(rootArt(root, "showcase")),
  ]);
  if (state.pending !== root || !canvas.isConnected) return;

  if (reducedMotion) {
    const { width, height } = resizeRootCanvas(canvas, context);
    const stillFrames = { orb: .68, "ink-back": .72, "ink-front": .6, radiance: .7 };
    ROOT_VFX_LAYERS.forEach((layer, index) => {
      drawRootVfxFrame(context, layers[index], 0, layer, width, height, stillFrames[layer.key], true);
    });
    drawRootEmblem(context, emblem, root, .96, width, height, true);
    await new Promise((resolve) => window.setTimeout(resolve, 850));
    return;
  }

  const start = performance.now();
  return new Promise((resolve) => {
    function draw(now) {
      if (state.pending !== root || !canvas.isConnected) {
        resolve();
        return;
      }
      const { width, height } = resizeRootCanvas(canvas, context);
      const elapsed = now - start;
      ROOT_VFX_LAYERS.forEach((layer, index) => {
        drawRootVfxFrame(context, layers[index], elapsed, layer, width, height);
      });
      drawRootEmblem(context, emblem, root, (elapsed - 1840) / 860, width, height);
      context.globalAlpha = 1;

      if (elapsed < REVEAL_DURATION_MS) window.requestAnimationFrame(draw);
      else resolve();
    }
    window.requestAnimationFrame(draw);
  });
}

function beginRoll() {
  if (state.screen !== "root" || state.kept || state.pending) return;
  const root = rollRoot();
  state.pending = root;
  if (state.skipReveal) {
    finishRoll(root);
    return;
  }
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  render();
  app.querySelector(".root-placeholder").focus({ preventScroll: true });
  playRootReveal(root, reducedMotion).then(
    () => finishRoll(root),
    (error) => {
      console.error("Spiritual-root VFX failed", error);
      finishRoll(root);
    },
  );
}

function finishRoll(root) {
  if (state.pending !== root) return;
  state.rolls += 1;
  state.history.unshift({ root, number: state.rolls });
  if (state.history.length > 30) state.history.pop();
  state.root = root;
  state.pending = null;
  render();
  announce(root.name + " revealed.");
  app.querySelector("#root-name").focus({ preventScroll: true });
}

function rollRoot() {
  const values = new Uint32Array(1);
  window.crypto.getRandomValues(values);
  const roll = (values[0] / 0x100000000) * 100;
  let boundary = 0;
  for (const root of ROOT_POOL) {
    boundary += root.chance;
    if (roll < boundary) return root;
  }
  return ROOT_POOL[ROOT_POOL.length - 1];
}

function announce(message) {
  announcer.textContent = "";
  window.requestAnimationFrame(() => { announcer.textContent = message; });
}

function updateCharacterPreview() {
  const portrait = document.querySelector("#character-portrait");
  if (!portrait) return;
  const path = PATHS[state.path];
  portrait.src = portraitPath();
  portrait.alt = portraitAlt() + " cultivator wearing " + path.label + " robes";
  document.querySelector("#character-caption").textContent = state.characterStep === "identity" ? "FORM · " + state.gender : path.label + " · " + state.gender;
  document.querySelector(".path-caption").textContent = state.characterStep === "identity" ? "Your path awaits" : path.tone;
  document.querySelector("#character-name").textContent = state.name.trim() || "Unnamed Disciple";
  app.dataset.path = state.path;
}

document.addEventListener("input", (event) => {
  if (event.target.id !== "cultivator-name") return;
  const normalizedName = event.target.value.slice(0, 24);
  if (event.target.value !== normalizedName) event.target.value = normalizedName;
  state.name = normalizedName;
  document.querySelector("#name-count").textContent = state.name.length + "/24";
  document.querySelector("#character-name").textContent = state.name.trim() || "Unnamed Disciple";
  document.querySelector("#name-error").textContent = "";
});

document.addEventListener("change", (event) => {
  if (event.target.name === "skip-root-reveal") {
    state.skipReveal = event.target.checked;
  }
  if (event.target.name === "gender") {
    state.gender = event.target.value;
    updateCharacterPreview();
  }
  if (event.target.name === "path") {
    state.path = event.target.value;
    updateCharacterPreview();
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id !== "character-form") return;
  event.preventDefault();
  const name = state.name.trim();
  if (!name) {
    document.querySelector("#name-error").textContent = "Enter a name before continuing.";
    document.querySelector("#cultivator-name").focus({ preventScroll: true });
    return;
  }
  state.name = name;
  state.characterStep = "path";
  render();
  prepareRollArt();
  announce("Name and gender set. Select a cultivation path.");
  document.querySelector('input[name="path"]:checked').focus({ preventScroll: true });
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case "continue-game":
      state.screen = "character";
      render();
      app.querySelector("#character-title").focus({ preventScroll: true });
      break;
    case "back-identity":
      state.characterStep = "identity";
      render();
      document.querySelector("#cultivator-name").focus({ preventScroll: true });
      break;
    case "seek-root":
      if (!state.name.trim()) return;
      prepareRollArt();
      state.screen = "root";
      render();
      app.querySelector(state.root ? "#root-name" : "[data-action='reroll']").focus({ preventScroll: true });
      break;
    case "back-character":
      if (state.kept || state.pending) return;
      state.screen = "character";
      state.characterStep = "path";
      render();
      document.querySelector('input[name="path"]:checked').focus({ preventScroll: true });
      break;
    case "reroll":
      beginRoll();
      break;
    case "root-history":
      openRootDialog("history", button);
      break;
    case "root-settings":
      openRootDialog("settings", button);
      break;
    case "keep":
      if (!state.root || state.kept || state.pending) return;
      state.kept = true;
      render();
      announce(state.root.name + " kept for this session.");
      document.querySelector("#root-name").focus({ preventScroll: true });
      break;
  }
});

render();
