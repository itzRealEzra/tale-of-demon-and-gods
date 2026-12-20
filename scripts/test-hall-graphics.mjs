import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {breakthroughTiming} from "../public/root-ritual.js";
import {HALL_GRAPHIC_FRAMES,drawHallBreakthroughGraphics,hallDantianPhases} from "../public/hall-breakthrough-graphics.js";
import {createHallGraphicClock,hallGraphicFrame,hallGraphicOutcomeVisible,mountHallGraphics} from "../public/hall-graphics-ritual.js";

const scores = [
  breakthroughTiming({major:true,success:true,realmIndex:-1,toRealmIndex:0}),
  breakthroughTiming({success:true,realmIndex:0,toRealmIndex:0}),
  breakthroughTiming({major:true,success:false,realmIndex:0,toRealmIndex:1}),
  breakthroughTiming({success:false,realmIndex:0,toRealmIndex:1})
];

test("the visual frame cannot reach the release or result before the actual score", () => {
  assert.equal(HALL_GRAPHIC_FRAMES,192);
  for (const timing of scores) {
    let last = -1;
    for (const t of [0,...Array.from({length:192},(_,i) => i/192),1].sort((a,b) => a-b)) {
      const sample = hallGraphicFrame(t,timing);
      assert.ok(sample.frame >= last && sample.frame < HALL_GRAPHIC_FRAMES);
      assert.equal(sample.revealed,t >= timing.revealAt);
      if (t < timing.revealAt) {
        assert.ok(sample.frame < sample.revealFrame);
        assert.equal(sample.kind,timing.major ? "major" : "minor");
      } else {
        assert.ok(sample.frame >= sample.revealFrame);
        assert.equal(sample.kind,timing.kind);
      }
      last = sample.frame;
    }
    assert.equal(hallGraphicFrame(timing.revealAt-1e-9,timing).revealed,false);
    assert.equal(hallGraphicFrame(timing.revealAt,timing).revealed,true);
  }
});

test("frame scheduling preserves ceremony duration, pause, and an exact in-slot reveal", () => {
  for (const timing of scores) {
    const clock = createHallGraphicClock(timing);
    assert.equal(clock.step(0),0);
    assert.equal(clock.step(10),null);
    assert.ok(clock.step(45) > 0);
    clock.pause();
    assert.equal(clock.step(60000),null);
    assert.equal(clock.step(60000+timing.durationMs-45),1);
  }
  const timing = scores[0], clock = createHallGraphicClock(timing);
  const reveal = timing.durationMs*timing.revealAt;
  clock.step(0);
  assert.ok(clock.step(reveal-.001) < timing.revealAt);
  assert.ok(clock.step(reveal) >= timing.revealAt);
  assert.equal(clock.step(reveal+.001),null);
});

test("the last render slot cannot swallow the single terminal frame", () => {
  for (const timing of scores) {
    const clock = createHallGraphicClock(timing);
    const terminal = timing.durationMs;
    const sameSlot = terminal - .001;
    assert.equal(Math.floor(sameSlot * timing.frameRate / 1000),
      Math.floor(terminal * timing.frameRate / 1000));
    assert.equal(clock.step(0),0);
    assert.ok(clock.step(sameSlot) < 1);
    assert.equal(clock.step(terminal),1);
    assert.equal(clock.step(terminal + 16),null);
  }
});

