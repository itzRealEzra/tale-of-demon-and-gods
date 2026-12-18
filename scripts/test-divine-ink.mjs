import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rootRitualTiming,breakthroughTiming,breakthroughPhase,realmBand,newInkPlayback,nextInkFrame,mountDantian} from "../public/root-ritual.js";

test("six actual root IDs and rarity names select their own unfiltered performance",()=>{
  const ids=["cloud","flame","frost","mountain","heaven","star"];
  const grades=["Common","Uncommon","Rare","Epic","Heavenly","Mythic"];
  ids.forEach((id,i)=>{
    const s=rootRitualTiming({id});
    assert.deepEqual(s,rootRitualTiming({grade:grades[i]}));
    assert.equal(s.id,id);assert.equal(s.type,"root");assert.ok(s.revealAt>.5&&s.revealAt<1);
    if(i)assert.ok(s.durationMs>=rootRitualTiming(ids[i-1]).durationMs);
  });
});
test("breakthrough presentation uses success and the source realm; costs are never calculated here",()=>{
  assert.deepEqual([-1,0,1].map(realmBand),["mortal","refinement","foundation"]);
  for(const [i,realm] of [[-1,"Mortal"],[0,"Qi Refinement"],[1,"Foundation Establishment"]]) {
    for(const [major,success,kind] of [[true,true,"major"],[false,true,"minor"],[true,false,"failure"],[false,false,"failure"]]) {
      const s=breakthroughTiming({major,success,realmIndex:i});
      assert.equal(s.realm,realm);assert.equal(s.kind,kind);assert.ok(s.durationMs>0&&s.revealAt<1);
    }
  }
});
test("cinema has four paced beats, late reveals and no palette promotion on minor or failure",()=>{
  const major=breakthroughTiming({major:true,realmIndex:-1,toRealmIndex:0});
  const second=breakthroughTiming({major:true,realmIndex:0,toRealmIndex:1});
  const minor=breakthroughTiming({major:false,realmIndex:1,toRealmIndex:1});
  const fail=breakthroughTiming({major:true,success:false,realmIndex:0,toRealmIndex:1});
  assert.deepEqual([major.durationMs,minor.durationMs,fail.durationMs],[7800,4200,4800]);
  assert.deepEqual([major.fromRealm,major.toRealm,second.toRealm,minor.toRealm,fail.toRealm],[-1,0,1,1,0]);
  assert.equal(breakthroughTiming({major:false,realmIndex:0,toRealmIndex:1}).toRealm,0);
  assert.deepEqual([0,.26,.63,.84,1].map(breakthroughPhase),["gather","pressure","release","settle","settle"]);
  for (const s of [major,second,minor,fail]) {
    assert.equal(breakthroughPhase(s.revealAt),"release");
    assert.ok(s.durationMs*s.revealAt>=3000);
    assert.ok(s.durationMs*(1-s.revealAt)>=1000);
  }
});
test("actual engine transitions drive all three palettes, without leaking advancement on failure",async()=>{
  await Promise.all([import("../public/cultivation-engine.js"),import("../public/breakthrough-palettes.js")]);
  let now=0,rng=0;
  const character=globalThis.CultivationEngine.create({now:()=>now,random:()=>rng});
  character.start();
  const results=[];
  const attempt=()=>{
    const earlier=character.snapshot();
    now+=Math.ceil(earlier.required/earlier.rate)*1000;
    const before=character.snapshot(),e=character.attempt(),after=character.snapshot();
    assert.ok(e);
    const timing=breakthroughTiming({realmIndex:before.realmIndex,toRealmIndex:after.realmIndex,major:e.kind==="major",success:e.success});
    const {source,target}=globalThis.BreakthroughPalettes.transition(timing.fromRealm,timing.toRealm,timing.kind,timing.success);
    const pair=[source.id,target.id];
    assert.equal(character.finish(e.id),true);
    results.push(pair);
  };
  rng=.99;attempt(); // Mortal failure retains silver.
  rng=0;attempt(); // Mortal to Qi Refinement I.
  for(let i=0;i<9;i++) attempt(); // I to X.
  rng=.99;attempt(); // Failure to enter Foundation does not expose blue.
  rng=0;attempt(); // X to Foundation I, then minor in Foundation.
  attempt();
  assert.deepEqual(results[0],["mortal","mortal"]);
  assert.deepEqual(results[1],["mortal","refinement"]);
  assert.ok(results.slice(2,12).every(([a,b])=>a==="refinement"&&b===a));
  assert.deepEqual(results[12],["refinement","foundation"]);
  assert.deepEqual(results[13],["foundation","foundation"]);
  assert.equal(character.snapshot().realmLabel,"Foundation Establishment Realm II");
});
function surface() {
  return {canvas:{width:384,height:320,hidden:false,dataset:{}},
    calls:[],save(){this.calls.push("save");},restore(){this.calls.push("restore");},
    setTransform(...m){assert.deepEqual(m,[1,0,0,1,0,0]);},
    clearRect(...bounds){assert.deepEqual(bounds,[0,0,this.canvas.width,this.canvas.height]);this.calls.push("clear");}
  };
}
test("timestamps are unquantized, hidden time is paused, and consecutive identical rolls restart",()=>{
  const samples=[];
  globalThis.RootInkVfx={draw:(ctx,p,id)=>samples.push([p,id])};
  try {
    const ctx=surface(),score=rootRitualTiming("Heavenly"),roll=newInkPlayback(score,ctx);
    assert.equal(nextInkFrame(roll,90),0);
    const target=.42713,ms=90+score.durationMs*target;
    assert.ok(Math.abs(nextInkFrame(roll,ms)-target)<1e-9);
    roll.last=null;
    assert.ok(Math.abs(nextInkFrame(roll,1e6)-target)<1e-9);
    assert.equal(nextInkFrame(roll,2e6),1);
    const another=newInkPlayback(score,ctx);
    assert.equal(nextInkFrame(another,3e6),0);
    assert.deepEqual(samples.map(s=>s[1]),Array(5).fill("heaven"));
    assert.deepEqual(ctx.calls,Array.from({length:5},()=>["save","clear","restore"]).flat());
    assert.equal(ctx.canvas.dataset.inkState,"painting");
  } finally {delete globalThis.RootInkVfx;}
});
test("major, minor and failure dispatch to the exact same registered canvas origin",()=>{
  const events=[];
  globalThis.BreakthroughSolar={draw:(ctx,p,opts)=>events.push(opts)};
  try {
    for(const [major,success,realmIndex] of [[true,true,-1],[false,true,0],[true,false,-1]]) {
      const ctx=surface(),s=breakthroughTiming({major,success,realmIndex});
      const fx=newInkPlayback(s,ctx);nextInkFrame(fx,1);nextInkFrame(fx,2);
      assert.deepEqual(events.at(-1),{x:192,y:160,kind:s.kind,realm:s.realm,major,success,fromRealm:realmIndex,toRealm:realmIndex});
    }
  } finally {delete globalThis.BreakthroughSolar;}
});
test("missing and lost canvases or an exception restore the context and fall through once",()=>{
  const score=rootRitualTiming("star");
  let p=newInkPlayback(score,null);assert.equal(nextInkFrame(p,0),1);
  const c=surface();globalThis.RootInkVfx={draw(){throw Error("lost")} };
  try {
    p=newInkPlayback(score,c);
    assert.equal(nextInkFrame(p,123),1);assert.equal(nextInkFrame(p,124),1);
    assert.equal(c.canvas.hidden,true);assert.equal(p.state,"fallback");assert.deepEqual(c.calls,["save","clear","restore"]);
  } finally {delete globalThis.RootInkVfx;}
});
test("a stalled decorator cannot block or restart an already-settled roll",()=>{
  const c=surface(),score=rootRitualTiming("Rare"),p=newInkPlayback(score,c);
  assert.equal(nextInkFrame(p,200),-1);assert.equal(nextInkFrame(p,800),-1);
  p.last=null;assert.equal(nextInkFrame(p,100000),-1);
  assert.equal(nextInkFrame(p,100650),1);assert.equal(c.canvas.hidden,true);
  globalThis.RootInkVfx={draw(){throw Error("must not reach a late painter")}};
  try {assert.equal(nextInkFrame(p,101000),1);assert.deepEqual(c.calls,[]);} finally {delete globalThis.RootInkVfx;}
});
test("Dantian has one clock, loops continuously, pauses without catch-up, and paints a single reduced-motion still per realm",()=>{
  const q=new Map(),samples=[];let id=0;
  globalThis.requestAnimationFrame=fn=>(q.set(++id,fn),id);
  globalThis.cancelAnimationFrame=i=>q.delete(i);
  globalThis.DantianInkVfx={draw:(ctx,p,realm)=>samples.push([p,realm])};
  const tick=t=>{const jobs=[...q.values()];q.clear();jobs.forEach(fn=>fn(t));};
  try {
    const c=surface(),el=c.canvas;el.getContext=()=>c;
    const scope={dataset:{mode:"fallback"},querySelector:()=>el},ctl=mountDantian(scope);
    ctl.sync("mortal",true,true);ctl.sync("mortal",true,true);
    assert.deepEqual(samples,[[.34,"Mortal"]]);assert.equal(q.size,0);assert.equal(scope.dataset.mode,"still");
    ctl.sync("mortal",true,false);ctl.sync("mortal",true,false);assert.equal(q.size,1);
    tick(100);tick(3299);assert.ok(samples.at(-1)[0]>.999);
    tick(3300);assert.equal(samples.at(-1)[0],0);
    ctl.sync("mortal",false,false);assert.equal(q.size,0);
    ctl.sync("refinement",true,false);tick(4e5);assert.deepEqual(samples.at(-1),[0,"Qi Refinement"]);
    ctl.sync("refinement",true,true);assert.equal(q.size,0);assert.deepEqual(samples.at(-1),[.34,"Qi Refinement"]);
    ctl.sync("foundation",true,true);assert.deepEqual(samples.at(-1),[.34,"Foundation Establishment"]);
    ctl.destroy();ctl.sync("mortal",true,false);assert.equal(q.size,0);
  } finally {delete globalThis.DantianInkVfx;delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;}
});
test("no legacy atlas requests, global artist on the Welcome critical path, or moving sitter",()=>{
  const read=name=>readFileSync(new URL("../public/"+name,import.meta.url),"utf8");
  assert.doesNotMatch(read("index.html"),/root-ink-vfx|dantian-ink-vfx|breakthrough-solar|solar-ink\//);
  assert.doesNotMatch(read("app.js")+read("root-ritual.js"),/assets\/solar-ink|warmRitual|ritualArtUrl/);
  assert.doesNotMatch(read("styles.css"),/meditation-breath|\.hall-seat[^{}]*{[^{}]*\bscale\s*:|\.root-ritual\[data-root=/);
});

test("a cold tier receives its own bounded decode pre-roll and no invisible ceremony time",async()=>{
  let ready;const phases=[],warm=[];
  globalThis.RootInkVfx={warm(id){warm.push(id);return new Promise(ok=>{ready=ok;});},draw(_,t){phases.push(t);}};
  try{
    const a=newInkPlayback(rootRitualTiming("heaven"),surface());
    assert.equal(nextInkFrame(a,100),-1);assert.equal(nextInkFrame(a,350),-1);ready();await Promise.resolve();
    assert.equal(nextInkFrame(a,400),0);assert.ok(nextInkFrame(a,490)>0);assert.deepEqual(warm,["heaven"]);
    const b=newInkPlayback(rootRitualTiming("star"),surface());
    assert.equal(nextInkFrame(b,100),-1);assert.equal(nextInkFrame(b,620),0);assert.equal(phases.at(-1),0);
  } finally{delete globalThis.RootInkVfx;}
});
