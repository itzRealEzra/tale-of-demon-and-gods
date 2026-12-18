import { test } from "node:test";
import assert from "node:assert/strict";
import { createGameAudio } from "../public/game-audio.js";

const flush = () => new Promise(resolve => setImmediate(resolve));
function events() {
  const listeners = new Map();
  return { hidden:false, listeners, fire(name,values={}) {
    for (const fn of listeners.get(name) || []) fn({type:name,...values});
  }, addEventListener(name,fn) {
    if (!listeners.has(name)) listeners.set(name,new Set());
    listeners.get(name).add(fn);
  }, removeEventListener(name,fn) { listeners.get(name)?.delete(fn); } };
}
function fixture(options={}) {
  const doc=events(), store=new Map(), requests=[], playing=[], stopped=[], pending=new Map();
  if (options.muted) store.set("tdg:sound-muted:v1","1");
  let clock=0, contexts=0, crash=false;
  const host={...events(),document:doc,
    performance:{now:()=>clock}, localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    async fetch(url) {
      const id=url.pathname.split("/").at(-1).replace(/\.mp3$/,""); requests.push(id);
      if (options.missing?.includes(id)) return {ok:false};
      if (options.delayed?.includes(id)) await new Promise(ok=>pending.set(id,ok));
      return {ok:true, arrayBuffer:async()=>({id})};
    },
    AudioContext:class {
      constructor() { this.state="suspended"; this.currentTime=0; this.destination={}; contexts++; }
      async resume() { if (options.denied) throw Error("gesture denied"); this.state="running"; }
      async suspend() { this.state="suspended"; }
      async close() { this.state="closed"; }
      async decodeAudioData(buf) { if (crash) throw Error("bad MP3"); return buf; }
      createGain() { const gain={value:0,setValueAtTime(v){this.value=v;},cancelScheduledValues(){},linearRampToValueAtTime(v){this.value=v;}}; return {gain,connect(){},disconnect(){}}; }
      createBufferSource() { return {connect(){},disconnect(){},start(){playing.push({id:this.buffer.id,loop:!!this.loop});},stop(){stopped.push(this.buffer.id);this.onended?.();}}; }
    } };
  if (options.unsupported) delete host.AudioContext;
  const audio=createGameAudio(host);
  return {audio,doc,host,requests,playing,stopped,pending,store, tick(ms){clock+=ms;}, get contexts(){return contexts;}, failDecode(){crash=true;}};
}

test("cold/blocked input does not allocate or fetch; trusted unlock starts one bed, not all scene assets",async()=>{
  const f=fixture();
  f.doc.fire("click",{isTrusted:false}); f.doc.fire("keydown",{isTrusted:true,key:"a"}); f.audio.cue("roll");
  await flush(); assert.equal(f.contexts,0); assert.deepEqual(f.requests,[]);
  f.doc.fire("keydown",{isTrusted:true,key:"Enter"}); await flush();
  assert.equal(f.contexts,1); assert.deepEqual(f.playing,[{id:"music",loop:true}]);
  assert.deepEqual([...f.requests].sort(),["button","music"]);
  await f.audio.unlock(); f.audio.scene("character"); await flush();
  assert.equal(f.playing.filter(s=>s.id==="music").length,1); f.audio.destroy();
});

test("Valley and Hall replace their ambience independently of music; re-render doesn't restart",async()=>{
  const f=fixture(); f.audio.scene("main"); await f.audio.unlock(); await flush();
  f.audio.scene("main"); f.audio.scene("cultivation"); await flush();
  assert.equal(f.playing.filter(s=>s.id==="music").length,1);
  assert.deepEqual(f.playing.filter(s=>s.loop).map(s=>s.id),["music","ambient-valley","ambient-hall"]);
  assert.ok(f.stopped.includes("ambient-valley")); assert.ok(!f.stopped.includes("music"));
  f.audio.scene("root"); await flush(); assert.ok(f.stopped.includes("ambient-hall")); f.audio.destroy();
});