function tracedContext() {
  const operations = [], stacks = [];
  let depth = 0;
  const ctx = new Proxy({},{
    get(target,key) {
      if (key === "save") return () => { depth++; operations.push(["save"]); };
      if (key === "restore") return () => { depth--; assert.ok(depth >= 0); operations.push(["restore"]); };
      if (key === "stateDepth") return depth;
      if (key === "isContextLost") return () => false;
      if (["drawImage","createPattern","getImageData","putImageData"].includes(key)) return () => assert.fail("Raster dependency: " + key);
      if (String(key).endsWith("Gradient")) return (...args) => {
        assert.ok(args.every(Number.isFinite));
        const stops = [];
        operations.push([key,args,stops]);
        return {addColorStop:(n,color) => stops.push([n,color])};
      };
      if (key in target) return target[key];
      return (...args) => {
        assert.ok(args.filter(n => typeof n === "number").every(Number.isFinite));
        operations.push([key,...args]);
      };
    },
    set(target,key,value) {
      target[key] = value;
      operations.push(["set",key,typeof value==="object" ? "gradient" : value]);
      return true;
    }
  });
  return {ctx,operations};
}
const LAST = HALL_GRAPHIC_FRAMES - 1;
const GATE = 149;
function phase(frame,kind="major",revealed=frame>=GATE,revealFrame=GATE) {
  return hallDantianPhases({frame,kind,revealed,revealFrame});
}
function snapshot(layer,frame,kind,revealed,realm="mortal",targetRealm="refinement",gate=GATE) {
  const {ctx,operations} = tracedContext();
  drawHallBreakthroughGraphics(ctx,{layer,x:260,y:560,floorY:633,radius:240,frame,
    revealFrame:gate,kind,revealed,realm,targetRealm});
  assert.equal(ctx.stateDepth,0);
  return operations;
}
const both=(f,k,r,source,target)=>["rear","front"].map(layer=>snapshot(layer,f,k,r,source,target));
const paints=trace=>trace.some(([op])=>["fill","stroke","fillRect"].includes(op));
const hasBody=trace=>trace.some(([op])=>["quadraticCurveTo","bezierCurveTo","arc","ellipse"].includes(op));
const timeline=(kind,gate=GATE)=>Array.from({length:LAST+1},(_,frame)=>phase(frame,kind,frame>=gate,gate));
const first=(t,p)=>t.findIndex(p);
const peak=(t,k)=>t.reduce((best,p,i)=>p[k]>t[best][k]?i:best,0);

test("the Dantian pulses first, then gathers the same inward carpet for either outcome",()=>{
  const success=timeline("major"),failure=timeline("failure");
  for (let f=0;f<GATE;f++) {
    assert.deepEqual(success[f],failure[f],"no hint of the outcome while the carpet gathers");
    const p=success[f];
    for(const k of ["glow","carpet","convergence","crack","burst","dissolve"])
      assert.ok(Number.isFinite(p[k])&&p[k]>=0,`valid ${k} at ${f}`);
    assert.equal(p.crack,0);assert.equal(p.burst,0);assert.equal(p.dissolve,0);
    assert.equal(p.promoted,false);
  }
  const charge=success.slice(0,GATE);
  const lit=first(charge,p=>p.glow>.005), visible=first(charge,p=>p.carpet>.005);
  assert.ok(lit>=0&&visible>lit,"the pearl is visible before the carpet");
  const localPeaks=charge.filter((p,i)=>i>0&&i<charge.length-1&&p.glow>charge[i-1].glow&&p.glow>=charge[i+1].glow);
  assert.ok(localPeaks.length>=2,"several localized glints, not a single linear fade");
  const active=charge.filter(p=>p.carpet>.01);
  assert.ok(active.length>1 && Math.max(...active.map(p=>p.convergence))-Math.min(...active.map(p=>p.convergence))>.1,
    "the arranged smoke moves into the Dantian while visible");
});

test("only a real success cracks space, launches the burst, then takes the target realm",()=>{
  for(const [kind,gate] of [["major",149],["minor",143],["failure",143]]) {
    const t=timeline(kind,gate);
    if(kind==="failure"){
      assert.ok(t.slice(gate).some(p=>p.dissolve>.01),"a visible post-gate dissipation");
      assert.ok(t.every(p=>p.crack===0&&p.burst===0&&!p.promoted));
      continue;
    }
    const crack=first(t,p=>p.crack>.001), wave=first(t,p=>p.burst>.001), promote=first(t,p=>p.promoted);
    assert.ok(crack>=gate && wave>crack,"the break begins after the gate and before the wave");
    if(kind==="major" || promote>=0)
      assert.ok(promote>wave,"a new hue, if earned, cannot appear before the wave");
    assert.ok(t.slice(0,gate).every(p=>!p.promoted&&p.crack===0&&p.burst===0));
    assert.equal(phase(wave,kind,false,gate).promoted,false,"the true reveal gate cannot be bypassed by a late frame");
  }
});

