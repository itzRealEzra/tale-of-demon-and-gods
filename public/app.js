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

const REALMS = Object.freeze([
  { name: "Mortal Realm", breakthroughQi: 100 },
  { name: "Qi Condensation Realm", breakthroughQi: 250 },
  { name: "Foundation Establishment Realm", breakthroughQi: 500 },
  { name: "Golden Core Realm", breakthroughQi: 1000 },
  { name: "Nascent Soul Realm", breakthroughQi: 2500 },
  { name: "Spirit Transformation Realm", breakthroughQi: null },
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
  qi: 0,
  spiritStones: 0,
  realmIndex: 0,
  cultivating: false,
  cultivationTimer: null,
  lastCultivationTick: 0,
  valleyCamera: 0.5,
};

const app = document.querySelector("#game");
const announcer = document.querySelector("#announcer");
const portraitGameQuery = window.matchMedia("(orientation: portrait)");
const landscapeNotice = document.querySelector("#landscape-required");
let preparedRollArt = false;
let pendingSlideDirection = "";
let previousLandscapeFocus = null;
let dialogOpener = null;
let announcementFrame = null;

function syncLandscapeAvailability(event) {
  if (event.matches) {
    endValleyDrag();
    horizontalSwipe = null;
    previousLandscapeFocus = dialogOpener ?? (app.contains(document.activeElement) ? document.activeElement : null);
    app.inert = true;
    app.querySelector("dialog[open]")?.close();
    landscapeNotice.focus({ preventScroll: true });
  } else {
    app.inert = false;
    const target = previousLandscapeFocus?.isConnected && !previousLandscapeFocus.disabled
      ? previousLandscapeFocus
      : app.querySelector("h1, .main-game-hud__realm");
    target?.focus({ preventScroll: true });
    previousLandscapeFocus = null;
  }
}

if (typeof portraitGameQuery.addEventListener === "function") portraitGameQuery.addEventListener("change", syncLandscapeAvailability);
else portraitGameQuery.addListener(syncLandscapeAvailability);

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
  clearAnnouncement();
  app.dataset.screen = state.screen;
  app.dataset.path = state.path;
  document.querySelector('meta[name="theme-color"]').content = state.screen === "main" ? "#102219" : "#f1f3f2";
  const accents = { orthodox: "#718f83", demonic: "#9a403b", unorthodox: "#53727a" };
  app.style.setProperty("--accent", accents[state.path]);
  if (state.screen === "welcome") app.innerHTML = renderWelcome();
  else if (state.screen === "character") app.innerHTML = renderCharacter();
  else if (state.screen === "main") app.innerHTML = renderMain();
  else app.innerHTML = renderRoot();
  if (pendingSlideDirection) app.dataset.slideDirection = pendingSlideDirection;
  else delete app.dataset.slideDirection;
}

function renderWelcome() {
  return `
    <section class="screen-view welcome-view" aria-labelledby="welcome-title">
      <div class="welcome-panel">
        <header class="welcome-plaque"><h1 id="welcome-title" tabindex="-1">Tale of Demon and Gods</h1></header>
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

const MAX_NAME_LENGTH = 24;
const nameSegmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

// HTML maxlength counts UTF-16 units, so it splits user-visible characters.
function limitName(value) {
  const units = nameSegmenter ? nameSegmenter.segment(value) : value;
  let name = "";
  let count = 0;
  for (const unit of units) {
    if (count === MAX_NAME_LENGTH) break;
    name += nameSegmenter ? unit.segment : unit;
    count += 1;
  }
  return { name, count };
}

function renderIdentityPanel(currentName, safeGender) {
  return [
    '<form class="creation-panel identity-panel" id="character-form" novalidate>',
    '<label class="field-label" for="cultivator-name">Enter a name</label>',
    '<input id="cultivator-name" name="cultivatorName" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Enter a name" value="' + currentName + '" aria-describedby="name-hint name-error" required>',
    '<div class="field-meta"><span id="name-hint">Up to ' + MAX_NAME_LENGTH + ' characters</span><span id="name-count">' + limitName(state.name).count + '/' + MAX_NAME_LENGTH + '</span></div>',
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
          ${state.kept ? '<button class="primary-button root-enter-world" type="button" data-action="enter-cultivation">Enter the Cultivation World <span aria-hidden="true">→</span></button>' : ""}
        </div>
      </div>
      <dialog class="root-dialog" id="root-dialog" aria-labelledby="root-dialog-title"></dialog>
    </section>`;
}

