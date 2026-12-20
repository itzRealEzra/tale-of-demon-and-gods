import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";
import {breakthroughTiming} from "../public/root-ritual.js";
import {HALL_GRAPHIC_FRAMES,drawHallBreakthroughGraphics,hallDantianPhases,hallOrbitLayout} from "../public/hall-breakthrough-graphics.js";
import {createHallGraphicClock,hallGraphicFrame,hallGraphicIntakeLevel,hallGraphicOutcomeVisible,mountHallGraphics} from "../public/hall-graphics-ritual.js";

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

function tracedContext(canvas) {
  const operations = [];
  let depth = 0;
  const ctx = new Proxy({canvas},{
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
const PORTRAIT={width:390,height:844,x:195,y:560,floorY:620,radius:390*.48};
function phase(frame,kind="major",revealed=frame>=GATE,revealFrame=GATE) {
  return hallDantianPhases({frame,kind,revealed,revealFrame});
}
function snapshot(layer,frame,kind,revealed,realm="mortal",targetRealm="refinement",gate=GATE,durationMs=7800,faceBounds) {
  const {width,height,x,y,floorY,radius}=PORTRAIT;
  const {ctx,operations} = tracedContext({width,height});
  drawHallBreakthroughGraphics(ctx,{layer,x,y,floorY,radius,frame,
    revealFrame:gate,kind,revealed,realm,targetRealm,durationMs,faceBounds});
  assert.equal(ctx.stateDepth,0);
  return operations;
}
const both=(f,k,r,source,target,gate,durationMs)=>["rear","front"].map(layer=>snapshot(layer,f,k,r,source,target,gate,durationMs));
const paints=trace=>trace.some(([op])=>["fill","stroke","fillRect"].includes(op));
const timeline=(kind,gate=GATE)=>Array.from({length:LAST+1},(_,frame)=>phase(frame,kind,frame>=gate,gate));
const first=(t,p)=>t.findIndex(p);
const peak=(t,k)=>t.reduce((best,p,i)=>p[k]>t[best][k]?i:best,0);

test("success and failure share the same real-time outside charge for each attempt class",()=>{
  for(const major of [false,true]) {
    const source=major?-1:0;
    const win=breakthroughTiming({major,success:true,realmIndex:source,toRealmIndex:major?0:source});
    const miss=breakthroughTiming({major,success:false,realmIndex:source,toRealmIndex:source});
    const duration=major?7800:4200, gate=major?.78:.75;
    assert.equal(win.durationMs,duration);
    assert.equal(miss.durationMs,duration);
    assert.equal(win.revealAt,gate);
    assert.equal(miss.revealAt,gate);
    const at=gate*duration;
    const samples=[0,250,750,1300,1900,2350,3000,at-1];
    if(major)samples.splice(samples.length-1,0,4000,4700,5500);
    for(const elapsed of samples) {
      const winSample=hallGraphicFrame(elapsed/win.durationMs,win);
      const missSample=hallGraphicFrame(elapsed/miss.durationMs,miss);
      assert.deepEqual(winSample,missSample,"same visible launch/charge at "+elapsed+"ms");
      const realm=major?"mortal":"refinement";
      assert.deepEqual(
        both(winSample.frame,winSample.kind,false,realm,"refinement",winSample.revealFrame,win.durationMs),
        both(missSample.frame,missSample.kind,false,realm,"core",missSample.revealFrame,miss.durationMs),
        "paint must not hint at the verdict before reveal at "+elapsed+"ms"
      );
    }
    assert.equal(hallGraphicFrame((at-.001)/duration,miss).revealed,false);
    assert.equal(hallGraphicFrame(at/duration,miss).revealed,true);
  }
});

const inside=(poly,[x,y])=>{
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
};
test("pigment inside each uninterrupted stream really travels toward the throat",()=>{
  const frame=Math.round(GATE*.57);
  const input={frame,revealFrame:GATE,kind:"major",revealed:false,durationMs:7800};
  const start=hallOrbitLayout(input), end=hallOrbitLayout({...input,frame:frame+5});
  const before=start.flowMarks, after=end.flowMarks;
  assert.ok(before.length>=8,"the floor carries several directional wet pigment marks");
  assert.equal(after.length,before.length);
  assert.equal(new Set(before.map(m=>m.fold)).size,4,"all four folds carry the inward flow");
  const next=new Map(after.map(m=>[m.id,m]));
  assert.equal(next.size,after.length);
  let movingIn=0, gettingCloser=0;
  for(const q of before) {
    const v=next.get(q.id);
    assert.ok(v&&v.fold===q.fold,"each pigment detail retains a stable identity on its fold");
    assert.ok([q.t,v.t,q.x,q.y,v.x,v.y].every(Number.isFinite));
    for(const [view,point] of [[start,q],[end,v]]){
      const lane=view.streams.find(s=>s.i===point.fold);
      assert.ok(lane&&point.t>=lane.lo&&point.t<=lane.hi&&point.cycle>=0&&point.cycle<=1,
        "pigment remains between the actual head and outer hem of its own track");
    }
    if(v.cycle<q.cycle)continue; // permit circulation back to a silent outer origin
    if(v.t-q.t<-.0001&&Math.hypot(v.x-q.x,v.y-q.y)>.001)movingIn++;
    if(v.t<q.t&&Math.hypot(v.x,v.y)<Math.hypot(q.x,q.y)-.003)gettingCloser++;
  }
  assert.ok(movingIn>=before.length*.70,"visible texture actually travels inward through the individual ink tracks");
  assert.ok(gettingCloser>=before.length*.55,"the moving wash travels physically inward, not across the room sideways");
});

// Replay Canvas2D geometry into waist-centered coordinates. A transparent
// Dantian is stronger than simply checking the painter's glow flag.
function actualPaint(trace, origin=[PORTRAIT.x,PORTRAIT.y],radius=PORTRAIT.radius,includeErasers=false){
  const result=[], stack=[];
  let matrix=[1,0,0,1,0,0], alpha=1, composite="source-over", clips=[], paths=[], active;
  let gradient=null,pendingGradient=null;
  function transform([a,b,c,d,e,f]){
    const [A,B,C,D,E,F]=matrix;
    matrix=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
  }
  const at=(x,y)=>[(matrix[0]*x+matrix[2]*y+matrix[4]-origin[0])/radius,
    (matrix[1]*x+matrix[3]*y+matrix[5]-origin[1])/radius];
  for(const [op,...a] of trace){
    switch(op) {
      case "save": stack.push([matrix,alpha,composite,clips,gradient]); break;
      case "restore": [matrix,alpha,composite,clips,gradient]=stack.pop(); break;
      case "translate": transform([1,0,0,1,a[0],a[1]]); break;
      case "scale": transform([a[0],0,0,a[1],0,0]); break;
      case "rotate": transform([Math.cos(a[0]),Math.sin(a[0]),-Math.sin(a[0]),Math.cos(a[0]),0,0]); break;
      case "transform": transform(a); break;
      case "setTransform": matrix=a; break;
      case "resetTransform": matrix=[1,0,0,1,0,0]; break;
      case "beginPath": paths=[];active=null; break;
      case "moveTo": active=[at(a[0],a[1])];paths.push(active);break;
      case "lineTo": active?.push(at(a[0],a[1]));break;
      case "rect": paths.push([at(a[0],a[1]),at(a[0]+a[2],a[1]),at(a[0]+a[2],a[1]+a[3]),at(a[0],a[1]+a[3])]);break;
      case "quadraticCurveTo":
      case "bezierCurveTo": {
        if(!active)break;
        const control=[active.at(-1)];
        for(let i=0;i<a.length;i+=2)control.push(at(a[i],a[i+1]));
        for(let j=1;j<=4;j++){
          const t=j/4,b=control.map(q=>q.slice());
          for(let i=b.length-1;i>0;i--)for(let k=0;k<i;k++)
            b[k]=b[k].map((x,d)=>x+(b[k+1][d]-x)*t);
          active.push(b[0]);
        }
        break;
      }
      case "arc":
      case "ellipse": {
        const [x,y,r0]=a, r1=op==="arc"?r0:a[3], rotation=op==="arc"?0:a[4];
        const start=a[op==="arc"?3:5],end=a[op==="arc"?4:6],ccw=a[op==="arc"?5:7];
        let delta=end-start;
        if(Math.abs(delta)>=2*Math.PI-1e-9)delta=(ccw?-2:2)*Math.PI;
        else if(ccw&&delta>0)delta-=2*Math.PI;
        else if(!ccw&&delta<0)delta+=2*Math.PI;
        const points=Array.from({length:33},(_,i)=>{
          const t=start+delta*i/32,u=r0*Math.cos(t),v=r1*Math.sin(t);
          return at(x+u*Math.cos(rotation)-v*Math.sin(rotation),y+u*Math.sin(rotation)+v*Math.cos(rotation));
        });
        if(active)active.push(...points);else{active=points;paths.push(active);}
        break;
      }
      case "createRadialGradient":
      case "createLinearGradient":
        if(includeErasers)pendingGradient={type:op,args:a[0],stops:a[1],matrix};
        break;
      case "set":
        if(a[0]==="fillStyle"&&includeErasers)gradient=a[1]==="gradient"?pendingGradient:null;
        if(a[0]==="globalAlpha")alpha=a[1];
        if(a[0]==="globalCompositeOperation")composite=a[1];
        break;
      case "clip": clips=[...clips,{contours:paths,rule:a[0]}];break;
      case "fill":
        if(alpha>.008&&(includeErasers||composite!=="destination-out"))
          result.push({contours:paths,rule:a[0],clips,alpha,composite,gradient});
        break;
      case "fillRect":
        if(alpha>.008&&(includeErasers||composite!=="destination-out"))
          result.push({contours:[[at(a[0],a[1]),at(a[0]+a[2],a[1]),at(a[0]+a[2],a[1]+a[3]),at(a[0],a[1]+a[3])]],clips,alpha,composite,gradient});
        break;
    }
  }
  return result;
}
const contoursByBounds=new WeakMap();
function prepareRegion({contours,rule,clips=[]}){
  const paths=contours.filter(path=>path.length>=3).map(path=>{
    if(!contoursByBounds.has(path)){
      const x=path.map(p=>p[0]),y=path.map(p=>p[1]);
      const sign=Math.sign(path.reduce((sum,[a,b],i)=>{
        const [u,v]=path[(i+1)%path.length];return sum+a*v-b*u;
      },0));
      contoursByBounds.set(path,{path,sign,left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)});
    }
    return contoursByBounds.get(path);
  });
  const masks=clips.map(prepareRegion);
  return ([x,y])=>{
    let count=0;
    for(const p of paths)
      if(x>=p.left&&x<=p.right&&y>=p.top&&y<=p.bottom&&inside(p.path,[x,y]))count+=rule==="evenodd"?1:p.sign;
    return (rule==="evenodd"?count%2===1:count!==0)&&masks.every(hit=>hit([x,y]));
  };
}
function paintedAt(regions, p){
  return regions.some(r=>prepareRegion(r)(p));
}
const colorAlpha=value=>value==="transparent"?0:
  Number(value.match(/^rgba\(.*[,/]\s*([\d.]+)\s*\)$/)?.[1]??1);
function eraseAlpha({gradient,alpha},point,origin,radius){
  if(!gradient)return alpha;
  const {type,args,stops,matrix:[a,b,c,d,e,f]}=gradient;
  const x=origin[0]+point[0]*radius-e,y=origin[1]+point[1]*radius-f,det=a*d-b*c;
  const u=(d*x-c*y)/det,v=(a*y-b*x)/det;
  let t;
  if(type==="createRadialGradient"){
    assert.equal(args[0],args[3]);assert.equal(args[1],args[4]);
    t=(Math.hypot(u-args[0],v-args[1])-args[2])/(args[5]-args[2]);
  }else{
    const dx=args[2]-args[0],dy=args[3]-args[1];
    t=((u-args[0])*dx+(v-args[1])*dy)/(dx*dx+dy*dy);
  }
  const i=stops.findIndex(([offset])=>offset>=t);
  if(i<=0)return alpha*colorAlpha(stops[i<0?stops.length-1:0][1]);
  const [lo,low]=stops[i-1],[hi,high]=stops[i];
  const q=(t-lo)/(hi-lo);
  return alpha*(colorAlpha(low)*(1-q)+colorAlpha(high)*q);
}
function inkAlphaSampler(trace,origin=[PORTRAIT.x,PORTRAIT.y],radius=PORTRAIT.radius){
  const ops=actualPaint(trace,origin,radius,true).map(r=>({r,hit:prepareRegion(r)}));
  return p=>{
    let alpha=0,unmasked=0;
    for(const {r,hit} of ops){
      if(!hit(p))continue;
      if(r.composite==="destination-out")alpha*=1-eraseAlpha(r,p,origin,radius);
      else{
        // Treat positive fill color as opaque. This is a conservative upper
        // bound: it will not hide a leaking face aperture via weak ink gradients.
        alpha+=r.alpha*(1-alpha);
        unmasked+=r.alpha*(1-unmasked);
      }
    }
    return {alpha,unmasked};
  };
}
const around=(r,n=24)=>Array.from({length:n},(_,i)=>[r*Math.cos(Math.PI*2*i/n),r*Math.sin(Math.PI*2*i/n)]);
const centeredHalo=trace=>trace.some(([op,b])=>op==="createRadialGradient"&&b[0]===0&&b[1]===0&&b[3]===0&&b[4]===0&&b[5]>.015);

// Rasterize curved fill/clip geometry on the portrait stage, normally
// at ~2 CSS px per sample and at subpixel spacing for the shrinking waist
// crop. Tracks may span both surfaces. This is not a screenshot/color
// golden, and does not count tiny detached specks as streams.
function paintBeforePearl(traces){
  return traces.flatMap((trace,layer)=>{
    // On these non-release samples, the last centered gradient begins the
    // independent Dantian pearl. Do not count that halo as connected ink.
    const pearl=layer===1?trace.findLastIndex(([op,b])=>
      op==="createRadialGradient"&&b[0]===0&&b[1]===0&&b[3]===0&&b[4]===0): -1;
    return actualPaint(pearl<0?trace:trace.slice(0,pearl));
  });
}
function inkComponents(traces,{step=.0125,limit=84,minCells=8}={}){
  const body=paintBeforePearl(traces).filter(({alpha})=>alpha>.025).map(prepareRegion);
  const width=2*limit+1,seen=new Uint8Array(width*width);
  const components=[];
  for(let y=-limit;y<=limit;y++)for(let x=-limit;x<=limit;x++)
    if(body.some(hit=>hit([x*step,y*step])))seen[(y+limit)*width+x+limit]=1;
  for(let i=0;i<seen.length;i++){
    if(!seen[i])continue;
    seen[i]=0;
    const cells=[i];
    for(let k=0;k<cells.length;k++){
      const from=cells[k],x=from%width,y=Math.floor(from/width);
      // Also regard corner contact as a bridge; only real dry space counts.
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=width)continue;
        const next=from+dx+dy*width;
        if(seen[next]){seen[next]=0;cells.push(next);}
      }
    }
    components.push(cells.length);
  }
  const largest=Math.max(0,...components);
  return components.filter(n=>n>=Math.max(minCells,largest*.12)).sort((a,b)=>b-a);
}

