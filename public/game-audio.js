import {createMediaTransport} from "./media-audio.js?v=soundscape-2";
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
  const eventCues = new WeakMap(), hallVoices = new Set();
  let room = "welcome", muted = false, gated = false, pageAway = false, unlocked = false, dead = false;
  let ctx = null, bus = null, rootSound = null, hallSound = null, hallWash = null, resumePending = null, generation = 0, visibilityEpoch = 0;
  try { muted = host.localStorage?.getItem(MUTE_KEY) === "1"; } catch { /* Storage can be disabled. */ }
  const mayPlay = () => unlocked && !dead && !muted && !gated && !pageAway && !doc?.hidden;
  const apple=/iPad|iPod|iPhone/i.test(host.navigator?.userAgent ?? "") || (/Mac/.test(host.navigator?.platform ?? "") && host.navigator?.maxTouchPoints>1);
  const AudioCtor=host.AudioContext || host.webkitAudioContext;
  const observers=new Set();
  let status="idle", onlyMedia=!AudioCtor, watch=null, useMediaBed=false;
  const media=createMediaTransport(host,TRACKS,mayPlay,setStatus);
  useMediaBed=media.possible && (onlyMedia || apple);
  function setStatus(value) {
    if (status===value || dead) return;
    status=value; for (const fn of observers) fn();
  }
  const ready = () => mayPlay() && !onlyMedia && ctx && ctx.state === "running";
  function checkClock() {
    if (!host.setTimeout || !media.possible || !ctx || watch!==null || onlyMedia) return;
    const t=ctx.currentTime;
    watch=host.setTimeout(()=>{
      watch=null;
      if (!mayPlay()) return;
      if (ctx.state!=="running" || ctx.currentTime<=t+.004) switchToMedia();
    },1900);
  }
  function switchToMedia(trusted=false) {
    if (!media.possible || dead) { if (mayPlay()) setStatus("retry"); return false; }
    onlyMedia=true; useMediaBed=true;
    stopRootRitualSound(); stopHallIntake();
    for (const v of active) stop(v,0);
    for (const v of loops.values()) stop(v,0);
    active.clear(); loops.clear();
    try { if(ctx?.state==="running") Promise.resolve(ctx.suspend()).catch(()=>{}); } catch {}
    if (mayPlay()) media.activate(true,trusted);
    return true;
  }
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
      if ((useMediaBed && id==="music") || loops.has(id)) continue;
      const voice = {id}; loops.set(id,voice);
      load(id).then(buffer => {
        if (loops.get(id) !== voice) return;
        if (!start(voice,buffer,true,id === "music" ? .7 : .35)) {
          loops.delete(id);
          if (id==="music" && mayPlay()) { if (!switchToMedia()) setStatus("retry"); }
        } else if (id==="music") setStatus("playing");
      });
    }
  }
  function warmRoom() {
    if (!ready()) return;
    const ids = room === "hall" ? ["button","openHall","breakStart","breakFinish","realmAdvance"]
      : room === "valley" ? ["button","openHall"] : ["button"];
    ids.forEach(load);
  }
  function begin(trusted=false) {
    if (!mayPlay()) return Promise.resolve(false);
    if (useMediaBed) media.activate(onlyMedia,trusted);
    if (onlyMedia) return Promise.resolve(media.possible);
    if (!ctx) {

      try {
        ctx = new AudioCtor();
        bus = ctx.createGain(); bus.gain.value = .86; bus.connect(ctx.destination);
      } catch { ctx = null; return Promise.resolve(switchToMedia(trusted)); }
    }
    if (ctx.state === "running") { maintainLoops(); warmRoom(); if (trusted) checkClock(); return Promise.resolve(true); }
    if (!resumePending || (trusted && ctx.state==="interrupted")) {
      try {
        // Call resume in the gesture's synchronous stack (essential on iOS).
        resumePending = Promise.resolve(ctx.resume()).then(() => {
          if (!ready()) return false;
          maintainLoops(); warmRoom(); checkClock(); return true;
        }).catch(() => switchToMedia()).finally(() => { resumePending = null; });
        checkClock();
      } catch { return Promise.resolve(switchToMedia(trusted)); }
    }
    return resumePending;
  }
  function silence() {
    visibilityEpoch++;
    stopRootRitualSound(); stopHallIntake();
    if(watch!==null) host.clearTimeout?.(watch); watch=null;
    media.stop();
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
    if (room === "roots") stopRootRitualSound();
    if (room === "hall") stopHallIntake();
    room = next; generation++; media.scene(room);
    for (const voice of active) if (voice.id !== "button") stop(voice,.07);
    maintainLoops(); warmRoom();
  }
  function unlock() {
    if (dead) return;
    unlocked = true;
    // Request the platform's playback category only after a person engages
    // with the game, and only while sound is enabled. Never write device volume.
    if (mayPlay() && apple) { try { if(host.navigator.audioSession && host.navigator.audioSession.type!=="playback") host.navigator.audioSession.type="playback"; } catch {} }
    return begin(true);
  }
  function stopRootRitualSound() { rootSound?.stop(); }
  function rootRitualSound() {
    stopRootRitualSound();
    // Only the existing capture listener may unlock on a trusted gesture.
    if (room !== "roots" || !mayPlay() || !ctx || !bus || onlyMedia) return null;
    try {
      const context = ctx, output = context.createGain(), voices = new Set();
      output.connect(bus);
      let ended = false, draining = false;
      const route = {
        context, output,
        ready: () => !ended && rootSound === route && room === "roots" && Boolean(ready()),
        track(source, ...nodes) {
          if (ended) return;
          voices.add(source);
          source.addEventListener("ended", () => {
            for (const node of [source,...nodes]) { try { node.disconnect(); } catch {} }
            voices.delete(source);
            if (draining && !voices.size) route.stop();
          }, {once:true});
        },
        finish() {
          draining = true;
          if (!voices.size) route.stop();
        },
        stop() {
          if (ended) return;
          ended = true;
          if (rootSound === route) rootSound = null;
          try { output.disconnect(); } catch {}
          for (const source of voices) { try { source.stop(); } catch {} }
          voices.clear();
        },
      };
      rootSound = route;
      return route;
    } catch { return null; }
  }
  // A seamless colored-noise bed, built only once Web Audio is already
  // unlocked. The visible stream clock owns level and life, not this buffer.
  function inkWashBuffer() {
    if (hallWash) return hallWash;
    const rate = 24000, count = 38400;
    const buffer = ctx.createBuffer(1,count,rate), data = buffer.getChannelData(0);
    let seed = 0x619fc20d, smooth = 0, slow = 0;
    for (let i=0; i<count; i++) {
      seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5;
      const white = (seed>>>0)/0x100000000*2-1;
      smooth += .23*(white-smooth); slow += .024*(white-slow);
      const phase = i/count*Math.PI*2;
      const grain = .69+.20*Math.sin(3*phase+.7)+.11*Math.sin(7*phase);
      data[i] = (.75*smooth+.42*slow+.10*white)*grain;
    }
    const blend = 144;
    for (let i=0;i<blend;i++) {
      const k = i/blend, m = .5*(data[i]+data[count-1-i]);
      data[i] = data[i]*k+m*(1-k);
      data[count-1-i] = data[count-1-i]*k+m*(1-k);
    }
    return hallWash = buffer;
  }
  function settleHallVoice(voice) {
    if (hallSound === voice) hallSound = null;
    hallVoices.delete(voice);
    for (const node of [voice.source,voice.filter,voice.gain]) {
      try { node.disconnect(); } catch {}
    }
  }
  function stopHallIntake(fade=0) {
    const current = hallSound;
    hallSound = null;
    if (fade > 0 && current) {
      try {
        const t = ctx.currentTime, level = current.gain.gain;
        if (level.cancelAndHoldAtTime) level.cancelAndHoldAtTime(t);
        else { const held = level.value; level.cancelScheduledValues(t); level.setValueAtTime(held,t); }
        level.linearRampToValueAtTime(0,t+fade);
        current.source.stop(t+fade+.005);
        return;
      } catch { /* Disconnect immediately if the clock is unavailable. */ }
    }
    if (fade > 0 && !current) return;
    for (const voice of hallVoices) {
      settleHallVoice(voice);
      try { voice.source.stop(); } catch {}
    }
  }
  function hallIntake(token, intensity) {
    const amount = Math.max(0,Math.min(1,Number(intensity)||0));
    if (!token || room!=="hall" || !ready()) { stopHallIntake(); return false; }
    if (amount < .004) {
      if (hallSound?.token === token) stopHallIntake(.055);
      return false;
    }
    if (hallSound?.token !== token) {
      stopHallIntake();
      let voice;
      try {
        const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        voice = {token,source,filter,gain};
        source.buffer = inkWashBuffer(); source.loop = true;
        filter.type = "bandpass"; filter.Q.value = .58;
        filter.frequency.value = 510;
        gain.gain.value = 0;
        source.connect(filter); filter.connect(gain); gain.connect(bus);
        source.onended = () => settleHallVoice(voice);
        hallSound = voice; hallVoices.add(voice);
        source.start();
      } catch {
        if (voice) settleHallVoice(voice);
        return false;
      }
    }
    try {
      const {gain,filter} = hallSound, t = ctx.currentTime;
      gain.gain.setTargetAtTime(.25*amount,t,.028);
      filter.frequency.setTargetAtTime(360+1070*amount,t,.045);
      return true;
    } catch {
      stopHallIntake();
      return false;
    }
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
    if (onlyMedia) return Promise.resolve(media.cue(id)).catch(()=>false);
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
    if (muted) { setStatus("idle"); if(apple) {try { if(host.navigator.audioSession) host.navigator.audioSession.type="auto"; } catch {}} }
    if (!muted && unlocked) unlock(); else refresh(); return muted;
  }
  function blocked(value) { if (gated !== Boolean(value)) { gated = Boolean(value); refresh(); } }
  function gesture(e) {
    if (!e.isTrusted || (e.type === "keydown" && (e.repeat || !["Enter"," "].includes(e.key)))) return;
    // A tap on the sound control is handled by the button itself; do not race
    // its explicit enable/retry intent against document-capture autoplay.
    if (e.target?.closest?.("[data-action='toggle-sound']")) return;
    unlock();
  }
  function hide() { pageAway = true; refresh(); }
  function show() { pageAway = false; refresh(); }
  for (const name of ["touchend","pointerup","click","keydown"]) doc?.addEventListener?.(name,gesture,true);
  doc?.addEventListener?.("visibilitychange",refresh);
  host.addEventListener?.("pagehide",hide);
  host.addEventListener?.("pageshow",show);
  return Object.freeze({ scene, cue, mute, toggle:() => mute(!muted), blocked, unlock, rootRitualSound, stopRootRitualSound,
    hallIntake, stopHallIntake,
    get muted() { return muted; },
    get status() { return status; },
    get supported() { return Boolean(AudioCtor || media.possible); },
    observe(fn) { observers.add(fn); return () => observers.delete(fn); },
    destroy() {
      dead = true; silence(); media.destroy(); observers.clear();
      for (const name of ["touchend","pointerup","click","keydown"]) doc?.removeEventListener?.(name,gesture,true);
      doc?.removeEventListener?.("visibilitychange",refresh);
      host.removeEventListener?.("pagehide",hide);
      host.removeEventListener?.("pageshow",show);
      try { if (ctx) Promise.resolve(ctx.close()).catch(() => {}); } catch {}
      bufferLoads.clear();
    },
  });
}
export const gameAudio = createGameAudio();