function currentRealm() {
  return REALMS[state.realmIndex];
}

function qiPerSecond() {
  return state.root ? 1 + (rootRank(state.root) - 1) * 0.5 : 0;
}

function formatQi(value) {
  return Number(value.toFixed(1)).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function renderMarketPlaque() {
  return `<button class="world-plaque world-plaque--market" type="button" data-action="world-market" aria-label="Open Market">
    <img src="./assets/ui/world-plaque.webp" alt="" width="384" height="1032" draggable="false">
    <span class="world-plaque__text"><span class="world-plaque__name world-plaque__name--vertical"></span></span>
  </button>`;
}

function renderMain() {
  const realm = currentRealm();
  const nextBreakthrough = realm.breakthroughQi === null ? "MAX" : realm.breakthroughQi;
  const active = state.cultivating;
  return `
    <section class="main-game-view" aria-label="Cultivation world">
      <header class="main-game-hud">
        <div class="main-game-hud__stones"><img class="main-game-hud__stone-icon" src="./assets/ui/spirit-stone-rail-icon.png" alt=""><span><small>Spirit Stones</small><strong><span data-hud-stones>${state.spiritStones}</span> held</strong></span></div>
        <button class="main-game-hud__realm" type="button" data-action="world-breakthrough" aria-label="Current Realm: ${realm.name}. Tap to attempt breakthrough"><small>Current Realm</small><strong data-hud-realm>${realm.name}</strong></button>
        <div class="main-game-hud__qi"><small>Inner Sea · Qi</small><strong><span data-hud-qi>${formatQi(state.qi)}</span> / <span data-hud-qi-needed>${nextBreakthrough}</span></strong><span class="main-game-hud__rate"><span data-hud-qi-rate>${formatQi(qiPerSecond())}</span> Qi / sec</span></div>
      </header>
      <div class="main-game-world" role="region" aria-label="Mountain valley. Drag left or right, or use the arrow buttons to explore." style="--valley-camera:${state.valleyCamera}">
        <div class="world-landscape">
          <img class="world-landscape__art" src="./assets/ui/main-world.webp" alt="" width="1440" height="810" draggable="false">
          <nav class="world-plaque-map" aria-label="Valley locations">
            ${renderMarketPlaque()}
          </nav>
        </div>
        <button class="world-pan-button world-pan-button--previous" type="button" data-action="world-slide-previous" aria-label="Pan valley left" ${state.valleyCamera === 0 ? "disabled" : ""}><</button>
        <button class="world-pan-button world-pan-button--next" type="button" data-action="world-slide-next" aria-label="Pan valley right" ${state.valleyCamera === 1 ? "disabled" : ""}>></button>
      </div>
      <footer class="world-cultivation-bar">
        <button class="cultivate-button${active ? " is-cultivating" : ""}" type="button" data-action="world-cultivate" aria-label="${active ? "Cultivation active" : "Start cultivating"}; ${formatQi(qiPerSecond())} Qi per second" aria-pressed="${active}" ${active ? "disabled" : ""}>
          <img src="./assets/ui/cultivate-rail-icon.png" alt="" width="768" height="768">
          <span class="visually-hidden">Cultivate</span>
        </button>
      </footer>
      <dialog class="root-dialog world-dialog" id="world-dialog" aria-labelledby="world-dialog-title"></dialog>
    </section>`;
}

function showGameDialog(dialog, trigger) {
  dialogOpener = trigger;
  dialog.addEventListener("close", () => {
    dialogOpener = null;
    if (trigger?.isConnected && !app.inert) trigger.focus({ preventScroll: true });
  }, { once: true });
  dialog.showModal();
}

// Keep Tab inside the modal, even when Close is its only control.
app.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
  const dialog = event.target.closest("dialog[open]");
  if (!dialog) return;
  const controls = dialog.querySelectorAll("button:enabled, input:enabled, a[href]");
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (first && event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

function openMarketDialog(trigger) {
  const dialog = app.querySelector("#world-dialog");
  dialog.innerHTML = `<form method="dialog"><button class="seal-button root-dialog__close" value="close" aria-label="Close dialog">×</button></form><h2 id="world-dialog-title">Market</h2><p>The stalls are ready, but no wares have been listed yet.</p><p>Spirit Stones held: <strong>${state.spiritStones}</strong></p>`;
  showGameDialog(dialog, trigger);
}

function syncMainGameUi() {
  if (state.screen !== "main") return;
  const realm = currentRealm();
  const threshold = realm.breakthroughQi;
  app.querySelector("[data-hud-stones]").textContent = String(state.spiritStones);
  app.querySelector("[data-hud-realm]").textContent = realm.name;
  app.querySelector(".main-game-hud__realm").setAttribute("aria-label", "Current Realm: " + realm.name + ". Tap to attempt breakthrough");
  app.querySelector("[data-hud-qi]").textContent = formatQi(state.qi);
  app.querySelector("[data-hud-qi-needed]").textContent = threshold === null ? "MAX" : String(threshold);
  app.querySelector("[data-hud-qi-rate]").textContent = formatQi(qiPerSecond());
  const cultivate = app.querySelector(".cultivate-button");
  if (state.cultivating && document.activeElement === cultivate) {
    app.querySelector(".main-game-hud__realm").focus({ preventScroll: true });
  }
  cultivate.disabled = state.cultivating;
  cultivate.setAttribute("aria-pressed", String(state.cultivating));
  cultivate.setAttribute("aria-label", (state.cultivating ? "Cultivation active" : "Start cultivating") + "; " + formatQi(qiPerSecond()) + " Qi per second");
  cultivate.classList.toggle("is-cultivating", state.cultivating);
}

function setValleyCamera(position, announcePosition = false) {
  const camera = Math.max(0, Math.min(1, position));
  if (camera === state.valleyCamera) return;
  const movedLeft = camera < state.valleyCamera;
  state.valleyCamera = camera;
  const world = app.querySelector(".main-game-world");
  world.style.setProperty("--valley-camera", camera);
  const previous = world.querySelector("[data-action='world-slide-previous']");
  const next = world.querySelector("[data-action='world-slide-next']");
  const focused = document.activeElement;
  previous.disabled = camera === 0;
  next.disabled = camera === 1;
  if (previous.disabled && focused === previous) next.focus({ preventScroll: true });
  if (next.disabled && focused === next) previous.focus({ preventScroll: true });
  if (announcePosition) {
    announce(camera === 0 ? "Left edge of the valley." : camera === 1 ? "Right edge of the valley." : "Valley panned " + (movedLeft ? "left." : "right."));
  }
}

function startCultivating() {
  if (state.cultivating || !state.kept || !state.root) return;
  state.cultivating = true;
  state.lastCultivationTick = performance.now();
  state.cultivationTimer = window.setInterval(() => {
    if (!state.cultivating) return;
    const now = performance.now();
    const elapsedSeconds = Math.max(0, now - state.lastCultivationTick) / 1000;
    state.lastCultivationTick = now;
    state.qi += qiPerSecond() * elapsedSeconds;
    syncMainGameUi();
  }, 250);
  syncMainGameUi();
  announce("Cultivation started. Qi is gathering each second.");
}

function openBreakthroughDialog(trigger) {
  const dialog = app.querySelector("#world-dialog");
  const realm = currentRealm();
  const nextRealm = REALMS[state.realmIndex + 1];
  const title = nextRealm ? `Break through to ${nextRealm.name}?` : "Realm mastered";
  const cost = realm.breakthroughQi;
  const canBreakThrough = cost !== null && state.qi >= cost;
  const action = canBreakThrough
    ? `<button class="primary-button world-dialog__confirm" type="button" data-action="confirm-breakthrough">Spend ${cost} Qi · Advance</button>`
    : cost === null
      ? "<p>You have reached the highest realm currently shown.</p>"
      : `<p>You need ${cost} Qi to attempt this breakthrough. Current Qi: ${formatQi(state.qi)}.</p>`;
  dialog.innerHTML = `<form method="dialog"><button class="seal-button root-dialog__close" value="close" aria-label="Close dialog">×</button></form><h2 id="world-dialog-title">${title}</h2><p>Current realm: ${realm.name}</p>${cost === null ? "" : `<p>Required: ${cost} Qi · Available: ${formatQi(state.qi)} Qi</p>`}${action}`;
  showGameDialog(dialog, trigger);
}

function completeBreakthrough() {
  const realm = currentRealm();
  const cost = realm.breakthroughQi;
  if (cost === null || state.qi < cost || !REALMS[state.realmIndex + 1]) return;
  const nextRealm = REALMS[state.realmIndex + 1];
  state.qi -= cost;
  state.realmIndex += 1;
  app.querySelector("#world-dialog").close();
  syncMainGameUi();
  announce("Breakthrough complete. You have entered the " + nextRealm.name + ".");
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
  showGameDialog(dialog, trigger);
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

function clearAnnouncement() {
  if (announcementFrame !== null) window.cancelAnimationFrame(announcementFrame);
  announcementFrame = null;
  announcer.textContent = "";
}

function announce(message) {
  clearAnnouncement();
  announcementFrame = window.requestAnimationFrame(() => {
    announcementFrame = null;
    announcer.textContent = message;
  });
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

function updateName(input) {
  const { name, count } = limitName(input.value);
  if (input.value !== name) input.value = name;
  state.name = name;
  document.querySelector("#name-count").textContent = count + "/" + MAX_NAME_LENGTH;
  document.querySelector("#character-name").textContent = name.trim() || "Unnamed Disciple";
  document.querySelector("#name-error").textContent = "";
}

document.addEventListener("input", (event) => {
  if (event.target.id === "cultivator-name" && !event.isComposing) updateName(event.target);
});

document.addEventListener("compositionend", (event) => {
  if (event.target.id === "cultivator-name") updateName(event.target);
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
  updateName(event.target.elements.cultivatorName);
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
      state.characterStep = "identity";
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
    case "enter-cultivation":
      if (!state.kept || !state.root) return;
      state.screen = "main";
      render();
      app.querySelector(state.cultivating ? ".main-game-hud__realm" : ".cultivate-button").focus({ preventScroll: true });
      announce("The cultivation valley opens. Swipe left or right to explore.");
      break;
    case "world-market":
      openMarketDialog(button);
      break;
    case "world-cultivate":
      startCultivating();
      break;
    case "world-breakthrough":
      openBreakthroughDialog(button);
      break;
    case "world-slide-previous":
      setValleyCamera(state.valleyCamera - 0.25, true);
      break;
    case "world-slide-next":
      setValleyCamera(state.valleyCamera + 0.25, true);
      break;
    case "confirm-breakthrough":
      completeBreakthrough();
      break;
  }
});

const gestureExclusions = "button, a, input, label, select, textarea, summary, dialog, [contenteditable], [role='button'], [role='slider']";
let horizontalSwipe = null;
let valleyDrag = null;
let suppressValleyClick = false;

function endValleyDrag() {
  if (!valleyDrag) return;
  const { world, pointerId, dragging, moved } = valleyDrag;
  valleyDrag = null;
  if (moved) suppressValleyClick = true;
  if (dragging) world.classList.remove("is-dragging");
  if (world.hasPointerCapture(pointerId)) world.releasePointerCapture(pointerId);
}

function useScreenAction(action) {
  const control = app.querySelector("[data-action='" + action + "']");
  if (control && !control.disabled) control.click();
}

function swipeBetweenScreens(forward) {
  pendingSlideDirection = forward ? "forward" : "backward";
  try {
    if (state.screen === "welcome" && forward) {
      useScreenAction("continue-game");
    } else if (state.screen === "character" && state.characterStep === "identity") {
      if (forward) {
        if (state.name.trim()) app.querySelector("#character-form").requestSubmit();
      } else {
        state.screen = "welcome";
        render();
        app.querySelector("#welcome-title").focus({ preventScroll: true });
      }
    } else if (state.screen === "character" && state.characterStep === "path") {
      useScreenAction(forward ? "seek-root" : "back-identity");
    } else if (state.screen === "root" && !state.pending) {
      useScreenAction(forward ? "enter-cultivation" : "back-character");
    }
  } finally {
    pendingSlideDirection = "";
  }
}

app.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressValleyClick = false;
  if (portraitGameQuery.matches || app.querySelector("dialog[open]")) return;
  if (state.screen === "main") {
    const world = event.target.closest(".main-game-world");
    if (!world || event.target.closest(".world-pan-button")) return;
    const travel = world.querySelector(".world-landscape").getBoundingClientRect().width - world.clientWidth;
    if (travel <= 0) return;
    valleyDrag = {
      world, pointerId: event.pointerId, x: event.clientX, y: event.clientY, travel,
      marker: event.target.closest(".world-plaque"), moved: false, dragging: false,
    };
    return;
  }
  if (event.target.closest(gestureExclusions)) return;
  const bounds = app.getBoundingClientRect();
  const edgeGutter = Math.max(24, bounds.width * 0.035);
  if (event.clientX - bounds.left < edgeGutter || bounds.right - event.clientX < edgeGutter) return;
  horizontalSwipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, screen: state.screen, step: state.characterStep };
});