test("actual ink keeps open dry gaps between substantial tracks through the full pull",()=>{
  const phases=[
    ["far source",.23],
    ["inward crossing",.53],
    ["waist approach",.68],
    ["direct active pull",.76],
    ["small separated waist tails",.83,{step:.004,limit:92,minCells:4}]
  ];
  for(const [beat,time,sampling] of phases){
    const frame=Math.round(time*GATE);
    const traces=both(frame,"major",false,"mortal","refinement");
    const islands=inkComponents(traces,sampling);
    assert.equal(islands.length,4,
      `${beat}: needs four separate filled ink tracks, not one wet pool with holes; sizes ${islands.join(", ")}`);
    assert.ok(islands[0]<islands.reduce((sum,n)=>sum+n,0)*.78,
      `${beat}: small satellites must not mask a connected dominant ink body`);
  }
});

test("energy is painted outside the waist first, then four curved streams feed a real Dantian pearl",()=>{
  const success=timeline("major"),failure=timeline("failure");
  for(let f=0;f<GATE;f++) {
    assert.deepEqual(success[f],failure[f],"no hint of the outcome while the distant ink gathers");
    const p=success[f];
    for(const k of ["glow","carpet","convergence","crack","burst","dissolve"])
      assert.ok(Number.isFinite(p[k])&&p[k]>=0,`valid ${k} at ${f}`);
    for(const k of ["crack","flash","burst","fragments","dissolve"])assert.equal(p[k],0);
    assert.equal(p.promoted,false);
  }
  const charge=success.slice(0,GATE);
  const opening=first(charge,p=>p.carpet>.09);
  const woke=first(charge,p=>p.glow>.035);
  assert.ok(opening>=0&&woke-opening>=8,"outer pigment has a clear lead before the Dantian responds");
  // A 390px-wide Hall with the adapter's width-limited radius is ~187px
  // across a normalized unit. The outer source must read at the columns,
  // not as a slightly larger glow immediately around the character.
  const stageRadius=PORTRAIT.radius;
  const outerRadii=[.80,.83,.86,.89,.92,.95,.98];
  const clearance=65/stageRadius;
  for(const ms of [1380,1600]){
    const {frame:f}=hallGraphicFrame(ms/7800,scores[0]);
    assert.ok(f>=opening&&f<woke,"this wall-time sample is in the distinct outside-only beat");
    const traces=both(f,"major",false,"mortal","refinement");
    const actual=traces.flatMap(t=>actualPaint(t));
    const exterior=outerRadii.flatMap(r=>around(r,48)).filter(p=>paintedAt(actual,p));
    assert.ok(exterior.length>=4,
      "the actual painted energy starts about 150–180 CSS px away, not just outside the waist");
    assert.ok(exterior.some(([x])=>x<-.62)&&exterior.some(([x])=>x>.62),
      "both far sides of the Hall contribute visible energy");
    // Inspect the actual tapered edge in CSS pixels. A coarse normalized
    // grid can land between the ends of a steep diagonal brush even when
    // all four ink sources are in the right place.
    const shapes=actual.filter(({alpha})=>alpha>.045);
    const body=shapes.map(prepareRegion);
    const xs=shapes.flatMap(r=>r.contours.flatMap(poly=>poly.map(([x])=>x)));
    for(const side of [-1,1]){
      const edgeInset=PORTRAIT.width*.5-Math.max(...xs.map(x=>side*x))*stageRadius;
      assert.ok(edgeInset>=6&&edgeInset<=16,
        `the ${side<0?"left":"right"} source starts close to the edge without cropping (F${f}, inset ${edgeInset})`);
      const hits=[13,14,15,16,17].map(inset=>Array.from({length:301},(_,i)=>(i-150)/stageRadius)
        .filter(y=>body.some(at=>at([side*(PORTRAIT.width*.5-inset)/stageRadius,y]))).length);
      assert.ok(hits.filter(n=>n>=3).length>=2,
        `substantial actual ink covers the ${side<0?"left":"right"} edge strip (F${f}, hits ${hits})`);
    }
    const farBodies=actual.flatMap(b=>b.contours).filter(p=>p.length>=5).map(poly=>
      poly.reduce(([x,y],[a,b])=>[x+a/poly.length,y+b/poly.length],[0,0]))
      .filter(p=>Math.hypot(...p)>=.79&&paintedAt(actual,p));
    assert.ok(farBodies.length>0,"at least one genuine far pigment body has its center outside, not just a single edge point");
    assert.ok([[0,0],...around(.07),...around(.15),...around(.24),...around(clearance,48)]
      .every(p=>!paintedAt(actual,p)),"the center stays visibly empty for about 65 CSS px around the waist");
    assert.ok(!centeredHalo(traces[1]),"no early Dantian pearl or central halo");
  }
  const moving=f=>hallOrbitLayout({frame:Math.round(f*GATE),revealFrame:GATE,kind:"major",revealed:false,durationMs:7800});
  const far=moving(.23), travel=moving(.42), arrived=moving(.65);
  assert.equal(far.streams.length,4);
  for(const s of far.streams){
    const enRoute=travel.streams.find(a=>a.i===s.i), reached=arrived.streams.find(a=>a.i===s.i);
    assert.ok(enRoute&&reached&&[s,enRoute,reached].every(p=>p.gain>.10),"track stays visible while moving");
    const head=[s,enRoute,reached].map(p=>Math.hypot(...p.center[0]));
    assert.ok(head[0]>.60&&head[1]<head[0]*.75&&head[1]>.14&&head[2]<.12,
      "the actual plotted head of each of the four separate tracks moves from far out, across the Hall and into the waist");
    assert.ok(Math.hypot(...s.center.at(-1))>.80,"each projected outer tail begins far beyond the center");
  }
  const late=Math.min(GATE-1,woke+8);
  const front=snapshot("front",late,"major",false);
  assert.ok(centeredHalo(front),"an anchored Dantian pearl really appears once energy reaches it");
  assert.ok(paintedAt(actualPaint(front),[0,0]),"the later glow is attached to the same waist origin");
  const active=charge.filter(p=>p.carpet>.01);
  assert.ok(active.length>1&&Math.max(...active.map(p=>p.convergence))-Math.min(...active.map(p=>p.convergence))>.1,
    "the separate ink tracks move into the Dantian while visible");
});