test("paint is seekable, uses filled smoke and live pigments, and clears after the last frame",()=>{
  const t=timeline("major"), fail=timeline("failure");
  const f=peak(t.slice(0,GATE),"carpet");
  const target="refinement",source="mortal";
  const carpet=both(f,"major",false,source,target);
  assert.ok(carpet.some(layer=>paints(layer)&&hasBody(layer)),"actual filled or shaded cloud geometry is painted");
  assert.deepEqual(both(f,"failure",false,source,"core"),carpet,"the real charge rendering discloses no outcome");
  assert.notDeepEqual(both(Math.min(GATE-1,f+4),"major",false,source,target),carpet,
    "the film advances rather than holding one decal");
  const crack=first(t,p=>p.crack>.01), wave=first(t,p=>p.burst>.01);
  const fade=fail.reduce((best,p,i)=>p.dissolve*p.carpet>fail[best].dissolve*fail[best].carpet?i:best,0);
  assert.ok(fail[fade].dissolve>.01&&fail[fade].carpet>.01);
  for(const frame of [crack,wave]) {
    assert.ok(both(frame,"major",true,source,target).some(paints),"success paints its release");
    if(!t[frame].promoted) assert.deepEqual(both(frame,"major",true,source,target),
      both(frame,"major",true,source,"core"),"the next realm cannot tint the early release");
  }
  const fading=both(fade,"failure",true,source,target);
  assert.ok(fading.some(paints),"there is a visible failure tail before stillness");
  assert.deepEqual(fading,both(fade,"failure",true,source,"core"),"no target pigment in the failed carpet");
  assert.ok(t.some((p,i)=>i<LAST&&p.promoted&&JSON.stringify(both(i,"major",true,source,target))!==JSON.stringify(both(i,"major",true,source,"core"))),
    "changing only the target changes actual late success paint");
  assert.deepEqual(both(f,"major",false,source,target),carpet,"rewinding/replaying uses the same shapes");
  for(const k of ["major","minor","failure"])
    assert.ok(both(LAST,k,true,source,target).every(layer=>!paints(layer)),"no leftover marks");
});

// Geometry comparisons use native art coordinates, not a fixed path, palette
// byte sequence or screenshot. Changing the number of folds/shards is fine.
function closedShapes(trace){
  const shapes=[]; let points=[],curved=false,closed=false;
  for(const [op,...args] of trace) {
    if(op==="beginPath"){ points=[];curved=false;closed=false; }
    if(op==="moveTo"||op==="lineTo") points.push(args.slice(0,2));
    if(op==="quadraticCurveTo"||op==="bezierCurveTo"){
      curved=true; for(let i=0;i<args.length;i+=2)points.push(args.slice(i,i+2));
    }
    if(op==="closePath")closed=true;
    if(op==="fill"&&closed&&points.length)shapes.push({points,curved});
  }
  return shapes;
}
const xReach=paths=>Math.max(0,...paths.flatMap(path=>path.points.map(([x])=>Math.abs(x))));

test("the painted folds travel inward; the space rupture is angular; the wave moves outward",()=>{
  const t=timeline("major"), charge=t.slice(0,GATE);
  const broad=peak(charge,"carpet"), contracted=charge.findLastIndex(p=>p.carpet>.05);
  const carpetReach=f=>xReach(closedShapes(snapshot("rear",f,"major",false)).filter(p=>p.curved));
  assert.ok(carpetReach(broad)>.45 && carpetReach(contracted)<carpetReach(broad)*.65,
    "visible far-side folds contract toward the common Dantian origin");

  const crack=peak(t,"crack"), traces=snapshot("front",crack,"major",true);
  const fissure=closedShapes(traces).filter(p=>!p.curved&&p.points.length>=3);
  assert.ok(fissure.length>=6 && xReach(fissure)>.15,"the crack has multiple branching filled splinters");
  assert.ok(t[crack].burst<.01,"crack geometry is identifiable without the wave");

  const waves=t.map((p,i)=>({p,i})).filter(({p})=>p.burst>.1);
  const start=waves[0].i, large=waves[Math.floor(waves.length*.72)].i;
  const waveReach=f=>xReach(closedShapes(snapshot("rear",f,"major",true)).filter(p=>p.curved));
  assert.ok(waveReach(start)>.01 && waveReach(large)>waveReach(start)*1.3,"the actual painted rim expands");
  const tail=timeline("failure").findLastIndex(p=>p.carpet>.025&&p.dissolve>.025);
  assert.ok(tail>GATE,"some residual carpet unravels instead of simply disappearing on failure");
  assert.ok(closedShapes(snapshot("rear",tail,"failure",true)).some(p=>p.curved));
  assert.ok(!paints(snapshot("rear",LAST-1,"failure",true)),"failed carpet clears without an outward wave");
});