document.addEventListener("pointermove", (event) => {
  const drag = valleyDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (portraitGameQuery.matches || state.screen !== "main" || app.querySelector("dialog[open]")) {
    endValleyDrag();
    return;
  }
  const dx = event.clientX - drag.x;
  if (!drag.dragging) {
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) >= 8) drag.moved = true;
    if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
    drag.dragging = true;
    drag.moved = true;
    drag.world.setPointerCapture(event.pointerId);
    drag.world.classList.add("is-dragging");
  }
  // Use each motion delta, so reversing at an edge pans immediately.
  setValleyCamera(state.valleyCamera - dx / drag.travel);
  drag.x = event.clientX;
});

document.addEventListener("pointerup", (event) => {
  if (valleyDrag?.pointerId === event.pointerId) {
    const drag = valleyDrag;
    if (!drag.dragging && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 8) drag.moved = true;
    endValleyDrag();
    // A touch pan may prevent the browser's synthesized click. Treat a
    // stationary lift on the same plaque as a tap, and ignore any duplicate.
    if (event.pointerType === "touch" && drag.marker && !drag.moved
      && !portraitGameQuery.matches && !app.querySelector("dialog[open]")
      && drag.marker.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      suppressValleyClick = true;
      drag.marker.click();
    }
    return;
  }
  const swipe = horizontalSwipe;
  if (!swipe || swipe.pointerId !== event.pointerId) return;
  horizontalSwipe = null;
  if (portraitGameQuery.matches || swipe.screen !== state.screen || swipe.step !== state.characterStep || app.querySelector("dialog[open]")) return;
  const deltaX = event.clientX - swipe.x;
  const deltaY = event.clientY - swipe.y;
  if (Math.abs(deltaX) < 44 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
  swipeBetweenScreens(deltaX < 0);
});

document.addEventListener("pointercancel", (event) => {
  if (valleyDrag?.pointerId === event.pointerId) endValleyDrag();
  if (horizontalSwipe?.pointerId === event.pointerId) horizontalSwipe = null;
});

// Touch starts with implicit capture on the touched element. Taking capture
// from it is expected; only a later loss of the camera's own capture ends it.
app.addEventListener("lostpointercapture", (event) => {
  if (valleyDrag?.world === event.target && valleyDrag.pointerId === event.pointerId) endValleyDrag();
});

app.addEventListener("click", (event) => {
  if (!suppressValleyClick || !event.detail) return;
  suppressValleyClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

app.addEventListener("focusin", (event) => {
  const marker = event.target.closest(".world-plaque");
  if (!marker || !marker.matches(":focus-visible")) return;
  const world = marker.closest(".main-game-world").getBoundingClientRect();
  const plaque = marker.getBoundingClientRect();
  if (plaque.left < world.left + 8 || plaque.right > world.right - 8) setValleyCamera(0.5);
});

render();
if (portraitGameQuery.matches) syncLandscapeAvailability(portraitGameQuery);
