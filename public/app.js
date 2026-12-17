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
  spiritStones: 0,
  valleyCamera: 0.5,
};

const app = document.querySelector("#game");
const announcer = document.querySelector("#announcer");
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
let pendingSlideDirection = "";
let previousOrientationFocus = null;
let announcementFrame = null;
let dialogOpener = null;
let portraitWidth = 0;

function syncGameOrientation() {
  const viewportIsPortrait = portraitGameQuery.matches;
  if (viewportIsPortrait) portraitWidth = window.innerWidth;
  // A keyboard can shorten the layout viewport without rotating the phone.
  const typingName = document.activeElement?.id === "cultivator-name";
  const portrait = viewportIsPortrait || (iosGame && typingName && Math.abs(window.innerWidth - portraitWidth) <= 1);
  const blocked = portrait !== iosGame;
  if (blocked === app.inert) return;
  if (blocked) {
    endValleyDrag();
    horizontalSwipe = null;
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
    target?.focus({ preventScroll: true });
    previousOrientationFocus = null;
  }
  syncRootPlayback();
}

if (typeof portraitGameQuery.addEventListener === "function") portraitGameQuery.addEventListener("change", syncGameOrientation);
else portraitGameQuery.addListener(syncGameOrientation);
window.addEventListener("resize", syncGameOrientation, { passive: true });

function prepareRollArt() {
  if (preparedRollArt) return;
  preparedRollArt = true;
  warmArt([INK + "roots-stage.svg", INK + "root-relic.svg",
           INK + "roll-wash.svg", INK + "roll-seal.svg", INK + "roll-bloom.svg"]);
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
  const accents = { orthodox: "#abc7b6", demonic: "#f09a91", unorthodox: "#9bc5ce" };
  app.style.setProperty("--accent", accents[state.path]);
  if (state.screen === "welcome") app.innerHTML = renderWelcome();
  else if (state.screen === "character") app.innerHTML = renderCharacter();
  else if (state.screen === "main") app.innerHTML = renderMain();
  else if (state.screen === "cultivation") app.innerHTML = renderCultivation();
  else app.innerHTML = renderRoot();
  if (pendingSlideDirection) app.dataset.slideDirection = pendingSlideDirection;
  else delete app.dataset.slideDirection;
}

const INK = "./assets/awakening/";

// Warm only the next scene so slow image decodes don't leave an empty stage.
function warmArt(paths) {
  for (const src of paths) {
    const art = new Image();
    art.fetchPriority = "low";
    art.src = src;
  }
}

window.addEventListener("load", () => {
  warmArt([INK + "character-stage.svg", "./assets/roll-cultivators/orthodox-female.webp",
           "./assets/roll-cultivators/orthodox-male.webp"]);
}, { once: true });