const extent=regions=>Math.max(0,...regions.flatMap(r=>r.contours.flatMap(path=>path.map(p=>Math.hypot(...p)))));
const dot=([x,y],[a,b])=>x*a+y*b;
const cross=([x,y],[a,b])=>x*b-y*a;
const angularTravel=(a,b)=>Math.atan2(cross(a,b),dot(a,b));
const planeDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function centerAt(stream,r){
  const {lo,hi,center}=stream;
  const t=(r-lo)/(hi-lo)*(center.length-1), i=Math.min(center.length-2,Math.max(0,Math.floor(t)));
  return center[i].map((v,d)=>v+(center[i+1][d]-v)*(t-i));
}

test("four fixed blade-shaped curves paint unbroken inward streams until their supplies run out",()=>{
  const margin=PORTRAIT.width*.02;
  const room={left:(PORTRAIT.x-margin)/PORTRAIT.radius,right:(PORTRAIT.width-PORTRAIT.x-margin)/PORTRAIT.radius};
  const options={revealFrame:GATE,kind:"major",revealed:false,durationMs:7800,room};
  const filled=hallOrbitLayout({...options,frame:Math.round(GATE*.565)}).streams;
  for (const lane of filled){
    const points=lane.center.filter(p=>Math.hypot(...p)>.09);
    const turn=angularTravel(points.at(-1),points[0]); // inward, + is clockwise on screen
    assert.ok(turn>.48&&turn<1.85,
      `stream ${lane.i} bends inward like the sketch, not a straight ray or a ring (turn ${turn.toFixed(3)})`);
    const steps=points.slice(0,-1).map((p,i)=>angularTravel(points[i+1],p));
    assert.ok(steps.every(a=>a>-.035&&a<.22)&&steps.filter(a=>a>.012).length>=6,
      `stream ${lane.i} has the same smooth handed turn over the occupied curve, not a kink or an S-bend`);
  }
  const identity=new Map();
  for(let frame=1;frame<GATE;frame++){
    const plan=hallOrbitLayout({...options,frame});
    assert.equal(plan.streams.length,4);
    const tracks=plan.streams.filter(s=>s.gain>.12&&Math.hypot(...s.center.at(-1))>.055);
    const pair=tracks.length?both(frame,"major",false,"mortal","refinement"):null;
    if(pair)assert.equal(actualPaint(pair[0]).length,0,
      `the rear canvas never paints any intake ink while the four streams move (F${frame})`);
    const body=pair?paintBeforePearl(pair).filter(r=>r.alpha>.025).map(prepareRegion):[];
    const depthScale=pair?.[1].find(([op,x,y])=>op==="scale"&&x===1&&y>0&&y<=1)?.[2]??1;
    for(const track of plan.streams){
      const points=track.center,r=Math.hypot(...points.at(-1));
      let prev=identity.get(track.i);
      if(!tracks.includes(track)){
        if(prev)prev.ended=true;
        continue;
      }
      const head=Math.hypot(...points[0]);
      if(!prev){
        prev={head,tail:r,first:r,painted:0,longest:0,ended:false}; identity.set(track.i,prev);
      }
      assert.ok(!prev.ended,`stream ${track.i} never restarts after running out (F${frame})`);
      const reference=filled.find(s=>s.i===track.i);
      const lo=Math.max(track.lo,reference.lo), hi=Math.min(track.hi,reference.hi);
      if(hi-lo>.024){
        for(const q of [.1,.35,.65,.9]){
          const d=lo+(hi-lo)*q;
          assert.ok(planeDistance(centerAt(track,d),centerAt(reference,d))<.012,
            `stream ${track.i} follows its same fixed curve rather than orbiting or writhing (F${frame})`);
        }
      }
      assert.ok(r<=prev.tail+.002&&prev.tail-r<.14,
        `stream ${track.i}'s actual outer tail drains smoothly inward without expanding again or teleporting (F${frame})`);
      assert.ok(head<=prev.head+.002,`stream ${track.i} head never moves away from the Dantian (F${frame})`);
      prev.head=head; prev.tail=r;
      const length=Math.hypot(...points[0].map((v,i)=>v-points.at(-1)[i]));
      prev.longest=Math.max(prev.longest,length);
      if(length<.078)continue;
      // Check the renderer, not just its geometry plan. Every station from
      // the inner 15% to the outer 85% must carry pigment along its own curve.
      for(const q of [.15,.25,.35,.45,.55,.65,.75,.85]){
        const [x,y]=points[Math.round((points.length-1)*q)];
        assert.ok(body.some(at=>at([x,y*depthScale])),
          `stream ${track.i} has an empty interruption at ${q} of its visible length (F${frame})`);
      }
      prev.painted++;
    }
  }
  assert.equal(identity.size,4);
  for(const [i,chain] of identity)assert.ok(chain.first>.75&&chain.longest>.42&&chain.painted>25&&chain.ended,
    `stream ${i} must be visible far out, remain continuously supplied over time, and run out once`);
});

