import "./cultivation-engine.js?v=meridian-2";
import { loadBootBytes, makeAssetJobs, runWelcomeBoot } from "./welcome-boot.js?v=boot-1";
import { rootRitualTiming, breakthroughTiming, breakthroughPhase, warmInk, newInkPlayback, nextInkFrame, realmBand, mountDantian } from "./root-ritual.js?v=root-studio-audio-1-boot-1";

// Keep the chronicle playable even if the optional sound engine cannot load.
let gameAudio = null;
let audioUnavailable = false;
function gameSettingsButton() {
  return `<button class="ink-tool game-settings-trigger" type="button" data-action="game-settings" aria-label="Settings" title="Settings" aria-haspopup="dialog" aria-controls="game-settings-dialog"><img src="${INK}settings.webp?v=chronicle-2" alt=""></button>`;
}
function soundSetting() {
  return `<div class="settings-sound-row">
    <button class="settings-sound-button" type="button" data-action="toggle-sound" aria-pressed="false" aria-describedby="settings-sound-state" disabled>Game sound</button>
    <span class="settings-sound-state" id="settings-sound-state" aria-live="polite">Loading audio</span>
  </div>`;
}
function syncSoundControl() {
  const b=app.querySelector("[data-action='toggle-sound']");
  if (!b) return;
  const on=!audioUnavailable && !(gameAudio?.muted ?? false) && gameAudio?.status==="playing";
  const label=audioUnavailable ? "Audio unavailable" : on ? "Mute game sound" : gameAudio?.muted ? "Unmute game sound" : gameAudio?.status==="retry" ? "Retry game sound" : "Enable game sound";
  const status=app.querySelector("#settings-sound-state");
  const state=audioUnavailable ? "unavailable" : on ? "on" : gameAudio?.muted ? "off" : gameAudio?.status==="retry" ? "retry" : !gameAudio ? "loading" : "ready";
  const text={ unavailable:"Unavailable", on:"On", off:"Muted", retry:"Retry to enable", loading:"Loading audio", ready:"Ready to enable" }[state];
  if (status && status.textContent!==text) status.textContent=text;
  b.dataset.audioState=state;
  b.setAttribute("aria-pressed",String(on));
  b.title=label;
  b.disabled=audioUnavailable || !gameAudio;
}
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
  { id: "cloud", color: "#72909a", name: "Azure Cloud Root", grade: "Common", affinity: "Wind · Water", chance: 40, description: "A quiet current gathers where others see only empty air." },
  { id: "flame", color: "#a6786c", name: "Vermilion Flame Root", grade: "Uncommon", affinity: "Fire", chance: 30, description: "A stubborn spark answers the pulse beneath your ribs." },
  { id: "frost", color: "#8195a7", name: "Frost Moon Root", grade: "Rare", affinity: "Ice · Yin", chance: 18, description: "Cold light settles into the meridians with patient precision." },
  { id: "mountain", color: "#a5916d", name: "Golden Mountain Root", grade: "Epic", affinity: "Earth · Metal", chance: 9, description: "A heavy, steady force takes shape like a peak above the clouds." },
  { id: "heaven", color: "#769084", name: "Fivefold Heaven Root", grade: "Heavenly", affinity: "Five Elements", chance: 2.5, description: "Five currents turn together, each one holding the others in balance." },
  { id: "star", color: "#867892", name: "Primordial Star Root", grade: "Mythic", affinity: "Void · Stars", chance: 0.5, description: "An ancient light wakes beyond the reach of ordinary senses." },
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
  spiritStones: 0,
  valleyCamera: 0.5,
  valleyFramed: true,
  valleyHintSeen: false,
};

const app = document.querySelector("#game");
const announcer = document.querySelector("#announcer");
// The tap fallback and screen transitions intentionally move focus. Keep
// that focus for navigation, but don't carry a keyboard ring over a tap.
const gameDocument = document.documentElement;
function markPointerInput(event) {
  if (event.isTrusted && event.target.closest?.("#game")) gameDocument.dataset.gameInput = "pointer";
}
document.addEventListener("pointerdown", markPointerInput, {capture:true, passive:true});
document.addEventListener("touchstart", markPointerInput, {capture:true, passive:true});
document.addEventListener("keydown", event => {
  if (event.isTrusted && !["Shift","Control","Alt","Meta"].includes(event.key)) delete gameDocument.dataset.gameInput;
}, true);

function isAppleMobile() {
  const { userAgent, platform, maxTouchPoints } = navigator;
  // iPadOS can report a desktop Mac user agent. A multi-touch Mac report
  // identifies that iPad without putting Windows touch PCs in portrait mode.
  return /iPad|iPhone|iPod/i.test(userAgent) || /iPad|iPhone|iPod/i.test(platform)
    || (/Macintosh/i.test(userAgent) && /^Mac/i.test(platform) && maxTouchPoints > 1);
}

const iosGame = isAppleMobile();
document.documentElement.dataset.gameLayout = iosGame ? "ios" : "desktop";
const portraitGameQuery = window.matchMedia("(orientation: portrait)");
const orientationNotice = document.querySelector("#orientation-required");
if (iosGame) {
  orientationNotice.querySelector("h2").textContent = "Turn your device upright";
  orientationNotice.querySelector("p").textContent = "Tale of Demon and Gods is played in portrait on iPhone and iPad.";
}
let preparedRollArt = false;
let previousOrientationFocus = null;
let announcementFrame = null;
let dialogOpener = null;
let portraitWidth = 0;
// A focused HUD control must never change the Valley painting's saved camera.
function restoreScreenFocus(target) {
  target?.focus({ preventScroll: true });
}

function syncGameOrientation() {
  if (app.dataset.screen === "loading") return;
  const viewportIsPortrait = portraitGameQuery.matches;
  if (viewportIsPortrait) portraitWidth = window.innerWidth;
  // A keyboard can shorten the layout viewport without rotating the phone.
  const typingName = document.activeElement?.id === "cultivator-name";
  const portrait = viewportIsPortrait || (iosGame && typingName && Math.abs(window.innerWidth - portraitWidth) <= 1);
  const blocked = portrait !== iosGame;
  if (blocked === app.inert) return;
  if (blocked) {
    endValleyDrag();
    previousOrientationFocus = dialogOpener ?? (app.contains(document.activeElement) ? document.activeElement : null);
    app.inert = true;
    app.querySelector("dialog[open]")?.close();
    app.hidden = true;
    orientationNotice.hidden = false;
    orientationNotice.focus({ preventScroll: true });
  } else {
    orientationNotice.hidden = true;
    app.hidden = false;
    app.inert = false;
    const target = previousOrientationFocus?.isConnected && !previousOrientationFocus.disabled
      ? previousOrientationFocus
      : app.querySelector("h1, .main-game-world");
    restoreScreenFocus(target);
    previousOrientationFocus = null;
  }
  gameAudio?.blocked(app.inert);
  syncValleyReady();
  syncRootPlayback();
  syncHallVisibility();
  syncPaintedActor();
}

if (typeof portraitGameQuery.addEventListener === "function") portraitGameQuery.addEventListener("change", syncGameOrientation);
else portraitGameQuery.addListener(syncGameOrientation);
window.addEventListener("resize", syncGameOrientation, { passive: true });