function renderWelcome() {
  return `
    <section class="screen-view welcome-view" aria-labelledby="welcome-title">
      <header class="title-brush">
        <h1 id="welcome-title" tabindex="-1">
          <span>Tale of</span> Demon <em>and</em> Gods
        </h1>
        <svg class="mountain-chop" aria-hidden="true" viewBox="0 0 32 42">
          <path fill="#a63422" d="M1 1 30 0l2 21-1 20-30 1L0 14Z"/>
          <path fill="none" stroke="#f8eccd" stroke-width="1.5" d="M4 4h23l1 32-24 1ZM6 26l5-13 5 11 4-14 6 16M9 30h14M16 8v5"/>
        </svg>
      </header>
      <nav class="title-menu" aria-label="Game menu">
        <button class="ink-command welcome-continue" type="button" data-action="continue-game">Continue</button>
      </nav>
      <details class="welcome-notes">
        <summary class="ink-tool" title="Patch Notes" aria-label="Patch Notes">
          <img src="${INK}notes.svg" alt=""><span class="visually-hidden">Patch Notes</span>
        </summary>
        <div class="notes-leaf" tabindex="0" role="region" aria-labelledby="notes-title">
          <h2 id="notes-title">Patch Notes</h2>
          <ul>
            <li>Choose your gender and cultivation path.</li>
            <li>Roll one spiritual root at a time. Rerolls are free until you keep one.</li>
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
        <img src="${INK}back.svg" alt="">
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
        <img id="character-portrait" src="${portraitPath()}" alt="${portraitAlt()} cultivator wearing ${PATHS[state.path].label} robes" fetchpriority="high" draggable="false">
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
              <span class="medallion-art"><img src="./assets/roll-cultivators/${state.path}-${gender}.webp" alt=""></span>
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
              <span class="medallion-art"><img class="path-option__art" src="${INK}path-${id}.svg" alt=""></span>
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

function rootArt(root, size) {
  return "./assets/roots/" + root.id + "-" + size + ".webp";
}

function rootRank(root) {
  return ROOT_POOL.indexOf(root) + 1;
}

function renderRootResult() {
  const root = state.pending?.root ?? state.root;
  const busy = Boolean(state.pending);
  if (!root) return `
    <div class="root-seal"><img class="relic" src="${INK}root-relic.svg" alt="" fetchpriority="high"></div>
    <div class="result-plaque">
      <p class="root-placeholder" tabindex="-1">Awaken your spiritual root</p>
      <p class="root-affinity">Reroll freely until you keep one.</p>
    </div>`;
  const rank = rootRank(root);
  return `
    <article class="root-reveal" style="--root-color:${root.color}">
      <div class="root-seal" ${busy ? 'id="root-vfx" aria-hidden="true"' : ""}>
        ${busy ? `
          <img class="roll-layer roll-wash" src="${INK}roll-wash.svg" alt="">
          <img class="roll-layer roll-seal" src="${INK}roll-seal.svg" alt="">
          <img class="roll-layer roll-core" src="${INK}root-relic.svg" alt="">
          <img class="roll-layer roll-bloom" src="${INK}roll-bloom.svg" alt="">
          <span class="roll-layer roll-light"></span>` : ""}
        <img class="root-showcase" src="${rootArt(root, "showcase")}" alt="">
      </div>
      <div class="result-plaque">
        ${busy ? '<p class="root-placeholder roll-status" tabindex="-1" role="status">Gathering qi...</p>' : ""}
        <div class="root-details" aria-hidden="${busy}">
          <p class="root-grade">${root.grade} <span aria-label="${rank} of 6 stars">${"★".repeat(rank)}</span></p>
          <h2 class="root-name" ${busy ? "" : 'id="root-name" tabindex="-1"'}>${root.name}</h2>
          <p class="root-affinity">${root.affinity} · ${formatChance(root.chance)} odds</p>
          ${state.kept ? '<strong class="kept-stamp">Kept for this session</strong>' : `<p class="root-description">${root.description}</p>`}
        </div>
      </div>
    </article>`;
}

function renderRoot() {
  const busy = Boolean(state.pending);
  const tools = {
    "back-character": '<img src="' + INK + 'back.svg" alt="">',
    "root-history": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8a9 9 0 1 1 0 8 M4 3v6h5 M12 6v6l4 3"/></svg>',
    "root-settings": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h4m4 0h12M2 12h12m4 0h4M2 19h4m4 0h12"/><circle cx="8" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="19" r="2"/></svg>',
  };
  const tool = (action, label) => `<button class="ink-tool" type="button" data-action="${action}" aria-label="${label}" title="${label}" ${busy ? "disabled" : ""}>${tools[action]}</button>`;
  const actions = state.kept
    ? '<button class="ink-command root-enter-world" type="button" data-action="enter-cultivation">Enter the Valley</button>'
    : `<button class="ink-command" type="button" data-action="reroll" ${busy ? "disabled" : ""}>${state.root ? "Reroll Root" : "Roll Root"}</button>
      ${state.root ? `<button class="ink-command" type="button" data-action="keep" ${busy ? "disabled" : ""}>Keep Root</button>` : ""}`;
  return `
    <section class="screen-view root-view" aria-labelledby="root-title">
      <header class="chapter-heading root-header">
        <h1 id="root-title" tabindex="-1">Spiritual Roots</h1>
        <p>${state.rolls} ${state.rolls === 1 ? "roll" : "rolls"}</p>
        <div class="root-toolbar" role="group" aria-label="Ritual tools">
          ${state.kept ? "" : tool("back-character", "Edit cultivator")}
          ${tool("root-history", "Roll history")}
          ${tool("root-settings", "Roll settings")}
        </div>
      </header>
      <div class="root-panel" aria-busy="${busy}">
        <div class="root-result-slot">${renderRootResult()}</div>
        <div class="root-actions">${actions}</div>
      </div>
      <dialog class="root-dialog" id="root-dialog" aria-labelledby="root-dialog-title"></dialog>
    </section>`;
}

const VALLEY = "./assets/valley/";
const HALL = "./assets/cultivation/";
const hallBackground = HALL + (iosGame ? "hall-tall.svg" : "hall.svg");

function meditationPose() {
  return HALL + state.path + "-" + state.gender + ".svg";
}

function renderCultivation() {
  return `
    <section class="cultivation-view" aria-labelledby="hall-title">
      <img class="hall-background" src="${hallBackground}" alt="" draggable="false">
      <header class="hall-heading">
        <button class="hall-back" type="button" data-action="back-valley"
          title="Back to the Valley (Esc)" aria-label="Back to the Valley" aria-keyshortcuts="Escape">
          <img src="${HALL}hall-back.svg" width="44" height="44" alt="">
        </button>
        <h1 id="hall-title">Inner Hall</h1>
      </header>
      <img class="hall-mat" src="${HALL}meditation-mat.svg" width="800" height="220" alt="" draggable="false">
      <img class="hall-character" src="${meditationPose()}" width="480" height="520" draggable="false"
        alt="${portraitAlt()} cultivator in ${PATHS[state.path].label} robes meditating on the mat">
      <bdi class="hall-name">${escapeHtml(state.name)}</bdi>
    </section>`;
}

function showValley(returning = false) {
  state.screen = "main";
  render();
  const world = app.querySelector(".main-game-world");
  if (iosGame) valleySizeObserver.observe(world);
  if (returning) app.querySelector(".valley-hint")?.remove();
  const target = returning ? world.querySelector(".world-plaque") : world;
  target.focus({ preventScroll: true });
  if (!returning) {
    warmArt([hallBackground, HALL + "meditation-mat.svg", HALL + "hall-back.svg", meditationPose()]);
  }
  announce(returning ? "Back in the Valley." : "The Valley opens.");
}

function renderCultivatePlaque() {
  return `<button class="world-plaque" type="button" data-action="world-cultivate" title="Cultivate" aria-label="Cultivate">
    <img src="${HALL}cultivate-plaque.svg" alt="" width="24" height="100" draggable="false">
    <span class="world-plaque__name--vertical" aria-hidden="true">${Array.from("Cultivate", letter => "<span>" + letter + "</span>").join("")}</span>
  </button>`;
}

function renderMain() {
  const compass = iosGame ? `
    <button class="valley-tool valley-compass" type="button" data-action="valley-center"
      title="Recenter on town" aria-label="Recenter on town" aria-keyshortcuts="Home">
      <img src="${VALLEY}locator.svg" alt="">
      <span class="valley-track" aria-hidden="true"></span>
    </button>` : "";
  return `
    <section class="main-game-view" aria-label="Cultivation world" style="--valley-camera:${state.valleyCamera}">
      <header class="main-game-hud">
        <div class="main-game-hud__stones" role="group" aria-label="Spirit Stones">
          <img class="main-game-hud__stone-icon" src="${VALLEY}spirit-stone.svg" alt="">
          <span class="main-game-hud__balance"><span aria-hidden="true">: </span><strong data-hud-stones>${state.spiritStones}</strong></span>
        </div>
        <h1>The Valley</h1>
        <div class="valley-tools">
          <button class="valley-tool valley-character" type="button" data-action="valley-character"
            title="Character (C)" aria-label="Character" aria-keyshortcuts="C" aria-haspopup="dialog">
            <img src="${VALLEY}character.svg" alt="">
          </button>
          <button class="valley-tool valley-market" type="button" data-action="valley-market"
            title="Market (M)" aria-label="Market" aria-keyshortcuts="M" aria-haspopup="dialog">
            <img src="${VALLEY}market.svg" alt="">
          </button>
          ${compass}
          <button class="valley-tool valley-view" type="button" data-action="valley-view"
            aria-label="Hide HUD" title="Hide HUD (V)" aria-keyshortcuts="V">
            <img src="${VALLEY}view.svg" alt=""><span hidden>Show HUD</span>
          </button>
        </div>
      </header>
      <div class="main-game-world" role="region" tabindex="${iosGame ? "0" : "-1"}"
        aria-label="${iosGame ? "Mountain valley. Swipe sideways or use arrow keys to explore. Home returns to town." : "Mountain valley"}">
        <div class="world-landscape">
          <img class="world-landscape__art" src="${VALLEY}valley-panorama.svg" alt="" width="1920" height="1080" draggable="false">
          <nav class="world-plaque-map" aria-label="Valley locations">
            ${renderCultivatePlaque()}
          </nav>
        </div>
      </div>
      ${iosGame ? '<span class="valley-hint" aria-hidden="true">Swipe to explore</span>' : ""}
      <footer class="world-cultivation-bar" aria-hidden="true"></footer>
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
  if (state.screen === "welcome" && event.key === "Escape") {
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
  const controls = dialog.querySelectorAll("button:enabled, input:enabled, a[href]");
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (first && (event.target === dialog || event.target === (event.shiftKey ? first : last))) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

function openValleyDialog(trigger, title, content) {
  // Keyboard shortcuts also need a real return target for native dialog focus.
  trigger.focus({ preventScroll: true });
  const dialog = app.querySelector("#world-dialog");
  dialog.innerHTML = `<form method="dialog">
      <button class="ink-tool root-dialog__close" value="close" aria-label="Close dialog"><img src="${INK}close.svg" alt=""></button>
    </form>
    <h2 id="world-dialog-title">${title}</h2>
    ${content}`;
  showGameDialog(dialog, trigger);
}

function openMarketDialog(trigger) {
  openValleyDialog(trigger, "Market", `
    <div class="valley-shop">
      <img src="${VALLEY}market.svg" alt="">
      <p>No wares are available yet.</p>
    </div>
    <p class="valley-wallet">Spirit Stones held: <strong>${state.spiritStones}</strong></p>`);
}

function openCharacterDialog(trigger) {
  const root = state.root;
  openValleyDialog(trigger, "Character", `
    <div class="valley-profile">
      <img class="valley-portrait" src="${portraitPath()}" alt="${portraitAlt()} cultivator">
      <div>
        <bdi class="valley-name">${escapeHtml(state.name)}</bdi>
        <span class="valley-path"><img src="${INK}path-${state.path}.svg" alt="">${PATHS[state.path].label}</span>
      </div>
    </div>
    <div class="valley-kept">
      <img src="${rootArt(root, "chip")}" alt="">
      <div><strong>${root.name}</strong><span>${root.grade} &middot; ${root.affinity}</span></div>
    </div>`);
}

function toggleValleyView(button) {
  const scene = app.querySelector(".main-game-view");
  const hidden = scene.classList.toggle("scenery-only");
  const label = hidden ? "Show HUD" : "Hide HUD";
  button.setAttribute("aria-label", label);
  button.title = label + " (V)";
  button.querySelector("span").hidden = !hidden;
  button.focus({ preventScroll: true });
  announce(hidden ? "Scenery view. Show HUD or press Escape to return." : "Valley controls restored.");
}

function valleyTravel(world) {
  const artwork = world.querySelector(".world-landscape");
  // Negative because the portrait painting is wider than the window.
  return world.getBoundingClientRect().width - artwork.getBoundingClientRect().width;
}

function setValleyCamera(position) {
  const camera = Math.max(0, Math.min(1, position));
  if (!iosGame || camera === state.valleyCamera) return;
  state.valleyCamera = camera;
  app.querySelector(".main-game-view").style.setProperty("--valley-camera", camera);
  app.querySelector(".valley-hint")?.remove();
}

const valleySizeObserver = new ResizeObserver(([entry]) => {
  endValleyDrag();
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
  if (state.screen !== "main") return;
  const scenery = app.querySelector(".scenery-only");
  const action = key === "v" || (scenery && key === "escape") ? "valley-view"
    : !scenery && key === "c" ? "valley-character"
    : !scenery && key === "m" ? "valley-market"
    : null;
  if (action) {
    event.preventDefault();
    if (!event.repeat) useScreenAction(action);
    return;
  }
  if (!iosGame) return;
  if (key === "home") {
    event.preventDefault();
    setValleyCamera(.5);
    return;
  }
  if (key !== "arrowleft" && key !== "arrowright") return;
  if (!event.target.matches(".main-game-world, .valley-compass") && !scenery) return;
  event.preventDefault();
  setValleyCamera(state.valleyCamera + (key === "arrowleft" ? -.25 : .25));
});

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
  dialog.innerHTML = `<form method="dialog"><button class="ink-tool root-dialog__close" value="close" aria-label="Close dialog"><img src="${INK}close.svg" alt=""></button></form>${contents[kind]()}`;
  showGameDialog(dialog, trigger);
}

const ROOT_REVEAL_MS = 2200;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Pause the same timeline behind the orientation notice or a background tab.
function syncRootPlayback() {
  const attempt = state.pending;
  if (!attempt) return;
  if (reducedMotion.matches) {
    finishRoll(attempt);
    return;
  }
  for (const effect of attempt.effects) {
    if (document.hidden || app.inert) effect.pause();
    else if (effect.playState === "paused") effect.play();
  }
}

document.addEventListener("visibilitychange", syncRootPlayback);
if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", syncRootPlayback);
else reducedMotion.addListener(syncRootPlayback);

async function playRootReveal(attempt) {
  const stage = app.querySelector("#root-vfx");
  if (!stage.animate) {
    stage.style.setProperty("--roll-time", ROOT_REVEAL_MS + "ms");
    stage.classList.add("roll-fallback");
    await new Promise((resolve) => window.setTimeout(resolve, ROOT_REVEAL_MS));
    return;
  }

  // All layers share the same clock. The chosen root lands at its final
  // display size so the transition to the result has no change of scale.
  const layer = (selector, frames) => {
    const effect = stage.querySelector(selector).animate(frames, {
      duration: ROOT_REVEAL_MS, fill: "both",
    });
    attempt.effects.push(effect);
  };
  layer(".roll-core", [
    { opacity: 1, transform: "scale(.74)" },
    { offset: .09, opacity: 1, transform: "scale(.78)", easing: "ease-in" },
    { offset: .29, opacity: 0, transform: "scale(.08)" },
    { opacity: 0 },
  ]);
  layer(".roll-wash", [
    { opacity: .2, transform: "rotate(-90deg) scale(.35)" },
    { offset: .3, opacity: 1, transform: "rotate(35deg) scale(.96)" },
    { offset: .63, opacity: 1, transform: "rotate(160deg) scale(1.02)", easing: "ease-out" },
    { offset: .91, opacity: 0, transform: "rotate(220deg) scale(1.08)" },
    { opacity: 0 },
  ]);
  layer(".roll-seal", [
    { opacity: 0, transform: "rotate(145deg) scale(.36)" },
    { offset: .28, opacity: .88, transform: "rotate(65deg) scale(.92)", easing: "ease-out" },
    { offset: .58, opacity: 1, transform: "rotate(0deg) scale(1)" },
    { offset: .75, opacity: .88, transform: "rotate(0deg) scale(.97)", easing: "ease-out" },
    { opacity: 0, transform: "rotate(-13deg) scale(1.05)" },
  ]);
  layer(".roll-bloom", [
    { opacity: 0 },
    { offset: .24, opacity: 0, transform: "rotate(-7deg) scale(.08)", easing: "ease-out" },
    { offset: .49, opacity: 1, transform: "rotate(0deg) scale(.95)" },
    { offset: .59, opacity: 1, transform: "rotate(0deg) scale(1)" },
    { offset: .76, opacity: 0, transform: "rotate(5deg) scale(1.18)" },
    { opacity: 0 },
  ]);
  layer(".roll-light", [
    { opacity: 0 },
    { offset: .48, opacity: 0, transform: "scale(.2)" },
    { offset: .62, opacity: .92, transform: "scale(1)" },
    { opacity: 0, transform: "scale(1.12)" },
  ]);
  layer(".root-showcase", [
    { opacity: 0 },
    { offset: .56, opacity: 0, transform: "scale(.14)", easing: "ease-out" },
    { offset: .73, opacity: 1, transform: "scale(.78)", easing: "ease-in-out" },
    { offset: .91, opacity: 1, transform: "scale(1.035)" },
    { opacity: 1, transform: "scale(1)" },
  ]);
  syncRootPlayback();
  await Promise.all(attempt.effects.map((effect) => effect.finished));
}

async function beginRoll() {
  if (state.screen !== "root" || state.kept || state.pending) return;
  // The same root may be drawn twice. Each tap still gets a unique attempt.
  const attempt = { root: rollRoot(), effects: [] };
  state.pending = attempt;
  if (state.skipReveal || reducedMotion.matches) {
    finishRoll(attempt);
    return;
  }
  render();
  app.querySelector(".root-placeholder").focus({ preventScroll: true });
  try {
    await playRootReveal(attempt);
  } catch (error) {
    // Cancelling motion mid-roll settles the attempt first. An unexpected
    // animation failure must likewise never leave the player locked out.
    if (state.pending === attempt) console.warn("Root reveal interrupted", error);
  } finally {
    finishRoll(attempt);
  }
}

function finishRoll(attempt) {
  if (state.pending !== attempt) return;
  state.pending = null;
  for (const effect of attempt.effects) effect.cancel();
  const root = attempt.root;
  state.rolls += 1;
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
  portrait.src = portraitPath();
  portrait.alt = portraitAlt() + " cultivator wearing " + path.label + " robes";
  if (state.characterStep === "path") document.querySelector(".path-caption").textContent = path.tone;
  app.dataset.path = state.path;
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
    event.target.elements.cultivatorName.setAttribute("aria-invalid", "true");
    focusCreationControl(event.target.elements.cultivatorName);
    return;
  }
  state.name = name;
  state.characterStep = "path";
  render();
  warmArt(Object.keys(PATHS).map((path) => "./assets/roll-cultivators/" + path + "-" + state.gender + ".webp"));
  prepareRollArt();
  announce("Name and gender set. Select a cultivation path.");
  focusCreationControl(document.querySelector('input[name="path"]:checked'));
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case "back-welcome":
      state.screen = "welcome";
      render();
      app.querySelector("[data-action=continue-game]").focus({ preventScroll: true });
      break;
    case "continue-game":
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
      warmArt(["valley-panorama", "valley-rail", "spirit-stone", "character", "market", "view"]
        .map((asset) => VALLEY + asset + ".svg").concat(HALL + "cultivate-plaque.svg"));
      render();
      announce(state.root.name + " kept for this session.");
      document.querySelector("#root-name").focus({ preventScroll: true });
      break;
    case "enter-cultivation":
      if (!state.kept || !state.root) return;
      showValley();
      break;
    case "world-cultivate":
      endValleyDrag();
      valleySizeObserver.disconnect();
      state.screen = "cultivation";
      render();
      app.querySelector(".hall-back").focus({ preventScroll: true });
      announce("Inner Hall. " + state.name + " is meditating.");
      break;
    case "back-valley":
      showValley(true);
      break;
    case "valley-view":
      toggleValleyView(button);
      break;
    case "valley-center":
      setValleyCamera(.5);
      announce("Centered on the market town.");
      break;
    case "valley-character":
      openCharacterDialog(button);
      break;
    case "valley-market":
      openMarketDialog(button);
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
  if (!iosGame || app.inert || event.pointerType !== "touch" || app.querySelector("dialog[open]")) return;
  if (state.screen === "main") {
    const world = event.target.closest(".main-game-world");
    if (!world) return;
    const travel = valleyTravel(world);
    valleyDrag = {
      world, pointerId: event.pointerId, x: event.clientX, y: event.clientY, travel,
      marker: event.target.closest(".world-plaque"), moved: false, dragging: false,
    };
    return;
  }
  if (state.screen === "cultivation" || event.target.closest(gestureExclusions)) return;
  const bounds = app.getBoundingClientRect();
  const edgeGutter = Math.max(24, bounds.width * 0.035);
  if (event.clientX - bounds.left < edgeGutter || bounds.right - event.clientX < edgeGutter) return;
  horizontalSwipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, screen: state.screen, step: state.characterStep };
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
    if (Math.hypot(dx, dy) >= 8) drag.moved = true;
    if (Math.abs(drag.travel) <= 1 || Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
    drag.dragging = true;
    drag.moved = true;
    drag.world.setPointerCapture(event.pointerId);
    drag.world.classList.add("is-dragging");
  }
  // Use each motion delta, so reversing at an edge pans immediately.
  setValleyCamera(state.valleyCamera + dx / drag.travel);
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
      && !app.inert && !app.querySelector("dialog[open]")
      && drag.marker.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      suppressValleyClick = true;
      drag.marker.click();
    }
    return;
  }
  const swipe = horizontalSwipe;
  if (!swipe || swipe.pointerId !== event.pointerId) return;
  horizontalSwipe = null;
  if (app.inert || swipe.screen !== state.screen || swipe.step !== state.characterStep || app.querySelector("dialog[open]")) return;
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

// The touch lift can replace the Valley before the compatibility mouse
// event arrives. Don't let that event steal focus from the new Back control.
app.addEventListener("mousedown", (event) => {
  if (suppressValleyClick && event.detail) event.preventDefault();
}, true);

app.addEventListener("click", (event) => {
  if (!suppressValleyClick || !event.detail) return;
  suppressValleyClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

app.addEventListener("focusin", (event) => {
  if (!iosGame || app.inert) return;
  const plaque = event.target.closest(".world-plaque:focus-visible");
  if (!plaque) return;
  const box = plaque.getBoundingClientRect();
  const view = plaque.closest(".main-game-world").getBoundingClientRect();
  if (box.left < view.left + 6 || box.right > view.right - 6) setValleyCamera(.5);
});

render();
syncGameOrientation();