test("the front wash stays off a registered moving face without hiding the rest of the foreground",()=>{
  const centers=[[154,469],[183,472],[211,481],[253,461]];
  let overlappingSamples=0, nearbySamples=0;
  for(const frame of [48,67,79,96,113,124]){
    for(const [cx,cy] of centers){
      const face={x:cx-28,y:cy-35,width:56,height:70};
      const front=snapshot("front",frame,"major",false,"mortal","refinement",GATE,7800,face);
      const read=inkAlphaSampler(front);
      const at=(x,y)=>read([(x-PORTRAIT.x)/PORTRAIT.radius,(y-PORTRAIT.y)/PORTRAIT.radius]);
      for(let dy=0;dy<=face.height;dy+=5)for(let dx=0;dx<=face.width;dx+=4){
        const {alpha,unmasked}=at(face.x+dx,face.y+dy);
        assert.ok(alpha<.002,
          `face paint must be zero for the entire measured face, including edges (F${frame}, ${cx},${cy}, alpha ${alpha})`);
        if(unmasked>.12)overlappingSamples++;
      }
      // A mask that simply blanks the whole foreground would keep the face
      // clear too. Require unaffected ink away from each drifting mask.
      for(let y=430;y<=680;y+=22)for(let x=30;x<=360;x+=23){
        if(Math.hypot(x-cx,y-cy)<=94)continue;
        const {alpha,unmasked}=at(x,y);
        if(unmasked>.16&&alpha>.96*unmasked)nearbySamples++;
      }
    }
  }
  assert.ok(overlappingSamples>30,"the fixture puts the registered face over genuinely occupied paint");
  assert.ok(nearbySamples>4,"only the face is cleared; real foreground pigment remains painted");
});

test("all traveling ink is absorbed at the waist before any verdict",()=>{
  for(const score of scores){
    const gate=Math.round(score.revealAt*LAST), kind=score.major?"major":"minor";
    const base=Math.round(gate*.60), pull=Math.round(gate*.83);
    const ink=f=>paintBeforePearl(both(f,kind,false,"mortal","refinement",gate,score.durationMs));
    const outer=extent(ink(base)), reaching=extent(ink(pull));
    assert.ok(outer>.44&&reaching>.055&&reaching<outer*.64,
      `actual filled pigment travels into the waist before it disappears (${outer.toFixed(3)} → ${reaching.toFixed(3)})`);
    const nearPearl=Array.from({length:gate-pull-2},(_,i)=>extent(ink(pull+i)))
      .filter(n=>n>0).at(-1);
    assert.ok(nearPearl>0&&nearPearl<.06,
      `the last actual pigment reaches inside the source pearl before vanishing (${nearPearl})`);
    for(const frame of [gate-3,gate-1]){
      assert.equal(ink(frame).length,0,"all four ink tracks are truly absent as the score approaches its gate");
      const front=snapshot("front",frame,kind,false,"mortal","refinement",gate,score.durationMs);
      assert.ok(centeredHalo(front)&&paintedAt(actualPaint(front),[0,0]),"the anchored source pearl remains after absorbing the ink");
    }
  }
});

test("the intake sound follows emergence, contact and drain on the same visual frame clock",()=>{
  for(const [ok,bad] of [[scores[0],scores[2]],[scores[1],scores[3]]]){
    const gate=Math.round(ok.revealAt*LAST);
    const levels=Array.from({length:gate},(_,frame)=>{
      const progress=Math.min(ok.revealAt-1e-7,(frame+.10)/LAST);
      const sample=hallGraphicFrame(progress,ok);
      assert.equal(sample.frame,frame);
      const win=hallGraphicIntakeLevel(progress,ok), miss=hallGraphicIntakeLevel(progress,bad);
      assert.ok(win>=0&&win<=1);
      assert.equal(win,miss,"the same sound never leaks the verdict");
      const visual=hallDantianPhases({...sample,durationMs:ok.durationMs});
      if(visual.intake===0)assert.equal(win,0,"silent when no traveling ink is painted");
      return {win,visual};
    });
    const at=q=>levels[Math.round(q*gate)].win;
    const firstVoice=levels.findIndex(x=>x.win>.015);
    const lastVoice=levels.findLastIndex(x=>x.win>.015);
    assert.ok(firstVoice>0&&firstVoice<gate*.20,"the quiet wash enters with the distant pigment");
    assert.ok(levels.slice(firstVoice,lastVoice+1).every(x=>x.win>.015),"one sustained intake, never a disconnected series of whooshes");
    assert.ok(at(.23)>.16&&at(.23)<at(.63)*.65,"the feed blooms on contact instead of spending all impact early");
    assert.ok(at(.63)>=.85&&at(.81)>at(.91)&&at(.91)>at(.97)&&at(.97)===0,"intake fades as its supplies run out ahead of the result");
    for(const progress of [ok.revealAt,ok.revealAt+.02,.90,.96,1]){
      assert.equal(hallGraphicIntakeLevel(progress,ok),0);
      assert.equal(hallGraphicIntakeLevel(progress,bad),0);
    }
  }
});

test("only a successful major emits a spatial crack and outward shell; all other results stay at the waist",()=>{
  const major=timeline("major",GATE);
  const crack=first(major,p=>p.crack>.001), wave=first(major,p=>p.burst>.001), promote=first(major,p=>p.promoted);
  assert.ok(crack>GATE&&wave>crack&&promote>wave,"absorption precedes crack, separate shell, then target realm pigment");
  for(const score of scores) {
    const gate=Math.round(score.revealAt*LAST), {kind,durationMs}=score;
    const t=timeline(kind,gate);
    assert.ok(t.slice(0,gate).every(p=>p.crack===0&&p.flash===0&&p.burst===0&&p.fragments===0&&!p.resolved&&!p.promoted));
    assert.ok(t.slice(gate).every(p=>p.intake===0),"absorbed intake stays gone in every result branch");
    assert.equal(paintBeforePearl(both(gate,kind,true,"mortal","refinement",gate,durationMs)).length,0,
      "the instant before the release is just the Dantian, regardless of the result");
    if(kind==="major")continue;
    assert.ok(t.every(p=>p.crack===0&&p.flash===0&&p.burst===0&&p.fragments===0&&!p.promoted));
    if(kind==="minor")assert.ok(t.slice(gate,LAST).some(p=>p.resolved),"minor success still resolves in the current realm");
    else assert.ok(t.slice(gate,LAST).some(p=>p.dissolve>.01)&&t.every(p=>!p.resolved),"failure visibly quiets, without revealing a success");
    for(let f=gate;f<LAST;f++){
      const pair=both(f,kind,true,"mortal","refinement",gate,durationMs);
      assert.equal(actualPaint(pair[0]).length,0,`${kind} F${f} never paints a rear shell`);
      const reach=extent(actualPaint(pair[1]));
      const minorFlourish=kind==="minor"&&(t[f].minorFlourish>=.008||t[f].minorKnot>=.008);
      assert.ok(reach<(minorFlourish?.35:.19),
        `${kind} F${f} shows only a local Dantian response: no re-emerging ink, angular crack, or expanding shell (${reach.toFixed(3)})`);
    }
  }
  assert.equal(phase(wave,"major",false,GATE).promoted,false,"the true reveal gate cannot be bypassed by a late frame");
  assert.equal(phase(wave,"major",false,GATE).crack,0);
});

