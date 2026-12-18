// Original soundscape transport. Nothing is requested before a real player gesture.
// Imported by the UI; no game action waits for a fetch, decode, or device.
const TRACKS = {
  music:        ["music", .56],
  valley:       ["ambient-valley", .30],
  hall:         ["ambient-hall", .25],
  button:       ["button", .73],
  roll:         ["roll", .78],
  openHall:     ["open-hall", .78],
  breakStart:   ["break-start", .80],
  breakFinish:  ["break-finish", .74],
  realmAdvance: ["realm-advance", .76],
};
const SCENES = { welcome:"welcome", character:"creation", creation:"creation", root:"roots", roots:"roots", main:"valley", valley:"valley", cultivation:"hall", hall:"hall" };
const MUTE_KEY = "tdg:sound-muted:v1";
const effectScene = { roll:"roots", openHall:"hall", breakStart:"hall", breakFinish:"hall", realmAdvance:"hall" };
const deadlines = { button:300, roll:700, openHall:750, breakStart:900, breakFinish:650, realmAdvance:750 };

export function createGameAudio(host = globalThis) {
  const doc = host.document;
  const now = () => host.performance?.now() ?? Date.now();
  const bufferLoads = new Map(), retryAfter = new Map(), loops = new Map(), active = new Set(), recent = new Map();
  const eventCues = new WeakMap();
  let room = "welcome", muted = false, gated = false, pageAway = false, unlocked = false, dead = false;
  let ctx = null, bus = null, resumePending = null, generation = 0, visibilityEpoch = 0;
  try { muted = host.localStorage?.getItem(MUTE_KEY) === "1"; } catch { /* Storage can be disabled. */ }
  const mayPlay = () => unlocked && !dead && !muted && !gated && !pageAway && !doc?.hidden;
  const ready = () => mayPlay() && ctx && ctx.state === "running";
  function load(id) {
    if (!ctx || !mayPlay() || (retryAfter.get(id) ?? -Infinity) > now()) return Promise.resolve(null);
    if (bufferLoads.has(id)) return bufferLoads.get(id);
    const decoder = ctx;
    const promise = Promise.resolve().then(() => {
      if (!mayPlay()) return null;
      const url = new URL("./assets/audio/" + TRACKS[id][0] + ".mp3", import.meta.url);
      return host.fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(Error("audio unavailable")))
        .then(data => decoder.decodeAudioData(data));
    }).then(buffer => {
      if (!buffer) bufferLoads.delete(id);
      return buffer;
    }).catch(() => { bufferLoads.delete(id); retryAfter.set(id, now()+15000); return null; });
    bufferLoads.set(id,promise);
    return promise;
  }
  function stop(voice, fade = .025) {
    if (!voice || voice.stopping) return;
    voice.stopping = true;
    if (!voice.source) return;
    try {
      const t = ctx.currentTime, g = voice.gain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0,g.value),t);
      g.linearRampToValueAtTime(0,t+fade);
      voice.source.stop(t+fade+.004);
    } catch { /* A natural end can win. */ }
  }
  function start(voice, buffer, looping, fade) {
    if (!buffer || !ready() || voice.stopping) return false;
    try {
      const source = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime;
      voice.source = source; voice.gain = gain;
      source.buffer = buffer; source.loop = looping;
      source.connect(gain); gain.connect(bus);
      gain.gain.setValueAtTime(fade ? 0 : TRACKS[voice.id][1],t);
      if (fade) gain.gain.linearRampToValueAtTime(TRACKS[voice.id][1],t+fade);
      source.onended = () => {
        source.disconnect(); gain.disconnect(); active.delete(voice);
        if (loops.get(voice.id) === voice) loops.delete(voice.id);
      };
      source.start();
      return true;
    } catch { return false; }
  }
  function maintainLoops() {
    if (!ready()) return;
    const desired = room === "valley" || room === "hall" ? ["music",room] : ["music"];
    for (const [id,v] of loops) if (!desired.includes(id)) { loops.delete(id); stop(v,.24); }
    for (const id of desired) {
      if (loops.has(id)) continue;
      const voice = {id}; loops.set(id,voice);
      load(id).then(buffer => {
        if (loops.get(id) !== voice) return;
        if (!start(voice,buffer,true,id === "music" ? .7 : .35)) loops.delete(id);
      });
    }
  }
  function warmRoom() {
    if (!ready()) return;
    const ids = room === "roots" ? ["button","roll"]
      : room === "hall" ? ["button","openHall","breakStart","breakFinish","realmAdvance"]
      : room === "valley" ? ["button","openHall"] : ["button"];
    ids.forEach(load);
  }
  function begin() {
    if (!mayPlay()) return Promise.resolve(false);
    if (!ctx) {
      const Audio = host.AudioContext || host.webkitAudioContext;
      if (!Audio) return Promise.resolve(false);
      try {
        ctx = new Audio();
        bus = ctx.createGain(); bus.gain.value = .86; bus.connect(ctx.destination);
      } catch { ctx = null; return Promise.resolve(false); }
    }
    if (ctx.state === "running") { maintainLoops(); warmRoom(); return Promise.resolve(true); }
    if (!resumePending) {
      try {
        // Call resume in the gesture's synchronous stack (essential on iOS).
        resumePending = Promise.resolve(ctx.resume()).then(() => {
          if (!ready()) return false;
          maintainLoops(); warmRoom(); return true;
        }).catch(() => false).finally(() => { resumePending = null; });
      } catch { return Promise.resolve(false); }
    }
    return resumePending;
  }
  function silence() {
    visibilityEpoch++;
    for (const v of active) stop(v,0);
    for (const v of loops.values()) stop(v,0);
    active.clear(); loops.clear(); recent.clear();
    if (ctx && ctx.state === "running") {
      try { Promise.resolve(ctx.suspend()).then(() => { if (mayPlay()) begin(); }).catch(() => {}); } catch {}
    }
  }
  function refresh() { if (mayPlay()) begin(); else silence(); }
  function scene(value) {
    const next = Object.hasOwn(SCENES,value) ? SCENES[value] : "welcome";
    if (next === room) return;
    room = next; generation++;
    for (const voice of active) if (voice.id !== "button") stop(voice,.07);
    maintainLoops(); warmRoom();
  }
  function unlock() {
    if (dead) return;
    unlocked = true;
    return begin();
  }
  function cue(name, token) {
    const id = name === "breakFail" ? "breakFinish" : name;
    if (!Object.hasOwn(deadlines,id) || !mayPlay() || (effectScene[id] && room !== effectScene[id])) return;
    if (token && (typeof token === "object" || typeof token === "function")) {
      let seen = eventCues.get(token);
      if (!seen) { seen = new Set(); eventCues.set(token,seen); }
      if (seen.has(id)) return;
      seen.add(id);
    }
    const stamp = now(), released = visibilityEpoch, entry = generation;
    if (id === "button" && stamp - (recent.get(id) ?? -Infinity) < 70) return;
    recent.set(id,stamp);
    const alive = () => mayPlay() && released === visibilityEpoch && (id === "button" || entry === generation)
      && now()-stamp <= deadlines[id] && (id !== "button" || recent.get(id) === stamp);
    // Assets are never awaited by a UI controller; late/obsolete effects drop.
    return begin().then(ok => ok && alive() ? load(id) : null).then(buffer => {
      if (!buffer || !alive() || !ready()) return false;
      const voice = {id};
      for (const old of active) if (old.id === id) { stop(old,.035); active.delete(old); }
      if (active.size >= 5) { const oldest = active.values().next().value; stop(oldest); active.delete(oldest); }
      if (!start(voice,buffer,false,0)) return false;
      active.add(voice); return true;
    }).catch(() => false);
  }
  function mute(value) {
    muted = Boolean(value);
    try { host.localStorage?.setItem(MUTE_KEY,muted ? "1" : "0"); } catch {}
    refresh(); return muted;
  }
  function blocked(value) { if (gated !== Boolean(value)) { gated = Boolean(value); refresh(); } }
  function gesture(e) {
    if (!e.isTrusted || (e.type === "keydown" && (e.repeat || !["Enter"," "].includes(e.key)))) return;
    if (!unlocked || !ctx || ctx.state !== "running") unlock();
  }
  function hide() { pageAway = true; refresh(); }
  function show() { pageAway = false; refresh(); }
  for (const name of ["pointerup","click","keydown"]) doc?.addEventListener?.(name,gesture,true);
  doc?.addEventListener?.("visibilitychange",refresh);
  host.addEventListener?.("pagehide",hide);
  host.addEventListener?.("pageshow",show);
  return Object.freeze({ scene, cue, mute, toggle:() => mute(!muted), blocked, unlock,
    get muted() { return muted; },
    destroy() {
      dead = true; silence();
      for (const name of ["pointerup","click","keydown"]) doc?.removeEventListener?.(name,gesture,true);
      doc?.removeEventListener?.("visibilitychange",refresh);
      host.removeEventListener?.("pagehide",hide);
      host.removeEventListener?.("pageshow",show);
      try { if (ctx) Promise.resolve(ctx.close()).catch(() => {}); } catch {}
      bufferLoads.clear();
    },
  });
}
export const gameAudio = createGameAudio();