function prepareRollArt() {
  if (preparedRollArt) return;
  preparedRollArt = true;
  void warmArt([ROOT_STAGE, INK + "root-relic.webp?v=chronicle-2", ...ROOT_POOL.map(rootArt)]);
  if (!reducedMotion.matches && !state.skipReveal) {
    void warmInk("root").ready.then(() => globalThis.RootInkVfx?.warm())
      .catch(error => console.error("Root reroll art failed to preload.",error));
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

const CHARACTERS = "./assets/cultivators/";
const INK_CHARACTERS = "./assets/gemini/ink-characters/";
const INK_CHARACTER_VERSION = "?v=rain-characters-1";
const MEDITATION_CHARACTERS = "./assets/rework/characters/";
function portraitKey() {
  return state.path + "-" + state.gender;
}
function portraitPath(path = state.path, gender = state.gender) {
  return INK_CHARACTERS + path + "-" + gender + "-stand.webp" + INK_CHARACTER_VERSION;
}
function legacyPortraitPath(path = state.path, gender = state.gender) {
  return CHARACTERS + path + "-" + gender + ".webp?v=front-facing-r4";
}

function portraitAlt() {
  return state.gender === "female" ? "Female" : "Male";
}

function formatChance(chance) {
  return Number.isInteger(chance) ? chance + "%" : chance.toFixed(1) + "%";
}

function render() {
  detachPaintedActor();
  clearAnnouncement();
  gameAudio?.scene(state.screen);
  if (app.dataset.screen !== state.screen) {
    app.dataset.screen = state.screen;
    // Carry the scene's edge color into mobile browser chrome.
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(app).getPropertyValue("--lacquer").trim();
  }
  app.dataset.path = state.path;
  app.dataset.gender = state.gender;
  if (state.screen === "welcome") app.innerHTML = renderWelcome();
  else if (state.screen === "character") app.innerHTML = renderCharacter();
  else if (state.screen === "main") app.innerHTML = renderMain();
  else if (state.screen === "cultivation") {
    app.innerHTML = renderCultivation();
    prepareHallWindowRain();
  }
  else {
    const scroll = app.querySelector(".root-content")?.scrollTop ?? 0;
    app.innerHTML = renderRoot();
    // Foreground controls can scroll in zoomed views; the sanctuary always fills the screen.
    if (scroll) app.querySelector(".root-content").scrollTop = scroll;
  }
  if (state.screen !== "root") {
    if (state.screen !== "main") app.insertAdjacentHTML("beforeend",gameSettingsButton());
    app.insertAdjacentHTML("beforeend",'<dialog class="root-dialog game-settings-dialog" id="game-settings-dialog" aria-labelledby="game-settings-title"></dialog>');
  }
  syncSoundControl();
  bindPaintedActor();
}

const INK = "./assets/rework/ui/";
const SCENES = "./assets/rework/opening/";
const RAIN_GATE_WELCOME = "./assets/gemini/rain-gate-welcome.webp?v=rain-ink-1";
const EMBLEMS = "./assets/rework/sigils/";
function sceneArt(scene) {
  if (scene === "welcome" && iosGame) return RAIN_GATE_WELCOME;
  return SCENES + scene + (iosGame ? "-tall" : "") + ".webp?v=chronicle-2";
}

const warmedArtwork = new Map();
// Start every playable scene's image requests at boot; keep decoded images alive
// so opening a panel later does not trigger its first visible fetch.
function warmArt(paths) {
  const jobs = [];
  for (const src of new Set(paths)) {
    const existing = warmedArtwork.get(src);
    if (existing) { jobs.push(existing.ready); continue; }
    const art = new Image();
    art.decoding = "async";
    art.fetchPriority = "low";
    let settle;
    const ready = new Promise(resolve => { settle = resolve; });
    const finish = async success => {
      const record = warmedArtwork.get(src);
      if (!record || record.settled) return;
      record.settled = true;
      if (success && typeof art.decode === "function") {
        try { await art.decode(); } catch { /* A loaded image may already be decoded. */ }
      }
      settle(success);
    };
    warmedArtwork.set(src, { art, ready, settled: false });
    art.onload = () => { void finish(true); };
    art.onerror = () => { void finish(false); };
    art.src = src;
    if (art.complete) void finish(Boolean(art.naturalWidth));
    jobs.push(ready);
  }
  return Promise.all(jobs);
}


// Current drawings stay visible until an optional recast has decoded at its
// registered size. The native DOM picture remains the accessibility/fallback path.
const ACTOR_RECAST_DIRECTORY = "./assets/gemini/ink-characters-recast/";
const recastStanding = Object.freeze([
  "orthodox-female", "orthodox-male", "demonic-female", "demonic-male", "unorthodox-female", "unorthodox-male"
]);
// Measured on the registered 576 x 648 recast paintings, not inferred from old poses.
const recastSeatedWaists = Object.freeze(Object.fromEntries(Object.entries({
  "orthodox-female":[.50073,.70801], "orthodox-male":[.49913,.72068],
  "demonic-female":[.50054,.69883], "demonic-male":[.49966,.71656],
  "unorthodox-female":[.50035,.71522], "unorthodox-male":[.50057,.72365]
}).map(([key,[x,y]]) => [key,[x*576,y*648]])));
let paintedActor = null;
let paintedActorModule = null;
function warmPaintedActor() {
  if (!paintedActorModule) paintedActorModule = import("./hall-actor.js?v=ink-recast-1").catch(() => {
    paintedActorModule = null;
    return null;
  });
  return paintedActorModule;
}

function recastPainting(key, pose) {
  const seated = pose === "seated";
  if (!(seated ? Object.hasOwn(recastSeatedWaists, key) : recastStanding.includes(key))) return null;
  return ACTOR_RECAST_DIRECTORY + key + "-" + pose + ".webp?v=ink-recast-1";
}

// A visible actor must not wait for the low-priority, whole-game artwork warmup.
// Only usable images are retained. A new visit can retry a failed request.
const requestedRecasts = new Map();
function requestRecast(src, pose, priority = "low") {
  const existing = requestedRecasts.get(src);
  if (existing) {
    if (priority === "high") existing.image.fetchPriority = "high";
    return existing.ready;
  }
  const image = new Image();
  image.fetchPriority = priority;
  const [width,height] = pose === "seated" ? [576,648] : [512,768];
  let resolve;
  const ready = new Promise(done => { resolve = done; });
  const record = { image, ready };
  requestedRecasts.set(src,record);
  let finished = false;
  function finish(loaded) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    image.onload = image.onerror = null;
    const valid = loaded && image.naturalWidth === width && image.naturalHeight === height;
    if (!valid && requestedRecasts.get(src) === record) requestedRecasts.delete(src);
    resolve(Boolean(valid));
  }
  // onload provides intrinsic dimensions: no detached decode() dependency.
  image.onload = () => finish(true);
  image.onerror = () => finish(false);
  const timeout = setTimeout(() => finish(false),30000);
  image.src = src;
  if (image.complete && image.naturalWidth) finish(true);
  return ready;
}

function releaseActorRenderer(binding) {
  binding.renderer?.destroy();
  binding.renderer = null;
  binding.host.dataset.actorMode = "static";
  binding.image.classList.remove("painted-actor-source-hidden");
}

function detachPaintedActor() {
  if (!paintedActor) return;
  clearTimeout(paintedActor.fallbackTimer);
  paintedActor.events.abort();
  releaseActorRenderer(paintedActor);
  paintedActor = null;
}

function positionPaintedSeat(image, key) {
  const kind = image.dataset.actorPaint;
  const waist = kind === "recast" ? recastSeatedWaists[key] :
    kind === "legacy" ? legacyLowerBelly[key] : lowerBelly[key];
  const figure = image.closest(".hall-figure");
  if (!waist || !figure) return;
  for (const [property, value] of Object.entries(hallSeatRegistration(waist,kind,key))) {
    figure.style.setProperty(property, value);
  }
}

function activateRecast(binding) {
  if (!binding.recastReady || binding.recastUsed || (binding.pose === "seated" && hallFx)) return;
  binding.recastUsed = true;
  const { image, key, pose } = binding;
  releaseActorRenderer(binding);
  // Keep both prior generations available if the main image request is interrupted.
  image.dataset.paintFallback = pose === "seated" ? meditationPose() : portraitPath();
  image.dataset.paintLegacy = pose === "seated" ? legacyMeditationPose() : legacyPortraitPath();
  image.dataset.actorPaint = "recast";
  image.src = binding.recast;
  if (pose === "seated") positionPaintedSeat(image, key);
}

function upgradeActorThumbnail(image) {
  const key = image.dataset.actorThumbnail;
  const src = recastPainting(key, "standing");
  if (!src || image.dataset.actorPaint === "recast") return;
  void requestRecast(src,"standing").then(loaded => {
    if (!loaded || !image.isConnected ||
        image.dataset.actorThumbnail !== key || image.dataset.actorPaint === "recast") return;
    const [path, gender] = key.split("-");
    image.dataset.paintFallback = portraitPath(path, gender);
    image.dataset.paintLegacy = legacyPortraitPath(path, gender);
    image.dataset.actorPaint = "recast";
    image.src = src;
  });
}

function bindPaintedActor() {
  const pose = state.screen === "cultivation" ? "seated" : "standing";
  const image = app.querySelector(pose === "seated" ? ".hall-character" : "#character-portrait");
  if (!image) return;
  const host = image.nextElementSibling;
  if (!host?.classList.contains("painted-actor")) return;
  const key = portraitKey();
  if (paintedActor?.image === image && paintedActor.key === key) return;
  detachPaintedActor();
  const recast = recastPainting(key, pose);
  const binding = paintedActor = { image, host, key, pose, recast, events: new AbortController() };
  image.addEventListener("load", syncPaintedActor, { signal: binding.events.signal });
  if (recast) {
    // Keep the old native picture visible instead of compiling two WebGL actors
    // back-to-back. A slow/failed new painting may still animate the fallback.
    binding.waitingForPaint = true;
    binding.fallbackTimer = setTimeout(() => {
      if (paintedActor !== binding) return;
      binding.waitingForPaint = false;
      syncPaintedActor();
    }, 1500);
    void requestRecast(recast,pose,"high").then(loaded => {
      clearTimeout(binding.fallbackTimer);
      if (paintedActor !== binding || !image.isConnected) return;
      binding.waitingForPaint = false;
      binding.recastReady = loaded;
      syncPaintedActor();
    });
  }
  if (pose === "standing") app.querySelectorAll("[data-actor-thumbnail]").forEach(upgradeActorThumbnail);
  syncPaintedActor();
}

function actorCanMove() {
  return typeof window.WebGL2RenderingContext === "function" && !document.hidden && !app.inert &&
    !app.querySelector("dialog[open]") && !reducedMotion.matches;
}

function actorLandmark({ image, key, pose }) {
  if (pose === "standing") return { x: .5, y: .63 };
  const kind = image.dataset.actorPaint;
  const [x,y] = (kind === "recast" ? recastSeatedWaists : kind === "legacy" ? legacyLowerBelly : lowerBelly)[key];
  return { x:x/576, y:y/648 };
}

function syncPaintedActor() {
  const binding = paintedActor;
  if (!binding?.image.isConnected) return;
  activateRecast(binding);
  const active = actorCanMove();
  const { image, host, pose } = binding;
  // The optional image and its renderer are independent: a usable prior pose
  // stays visible while either one is still loading.
  if (binding.renderer) {
    binding.renderer.sync({
      active,
      reduced: reducedMotion.matches,
      cultivating: Boolean(binding.cultivating),
      breakthrough: pose === "seated" ? image.closest(".cultivation-view")?.dataset.phase || false : false
    });
    return;
  }
  if (!active || binding.waitingForPaint || binding.mounting || binding.unavailable || !image.complete || !image.naturalWidth) return;
  const source = image.currentSrc, requested = image.getAttribute("src");
  if (source && source !== image.src) return; // A source swap has not painted the new resource yet.
  binding.mounting = true;
  void warmPaintedActor().then(module => {
    binding.mounting = false;
    if (paintedActor !== binding || !image.isConnected || !actorCanMove()) return;
    if (source !== image.currentSrc || requested !== image.getAttribute("src") || !image.complete) { syncPaintedActor(); return; }
    if (!module) { binding.unavailable = true; return; }
    try {
      binding.renderer = module.mountHallActor({
        image, host, ...actorLandmark(binding), mode:pose,
        onMode: mode => image.classList.toggle("painted-actor-source-hidden", mode === "webgl")
      });
    } catch { binding.unavailable = true; }
    if (binding.renderer) syncPaintedActor();
    else binding.unavailable = true;
  });
}

function renderWelcome() {
  const hasNameDraft = Boolean(state.name.trim());
  return `
    <section class="screen-view welcome-view" aria-labelledby="welcome-title" style="--opening-art:url('${sceneArt("welcome")}')">
      <header class="title-brush">
        <h1 id="welcome-title" tabindex="-1">
          <span>Tale of</span> Demon <em>and</em> Gods
        </h1>
        <img class="mountain-chop" src="${INK}title-seal.webp?v=chronicle-2" alt="" aria-hidden="true">
      </header>
      <nav class="title-menu" aria-label="Game menu">
        <button class="ink-command welcome-continue${hasNameDraft ? " welcome-continue--draft" : ""}" type="button" data-action="continue-game">${hasNameDraft ? "Continue Character Setup" : "Create a Cultivator"}</button>
      </nav>
      <details class="welcome-notes">
        <summary class="ink-tool" title="Patch Notes" aria-label="Patch Notes">
          <img src="${INK}notes.webp?v=chronicle-2" alt=""><span class="visually-hidden">Patch Notes</span>
        </summary>
        <div class="notes-leaf" tabindex="0" role="region" aria-labelledby="notes-title">
          <h2 id="notes-title">Patch Notes</h2>
          <ul>
            <li>The rain-gate painting and the opening, character, Root, Valley, Market and Inner Hall interfaces now share a weathered ink-and-jade palette.</li>
            <li>The Valley and Inner Hall are painted in separate image layers. On iOS, swipe to explore the map and tap Center to return.</li>
            <li>Sound on/off remembers your choice. Music, room ambience and action cues begin after you interact.</li>
            <li>Reroll freely until you keep a root. Each of the six roots now has its own reveal.</li>
            <li>Breakthrough ceremonies shift from silver to jade, lapis, violet, and rose-gold as your realm advances.</li>
          </ul>
        </div>
      </details>
    </section>
  `;
}

function renderCharacter() {
  const identity = state.characterStep === "identity";
  const back = identity ? "back-welcome" : "back-identity";
  const backLabel = identity ? "Back to title" : "Name &amp; Gender";
  return `
    <section class="screen-view character-view" aria-labelledby="character-title">
      <button class="ink-tool return-control" type="button" data-action="${back}" aria-label="${backLabel}" title="${backLabel}">
        <img src="${INK}back.webp?v=chronicle-2" alt="">
      </button>
      <header class="chapter-heading">
        <h1 id="character-title" tabindex="-1">${identity ? "Character Creation" : "Choose Your Path"}</h1>
        <div class="step-track" role="progressbar" aria-label="Character creation progress" aria-valuemin="1" aria-valuemax="2"
             aria-valuenow="${identity ? 1 : 2}" aria-valuetext="${identity ? "Step 1 of 2: Name and gender" : "Step 2 of 2: Cultivation path"}">
          <span class="${identity ? "active" : ""}">Identity</span>
          <span class="${identity ? "" : "active"}">Path</span>
        </div>
      </header>
      <aside class="cultivator-display" aria-label="Cultivator preview">
        <div class="portrait-stage">
          <img id="character-portrait" src="${portraitPath()}" data-paint-fallback="${legacyPortraitPath()}" alt="${portraitAlt()} cultivator wearing ${PATHS[state.path].label} robes" width="512" height="768" fetchpriority="high" draggable="false" data-actor-paint="original">
          <div class="painted-actor creation-actor-webgl" data-actor-mode="static" aria-hidden="true"></div>
        </div>
      </aside>
      ${identity ? renderIdentityPanel() : renderPathPanel()}
    </section>`;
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

function renderIdentityPanel() {
  const { count } = limitName(state.name);
  return `
    <form class="creation-panel identity-panel" id="character-form" novalidate>
      <fieldset class="choice-fieldset gender-fieldset">
        <legend class="visually-hidden">Select gender</legend>
        <div class="choice-row" role="radiogroup" aria-label="Gender">
          ${["female", "male"].map((gender) => `
            <label class="medallion choice-card">
              <input class="visually-hidden" type="radio" name="gender" value="${gender}" ${gender === state.gender ? "checked" : ""}>
              <span class="medallion-art"><img src="${portraitPath(state.path, gender)}" data-paint-fallback="${legacyPortraitPath(state.path, gender)}" data-actor-thumbnail="${state.path}-${gender}" alt=""></span>
              <span>${gender === "female" ? "Female" : "Male"}</span>
            </label>`).join("")}
        </div>
      </fieldset>
      <div class="inscription">
        <label class="field-label" for="cultivator-name">Cultivator Name</label>
        <div class="name-line">
          <input id="cultivator-name" name="cultivatorName" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Enter a name"
            value="${escapeHtml(state.name)}" aria-describedby="name-hint name-error" required>
          <span id="name-count" aria-hidden="true">${count}/${MAX_NAME_LENGTH}</span>
        </div>
        <span id="name-hint" class="visually-hidden">Up to ${MAX_NAME_LENGTH} characters</span>
        <p class="field-error" id="name-error" aria-live="polite"></p>
      </div>
      <button class="ink-command form-submit" type="submit">Select Path</button>
    </form>`;
}

function renderPathPanel() {
  return `
    <section class="creation-panel path-panel" id="path-panel" aria-label="Select Path">
      <fieldset class="choice-fieldset path-fieldset">
        <legend class="visually-hidden">Cultivation path</legend>
        <div class="path-options" role="radiogroup" aria-label="Cultivation path">
          ${Object.entries(PATHS).map(([id, path]) => `
            <label class="medallion path-option path-option--${id}">
              <input class="visually-hidden" type="radio" name="path" value="${id}" ${state.path === id ? "checked" : ""}>
              <span class="medallion-art"><img class="path-option__art" src="${EMBLEMS}path-${id}.webp?v=chronicle-2" alt=""></span>
              <span class="path-option__name">${path.label}</span>
            </label>`).join("")}
        </div>
      </fieldset>
      <div class="inscription">
        <bdi id="character-name">${escapeHtml(state.name)}</bdi>
        <span class="path-caption" aria-live="polite">${PATHS[state.path].tone}</span>
        <p class="creation-note">All paths share the same root odds.</p>
      </div>
      <button class="ink-command form-submit" type="button" data-action="seek-root">Seek a Root</button>
    </section>`;
}

const ROOT_REROLL = "./assets/root-reroll/";
const ROOT_ART_FILES = Object.freeze({
  cloud: "azure_cloud",
  flame: "vermilion_flame",
  frost: "frost_moon",
  mountain: "golden_mountain",
  heaven: "fivefold_heaven",
  star: "primordial_star",
});
const ROOT_STAGE = ROOT_REROLL + "vfx/sanctuary_stage.jpg?v=root-gemini-pack-2";
function rootArt(root) {
  return ROOT_REROLL + "roots/" + ROOT_ART_FILES[root.id] + ".webp?v=root-gemini-pack-2";
}
function rootThumb(root) {
  return rootArt(root);
}

function rootRank(root) {
  return ROOT_POOL.indexOf(root) + 1;
}

function renderRoot() {
  const busy = Boolean(state.pending);
  const root = state.root;
  const rank = root ? rootRank(root) : 0;
  const tools = {
    "back-character": '<img src="' + INK + 'back.webp?v=chronicle-2" alt="">',
    "root-history": '<img src="' + INK + 'history.webp?v=chronicle-2" alt="">',
    "root-settings": '<img src="' + INK + 'settings.webp?v=chronicle-2" alt="">',
  };
  const tool = (action, label) => `<button class="ink-tool" type="button" data-action="${action}" aria-label="${label}" title="${label}" ${busy ? "disabled" : ""}>${tools[action]}</button>`;
  const actions = state.kept
    ? '<button class="ink-command root-enter-world" type="button" data-action="enter-cultivation">Enter the Valley</button>'
    : `<button class="ink-command" type="button" data-action="reroll" ${busy ? "disabled" : ""}>${root ? "Reroll Root" : "Roll Root"}</button>
      ${root ? `<button class="ink-command" type="button" data-action="keep" ${busy ? "disabled" : ""}>Keep Root</button>` : ""}`;
  const reading = busy
    ? '<p class="root-reading-title roll-status" tabindex="-1" role="status">Gathering qi…</p>'
    : root
      ? `<p class="root-grade">${root.grade} <span aria-label="${rank} of 6 stars">${"★".repeat(rank)}</span></p>
         <h2 class="root-reading-title" id="root-name" tabindex="-1">${root.name}</h2>
         <p class="root-affinity">${root.affinity} · ${formatChance(root.chance)} odds</p>
         ${state.kept ? '<strong class="kept-stamp">Kept for this session</strong>' : `<p class="root-description">${root.description}</p>`}`
      : `<p class="root-reading-title">Awaken your spiritual root</p>
         <p class="root-description">Reroll freely until you keep one.</p>`;
  return `
    <section class="screen-view root-view" aria-labelledby="root-title">
      <div class="root-world" aria-hidden="true">
        <img class="root-stage" src="${ROOT_STAGE}" alt="" fetchpriority="high" width="960" height="540">
        ${busy ? '<canvas class="root-ritual" width="960" height="540"></canvas>' : ""}
      </div>
      <div class="root-content">
        <header class="root-header">
          <div class="root-tools root-tools--left">
            ${state.kept ? "" : tool("back-character", "Edit cultivator")}
          </div>
          <div class="root-title-group">
            <h1 id="root-title" tabindex="-1">Spiritual Roots</h1>
            <p>${state.rolls} ${state.rolls === 1 ? "roll" : "rolls"}</p>
          </div>
          <div class="root-tools root-tools--right" role="group" aria-label="Roll tools">
            ${tool("root-history", "Roll history")}
            ${tool("root-settings", "Settings")}
          </div>
        </header>
        <div class="root-rite">
          <div class="root-focus" aria-hidden="true">
            <div class="root-emblem">
              ${root ? `<img class="root-showcase" src="${rootArt(root)}" alt="" width="420" height="420">`
                : `<img class="root-relic" src="${INK}root-relic.webp?v=chronicle-2" alt="">`}
            </div>
          </div>
          <div class="root-reading">${reading}</div>
          <div class="root-actions" role="group" aria-label="Root actions">${actions}</div>
        </div>
      </div>
      <dialog class="root-dialog" id="root-dialog" aria-labelledby="root-dialog-title"></dialog>
    </section>`;
}

const WORLD = "./assets/rework/world/";
const overview = WORLD + "valley-basin.webp?v=chronicle-2";
const valleyArchitecture = WORLD + "valley-structures.webp?v=chronicle-2";
const valleyRidges = {middle: WORLD+"valley-shoulder.webp?v=chronicle-2", near: WORLD+"valley-threshold.webp?v=chronicle-2"};
const valleyRail = WORLD+"valley-rail.webp?v=chronicle-2";
const hallSeal = WORLD+"hall-seal.webp?v=chronicle-2";
// The Valley holds no interactive buildings: its only doorway is the HUD seal.

const spiritStoneArt = "./assets/ui/spirit-stones-celadon.png?v=valley-ui-3";
const marketPlaqueArt = WORLD + "market-plaque.webp?v=market-1";
const MARKET_PELLET_PRICE = 1;
const MARKET_PELLET_QI = 25;
// Slot metadata retains the original 1672 x 941 planning grid [center x, ground y,
// width]. Reserved slots are metadata only, without art, hit targets or requests.
const valleyPlanes = [
  { depth: "far", slots: [
    [523,244,109], [1248,292,90], [389,390,143], [1443,440,106],
  ] },
  { depth: "middle", slots: [
    [836,445,136], [636,468,123], [1072,477,103], [1214,547,110], [349,554,102],
  ] },
  { depth: "near", slots: [
    [766,587,117], [179,603,126], [997,665,165], [1290,662,99], [585,755,113], [1464,784,101],
  ] },
];
const hallBackdrop = WORLD+"far-peaks.webp?v=chronicle-2";
const hallBackground = WORLD + (iosGame ? "chamber-tall.webp?v=chronicle-2" : "chamber-wide.webp?v=chronicle-2");
const hallMat = WORLD+"rush-mat.webp?v=chronicle-2";

// Preload only the orientation-specific production derivative on the route
// to the scene. The original scene survives any absent, late or bad image.
const RAIN_INK_SCENES = Object.freeze({
  valley: { file:"jade-valley-wide.webp", width:2560, height:1440 },
  hall: iosGame
    ? { file:"inner-hall-portrait.webp", width:1440, height:2560 }
    : { file:"inner-hall-landscape-crop.webp", width:2560, height:1440 },
});
// Activate only a verified production painting. Native source coordinates
// name where the opaque cloth rests; the figure is not part of the image.
const STONE_HALL = {
  portrait: {file:"inner-hall-stone-chamber.webp", width:672, height:1454, contact:[336,974]},
  landscape: {file:"inner-hall-stone-chamber-wide.webp", width:1344, height:756, contact:[672,510]}
};
let stoneHallLoad = null;
function prepareStoneHall(priority = "low") {
  const spec = STONE_HALL[iosGame ? "portrait" : "landscape"];
  if (!spec?.width || !spec.height) return;
  if (stoneHallLoad) {
    if (priority === "high") stoneHallLoad.image.fetchPriority = priority;
    return;
  }
  const image = new Image();
  image.className = "hall-background stone-hall-paint";
  image.alt = "";
  image.draggable = false;
  image.setAttribute("aria-hidden","true");
  image.fetchPriority = priority;
  const record = stoneHallLoad = {image,spec,ready:false};
  let finished = false;
  const finish = loaded => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    image.onload = image.onerror = null;
    if (!loaded || image.naturalWidth !== spec.width || image.naturalHeight !== spec.height) {
      if (stoneHallLoad === record) stoneHallLoad = null;
      return;
    }
    record.ready = true;
    syncStoneHall();
  };
  image.onload = () => finish(true);
  image.onerror = () => finish(false);
  const timeout = setTimeout(() => finish(false),16000);
  image.src = "./assets/gemini/rain-ink-environments/" + spec.file + "?v=stone-chamber-1";
  if (image.complete && image.naturalWidth) finish(true);
}
function syncStoneHall(view) {
  if (state.screen !== "cultivation" || !stoneHallLoad?.ready || hallFx || document.hidden || app.inert ||
      app.querySelector("dialog[open]")) return;
  view ??= app.querySelector(".cultivation-view");
  if (!view?.isConnected || view.dataset.hallArt === "stone-floor") return;
  const target = view.querySelector(".rain-ink-hall-paint") ?? view.querySelector(".hall-chamber");
  if (!target) return;
  const {image,spec} = stoneHallLoad;
  const [x,y] = spec.contact;
  view.style.setProperty("--hall-floor-x",100*x/spec.width + "%");
  view.style.setProperty("--hall-floor-y",100*y/spec.height + "%");
  target.after(image);
  view.dataset.hallArt = "stone-floor";
  image.onerror = () => {
    if (stoneHallLoad?.image === image) stoneHallLoad = null;
    image.remove();
    view.style.removeProperty("--hall-floor-x");
    view.style.removeProperty("--hall-floor-y");
    if (view.querySelector(".rain-ink-hall-paint")) view.dataset.hallArt = "rain-ink";
    else {
      delete view.dataset.hallArt;
      if (view.isConnected) mountRainInkScene("hall",view);
    }
  };
}

const rainInkSceneLoads = new Map();
function prepareRainInkScene(key) {
  if (rainInkSceneLoads.has(key)) return rainInkSceneLoads.get(key);
  const spec = RAIN_INK_SCENES[key];
  const src = "./assets/gemini/rain-ink-environments/" + spec.file + "?v=rain-ink-scene-1";
  const record = { image:null, ready:null };
  rainInkSceneLoads.set(key,record);
  record.ready = warmArt([src]).then(([loaded]) => {
    const image = warmedArtwork.get(src)?.art;
    if (!loaded || image?.naturalWidth !== spec.width || image.naturalHeight !== spec.height) return null;
    record.image = image;
    return image;
  });
  return record;
}
function mountRainInkScene(key, view) {
  if (!view) return;
  const isHall = key === "hall";
  const marker = isHall ? "hallArt" : "valleyArt";
  const record = prepareRainInkScene(key);
  const world = isHall ? null : view.querySelector(".main-game-world");
  const attach = image => {
    if (!image || !view.isConnected || !app.contains(view) || app.inert || document.hidden ||
        view.dataset[marker] === "rain-ink" || (isHall && view.dataset.hallArt === "stone-floor") || app.querySelector("dialog[open]") ||
        (isHall ? state.screen !== "cultivation" || hallFx : state.screen !== "main" || valleyDrag)) return;
    const target = view.querySelector(isHall ? ".hall-chamber" : '[data-layer="terrain"]');
    if (!target) return;
    image.className = isHall ? "hall-background rain-ink-hall-paint" : "world-landscape__art rain-ink-valley-paint";
    image.alt = "";
    image.draggable = false;
    image.setAttribute("aria-hidden", "true");
    const ambient = document.createElement("div");
    const wash = document.createElement("div");
    ambient.className = isHall ? "rain-ink-hall-ambient" : "rain-ink-valley-ambient";
    wash.className = isHall ? "rain-ink-hall-opening" : "rain-ink-valley-mist";
    ambient.setAttribute("aria-hidden", "true");
    ambient.append(wash);
    // The verified bitmap is already decoded; no re-render, focus reset,
    // new character or ceremony is needed to reveal a background.
    if (isHall) target.after(image,ambient);
    else target.append(image,ambient);
    view.dataset[marker] = "rain-ink";
    if (!isHall) {
      view.style.setProperty("--valley-market-x", "79.5%");
      view.style.setProperty("--valley-market-y", "54.5%");
      if (iosGame) frameValley(world);
    }
    image.onerror = () => {
      record.image = null;
      image.remove();
      ambient.remove();
      if (view.dataset[marker] === "rain-ink") delete view.dataset[marker];
      if (!isHall) {
        view.style.removeProperty("--valley-market-x");
        view.style.removeProperty("--valley-market-y");
        if (view.isConnected && iosGame) frameValley(world);
      }
    };
  };
  if (record.image) attach(record.image);
  else void record.ready.then(attach);
}
let cultivation = null;
let hallTimer = null;
let hallFx = null;
let hallDantian = null;
let hallResult = "";
let hallDeferredOutcome = "";
let hallEligible = false;
let hallPaintKey = "";
let hallGraphicsModule = null, hallGraphicsLoading = null;
function warmHallGraphics() {
  if (!hallGraphicsLoading) {
    hallGraphicsLoading = import("./hall-graphics-ritual.js?v=hall-dantian-1").then(module => {
      hallGraphicsModule = module;
      return module;
    },() => {
      hallGraphicsLoading = null;
      return null;
    });
  }
  return hallGraphicsLoading;
}

function meditationPose(path = state.path, gender = state.gender) {
  return INK_CHARACTERS + path + "-" + gender + "-sit.webp" + INK_CHARACTER_VERSION;
}
function legacyMeditationPose() {
  return MEDITATION_CHARACTERS + portraitKey() + "-sit.webp?v=front-facing-r4";
}

// Preserve the legacy coordinates; they only apply if the new image cannot load.
const legacyLowerBelly = Object.freeze({
  "orthodox-female":[288,374], "orthodox-male":[288,363],
  "demonic-female":[288,378], "demonic-male":[288,373],
  "unorthodox-female":[288,371], "unorthodox-male":[288,365]
});
// Waist and lower-belly landmarks measured on the supplied Gemini cutouts.
const lowerBelly = Object.freeze({
  "orthodox-female":[288,442], "orthodox-male":[288,454],
  "demonic-female":[288,464], "demonic-male":[288,446],
  "unorthodox-female":[288,464], "unorthodox-male":[288,470]
});
// Opaque contact measured on each 576 x 648 seated cutout, in native pixels:
// median lower cloth row and the left/right extent of its near-contact band.
const seatedContact = {
  recast: {
    "orthodox-female":[629,106,478], "orthodox-male":[627,103,473],
    "demonic-female":[626,99,485], "demonic-male":[624,97,459],
    "unorthodox-female":[620,69,506], "unorthodox-male":[620,169,406]
  },
  original: {
    "orthodox-female":[623,89,490], "orthodox-male":[623,127,444],
    "demonic-female":[617,69,506], "demonic-male":[617,157,435],
    "unorthodox-female":[617,175,397], "unorthodox-male":[616,179,398]
  },
  legacy: {
    "orthodox-female":[600,69,506], "orthodox-male":[593,69,506],
    "demonic-female":[598,69,506], "demonic-male":[594,69,506],
    "unorthodox-female":[599,69,506], "unorthodox-male":[596,69,506]
  }
};
function hallSeatRegistration([x,y],kind,key) {
  const [hem,left,right] = seatedContact[kind][key];
  // Fit the effect buffer between the abdomen and the stage boundary.
  const floorSpan = 2 * (150/768 + .8*(612-y)/576);
  return {
    "--dantian-x": 100*x/576 + "%", "--dantian-y": 100*y/648 + "%", "--wave-room": floorSpan,
    "--hall-hem": 100*hem/648 + "%", "--hall-contact-x": 100*(left+right)/1152 + "%",
    "--hall-contact-width": 100*(right-left+20)/576 + "%"
  };
}
function prepareHallWindowRain() {
  const rain = app.querySelector(".hall-window-rain");
  const chamber = rain?.nextElementSibling;
  const source = chamber?.getAttribute("src");
  // Do not uncover rain if the registered transparent art is missing or replaced.
  if (source !== WORLD+"chamber-tall.webp?v=chronicle-2" &&
      source !== WORLD+"chamber-wide.webp?v=chronicle-2") return;
  app.toggleAttribute("data-hall-rain-suspended", document.hidden);
  const painted = () => {
    rain.hidden = !chamber.naturalWidth || chamber.getAttribute("src") !== source;
  };
  if (chamber.complete) painted();
  else chamber.addEventListener("load", painted, {once:true});
  chamber.addEventListener("error", () => { rain.hidden = true; }, {once:true});
}

function renderCultivation() {
  hallPaintKey = "";
  const band = realmBand(cultivation.snapshot().realmIndex);
  const key = portraitKey();
  const registration = Object.entries(hallSeatRegistration(lowerBelly[key],"original",key)).map(([key,value]) => `${key}:${value}`).join(";");
  return `
    <section class="cultivation-view" data-realm="${band}" aria-labelledby="hall-title">
      <img class="hall-background hall-mountains" src="${hallBackdrop}" alt="" draggable="false">
      <div class="hall-window-rain" aria-hidden="true" hidden></div>
      <img class="hall-background hall-chamber" src="${hallBackground}" alt="" draggable="false">
      <div class="breakthrough-atmosphere" data-hall-vfx-layer="rear" aria-hidden="true" hidden><canvas width="480" height="720"></canvas></div>
      <div class="breakthrough-caption" aria-hidden="true" hidden>
        <span class="breakthrough-kicker"></span>
        <span class="breakthrough-beat"></span>
      </div>
      <header class="hall-heading">
        <button class="hall-back" type="button" data-action="back-valley"
          title="Back to the Valley (Esc)" aria-label="Back to the Valley" aria-keyshortcuts="Escape">
          <img src="${WORLD}hall-back.webp?v=chronicle-2" width="44" height="44" alt="">
        </button>
        <div class="hall-titles">
          <h1 id="hall-title">Inner Hall</h1>
          <bdi class="hall-name">${escapeHtml(state.name)}</bdi>
        </div>
      </header>
      <div class="hall-stage">
        <div class="hall-seat">
          <img class="hall-mat" src="${hallMat}" width="768" height="300" alt="" draggable="false">
          <div class="hall-figure" style="${registration}">
            <img class="hall-character" src="${meditationPose()}" data-paint-fallback="${legacyMeditationPose()}" width="576" height="648" fetchpriority="high" draggable="false"
              alt="${portraitAlt()} cultivator in ${PATHS[state.path].label} robes meditating" data-actor-paint="original">
            <div class="painted-actor hall-actor-webgl" data-actor-mode="static" aria-hidden="true"></div>
            <div class="hall-origin" aria-hidden="true">
              <span class="hall-dantian" data-mode="fallback" data-realm="${band}">
                <canvas class="dantian-loop" width="96" height="96" hidden></canvas>
              </span>
            </div>
          </div>
        </div>
      </div>
      <div class="breakthrough-atmosphere" data-hall-vfx-layer="front" aria-hidden="true" hidden><canvas width="480" height="720"></canvas></div>
      <section class="hall-practice" aria-labelledby="hall-realm">
        <h2 id="hall-realm" tabindex="-1"></h2>
        <div class="qi-gauge" id="hall-qi" role="progressbar" aria-label="Qi toward next breakthrough">
          <div class="qi-track" aria-hidden="true"><div class="qi-fill"></div></div>
          <span id="hall-qi-total" aria-hidden="true"></span>
        </div>
        <p id="hall-rate"></p>
        <div class="hall-actions">
          <button class="hall-command" type="button" data-action="start-cultivation">Cultivate</button>
          <button class="hall-command hall-command--break" type="button" data-action="breakthrough" aria-describedby="hall-terms" hidden>Breakthrough</button>
          <span id="hall-passive" hidden></span>
        </div>
        <p id="hall-terms"></p>
        <p id="hall-result"></p>
      </section>
    </section>`;
}

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const countQi = value => numberFormat.format(value);
// Only the visible panel ticks. Currency comes from the session clock, not
// the number of intervals delivered by the browser (including while hidden).
function syncHallPanel(quiet = false) {
  if (!cultivation || state.screen !== "cultivation") return;
  const live = cultivation.snapshot();
  // The engine has already settled this attempt once. Keep both the visual
  // numbers and the accessibility tree on the previous ledger until the
  // painted ceremony reaches its release. Timers never change the outcome.
  const concealed = Boolean(hallFx && !hallFx.revealed);
  const snap = concealed ? { ...hallFx.before, pending:live.pending, canBreakthrough:false } : live;
  const displayedResult = concealed ? "Gathering qi..." : (hallFx?.ledgerOutcome ?? hallResult);
  const { qi, rate, required, failureLoss, realmLabel, started, chance, pending, canBreakthrough } = snap;
  const panel = app.querySelector(".hall-practice");
  if (!panel) return;
  const band = realmBand(snap.realmIndex);
  const view = panel.closest(".cultivation-view");
  if (view.dataset.realm !== band) view.dataset.realm = band;
  hallDantian?.sync(band,!document.hidden && !app.inert,reducedMotion.matches);
  if (paintedActor?.pose === "seated") paintedActor.cultivating = started;
  syncPaintedActor();
  const key = [qi,rate,realmLabel,started,pending?.id,canBreakthrough,displayedResult].join("|");
  if (hallPaintKey === key) return;
  hallPaintKey = key;
  const update = (selector, value) => {
    const el = panel.querySelector(selector);
    if (el.textContent !== value) el.textContent = value;
  };
  update("#hall-realm", realmLabel);
  update("#hall-qi-total", required === null ? countQi(qi) + " Qi" : countQi(qi) + " / " + countQi(required) + " Qi");
  update("#hall-rate", "+" + countQi(rate) + "/s Qi");
  const gauge = panel.querySelector("#hall-qi");
  gauge.style.setProperty("--progress", (required ? Math.min(1, qi / required) * 100 : 100) + "%");
  // A progressbar has a bounded value; the balance itself has no threshold cap.
  if (required !== null) {
    gauge.setAttribute("role", "progressbar");
    gauge.setAttribute("aria-label", "Qi toward next breakthrough");
    gauge.setAttribute("aria-valuemin", "0");
    gauge.setAttribute("aria-valuemax", String(required));
    gauge.setAttribute("aria-valuenow", String(Math.min(qi, required)));
    gauge.setAttribute("aria-valuetext", countQi(qi) + " Qi stored; " + countQi(required) + " required");
  } else {
    gauge.setAttribute("role", "img");
    gauge.setAttribute("aria-label", countQi(qi) + " Qi stored; no next stage yet");
    for (const attr of ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) gauge.removeAttribute(attr);
  }
  const start = panel.querySelector("[data-action='start-cultivation']");
  const advance = panel.querySelector("[data-action='breakthrough']");
  const passive = panel.querySelector("#hall-passive");
  start.hidden = started;
  // While the outcome is veiled, leave the old control visibly locked. At
  // the reveal, the real new balance decides whether it remains visible.
  advance.hidden = !started || required === null || qi < required;
  advance.title = snap.nextRealmLabel ? "Attempt to reach " + snap.nextRealmLabel : "";
  advance.disabled = Boolean(pending);
  passive.hidden = !started || !advance.hidden;
  update("#hall-passive", pending ? "Settling qi..." : "Cultivating");
  update("#hall-terms", required === null ? "The highest recorded realm has been reached." :
    countQi(required) + " Qi · " + Math.round(chance * 100) + "% success · Fail: −" + countQi(failureLoss) + " Qi");
  update("#hall-result", displayedResult);
  if (!quiet && !hallFx && !hallDeferredOutcome && canBreakthrough && !hallEligible && !document.hidden && !app.inert) announce("Breakthrough ready. " + countQi(required) + " Qi required.");
  hallEligible = canBreakthrough;
}

let readyWake = 0;
let hintWake = 0;
function hideValleyHint() {
  clearTimeout(hintWake);
  if (state.screen !== "main") return;
  state.valleyHintSeen = true;
  app.querySelector(".valley-hint")?.remove();
}
// Keep just one deadline while looking at the Valley; the engine stays the
// source of truth and no per-frame or background polling drives progression.
function syncValleyReady() {
  clearTimeout(readyWake);
  if (state.screen !== "main" || document.hidden || app.inert || !cultivation) return;
  const note=app.querySelector(".hall-entry-ready");
  if (!note) return;
  const {started,qi,rate,required,canBreakthrough}=cultivation.snapshot();
  note.hidden=!canBreakthrough;
  if (started && !canBreakthrough && required!==null && required>qi && rate>0) {
    readyWake=setTimeout(syncValleyReady,Math.max(80,Math.min(2147000000,Math.ceil(1000*(required-qi)/rate))));
  }
}
function showValley(returning = false) {
  if (returning) stopHall();
  state.screen = "main";
  render();
  const world = app.querySelector(".main-game-world");
  mountRainInkScene("valley",world.closest(".main-game-view"));
  if (iosGame) { frameValley(world); valleySizeObserver.observe(world); }
  if (iosGame && !state.valleyHintSeen) hintWake=setTimeout(hideValleyHint,5500);
  syncValleyReady();
  const target = returning ? app.querySelector("[data-action='enter-hall']") : world;
  restoreScreenFocus(target);
  if (!returning) {
    prepareStoneHall();
    prepareRainInkScene("hall");
    const recast=recastPainting(portraitKey(), "seated");
    if (recast) void requestRecast(recast,"seated");
    warmInk("dantian");
    if (!reducedMotion.matches) void warmHallGraphics();
    warmArt([meditationPose(), hallBackdrop, hallBackground, hallMat, WORLD+"hall-back.webp?v=chronicle-2",
      ...["qi-frame","qi-fill","cultivate-button","breakthrough-button"].map(id=>WORLD+id+".webp?v=chronicle-2")]);
  }
  announce(returning ? "Back in the Valley." : "The Valley opens.");
}

function enterHall() {
  if (state.screen !== "main" || !cultivation) return;
  endValleyDrag();
  valleySizeObserver.disconnect();
  hideValleyHint();
  clearTimeout(readyWake);
  state.screen = "cultivation";
  render();
  mountRainInkScene("hall",app.querySelector(".cultivation-view"));
  prepareStoneHall("high");
  gameAudio?.cue("openHall");
  hallDantian = mountDantian(app.querySelector(".hall-dantian"));
  // Returning to the Hall does not re-start cultivation or repeat an outcome.
  hallEligible = cultivation.snapshot().canBreakthrough;
  const returningOutcome = hallDeferredOutcome;
  hallDeferredOutcome = "";
  syncHallVisibility();
  restoreScreenFocus(app.querySelector(".hall-back"));
  announce("Inner Hall. " + (returningOutcome || state.name + " is meditating."));
}

function speakHallOutcome() {
  if (!hallDeferredOutcome || document.hidden || app.inert || state.screen !== "cultivation") return;
  const message = hallDeferredOutcome;
  hallDeferredOutcome = "";
  announce(message);
}

function revealHallOutcome(fx, leaving = false) {
  if (hallFx !== fx || fx.revealed) return;
  fx.revealed = true;
  hallResult = fx.outcome;
  hallDeferredOutcome = fx.outcome;
  if (!leaving) {
    syncHallPanel(true); speakHallOutcome();
    if (fx.event.kind==="major" && fx.event.success) gameAudio?.cue("realmAdvance",fx.event);
  }
}

// Paint captions and room lighting only on a dramatic beat. They never enter
// the live region, select a realm, or charge qi. The real outcome is announced once.
const sharedBeats = { gather:"The Dantian stirs", pressure:"Qi rushes inward", release:"At the threshold" };
function setHallCinema(fx,t) {
  const score=fx.timing;
  const phase=breakthroughPhase(t), known=t>=score.revealAt;
  const kind=known ? score.kind : score.major ? "major" : "minor";
  const displayOutcome=hallGraphicsModule.hallGraphicOutcomeVisible(t,score);
  if (!fx.soundStarted) { fx.soundStarted=true; gameAudio?.cue("breakStart",fx.event); }
  const {view,caption}=fx;
  if (!view || !caption) return;
  if (fx.lastPhase===phase && fx.known===known && fx.displayOutcome===displayOutcome) return;
  fx.lastPhase=phase; fx.known=known; fx.displayOutcome=displayOutcome;
  const colors=globalThis.BreakthroughPalettes?.transition(score.fromRealm,score.toRealm,score.kind,score.success);
  if (colors) {
    const setColor=(key,tone)=>view.style.setProperty(key,tone.split(",").join(" "));
    setColor("--cinema-from",colors.source.body);
    setColor("--cinema-to",displayOutcome ? colors.target.light : colors.source.light);
  }
  view.dataset.cinema=kind;
  view.dataset.phase=phase;
  syncPaintedActor();
  caption.hidden=false;
  if (displayOutcome && fx.event.success && fx.event.kind === "major") {
    caption.dataset.outcome = "realm-advanced";
    fx.kicker.textContent = "Realm Advanced";
    fx.beat.textContent = fx.event.to;
  } else {
    delete caption.dataset.outcome;
    fx.kicker.textContent = score.major ? "Major breakthrough" : "Minor breakthrough";
    fx.beat.textContent = !known ? sharedBeats[phase] :
      kind === "failure" ? (phase === "settle" ? "The hall falls still" : "The qi disperses") :
      displayOutcome ? "The flow steadies" : "Space fractures";
  }
}
function clearHallCinema(fx) {
  if (!fx.view) return;
  delete fx.view.dataset.cinema; delete fx.view.dataset.phase;
  fx.view.style.removeProperty("--cinema-from"); fx.view.style.removeProperty("--cinema-to");
  fx.graphics?.destroy();
  delete fx.view.dataset.paintedRite;
  if (fx.caption) {
    fx.caption.hidden = true;
    delete fx.caption.dataset.outcome;
  }
}

function finishHallFx(fx, leaving = false) {
  if (hallFx !== fx) return;
  revealHallOutcome(fx,leaving);
  hallFx = null;
  if (fx.frame !== null) cancelAnimationFrame(fx.frame);
  clearTimeout(fx.graphicsTimer);
  clearHallCinema(fx);
  fx.owner.finish(fx.event.id);
  if (!leaving && fx.owner === cultivation && state.screen === "cultivation") {
    syncStoneHall(fx.view);
    if (fx.soundStarted || fx.event.kind!=="major" || !fx.event.success) {
      gameAudio?.cue(fx.event.success ? "breakFinish" : "breakFail",fx.event);
    }
    syncHallPanel(true);
  }
}

function stepHallFx(fx, now) {
  if (hallFx !== fx) return;
  fx.frame = null;
  if (document.hidden || app.inert) { fx.clock.pause(); return; }
  const t = fx.clock.step(now);
  if (t !== null) {
    if (t >= 1) { finishHallFx(fx); return; }
    try {
      if (!fx.graphics.paint(t)) { finishHallFx(fx); return; }
      fx.view.dataset.paintedRite = "graphics";
    } catch { finishHallFx(fx); return; }
    setHallCinema(fx,t);
    if (fx.displayOutcome) revealHallOutcome(fx);
  }
  fx.frame = requestAnimationFrame(time => stepHallFx(fx,time));
}

function startHallGraphics(fx,module) {
  if (hallFx !== fx) return;
  clearTimeout(fx.graphicsTimer);
  if (!module || reducedMotion.matches) { finishHallFx(fx); return; }
  try {
    fx.graphics = module.mountHallGraphics(
      fx.view.querySelector('[data-hall-vfx-layer="rear"]'), fx.view.querySelector('[data-hall-vfx-layer="front"]'),
      fx.view.querySelector(".hall-origin"),fx.timing
    );
  } catch { /* Rendering is optional; do not wait on a lost surface. */ }
  if (!fx.graphics) { finishHallFx(fx); return; }
  fx.clock = module.createHallGraphicClock(fx.timing);
  if (!document.hidden && !app.inert) fx.frame = requestAnimationFrame(time => stepHallFx(fx,time));
}

function syncHallVisibility() {
  if (state.screen !== "cultivation") return;
  if (hallTimer !== null) { clearInterval(hallTimer); hallTimer = null; }
  const fx = hallFx;
  if (document.hidden || app.inert) {
    const current = fx && !fx.revealed ? fx.before : cultivation.snapshot();
    hallDantian?.sync(realmBand(current.realmIndex),false,reducedMotion.matches);
  }
  if (fx) {
    if (reducedMotion.matches) finishHallFx(fx);
    else if (document.hidden || app.inert) {
      if (fx.frame !== null) cancelAnimationFrame(fx.frame);
      fx.frame = null;
      fx.clock?.pause();
    } else if (fx.clock && fx.frame === null) fx.frame = requestAnimationFrame(time => stepHallFx(fx,time));
  }
  if (!document.hidden && !app.inert) {
    syncStoneHall();
    syncHallPanel();
    speakHallOutcome();
    if (cultivation?.snapshot().started) hallTimer = setInterval(syncHallPanel, 250);
  }
}

function stopHall() {
  hallDantian?.destroy();
  hallDantian = null;
  if (hallTimer !== null) clearInterval(hallTimer);
  hallTimer = null;
  if (hallFx) finishHallFx(hallFx,true);
}

function beginCultivating() {
  if (state.screen !== "cultivation" || !cultivation?.start()) return;
  hallResult = "";
  syncHallVisibility();
  restoreScreenFocus(app.querySelector("#hall-realm"));
  announce("Cultivation begun. Qi will continue to gather throughout this session.");
}

function attemptBreakthrough() {
  if (state.screen !== "cultivation" || !cultivation || hallFx) return;
  const before = cultivation.snapshot();
  const event = cultivation.attempt();
  if (!event) return;
  if (event.success) {
    state.spiritStones += 1;
    syncSpiritStoneBalance();
  }
  const options = { major:event.kind === "major", success:event.success, realmIndex:before.realmIndex,
    toRealmIndex:cultivation.snapshot().realmIndex };
  const ledgerOutcome = event.success ? event.to + " reached. " + countQi(event.spent) + " Qi spent. One Spirit Stone earned." :
    "Breakthrough failed. " + countQi(event.loss) + " Qi lost (20% of the cost).";
  const outcome = options.major && options.success ? "Realm Advanced. " + ledgerOutcome : ledgerOutcome;
  const view = app.querySelector(".cultivation-view");
  const caption = view?.querySelector(".breakthrough-caption");
  if (!reducedMotion.matches && caption) {
    const fx = hallFx = {owner:cultivation,event,before,outcome,ledgerOutcome,revealed:false,view,caption,
      kicker:caption.querySelector(".breakthrough-kicker"),beat:caption.querySelector(".breakthrough-beat"),
      timing:breakthroughTiming(options),frame:null};
    announce("Gathering qi.");
    if (hallGraphicsModule) startHallGraphics(fx,hallGraphicsModule);
    else {
      // Cold JS may take a moment, but no image or renderer can retain the engine lock.
      fx.graphicsTimer = setTimeout(() => finishHallFx(fx),1250);
      void warmHallGraphics().then(module => startHallGraphics(fx,module));
    }
  } else {
    // Reduced motion or missing presentation: no artificial suspense.
    cultivation.finish(event.id);
    gameAudio?.cue(options.major && options.success ? "realmAdvance" : options.success ? "breakFinish" : "breakFail",event);
    hallResult = hallDeferredOutcome = outcome;
  }
  syncHallVisibility();
  restoreScreenFocus(app.querySelector("#hall-realm"));
}

function renderValleyPlane({depth,slots}) {
  // The sprite's own alpha locates the ridge; no CSS masks or replicated painting.
  const ridge=valleyRidges[depth] ? `<img class="world-ridge" src="${valleyRidges[depth]}" alt="" width="1920" height="1080" draggable="false">` : "";
  return `<div class="world-plane" data-depth="${depth}">${ridge}<div class="world-slots" data-available="${slots.length}" inert></div></div>`;
}

function renderMain() {
  // All layers share a single native 1920 x 1080 world transform. The reserved
  // layer deliberately has no art, controls, or event targets yet.
  return `
    <section class="main-game-view" aria-label="Cultivation world" style="--valley-camera:${state.valleyCamera}">
      <header class="main-game-hud">
        <div class="main-game-hud__stones" role="group" aria-label="Spirit Stones: ${state.spiritStones}">
          <img class="main-game-hud__stone-icon" src="${spiritStoneArt}" alt="">
          <span class="main-game-hud__label">Spirit Stones</span>
          <strong class="main-game-hud__balance" data-hud-stones>${state.spiritStones}</strong>
        </div>
        <button class="market-shortcut" type="button" data-action="open-market-shortcut" aria-label="Market shortcut" aria-haspopup="dialog" aria-controls="market-dialog">Market</button>
      </header>
      <div class="main-game-world" role="region" tabindex="${iosGame ? "0" : "-1"}"
        aria-label="${iosGame ? "Mountain valley. Swipe sideways or use arrow keys to explore. Home and End jump to the edges; C recenters." : "Mountain valley"}">
        <div class="world-landscape">
          <div data-layer="terrain">
            <img class="world-landscape__art" src="${overview}" alt="" data-paint-fallback="./assets/valley/main-bg.png" width="1920" height="1080" draggable="false" fetchpriority="high">
          </div>
          <div data-layer="structures" aria-hidden="true">
            <img class="world-structures" src="${valleyArchitecture}" alt="" width="1920" height="1080" draggable="false">
            ${valleyPlanes.map(renderValleyPlane).join("")}
          </div>
          <div data-layer="future" aria-hidden="true" inert></div>
          <div data-layer="points-of-interest">
            <button class="market-plaque" type="button" data-action="open-market" aria-label="Open Market" aria-haspopup="dialog" aria-controls="market-dialog">
              <img src="${marketPlaqueArt}" width="316" height="800" alt="" draggable="false">
              <span>Market</span>
            </button>
          </div>
        </div>
      </div>
      ${iosGame && !state.valleyHintSeen ? '<p class="valley-hint" aria-hidden="true">Drag the map to explore</p>' : ""}
      <footer class="world-cultivation-bar">
        ${gameSettingsButton()}
        ${iosGame ? '<button type="button" class="map-recenter" data-action="recenter-valley" title="Recenter the Valley" aria-label="Recenter the Valley map">Center</button>' : ""}
        <button class="hall-entry" type="button" data-action="enter-hall" aria-label="Inner Hall" aria-describedby="hall-entry-status" title="Enter Inner Hall">
          <img src="${hallSeal}" width="64" height="64" alt="" draggable="false">
          <span>Inner Hall</span>
          <small class="hall-entry-ready" id="hall-entry-status" hidden>Breakthrough ready</small>
        </button>
      </footer>
      <dialog class="market-dialog" id="market-dialog" aria-labelledby="market-title"></dialog>
    </section>`;
}

function openWelcome() {
  render();
  syncGameOrientation();
  // Sound attaches only after the loading controls are gone. Their Retry
  // and Continue gestures must never unlock a game AudioContext or player.
  void import("./game-audio.js?v=soundscape-3").then(module=>{
    gameAudio=module.gameAudio;
    audioUnavailable=!gameAudio.supported;
    gameAudio.observe(syncSoundControl);
    gameAudio.scene(state.screen); gameAudio.blocked(app.inert);
    syncSoundControl();
  }).catch(()=>{ audioUnavailable=true; syncSoundControl(); });
}

function startWelcomeBoot() {
  const panel = app.querySelector(".startup-view");
  if (!panel) { openWelcome(); return; } // Old cached HTML stays usable.
  const status=panel.querySelector("[data-boot-status]"), progress=panel.querySelector("progress");
  const tally=panel.querySelector("[data-boot-tally]"), actions=panel.querySelector("[data-boot-actions]");
  const completed = new Set();
  let manifest, running = false;
  function ready() {
    if (!panel.isConnected) return;
    panel.removeAttribute("aria-busy");
    openWelcome();
  }
  async function load() {
    if (running || !panel.isConnected) return;
    running = true;
    actions.hidden = true;
    panel.setAttribute("aria-busy","true");
    status.textContent = "Loading artwork, animation, and sound files.";
    try {
      if (!manifest) {
        const result = await runWelcomeBoot([{id:"manifest",load:async signal=>{
          const module = await import("./gameplay-asset-manifest.js?v=boot-1");
          if (signal.aborted || !module.GAMEPLAY_ASSETS) return false;
          manifest = module.GAMEPLAY_ASSETS;
          return true;
        }}],{runLimit:6000,itemLimit:6000});
        if (!result.ready) throw Error("Asset list unavailable");
      }
      const welcomeArt = [sceneArt("welcome"),...["title-seal","notes","settings","command"].map(id=>INK+id+".webp?v=chronicle-2")];
      const assetJobs = makeAssetJobs(manifest,iosGame?"ios":"desktop",{criticalImages:welcomeArt});
      const moduleJobs = [
        {id:"hall-graphics",load:async()=>Boolean(await warmHallGraphics())},
        {id:"character-motion",load:async()=>Boolean(await warmPaintedActor())},
        ...["root","dantian"].map(name=>({id:"ritual-"+name,load:async()=>{
          const entry=warmInk(name);
          await entry.ready;
          return !entry.failed;
        }})),
        ...["./game-audio.js?v=soundscape-3","./media-audio.js?v=soundscape-2"].map(url=>({id:url,load:signal=>loadBootBytes(url,signal)}))
      ];
      const fontJobs = [
        ["400 36px \"Ma Shan Zheng\"","ma-shan-zheng-latin"],
        ["600 16px \"Noto Serif KR\"","noto-serif-kr-latin"]
      ].map(([style,name])=>({id:"font-"+name,load:async signal=>document.fonts?.load
        ? (await document.fonts.load(style,"Tale of Demon and Gods")).some(face=>face.status==="loaded")
        : loadBootBytes("./assets/fonts/"+name+".woff2",signal)}));
      const jobs = [...assetJobs.slice(0,welcomeArt.length),...fontJobs,...moduleJobs,...assetJobs.slice(welcomeArt.length)];
      const result = await runWelcomeBoot(jobs,{completed,runLimit:32000,onProgress:({loaded,total})=>{
        progress.max = total;
        progress.value = loaded;
        tally.textContent = loaded + " / " + total;
      }});
      if (result.ready) { ready(); return; }
      status.textContent = result.missing.length + (result.missing.length === 1 ? " item could not load." : " items could not load.");
    } catch { status.textContent = "The game could not finish loading."; }
    finally { running = false; panel.setAttribute("aria-busy","false"); }
    actions.hidden = false;
  }
  panel.querySelector("[data-boot-retry]").addEventListener("click",load);
  panel.querySelector("[data-boot-continue]").addEventListener("click",ready);
  void load();
}

function showGameDialog(dialog, trigger) {
  dialogOpener = trigger;
  dialog.addEventListener("close", () => {
    dialogOpener = null;
    if (trigger?.isConnected && !app.inert) trigger.focus({ preventScroll: true });
    syncStoneHall();
    syncPaintedActor();
  }, { once: true });
  dialog.showModal();
  syncPaintedActor();
}

function openGameSettings(trigger) {
  const dialog = app.querySelector("#game-settings-dialog");
  dialog.innerHTML = `<form method="dialog">
    <button class="ink-tool root-dialog__close" value="close" aria-label="Close Settings"><img src="${INK}close.webp?v=chronicle-2" alt=""></button>
  </form>
  <h2 id="game-settings-title">Settings</h2>
  ${soundSetting()}`;
  syncSoundControl();
  showGameDialog(dialog, trigger);
}

function syncSpiritStoneBalance() {
  const balance = app.querySelector("[data-hud-stones]");
  if (balance) balance.textContent = String(state.spiritStones);
  const hud = app.querySelector(".main-game-hud__stones");
  if (hud) hud.setAttribute("aria-label", "Spirit Stones: " + state.spiritStones);
  const marketBalance = app.querySelector("[data-market-stones]");
  if (marketBalance) marketBalance.textContent = String(state.spiritStones);
  const requirement = app.querySelector("#market-requirement");
  if (requirement) requirement.textContent = state.spiritStones >= MARKET_PELLET_PRICE
    ? "The Qi Gathering Pellet is ready to trade."
    : "A successful breakthrough grants one Spirit Stone.";
  const buy = app.querySelector("[data-action='buy-qi-pellet']");
  if (buy) buy.disabled = state.spiritStones < MARKET_PELLET_PRICE || !cultivation?.snapshot().started;
}

function openMarketDialog(trigger) {
  const dialog = app.querySelector("#market-dialog");
  const started = Boolean(cultivation?.snapshot().started);
  const canBuy = state.spiritStones >= MARKET_PELLET_PRICE && started;
  const requirement = !started
    ? "Cultivate, then break through to earn a Spirit Stone."
    : state.spiritStones < MARKET_PELLET_PRICE
      ? "A successful breakthrough grants one Spirit Stone."
      : "The Qi Gathering Pellet is ready to trade.";
  dialog.innerHTML = `
    <button class="ink-tool root-dialog__close" type="button" data-action="close-market" aria-label="Close Market">
      <img src="${INK}close.webp?v=chronicle-2" alt="">
    </button>
    <header class="market-dialog__heading">
      <p class="market-dialog__eyebrow">VALLEY EXCHANGE</p>
      <h2 id="market-title">Market</h2>
    </header>
    <div class="market-wallet" aria-label="Spirit Stone balance">
      <img src="${spiritStoneArt}" alt="">
      <span>Spirit Stones</span><strong data-market-stones>${state.spiritStones}</strong>
    </div>
    <article class="market-offer" aria-labelledby="market-pellet-title">
      <span class="market-offer__pearl" aria-hidden="true"></span>
      <div class="market-offer__copy">
        <h3 id="market-pellet-title">Qi Gathering Pellet</h3>
        <p>Pressed cloud nectar restores ${MARKET_PELLET_QI} Qi to your dantian.</p>
      </div>
      <div class="market-offer__price"><img src="${spiritStoneArt}" alt=""><span>${MARKET_PELLET_PRICE} Spirit Stone</span></div>
      <button class="ink-command market-buy" type="button" data-action="buy-qi-pellet" ${canBuy ? "" : "disabled"}>Buy Pellet</button>
    </article>
    <p class="market-requirement" id="market-requirement">${requirement}</p>
    <p class="market-dialog__status" id="market-status" role="status" aria-live="polite"></p>`;
  showGameDialog(dialog, trigger);
  const focusTarget = canBuy ? dialog.querySelector("[data-action='buy-qi-pellet']") : dialog.querySelector("[data-action='close-market']");
  focusTarget.focus({ preventScroll: true });
}

// Keep Tab inside the modal, even when Close is its only control.
app.addEventListener("keydown", (event) => {
  if (state.screen === "welcome" && event.key === "Escape" && !app.querySelector("dialog[open]")) {
    const notes = app.querySelector(".welcome-notes[open]");
    if (notes) {
      notes.open = false;
      notes.querySelector("summary").focus();
      event.preventDefault();
      return;
    }
  }
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
  const dialog = event.target.closest("dialog[open]");
  if (!dialog) return;
  const controls = dialog.querySelectorAll("button:enabled, input:enabled, a[href], [tabindex='0']");
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (first && (event.target === dialog || event.target === (event.shiftKey ? first : last))) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

function valleyTravel(world) {
  const artwork = world.querySelector(".world-landscape");
  // Negative because the portrait painting is wider than the window.
  return world.getBoundingClientRect().width - artwork.getBoundingClientRect().width;
}

// The eastern bridge/compound is the establishing shot. X is a point on
// the painted atlas, not a percentage of the camera's available travel.
function valleyVantage(world) {
  const w=world?.clientWidth, p=world?.querySelector(".world-landscape")?.getBoundingClientRect().width;
  const center = world?.closest(".main-game-view")?.dataset.valleyArt === "rain-ink" ? .715 : .67;
  return p>w+1 ? (center*p-w/2)/(p-w) : .5;
}
function frameValley(world) {
  if (state.valleyFramed && world?.clientWidth) setValleyCamera(valleyVantage(world),true);
}
function setValleyCamera(position, framed=false) {
  const camera = Math.max(0, Math.min(1, position));
  if (!iosGame) return;
  state.valleyFramed=framed;
  if (camera === state.valleyCamera) return;
  if (!framed) hideValleyHint();
  state.valleyCamera = camera;
  app.querySelector(".main-game-view").style.setProperty("--valley-camera", camera);
}

const valleySizeObserver = new ResizeObserver(([entry]) => {
  endValleyDrag();
  frameValley(entry.target);
  entry.target.classList.toggle("can-pan", Math.abs(valleyTravel(entry.target)) > 1);
});

document.addEventListener("keydown", (event) => {
  if (app.inert || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    || event.isComposing || app.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  if (state.screen === "cultivation" && key === "escape") {
    event.preventDefault();
    if (!event.repeat) useScreenAction("back-valley");
    return;
  }
  if (state.screen !== "main" || !iosGame || !event.target.matches(".main-game-world")) return;
  const target={arrowleft:state.valleyCamera-.125,arrowright:state.valleyCamera+.125,home:0,end:1,c:valleyVantage(app.querySelector(".main-game-world"))}[key];
  if (typeof target!=="number") return;
  event.preventDefault();
  setValleyCamera(target,key==="c");
  if (!event.repeat && (key==="home" || key==="end" || key==="c")) announce(key==="c" ? "Valley centered." : key==="home" ? "Western edge of the Valley." : "Eastern edge of the Valley.");
});

function openRootDialog(kind, trigger) {
  const dialog = app.querySelector("#root-dialog");
  const contents = {
    history: () => `<h2 id="root-dialog-title">Roll History</h2>
      ${state.history.length ? `<ol class="root-history" tabindex="0" aria-label="Previous rolls">${state.history.map(({ root, number }) => `
        <li><img src="${rootThumb(root)}" alt=""><span>${root.name}<small>${root.grade}</small></span><span>#${number}</span></li>`).join("")}</ol>`
        : "<p>Your rolls will appear here.</p>"}`,
    settings: () => `<h2 id="root-dialog-title">Settings</h2>
      ${soundSetting()}
      <h3>Roll settings</h3>
      <label class="root-setting"><input type="checkbox" name="skip-root-reveal" ${state.skipReveal ? "checked" : ""}> Skip roll animation</label>
      <h3>Shared pool odds</h3>
      <ul class="root-history root-odds" tabindex="0" aria-label="Root odds">${ROOT_POOL.map((root) => `<li><img src="${rootThumb(root)}" alt=""><span>${root.name}</span><span>${formatChance(root.chance)}</span></li>`).join("")}</ul>`,
  };
  dialog.classList.toggle("game-settings-dialog", kind === "settings");
  dialog.innerHTML = `<form method="dialog"><button class="ink-tool root-dialog__close" value="close" aria-label="Close dialog"><img src="${INK}close.webp?v=chronicle-2" alt=""></button></form>${contents[kind]()}`;
  if (kind === "settings") syncSoundControl();
  showGameDialog(dialog, trigger);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Each roll owns its clock. Time behind the rotation notice or a background
// tab doesn't count, and a callback from an old roll cannot settle a new one.
function syncRootPlayback() {
  const attempt = state.pending;
  if (!attempt) return;
  if (reducedMotion.matches || state.skipReveal) {
    finishRoll(attempt);
  } else if (document.hidden || app.inert) {
    attempt.sound?.stop();
    cancelAnimationFrame(attempt.frame);
    attempt.frame = null;
    attempt.playback.last = null;
  } else if (attempt.frame === null) {
    attempt.frame = requestAnimationFrame(attempt.tick);
  }
}

function syncVisibleEffects() {
  app.toggleAttribute("data-hall-rain-suspended", document.hidden);
  if (reducedMotion.matches) gameAudio?.stopRootRitualSound();
  syncRootPlayback(); syncHallVisibility(); syncValleyReady(); syncPaintedActor();
}
document.addEventListener("visibilitychange", syncVisibleEffects);
window.addEventListener("pageshow", syncVisibleEffects);
if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", syncVisibleEffects);
else reducedMotion.addListener(syncVisibleEffects);

function syncRootCanvas(attempt) {
  const {canvas, emblem, layout} = attempt;
  const bounds = canvas.getBoundingClientRect();
  const art = emblem.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(bounds.width * dpr));
  const height = Math.max(1, Math.round(bounds.height * dpr));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  Object.assign(layout, {
    dpr, artPixels: art.width,
    centerX: art.left + art.width / 2 - bounds.left,
    centerY: art.top + art.height / 2 - bounds.top,
  });
}

function paintRoll(attempt, now) {
  if (state.pending !== attempt) return;
  attempt.frame = null;
  if (document.hidden || app.inert) { attempt.playback.last = null; return; }
  syncRootCanvas(attempt);
  const t = nextInkFrame(attempt.playback,now);
  if (t >= 1 || attempt.playback.state === "fallback") { finishRoll(attempt, attempt.playback.state === "painting"); return; }
  attempt.frame = requestAnimationFrame(attempt.tick);
}

function beginRoll(trustedInput = false) {
  if (state.screen !== "root" || state.kept || state.pending) return;
  const root = rollRoot();
  state.rolls += 1;
  const attempt = { root, timing: rootRitualTiming(root), frame: null };
  state.pending = attempt;
  gameAudio?.stopRootRitualSound();
  if (state.skipReveal || reducedMotion.matches) {
    // Explicit Skip follows the Studio: reveal immediately, with no vortex.
    if (trustedInput && state.skipReveal && !reducedMotion.matches && globalThis.RootInkVfx?.revealNow) {
      const sound = gameAudio?.rootRitualSound();
      if (sound) {
        globalThis.RootInkVfx.revealNow(sound,root.id);
        sound.finish();
      }
    }
    finishRoll(attempt);
    return;
  }
  attempt.sound = trustedInput ? gameAudio?.rootRitualSound() : null;
  render();
  const canvas = attempt.canvas = app.querySelector(".root-ritual");
  attempt.emblem = app.querySelector(".root-emblem");
  attempt.layout = {};
  canvas.dataset.root = root.id;
  syncRootCanvas(attempt);
  let ctx = null;
  try { ctx = canvas.getContext("2d"); } catch { /* The real emblem remains available. */ }
  if (!ctx) canvas.hidden = true;
  attempt.playback = newInkPlayback({
    ...attempt.timing,
    previousId: state.root?.id,
    layout: attempt.layout,
    sound: attempt.sound,
    // Give the full-bleed scene a bounded cold fetch without changing other rituals.
    assetWaitMs: 3000,
  },ctx);
  app.querySelector(".roll-status").focus({ preventScroll: true });
  attempt.tick = (now) => paintRoll(attempt, now);
  syncRootPlayback();
}

function finishRoll(attempt, complete = false) {
  if (state.pending !== attempt) return;
  state.pending = null;
  if (complete) attempt.sound?.finish();
  else attempt.sound?.stop();
  if (attempt.frame !== null) cancelAnimationFrame(attempt.frame);
  const root = attempt.root;
  state.history.unshift({ root, number: state.rolls });
  if (state.history.length > 30) state.history.pop();
  state.root = root;
  render();
  announce(root.name + " revealed.");
  const result = app.querySelector("#root-name");
  if (app.inert) previousOrientationFocus = result;
  else result.focus({ preventScroll: true });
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
  if (paintedActor?.key !== portraitKey()) {
    detachPaintedActor();
    portrait.dataset.paintFallback = legacyPortraitPath();
    delete portrait.dataset.paintLegacy;
    portrait.dataset.actorPaint = "original";
    portrait.src = portraitPath();
  }
  portrait.alt = portraitAlt() + " cultivator wearing " + path.label + " robes";
  app.dataset.gender = state.gender;
  if (state.characterStep === "path") document.querySelector(".path-caption").textContent = path.tone;
  app.dataset.path = state.path;
  bindPaintedActor();
}

function focusCreationControl(control) {
  control.focus({ preventScroll: true });
  // A radio is visually clipped; scroll its whole card into reach instead.
  (control.closest("label") ?? control).scrollIntoView({ block: "nearest", inline: "nearest" });
}

function updateName(input) {
  input.removeAttribute("aria-invalid");
  const { name, count } = limitName(input.value);
  if (input.value !== name) input.value = name;
  state.name = name;
  document.querySelector("#name-count").textContent = count + "/" + MAX_NAME_LENGTH;
  document.querySelector("#name-error").textContent = "";
}

document.addEventListener("input", (event) => {
  if (event.target.id === "cultivator-name" && !event.isComposing) updateName(event.target);
});

document.addEventListener("compositionend", (event) => {
  if (event.target.id === "cultivator-name") updateName(event.target);
});

document.addEventListener("change", (event) => {
  if (["skip-root-reveal","gender","path"].includes(event.target.name)) gameAudio?.cue("button");
  if (event.target.name === "skip-root-reveal") {
    state.skipReveal = event.target.checked;
    syncRootPlayback();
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
    event.target.elements.cultivatorName.setAttribute("aria-invalid", "true");
    focusCreationControl(event.target.elements.cultivatorName);
    return;
  }
  state.name = name;
  state.characterStep = "path";
  render();
  gameAudio?.cue("button");
  warmArt(Object.keys(PATHS).map((path) => portraitPath(path)));
  prepareRollArt();
  announce("Name and gender set. Select a cultivation path.");
  focusCreationControl(document.querySelector('input[name="path"]:checked'));
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action], summary, .root-dialog__close");
  if (!button || button.disabled) return;
  if (!button.hasAttribute("data-action")) { gameAudio?.cue("button"); return; }
  const action = button.dataset.action;
  switch (action) {
    case "game-settings":
      openGameSettings(button);
      break;
    case "toggle-sound":
      if (gameAudio?.muted) { gameAudio.mute(false); gameAudio.unlock(); }
      else if (gameAudio?.status!=="playing") gameAudio?.unlock();
      else gameAudio.mute(true);
      syncSoundControl();
      return;
    case "recenter-valley":
      endValleyDrag();
      setValleyCamera(valleyVantage(app.querySelector(".main-game-world")),true);
      announce("Valley centered.");
      break;
    case "open-market-shortcut":
    case "open-market":
      if (state.screen !== "main") return;
      openMarketDialog(button);
      break;
    case "close-market":
      app.querySelector("#market-dialog")?.close();
      break;
    case "buy-qi-pellet":
      if (state.screen !== "main" || state.spiritStones < MARKET_PELLET_PRICE ||
          !cultivation?.grantQi(MARKET_PELLET_QI)) return;
      state.spiritStones -= MARKET_PELLET_PRICE;
      syncSpiritStoneBalance();
      app.querySelector("#market-status").textContent = `${MARKET_PELLET_QI} Qi restored. ${state.spiritStones} Spirit Stones remain.`;
      announce(`Qi Gathering Pellet used. ${MARKET_PELLET_QI} Qi restored.`);
      break;
    case "back-welcome":
      state.screen = "welcome";
      render();
      app.querySelector("[data-action=continue-game]").focus({ preventScroll: true });
      break;
    case "continue-game":
      prepareRollArt();
      state.screen = "character";
      state.characterStep = "identity";
      render();
      app.querySelector("#character-title").focus({ preventScroll: true });
      break;
    case "back-identity":
      state.characterStep = "identity";
      render();
      focusCreationControl(document.querySelector("#cultivator-name"));
      break;
    case "seek-root":
      if (!state.name.trim()) return;
      prepareRollArt();
      prepareRainInkScene("valley");
      state.screen = "root";
      render();
      app.querySelector(state.root ? "#root-name" : "[data-action='reroll']").focus({ preventScroll: true });
      break;
    case "back-character":
      if (state.kept || state.pending) return;
      state.screen = "character";
      state.characterStep = "path";
      render();
      focusCreationControl(document.querySelector('input[name="path"]:checked'));
      break;
    case "reroll":
      beginRoll(event.isTrusted);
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
      cultivation = globalThis.CultivationEngine.create();
      prepareRainInkScene("valley");
      warmArt([overview,valleyArchitecture,...Object.values(valleyRidges),valleyRail,spiritStoneArt,hallSeal]);
      render();
      announce(state.root.name + " kept for this session.");
      document.querySelector("#root-name").focus({ preventScroll: true });
      break;
    case "enter-cultivation":
      if (!state.kept || !state.root) return;
      showValley();
      break;
    case "enter-hall":
      enterHall();
      break;
    case "start-cultivation":
      beginCultivating();
      break;
    case "breakthrough":
      if (event.detail <= 1) attemptBreakthrough();
      break;

    case "back-valley":
      showValley(true);
      break;
  }
  if (action!=="reroll" && action!=="enter-hall" && action!=="breakthrough") gameAudio?.cue("button");
});

let valleyDrag = null;

function captureLivePointer(el,id) {
  // An OS gesture/rotation can retire a pointer between dispatch and capture.
  try { if (el.isConnected) el.setPointerCapture(id); }
  catch (e) { if (e.name!=="NotFoundError" && e.name!=="InvalidStateError") throw e; }
}
function endValleyDrag() {
  if (!valleyDrag) return;
  const { world, pointerId, dragging } = valleyDrag;
  valleyDrag = null;
  if (dragging) world.classList.remove("is-dragging");
  if (world.hasPointerCapture(pointerId)) world.releasePointerCapture(pointerId);
}

function useScreenAction(action) {
  const control = app.querySelector("[data-action='" + action + "']");
  if (control && !control.disabled) control.click();
}

// A browser may omit its compatibility click after a run of touch pans.
// Recognize a deliberate tap on an explicit game control, never on the
// background. Require the same connected control and panel at both ends.
// A drag, pinch, long press or tap landing from the map cannot navigate.
let actionTouch = null;
let tapCompatibilityGuard = null;
function matchingTouch(list, id) {
  return Array.from(list).find(touch => touch.identifier === id);
}
function suppressTouchCompatibility(event) {
  const last = tapCompatibilityGuard;
  if (!last || !event.isTrusted || performance.now() - last.time > 700) return;
  if (!event.detail && event.pointerType !== "touch" && !event.sourceCapabilities?.firesTouchEvents) return;
  if (Math.hypot(event.clientX - last.x, event.clientY - last.y) > 18) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
app.addEventListener("mousedown", suppressTouchCompatibility, true);
app.addEventListener("click", suppressTouchCompatibility, true);
app.addEventListener("touchstart", event => {
  // A new physical touch (likewise a mouse/pencil down below) is never the
  // delayed synthetic click from a previous touch.
  tapCompatibilityGuard = null;
  if (!iosGame) return;
  if (event.touches.length !== 1) {
    if (actionTouch) actionTouch.moved = true;
    return;
  }
  actionTouch = null;
  const target = event.target.closest?.("button[data-action], button[type=submit], summary");
  if (!target || target.disabled || app.inert) return;
  const touch = event.touches[0];
  actionTouch = { target, screen:state.screen, id: touch.identifier, x: touch.clientX, y: touch.clientY,
    time: performance.now(), moved: false };
}, { passive: true });
app.addEventListener("touchmove", event => {
  const hold = actionTouch;
  if (!hold) return;
  const touch = matchingTouch(event.changedTouches, hold.id);
  if (touch && Math.hypot(touch.clientX - hold.x, touch.clientY - hold.y) > 9) hold.moved = true;
}, { passive: true });
app.addEventListener("touchcancel", () => { actionTouch = null; }, { passive: true });
app.addEventListener("touchend", event => {
  const hold = actionTouch;
  if (!hold) return;
  const touch = matchingTouch(event.changedTouches, hold.id);
  if (!touch) return;
  actionTouch = null;
  // The replacement panel may put another control underneath this position.
  // Cancel native click synthesis; also guard delayed events from older UAs.
  if (event.cancelable) event.preventDefault();
  tapCompatibilityGuard = { time: performance.now(), x: touch.clientX, y: touch.clientY };
  if (hold.moved || event.touches.length || performance.now() - hold.time > 650 ||
      Math.hypot(touch.clientX - hold.x, touch.clientY - hold.y) > 9 || state.screen !== hold.screen ||
      app.inert || hold.target.disabled || !hold.target.isConnected ||
      !hold.target.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return;
  hold.target.focus({preventScroll:true});
  // Only the originating physical tap can authorize this ritual sound.
  if (hold.target.dataset.action === "reroll") beginRoll(event.isTrusted);
  else hold.target.click();
}, { passive: false });

// If the browser delivers a screen-edge gesture on the painted game surface,
 // keep that gesture local. This listener is on the game, never on the browser
 // or document. Do not intercept controls, text entry, dialogs, or pinches.
app.addEventListener("touchstart", event => {
  if (!iosGame || app.inert || !event.cancelable || event.touches.length !== 1) return;
  if (event.target.closest?.("button, a, label, input, textarea, select, summary, dialog, [contenteditable]")) return;
  const surface=event.target.closest?.(".screen-view,.cultivation-view,.main-game-world");
  if (!surface) return;
  const x=event.touches[0].clientX, right=document.documentElement.clientWidth;
  if (x <= 26 || x >= right-26) event.preventDefault();
}, {passive:false});

app.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  tapCompatibilityGuard = null;
  if (!iosGame || app.inert || app.querySelector("dialog[open]")) return;
  if (state.screen === "main") {
    const world = event.target.closest(".main-game-world");
    if (!world) return;
    const travel = valleyTravel(world);
    valleyDrag = {
      world, pointerId: event.pointerId, x: event.clientX, y: event.clientY, travel,
      dragging: false,
    };
    return;
  }
});

document.addEventListener("pointermove", (event) => {
  const drag = valleyDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (app.inert || state.screen !== "main" || app.querySelector("dialog[open]")) {
    endValleyDrag();
    return;
  }
  const dx = event.clientX - drag.x;
  if (!drag.dragging) {
    const dy = event.clientY - drag.y;
    if (Math.abs(drag.travel) <= 1 || Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
    drag.dragging = true;
    captureLivePointer(drag.world,event.pointerId);
    drag.world.classList.add("is-dragging");
  }
  // Use each motion delta, so reversing at an edge pans immediately.
  setValleyCamera(state.valleyCamera + dx / drag.travel);
  drag.x = event.clientX;
});

document.addEventListener("pointerup", (event) => {
  if (valleyDrag?.pointerId === event.pointerId) {
    endValleyDrag();

    return;
  }
});

document.addEventListener("pointercancel", (event) => {
  if (valleyDrag?.pointerId === event.pointerId) endValleyDrag();
});

// Touch starts with implicit capture on the touched element. Taking capture
// from it is expected; only a later loss of the camera's own capture ends it.
app.addEventListener("lostpointercapture", (event) => {
  if (valleyDrag?.world === event.target && valleyDrag.pointerId === event.pointerId) endValleyDrag();
});

// The Valley camera is independent of the fixed Inner Hall entrance.

// A bad or interrupted image transfer must not remove navigation or practice.
app.addEventListener("error", event => {
  const img=event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.dataset.paintFallback) {
    const src=img.dataset.paintFallback;
    if (img.dataset.paintLegacy) {
      img.dataset.paintFallback=img.dataset.paintLegacy;
      delete img.dataset.paintLegacy;
      img.dataset.actorPaint="original";
    } else {
      delete img.dataset.paintFallback;
      img.dataset.actorPaint="legacy";
    }
    if (paintedActor?.image === img) releaseActorRenderer(paintedActor);
    if (img.classList.contains("hall-character")) positionPaintedSeat(img,portraitKey());
    img.src=src;
  } else if (img.matches(".world-structures,.world-ridge,.hall-chamber,.hall-mountains,.hall-mat,.hall-entry img")) {
    img.style.visibility="hidden";
  }
}, true);
startWelcomeBoot();