test("paint is seekable, uses a filled wash and realm pigments, and clears after the last frame",()=>{
  const t=timeline("major"), fail=timeline("failure");
  const f=peak(t.slice(0,GATE),"carpet");
  const target="refinement",source="mortal";
  const carpet=both(f,"major",false,source,target);
  assert.ok(carpet.some(paints)&&paintBeforePearl(carpet).some(r=>r.contours.some(region=>region.length>8)),
    "actual filled ink, not just lines or markers, is painted");
  assert.deepEqual(both(f,"failure",false,source,"core"),carpet,"the real charge rendering discloses no outcome");
  assert.notDeepEqual(both(Math.min(GATE-1,f+4),"major",false,source,target),carpet,
    "the film advances rather than holding one decal");
  const crack=first(t,p=>p.crack>.01), wave=first(t,p=>p.burst>.01);
  const fade=fail.findIndex(p=>p.dissolve>.30);
  assert.ok(fade>GATE&&fail[fade].glow>.01,"the failed attempt can visibly settle at the pearl without returning the ink");
  for(const frame of [crack,wave]) {
    assert.ok(both(frame,"major",true,source,target).some(paints),"success paints its release");
    if(!t[frame].promoted) assert.deepEqual(both(frame,"major",true,source,target),
      both(frame,"major",true,source,"core"),"the next realm cannot tint the early release");
  }
  const fading=both(fade,"failure",true,source,target);
  assert.ok(fading.some(paints),"there is a visible failure tail before stillness");
  assert.deepEqual(fading,both(fade,"failure",true,source,"core"),"no target pigment in the failed Dantian");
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

test("realm pigment promotion stays local to the successful major pearl",()=>{
  for (const [source,next,alternate] of [
    ["mortal","refinement","core"],
    ["refinement","foundation","nascent"],
    ["foundation","core","refinement"],
    ["core","nascent","foundation"]
  ]) {
    const states=timeline("major");
    const frame=states.findIndex((p,i)=>i<LAST&&p.promoted);
    const outer=peak(states,"burst");
    assert.ok(outer>GATE&&frame>outer,"sample the source release and later promoted pearl");
    for(const n of [outer,frame,frame+1]) {
      assert.deepEqual(snapshot("rear",n,"major",true,source,next),
        snapshot("rear",n,"major",true,source,alternate),
        "promotion must not repaint the outward wave or rear canvas");
    }
    assert.notDeepEqual(snapshot("front",frame,"major",true,source,next),
      snapshot("front",frame,"major",true,source,alternate),
      "the settled front pearl actually uses the destination pigments");
    for(const k of ["minor","failure"]) {
      for(const t of [.24,.43,.71]) {
        const f=GATE+Math.round((LAST-GATE)*t);
        assert.deepEqual(both(f,k,true,source,next),both(f,k,true,source,alternate),
          k+" cannot show a destination pigment");
      }
    }
  }
});

test("the painted streams travel inward; the space rupture is angular; the wave moves outward",()=>{
  const t=timeline("major"), charge=t.slice(0,GATE);
  const broad=peak(charge,"carpet"), contracted=charge.findLastIndex(p=>p.carpet>.05);
  const carpetReach=f=>extent(paintBeforePearl(both(f,"major",false,"mortal","refinement")));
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
  assert.ok(!paints(snapshot("rear",LAST-1,"failure",true)),"failure leaves no travelling ink or outward wave");
});

test("the paired mounted surfaces follow the real live Dantian and clear on teardown", () => {
  const rect = {width:390,height:844,left:6,top:12};
  const stage = () => {
    const canvas = {width:480,height:720,getBoundingClientRect:()=>rect};
    const {ctx,operations} = tracedContext(canvas);
    canvas.getContext=()=>ctx;
    return {ctx,canvas,operations,hidden:true,dataset:{},querySelector:()=>canvas};
  };
  const rear = stage(), front = stage();
  const styleValues=new Map([["visibility",["visible","important"]]]);
  const restingPearl={style:{
    getPropertyValue:name=>styleValues.get(name)?.[0]??"",
    getPropertyPriority:name=>styleValues.get(name)?.[1]??"",
    setProperty:(name,value,priority="")=>styleValues.set(name,[value,priority]),
    removeProperty:name=>styleValues.delete(name)
  }};
  let y = 480;
  const origin = {
    querySelector:selector=>selector===".hall-dantian"?restingPearl:null,
    ownerDocument:{defaultView:{devicePixelRatio:3,getComputedStyle:()=>({getPropertyValue:()=>"96%"})}},
    closest:()=>({getBoundingClientRect:()=>({top:270,height:260})}),
    getBoundingClientRect:()=>({left:201,top:y})
  };
  const graphics = mountHallGraphics(rear,front,origin,scores[0]);
  assert.ok(graphics);
  assert.deepEqual(styleValues.get("visibility"),["hidden",""],"the old resting glow must not leak into the outer-first beat");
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
      if(paints(item.operations)){
        assert.ok(item.operations.some(([op,x,z])=>op==="translate" &&
          Math.abs(x-(201-rect.left)*item.canvas.width/rect.width)<1e-8 &&
          Math.abs(z-(y-rect.top)*item.canvas.height/rect.height)<1e-8));
      } else {
        assert.equal(item.operations.some(([op])=>op==="translate"),false,
          "an idle layer still reports the sample without entering the painter");
      }
      assert.equal(item.ctx.stateDepth,0);
    }
    // The stationary pearl halo is painted after the release itself. Its
    // realm pigment is independent of brief, centered ivory/gilt flash glints.
    const halo=front.operations.filter(([op,bounds])=>op==="createRadialGradient" &&
      bounds[0]===0 && bounds[1]===0 && bounds[3]===0 && bounds[4]===0).at(-1);
    const pearl=(halo?.[2]??[])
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
  assert.deepEqual(styleValues.get("visibility"),["visible","important"],"restore the prior resting pearl value and priority, not an approximation");
  for (const item of [rear,front]) {
    assert.equal(item.hidden,true);
    assert.equal(item.dataset.hallGraphicFrame,undefined);
    assert.equal(item.dataset.hallGraphicPromoted,undefined);
    assert.equal(item.dataset.hallGraphicRevealed,undefined);
    assert.equal(item.operations.at(-1)[0],"clearRect");
  }
  assert.equal(mountHallGraphics(null,front,origin,scores[0]),null);

  // New attempt at the same DOM nodes starts empty, not at the old tail.
  for(const item of [rear,front])item.operations.length=0;
  restingPearl.style.removeProperty("visibility");
  const next=mountHallGraphics(rear,front,origin,scores[1]);
  assert.deepEqual(styleValues.get("visibility"),["hidden",""]);
  assert.equal(next.paint(0),true);
  for(const item of [rear,front]) {
    assert.equal(item.dataset.hallGraphicFrame,"0");
    assert.equal(item.dataset.hallGraphicRevealed,"false");
    assert.equal(item.dataset.hallGraphicPromoted,"false");
    assert.equal(item.operations.some(([op])=>op==="fill"||op==="stroke"),false);
  }
  next.destroy();
  assert.equal(styleValues.has("visibility"),false,"do not leave a new inline override if the resting pearl had none before");
});

test("the near-waist vortex adds one same-handed bend without moving the four remote sources",()=>{
  const streams=hallOrbitLayout({frame:93,revealFrame:GATE,kind:"major",revealed:false}).streams;
  assert.equal(streams.length,4);
  for(const stream of streams){
    const {path,distance,angle,sweep,rake}=stream;
    const baseAt=r=>{
      const t=1-r/distance, eased=t*t*(3-2*t);
      return angle+sweep*(eased+rake*eased*(1-eased));
    };
    const extra=({r,x,y})=>angularTravel([Math.cos(baseAt(r)),Math.sin(baseAt(r))],[x,y]);
    const remote=path.filter(p=>p.r>=.460);
    assert.ok(remote.length>20&&remote.every(p=>Math.abs(extra(p))<1e-9),
      "the true remote brush hooks and initial registration stay fixed");
    const inward=path.filter(p=>p.r>=.06&&p.r<.460).reverse();
    const extraTurn=inward.map(extra);
    assert.ok(extraTurn.at(-1)-extraTurn[0]>.55&&extraTurn.at(-1)<.66,
      "the visible end curves clockwise into the pearl at close range");
    assert.ok(extraTurn.slice(1).every((a,i)=>a>=extraTurn[i]-1e-9&&a-extraTurn[i]<.13),
      "the inner swirl grows smoothly; all four shapes keep their own fixed channels");
  }
});

test("the celestial engraving follows the crack and holds a local realm afterglow only on major victory",()=>{
  const t=timeline("major");
  const crack=first(t,p=>p.crack>.1), seal=first(t,p=>p.seal>.1), ring=first(t,p=>p.burst>.1);
  assert.ok(crack<seal&&seal<ring,"the seal does not reveal the result early or replace the crack or expanding shockwave");
  assert.ok(t.slice(crack,seal).every(p=>p.afterglow===0));
  const engraved=both(seal+3,"major",true,"mortal","refinement");
  const groups=engraved.map(trace=>actualPaint(trace).filter(group=>
    group.contours.length>=4&&group.contours.some(path=>path.length>=9)));
  assert.ok(groups.every(layer=>layer.length>=3),"both halves paint multi-petal, shaped decorative geometry");
  for(const p of timeline("minor").concat(timeline("failure"))){
    assert.equal(p.seal,0);assert.equal(p.afterglow,0);
  }
  const hold=t.map((p,frame)=>({p,frame})).filter(({p})=>p.afterglow>.85);
  assert.ok(hold.length>=5&&hold.every(({p})=>p.promoted),"calm glow holds with the late result, rather than flashing");
  const local=snapshot("front",hold[1].frame,"major",true)
    .find(([op,bound,stops])=>op==="createRadialGradient"&&bound[5]>.1&&bound[5]<.18&&
      stops.some(([,c])=>/rgba[(](?:75,151,98|151,210,138|219,245,190),/.test(c)));
  assert.ok(local,"the destination green settles at the waist, not across the screen");
});

test("the engraved geometry builds once with Path2D and otherwise replays without it",()=>{
  const old=globalThis.Path2D, all=[];
  class ProbePath {
    constructor(){this.commands=[];all.push(this);}
  }
  for(const op of ["moveTo","lineTo","bezierCurveTo","closePath"]){
    ProbePath.prototype[op]=function(...args){this.commands.push([op,...args]);};
  }
  try{
    const snapshotFrame=GATE+17;
    const fallback=snapshot("front",snapshotFrame,"major",true);
    globalThis.Path2D=ProbePath;
    const a=snapshot("front",snapshotFrame,"major",true);
    const b=snapshot("rear",snapshotFrame+1,"major",true);
    assert.equal(all.length,8,"four bounded path groups per half, none rebuilt per frame");
    for(const trace of [a,b]){
      const paths=trace.filter(([kind,what])=>kind==="fill"&&what instanceof ProbePath).map(([,path])=>path);
      assert.equal(paths.length,4);
      assert.ok(paths.every(path=>all.includes(path)&&path.commands.length>12));
    }
    const frontPaths=a.filter(([kind,what])=>kind==="fill"&&what instanceof ProbePath).map(([,p])=>p.commands);
    for(const commands of frontPaths){
      assert.ok(fallback.some((_,i)=>JSON.stringify(fallback.slice(i,i+commands.length))===JSON.stringify(commands)),
        "native Path2D is the same set of drawing commands, not an alternate illustration");
    }
  } finally {
    if(old===undefined)delete globalThis.Path2D;
    else globalThis.Path2D=old;
  }
});

test("quantized painting keeps empty rear surfaces off the raster path and clears the prior final pixels once",()=>{
  const rect={width:390,height:844,left:0,top:0};
  const stage=()=>{
    let reads=0;const canvas={width:480,height:720,getBoundingClientRect(){reads++;return rect;}};
    const {ctx,operations}=tracedContext(canvas);canvas.getContext=()=>ctx;
    return {canvas,ctx,operations,rectReads:()=>reads,hidden:true,dataset:{},querySelector:()=>canvas};
  };
  const rear=stage(), front=stage();
  const origin={ownerDocument:{defaultView:{devicePixelRatio:3,getComputedStyle:()=>({getPropertyValue:()=>"94%"})}},
    closest:()=>({getBoundingClientRect:()=>({top:330,left:50,width:280,height:310})}),
    getBoundingClientRect:()=>({left:195,top:560})};
  const score=scores[0], effect=mountHallGraphics(rear,front,origin,score);
  let rearEmpty=0, rearWarm=0;
  for(let i=0;i<=LAST;i++){
    rear.operations.length=0;
    assert.equal(effect.paint(i/LAST),true);
    assert.equal(rear.dataset.hallGraphicFrame,front.dataset.hallGraphicFrame);
    if(i/LAST<score.revealAt){
      assert.ok(!paints(rear.operations),"there is never a rear brush now or at any earlier point");
      rearEmpty+=rear.operations.filter(([op])=>op==="clearRect").length;
    }else if(paints(rear.operations))rearWarm++;
  }
  assert.equal(rearEmpty,1,"first clear removes any prior stale bitmap; no per-slot blank fills");
  assert.ok(rearWarm>20&&rearWarm<45);
  assert.equal(rear.rectReads(),rearWarm,"native rear bounds are measured only on drawable samples");
  for(const stage of [front,rear]){
    stage.operations.length=0;
    effect.paint(1);effect.paint(1);
    assert.ok(!stage.operations.some(([op])=>op==="clearRect"),"a blank slot remains a no-op after the final clear");
  }
  effect.destroy();
});

test("the scene alone dims on the active score, leaves the isolated waist lit and restores on teardown",()=>{
  const read=path=>readFileSync(new URL("../public/"+path,import.meta.url),"utf8");
  const panelSource=read("app.js"), index=read("index.html"), css=read("ink-hall.css");
  const room=panelSource.match(/<div class="hall-stage">([\s\S]*?)<section class="hall-practice"/)?.[1]??"";
  assert.match(room,/<div class="hall-origin"[\s\S]*?<div class="hall-rite-dim" aria-hidden="true"><\/div>\s*<div class="breakthrough-atmosphere" data-hall-vfx-layer="front"/);
  const rules=css.match(/\.cultivation-view \.hall-rite-dim\s*\{([^}]+)/)?.[1]??"";
  assert.match(rules,/position:\s*absolute;\s*inset:\s*0;\s*z-index:\s*1;/);
  assert.match(rules,/opacity:\s*0;/);
  assert.match(rules,/pointer-events:\s*none;/);
  assert.doesNotMatch(rules,/filter|animation|transition/);
  assert.match(css,/\.hall-practice\s*\{\s*z-index:\s*2/);
  assert.match(css,/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.hall-rite-dim[^}]*display:\s*none/);
  assert.match(index,/ink-hall\.css\?v=[^"]*hall-divine-polish-1/);

  const expected=timeline("major"), misses=timeline("failure");
  for(let i=0;i<GATE;i++)assert.equal(expected[i].dim,misses[i].dim,"no visual verdict from the room before reality");
  const dark=expected.findIndex(p=>p.dim>.67&&p.absorbed&&p.glow>.5&&!p.intake);
  assert.ok(dark>0&&dark<GATE,"there is a sampled moment with a dark Hall and isolated lit Dantian");
  assert.equal(expected[dark].crack,0);
  assert.ok(expected.find(p=>p.crack>.8).dim>.66,"the fracture happens while the room is dark");
  assert.equal(expected.at(-1).dim,0);

  const rect={width:390,height:844,top:0,left:0};
  const stage=()=>{
    const canvas={width:480,height:720,getBoundingClientRect:()=>rect};
    canvas.getContext=()=>ctx;
    const {ctx}=tracedContext(canvas);
    return {canvas,hidden:true,dataset:{},querySelector:()=>canvas};
  };
  const front=stage(),rear=stage(), changes=[];
  let lit=null;
  front.previousElementSibling={matches:s=>s===".hall-rite-dim",style:{
    set opacity(value){lit=Number(value);changes.push(lit);},
    removeProperty(key){assert.equal(key,"opacity");lit=null;}
  }};
  const pin={ownerDocument:{defaultView:{devicePixelRatio:3,getComputedStyle:()=>({getPropertyValue:()=>"96%"})}},
    getBoundingClientRect:()=>({left:195,top:560}),
    closest:()=>({getBoundingClientRect:()=>({left:64,top:340,width:255,height:280})})};
  const score=scores[0], graphic=mountHallGraphics(rear,front,pin,score);
  graphic.paint(0);graphic.paint(0);graphic.paint(dark/LAST);
  assert.ok(lit>.67&&changes.length===2,"one shade write per distinct quantized level");
  graphic.paint(.98);assert.ok(lit<.17,"room light returns as the promoted pearl calms");
  graphic.paint(dark/LAST);graphic.destroy();assert.equal(lit,null,"leave during darkness restores original scene");
});

test("the mounted face aperture follows live actor registration and backing-pixel resize",()=>{
  let rect={width:390,height:844,left:7,top:12},figureBox={left:72,top:335,width:248,height:280};
  let pin={left:198,top:541};
  let landmark={"--hall-face-left":"36%","--hall-face-top":"9%","--hall-face-right":"63%","--hall-face-bottom":"31%"};
  const stage=()=>{
    const canvas={width:480,height:720,getBoundingClientRect:()=>rect}, {ctx,operations}=tracedContext(canvas);
    canvas.getContext=()=>ctx;
    return {canvas,operations,hidden:true,dataset:{},querySelector:()=>canvas};
  };
  const front=stage(),rear=stage();
  const origin={ownerDocument:{defaultView:{devicePixelRatio:3,
    getComputedStyle:()=>({getPropertyValue:name=>landmark[name]??""})}},
    closest:()=>({getBoundingClientRect:()=>figureBox}),getBoundingClientRect:()=>pin};
  const graphics=mountHallGraphics(rear,front,origin,scores[0]);
  const apertureCenter=()=>{
    front.operations.length=0;
    assert.equal(graphics.paint(.46),true);
    const erasures=actualPaint(front.operations,[0,0],1,true).filter(r=>
      r.composite==="destination-out"&&r.gradient?.type==="createRadialGradient");
    assert.equal(erasures.length,1,"one localized face aperture, not a scene-height cut");
    const {[0]:gx,[1]:gy}=erasures[0].gradient.args;
    const [a,b,c,d,e,f]=erasures[0].gradient.matrix;
    return [a*gx+c*gy+e,b*gx+d*gy+f];
  };
  const close=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-6,
    `face canvas position ${v} tracks physical registration ${expected[i]}`));
  const sx=()=>front.canvas.width/rect.width,sy=()=>front.canvas.height/rect.height;
  close(apertureCenter(),[(figureBox.left+figureBox.width*.495-rect.left)*sx(),
    (figureBox.top+figureBox.height*.20-rect.top)*sy()]);
  rect={width:320,height:740,left:19,top:24};figureBox={left:53,top:292,width:217,height:244};
  pin={left:160,top:482};
  landmark={"--hall-face-left":"40%","--hall-face-top":"4%","--hall-face-right":"66%","--hall-face-bottom":"26%"};
  close(apertureCenter(),[(figureBox.left+figureBox.width*.53-rect.left)*sx(),
    (figureBox.top+figureBox.height*.15-rect.top)*sy()]);
  landmark={"--hall-face-left":"70%","--hall-face-right":"30%"}; // unregistered/fallback pose
  const [fallbackX,fallbackY]=apertureCenter();
  const waistX=(pin.left-rect.left)*sx(),waistY=(pin.top-rect.top)*sy();
  assert.ok(Math.abs(fallbackX-waistX)<1e-6&&waistY-fallbackY>60,
    "invalid face bounds fall back to a face opening above the live waist");
  graphics.destroy();
});

test("the Hall reveals a minor result without promoting a realm",()=>{
  const minor=breakthroughTiming({success:true,realmIndex:0,toRealmIndex:1});
  const count=HALL_GRAPHIC_FRAMES-1;
  let shown=false;
  for(let i=0;i<=count;i++) {
    const t=i/count, sample=hallGraphicFrame(t,minor), p=hallDantianPhases(sample);
    assert.equal(p.promoted,false,"minor victory must never enable the promoted realm treatment");
    const visible=hallGraphicOutcomeVisible(t,minor);
    assert.equal(visible,sample.revealed&&p.resolved);
    if(visible&&i<count) {
      assert.ok(t>minor.revealAt,"minor results follow the visible impact");
      shown=true;
    }
  }
  assert.ok(shown,"a successful minor still reveals the result before teardown");
});

test("only a successful minor paints two inward brushes before a source-color waist knot",()=>{
  const win=breakthroughTiming({major:false,success:true,realmIndex:0,toRealmIndex:0});
  const gate=Math.round(win.revealAt*LAST), last=LAST;
  assert.equal(win.durationMs,4200);assert.equal(win.revealAt,.75);
  const ticks=Array.from({length:LAST+1},(_,frame)=>hallDantianPhases({
    frame,revealFrame:gate,revealed:frame>=gate,kind:"minor",durationMs:4200}));
  const start=first(ticks,p=>p.minorFlourish>.75), peakKnot=peak(ticks,"minorKnot");
  const close=first(ticks,p=>p.minorGather>.65&&p.minorFlourish>.5);
  assert.ok(start>gate&&start<peakKnot&&start<close&&peakKnot<last);
  assert.ok(ticks.slice(0,gate+1).every(p=>!(p.minorFlourish||p.minorGather||p.minorKnot)));
  assert.ok(ticks.every(p=>!(p.seal||p.burst||p.crack||p.afterglow||p.promoted)));
  assert.equal(ticks[last].minorFlourish+ticks[last].minorKnot,0);
  const appearance=(frame,branch,layer="front",target="foundation")=>
    snapshot(layer,frame,branch,true,"refinement",target,gate,4200);
  const brush=trace=>actualPaint(trace).find(p=>p.contours.length===2&&p.contours.every(path=>path.length>24));
  const reach=shape=>Math.max(...shape.contours.flatMap(path=>path.map(p=>Math.hypot(...p))));
  const early=brush(appearance(start,"minor")), inward=brush(appearance(close,"minor"));
  assert.ok(early&&inward,"two long closed watercolor folds with a dry gap are actually drawn");
  assert.ok(reach(early)>.25&&reach(early)<.35&&reach(inward)<reach(early)*.65,
    "the visible brush groups draw inward, rather than flashing or expanding across the Hall");
  for(const contour of early.contours){
    const other=early.contours[contour===early.contours[0]?1:0];
    assert.ok(!contour.slice(1,-1).some(p=>inside(other,p))&&!inside(contour,[0,0]),
      "both strokes remain separate, open around the center, and never form a ring");
  }
  const tau=points=>{
    const count=points.length, centroid=points.reduce(([x,y],[a,b])=>[x+a/count,y+b/count],[0,0]);
    return [centroid[0],(centroid[1]-.020)/.57];
  };
  assert.ok(early.contours.every((path,i)=>angularTravel(tau(path),tau(inward.contours[i]))>.31),
    "both visible forms sweep clockwise in the local Dantian plane");
  const pulse=actualPaint(appearance(peakKnot,"minor"),undefined,undefined,true);
  const knot=pulse.find(m=>m.contours.length===1&&m.contours[0].length>=30&&
    m.gradient?.type==="createLinearGradient"&&m.gradient.args[0]===-.14);
  assert.ok(knot&&reach(knot)<.18&&knot.gradient.stops.some(([,color])=>color.includes("219,245,190")),
    "the calligraphic glint is visibly filled and tightly confines a current-refinement color");
  assert.deepEqual(appearance(peakKnot,"minor","front","nascent"),appearance(peakKnot,"minor"),
    "visual success cannot reveal next realm pigment");
  for(const frame of [start,close,peakKnot]){
    assert.equal(appearance(frame,"minor","rear").length,0,"minor has no rear draw");
    assert.equal(brush(appearance(frame,"failure")),undefined);
    const parts=actualPaint(appearance(frame,"failure"));
    assert.ok(parts.every(p=>reach(p)<.19),"a failed minor still fades in place");
  }
});

test("the minor brush keeps registered face pixels clear and reuses three native paths",()=>{
  const gate=143,start=151, peak=159;
  const active=(frame,face)=>snapshot("front",frame,"minor",true,"refinement","foundation",gate,4200,face);
  const {x,y,radius}=PORTRAIT;
  const face={x:x+radius*.165,y:y-radius*.07,width:radius*.080,height:radius*.088};
  const masked=actualPaint(active(start,face),undefined,undefined,true).filter(p=>p.composite==="destination-out");
  assert.equal(masked.length,1,"unexpectedly close face registration still uses the measured local guard");
  const alphaAt=inkAlphaSampler(active(start,face));
  let hits=0;
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
    const {alpha,unmasked}=alphaAt([.165+i*.010,-.07+j*.011]);
    assert.ok(alpha<.002,"the entire stress-case face stays clear, including its perimeter");
    if(unmasked>.1)hits++;
  }
  assert.ok(hits>5,"the stress-case face overlaps real ink before masking");
  const normal={x:x-radius*.14,y:y-radius*.58,width:radius*.28,height:radius*.18};
  const ordinary=actualPaint(active(start,normal),undefined,undefined,true);
  assert.ok(!ordinary.some(p=>p.composite==="destination-out"),"ordinary close-only minor skips unnecessary face masking");
  const old=globalThis.Path2D, created=[];
  class ProbePath{constructor(){this.commands=[];created.push(this);}}
  for(const op of ["moveTo","lineTo","bezierCurveTo","closePath"]){
    ProbePath.prototype[op]=function(...args){this.commands.push([op,...args]);};
  }
  try{
    const fallback=active(peak);
    globalThis.Path2D=ProbePath;
    const cached=active(peak);
    const again=active(peak+1);
    assert.equal(created.length,3);
    assert.ok(again.some(([op,path])=>op==="fill"&&created.includes(path)));
    const paths=cached.filter(([op,path])=>op==="fill"&&created.includes(path)).map(([,path])=>path);
    assert.equal(paths.length,3,"two batch fills for both curls, plus one knot");
    for(const {commands} of paths)
      assert.ok(fallback.some((_,i)=>JSON.stringify(fallback.slice(i,i+commands.length))===JSON.stringify(commands)),
        "native and fallback paint identical vector commands");
  }finally{
    if(old===undefined)delete globalThis.Path2D;
    else globalThis.Path2D=old;
  }
});

test("the foreground intake paints above the actor without intercepting the Hall HUD",()=>{
  const read=path=>readFileSync(new URL("../public/"+path,import.meta.url),"utf8");
  const app=read("app.js"), hall=read("ink-hall.css"), base=read("styles.css");
  const rear=app.indexOf('data-hall-vfx-layer="rear" aria-hidden="true"');
  const actor=app.indexOf('class="hall-stage"',rear);
  const front=app.indexOf('data-hall-vfx-layer="front" aria-hidden="true"',actor);
  const practice=app.indexOf('class="hall-practice"',front);
  assert.ok(rear>=0&&rear<actor&&actor<front&&front<practice,"paint order: rear, actor, foreground, practice controls");
  assert.match(hall,/\.breakthrough-atmosphere:not\(\[hidden\]\)\s*\{[^}]*pointer-events:\s*none/);
  const z=(style,re)=>Number(style.match(re)?.[1]);
  const actorZ=z(hall,/\.cultivation-view \.hall-stage\s*\{[^}]*z-index:\s*(\d+)/);
  const frontZ=z(hall,/\.breakthrough-atmosphere\[data-hall-vfx-layer="front"\]:not\(\[hidden\]\)\s*\{[^}]*z-index:\s*(\d+)/);
  const headingZ=z(base,/\.hall-heading\s*\{[^}]*z-index:\s*(\d+)/);
  const practiceZ=z(hall,/\.cultivation-view \.hall-practice\s*\{[^}]*z-index:\s*(\d+)/);
  const captionZ=z(base,/\.breakthrough-caption\s*\{[^}]*z-index:\s*(\d+)/);
  assert.ok(actorZ<=frontZ&&[headingZ,practiceZ,captionZ].every(level=>level>frontZ),
    "the front layer stays below the back button, ledger, and outcome caption");
});

test("production Hall does not instantiate an old sprite-backed performer or alter Root timing", () => {
  const read = path => readFileSync(new URL("../public/"+path,import.meta.url),"utf8");
  assert.match(read("index.html"),/app\.js\?v=[^"]*hall-minor-rite-1/);
  assert.match(read("app.js"),/hall-graphics-ritual\.js\?v=hall-minor-rite-1/);
  assert.match(read("hall-graphics-ritual.js"),/hall-breakthrough-graphics\.js\?v=hall-minor-rite-1/);
  assert.doesNotMatch(read("app.js"),/hall-atmosphere\.js|warmInk\("breakthrough"\)|newInkPlayback\(breakthroughTiming|hall-breakthrough-grades/);
  assert.match(read("app.js"),/attempt\.playback\s*=\s*newInkPlayback\(\{\s*\.\.\.attempt\.timing/);
  assert.doesNotMatch(read("hall-breakthrough-graphics.js")+read("hall-graphics-ritual.js"),/drawImage|new Image|new OffscreenCanvas|fetch\(/);
});

test("Hall sound keeps the actual event trust through click and iOS touch compatibility",()=>{
  const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
  assert.match(app,/case "breakthrough":\s*if \(event\.detail <= 1\) attemptBreakthrough\(event\.isTrusted\);/);
  const entrances=[...app.matchAll(/\battemptBreakthrough\(([^)]*)\)/g)].map(m=>m[1]);
  assert.deepEqual(entrances,["trustedInput=false","event.isTrusted","event.isTrusted"],
    "no alternate pointer path can manufacture trust for a Hall attempt");
  assert.match(app,/timing:breakthroughTiming\(options\),frame:null,trustedInput\}/);
  assert.match(app,/if \(fx\.trustedInput\) gameAudio\?\.hallIntake\(/);

  // Execute the registered compatibility callback, rather than a duplicate.
  // The physical event must not be replaced by an untrusted DOM .click().
  const start=app.indexOf('app.addEventListener("touchend", event => {');
  const end=app.indexOf('}, { passive: false });',start);
  assert.ok(start>=0&&end>start,"locate the iOS control callback");
  const handler=app.slice(start,end).split("event => {").slice(1).join("event => {");
  for(const [trial,expected] of [
    [{isTrusted:true},[true]],
    [{isTrusted:false},[false]],
    [{isTrusted:true,moved:true},[]],
    [{isTrusted:true,outside:true},[]],
    [{isTrusted:true,wrongTouch:true},[]],
    [{isTrusted:true,disabled:true},[]]
  ]){
    const seen=[];
    const touch={identifier:4,clientX:110,clientY:230};
    const target={dataset:{action:"breakthrough"},isConnected:true,disabled:!!trial.disabled,
      focus(){},contains:()=>!trial.outside,click(){assert.fail("the breakthrough must not delegate via a synthetic .click()");}};
    const scope={actionTouch:{target,screen:"cultivation",id:4,x:110,y:230,time:600,moved:!!trial.moved},
      matchingTouch:(list,id)=>list.find(t=>t.identifier===id),tapCompatibilityGuard:null,
      performance:{now:()=>650},state:{screen:"cultivation"},app:{inert:false},
      document:{elementFromPoint:()=>target},attemptBreakthrough:trusted=>seen.push(trusted)};
    const dispatch=runInNewContext("(event => {" + handler + "})",scope);
    dispatch({isTrusted:trial.isTrusted,cancelable:true,preventDefault(){},touches:[],
      changedTouches:[trial.wrongTouch?{...touch,identifier:7}:touch]});
    assert.deepEqual(seen,expected);
  }
});