test("all gameplay cues play separately; failure maps only to a neutral finish; exact-once event key",async()=>{
  const f=fixture(); await f.audio.unlock(); await flush();
  await f.audio.cue("button"); await f.audio.cue("button"); f.audio.scene("root"); await f.audio.cue("roll");
  f.audio.scene("cultivation"); await f.audio.cue("openHall");
  const attempt={}; await f.audio.cue("breakStart",attempt); await f.audio.cue("breakStart",attempt);
  await f.audio.cue("realmAdvance",attempt); await f.audio.cue("breakFinish",attempt);
  await f.audio.cue("breakFail",{}); f.audio.scene("main"); await f.audio.cue("breakStart",{});
  assert.deepEqual(f.playing.filter(s=>!s.loop).map(s=>s.id),["button","roll","open-hall","break-start","realm-advance","break-finish","break-finish"]);
  f.audio.destroy();
});

test("mute survives a reload, hidden and orientation gates cancel both active and pending sounds",async()=>{
  const f=fixture({muted:true}); f.audio.scene("cultivation"); await f.audio.unlock(); await flush();
  assert.equal(f.contexts,0); assert.equal(f.requests.length,0);
  assert.equal(f.audio.toggle(),false); assert.equal(f.store.get("tdg:sound-muted:v1"),"0"); await flush();
  await f.audio.cue("breakStart"); f.doc.hidden=true; f.doc.fire("visibilitychange");
  assert.ok(f.stopped.includes("break-start")); assert.ok(f.stopped.includes("ambient-hall"));
  await f.audio.cue("realmAdvance",{}); assert.ok(!f.playing.some(s=>s.id==="realm-advance"));
  f.doc.hidden=false; f.doc.fire("visibilitychange"); await flush();
  assert.equal(f.playing.filter(s=>s.id==="music").length,2);
  f.audio.blocked(true); assert.equal(f.stopped.filter(id=>id==="music").length,2);
  f.audio.blocked(false); await flush(); assert.equal(f.playing.filter(s=>s.id==="music").length,3);
  f.audio.mute(true); await flush(); assert.equal(f.store.get("tdg:sound-muted:v1"),"1");
  f.audio.destroy();
});

test("Back, hide/return, and delayed cold requests never replay obsolete cues",async()=>{
  for (const route of ["scene","hidden","late"]) {
    const f=fixture({delayed:["roll"]}); f.audio.scene("root"); await f.audio.unlock(); await flush();
    const pending=f.audio.cue("roll",{}); await flush(); assert.ok(f.pending.has("roll"));
    if(route==="scene"){f.audio.scene("main");f.audio.scene("root");}
    if(route==="hidden"){f.doc.hidden=true;f.doc.fire("visibilitychange");f.doc.hidden=false;f.doc.fire("visibilitychange");}
    if(route==="late") f.tick(2500);
    f.pending.get("roll")(); await pending; await flush();
    assert.ok(!f.playing.some(s=>s.id==="roll"),route); f.audio.destroy();
  }
});

test("missing/denied audio never throws or blocks other tracks; decode failures and missing device degrade quietly",async()=>{
  for (const options of [{missing:["roll"]},{unsupported:true},{denied:true},{}]){
    const f=fixture(options); if(!Object.keys(options).length) f.failDecode();
    f.audio.scene("root"); await f.audio.unlock(); await f.audio.cue("roll",{}); await flush();
    assert.ok(!f.playing.some(s=>s.id==="roll")); if(options.missing) assert.ok(f.playing.some(s=>s.id==="music"));
    f.audio.destroy();
  }
});

