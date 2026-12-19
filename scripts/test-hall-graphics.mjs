import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {breakthroughTiming} from "../public/root-ritual.js";
import {HALL_GRAPHIC_FRAMES,drawHallBreakthroughGraphics} from "../public/hall-breakthrough-graphics.js";
import {createHallGraphicClock,hallGraphicFrame,mountHallGraphics} from "../public/hall-graphics-ritual.js";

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
function snapshot(layer,frame,kind,revealed) {
  const {ctx,operations} = tracedContext();
  drawHallBreakthroughGraphics(ctx,{layer,x:260,y:560,floorY:633,radius:240,frame,revealFrame:149,kind,revealed});
  assert.equal(ctx.stateDepth,0);
  return operations;
}
function hasFloorRelease(trace) {
  // Detect a broad pigment band spanning both sides of the floor pin,
  // independent of which pigments or gradient stops the artist selects.
  const floor = (633-560)/240;
  return trace.some(([op,coords]) => {
    if (op !== "createLinearGradient") return false;
    const [left,top,right,bottom] = coords;
    return left < -.13 && right > .10 && top < floor && bottom > floor &&
      Math.abs(-left/right - 1.30) < 1e-6 &&
      Math.abs((floor-top)/(bottom-floor) - .70) < 1e-6;
  });
}

test("closed Canvas paths change shape by frame; only revealed successes draw the outbound floor waves", () => {
  for (const layer of ["rear","front"]) {
    const gather = snapshot(layer,58,"major",false), pressure = snapshot(layer,140,"major",false);
    assert.notDeepEqual(gather,pressure);
    assert.ok(gather.some(([op]) => ["quadraticCurveTo","bezierCurveTo"].includes(op)));
    assert.deepEqual(snapshot(layer,140,"major",false),pressure);
    assert.equal(hasFloorRelease(snapshot(layer,155,"major",false)),false);
    assert.equal(hasFloorRelease(snapshot(layer,155,"major",true)),true);
    assert.equal(hasFloorRelease(snapshot(layer,155,"minor",true)),true);
    for (let i=0;i<HALL_GRAPHIC_FRAMES;i++) assert.equal(hasFloorRelease(snapshot(layer,i,"failure",i>=149)),false);
    assert.equal(snapshot(layer,HALL_GRAPHIC_FRAMES-1,"major",true).length,0);
  }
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
  for (const t of [.55,scores[0].revealAt]) {
    y += 6;
    assert.equal(graphics.paint(t),true);
    for (const item of [rear,front]) {
      assert.equal(item.hidden,false);
      assert.equal(item.dataset.hallGraphicRevealed,String(t >= scores[0].revealAt));
      assert.ok(item.canvas.width*item.canvas.height<=520000);
      assert.ok(item.operations.some(([op,x,z])=>op==="translate" &&
        x===(201-rect.left)*item.canvas.width/rect.width && z===(y-rect.top)*item.canvas.height/rect.height));
      assert.equal(item.ctx.stateDepth,0);
    }
  }
  graphics.destroy();
  for (const item of [rear,front]) {
    assert.equal(item.hidden,true);
    assert.equal(item.dataset.hallGraphicFrame,undefined);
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