test("the paired mounted surfaces follow the real live Dantian and clear on teardown", () => {
  const rect = {width:390,height:844,left:6,top:12};
  const stage = () => {
    const {ctx,operations} = tracedContext();
    const canvas = {width:480,height:720,getContext:()=>ctx,getBoundingClientRect:()=>rect};
    return {ctx,canvas,operations,hidden:true,dataset:{},querySelector:()=>canvas};
  };
  const rear = stage(), front = stage();
  let y = 480;
  const origin = {
    ownerDocument:{defaultView:{devicePixelRatio:3,getComputedStyle:()=>({getPropertyValue:()=>"96%"})}},
    closest:()=>({getBoundingClientRect:()=>({top:270,height:260})}),
    getBoundingClientRect:()=>({left:201,top:y})
  };
  const graphics = mountHallGraphics(rear,front,origin,scores[0]);
  assert.ok(graphics);
  const score=scores[0];
  for (const t of [.55,score.revealAt,.82,.89,.96]) {
    y += 6;
    for(const item of [rear,front])item.operations.length=0;
    assert.equal(graphics.paint(t),true);
    const sample=hallGraphicFrame(t,score), promoted=hallDantianPhases(sample).promoted;
    assert.equal(hallGraphicOutcomeVisible(t,score),promoted);
    for (const item of [rear,front]) {
      assert.equal(item.hidden,false);
      assert.equal(item.dataset.hallGraphicPromoted,String(promoted));
      assert.equal(item.dataset.hallGraphicRevealed,String(t >= scores[0].revealAt));
      assert.ok(item.canvas.width*item.canvas.height<=520000);
      assert.ok(item.operations.some(([op,x,z])=>op==="translate" &&
        x===(201-rect.left)*item.canvas.width/rect.width && z===(y-rect.top)*item.canvas.height/rect.height));
      assert.equal(item.ctx.stateDepth,0);
    }
    // The source/target are selected from the actual engine result by the
    // adapter. Inspect its Dantian gradient, not just the phase label.
    const pearl=front.operations.filter(([op])=>op==="createRadialGradient")
      .flatMap(([,bounds,stops])=>bounds[0]===0&&bounds[1]===0?stops:[])
      .map(([,color])=>color.match(/rgba[(]([0-9]+),([0-9]+),([0-9]+),/))
      .filter(Boolean).map(m=>m.slice(1).map(Number));
    assert.ok(pearl.length,"a live centered pearl is drawn");
    if(promoted)assert.ok(pearl.some(([r,g,b])=>g>r&&g>b),"green after the earned wave");
    else assert.ok(pearl.every(([r,g,b])=>r===g&&g===b),"the source pearl is still graphite");
  }
  for(const failed of scores.filter(t=>t.kind==="failure")){
    assert.equal(hallGraphicOutcomeVisible(failed.revealAt-.001,failed),false);
    assert.equal(hallGraphicOutcomeVisible(failed.revealAt,failed),true);
  }
  graphics.destroy();
  for (const item of [rear,front]) {
    assert.equal(item.hidden,true);
    assert.equal(item.dataset.hallGraphicFrame,undefined);
    assert.equal(item.dataset.hallGraphicPromoted,undefined);
    assert.equal(item.dataset.hallGraphicRevealed,undefined);
    assert.equal(item.operations.at(-1)[0],"clearRect");
  }
  assert.equal(mountHallGraphics(null,front,origin,scores[0]),null);
});

test("production Hall does not instantiate an old sprite-backed performer or alter Root timing", () => {
  const read = path => readFileSync(new URL("../public/"+path,import.meta.url),"utf8");
  assert.doesNotMatch(read("app.js"),/hall-atmosphere\.js|warmInk\("breakthrough"\)|newInkPlayback\(breakthroughTiming|hall-breakthrough-grades/);
  assert.match(read("app.js"),/attempt\.playback\s*=\s*newInkPlayback\(\{\s*\.\.\.attempt\.timing/);
  assert.doesNotMatch(read("hall-breakthrough-graphics.js")+read("hall-graphics-ritual.js"),/drawImage|new Image|new OffscreenCanvas|fetch\(/);
});