function nativeFixture({apple=false,web=false,deny=false}={}) {
  const doc=events(), store=new Map(), eventsLog=[], media=[], watchers=new Map();
  let denied=deny, nextTimer=1;
  class Media {
    constructor() { this.src="";this.paused=true;this.currentTime=0;media.push(this); }
    canPlayType(){return "probably";} setAttribute(){} removeAttribute(){this.src="";} load(){}
    play(){eventsLog.push(["play",this.src]); if(denied) return Promise.reject(Error("blocked")); this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;eventsLog.push(["pause",this.src]);}
  }
  const host={...events(),document:doc,Audio:Media,performance:{now:()=>0},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    navigator:{userAgent:apple?"iPhone":"WebKit",audioSession:{type:"auto"}},
    setTimeout(fn){const id=nextTimer++;watchers.set(id,fn);return id;},clearTimeout:id=>watchers.delete(id)};
  if(web) { const base=fixture();host.AudioContext=base.host.AudioContext;host.fetch=base.host.fetch; }
  const audio=createGameAudio(host);
  const sources=()=>eventsLog.filter(x=>x[0]==="play" && !x[1].endsWith("/unlock-silence.mp3")).map(x=>x[1].split("/").at(-1));
  return {doc,audio,host,media,store,sources, stateDenied:v=>denied=v,advance(){for(const [id,fn] of [...watchers]){watchers.delete(id);fn();}}};
}
test("native-only audio unlocks on real touchend; changes room, supports every cue, mute and resume without duplicate beds",async()=>{
  const f=nativeFixture(); assert.ok(f.audio.supported);
  f.doc.fire("touchend",{isTrusted:false}); await flush(); assert.deepEqual(f.sources(),[]);
  f.doc.fire("touchend",{isTrusted:true}); f.doc.fire("click",{isTrusted:true}); await flush();
  assert.equal(f.audio.status,"playing"); assert.deepEqual(f.sources(),["music.mp3"]);
  f.audio.scene("root");await f.audio.cue("roll");f.audio.scene("main");f.audio.scene("cultivation");
  await f.audio.cue("openHall");await f.audio.cue("button");await f.audio.cue("breakStart");
  await f.audio.cue("realmAdvance");await f.audio.cue("breakFinish");
  assert.deepEqual(new Set(f.sources()),new Set(["music.mp3","roll.mp3","ambient-valley.mp3","ambient-hall.mp3","open-hall.mp3","button.mp3","break-start.mp3","realm-advance.mp3","break-finish.mp3"]));
  assert.equal(f.sources().filter(s=>s==="music.mp3").length,1);
  f.audio.mute(true); assert.equal(f.store.get("tdg:sound-muted:v1"),"1");assert.ok(f.media.every(m=>m.paused));
  f.doc.fire("click",{isTrusted:true}); assert.equal(f.sources().filter(s=>s==="music.mp3").length,1);
  f.audio.mute(false); await flush();assert.equal(f.sources().filter(s=>s==="music.mp3").length,2);
  f.doc.hidden=true;f.doc.fire("visibilitychange");assert.ok(f.media.every(m=>m.paused));
  f.doc.hidden=false;f.doc.fire("visibilitychange");await flush();assert.equal(f.sources().filter(s=>s==="music.mp3").length,3);
  f.audio.destroy();assert.ok(f.media.every(m=>m.paused));
});
test("native denial or a non-advancing playback clock offers a retry on the same element",async()=>{
  const f=nativeFixture({deny:true}); const observed=[];f.audio.observe(()=>observed.push(f.audio.status));
  f.doc.fire("click",{isTrusted:true});await flush();assert.equal(f.audio.status,"retry");const bed=f.media.find(m=>m.src.endsWith("music.mp3"));
  f.stateDenied(false);f.doc.fire("touchend",{isTrusted:true});await flush();assert.equal(f.audio.status,"playing");
  f.advance();assert.equal(f.audio.status,"retry");assert.ok(bed.paused);
  f.doc.fire("click",{isTrusted:true});await flush();bed.currentTime=.4;f.advance();assert.equal(f.audio.status,"playing");
  assert.equal(f.media.filter(m=>m.src.endsWith("music.mp3")).length,1);assert.ok(observed.includes("retry")); f.audio.destroy();
});
test("iOS routes one music element through playback while all other cues retain their mixer",async()=>{
  const f=nativeFixture({apple:true,web:true});await f.audio.unlock();await flush();
  assert.equal(f.host.navigator.audioSession.type,"playback");assert.deepEqual(f.sources(),["music.mp3"]);
  f.audio.scene("root");await f.audio.cue("roll");assert.deepEqual(f.sources(),["music.mp3"]);f.audio.mute(true);assert.equal(f.host.navigator.audioSession.type,"auto");f.audio.destroy();
});
