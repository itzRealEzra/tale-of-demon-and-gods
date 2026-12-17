import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rootRitualTiming,breakthroughTiming,inkExposure,RITUAL_FILMS,dantianTiming,realmBand} from "../public/root-ritual.js";

test("score choice reads the actual root and pre-attempt realm, not the next label",()=>{
  assert.deepEqual(["cloud","flame","frost","mountain","heaven","star"].map(x=>rootRitualTiming({id:x}).film),
    ["root-ordinary","root-ordinary","root-ordinary","root-epic","root-heavenly","root-mythic"]);
  for(const [grade,id] of [["Common","cloud"],["Epic","mountain"],["Heavenly","heaven"],["Mythic","star"]])
    assert.equal(rootRitualTiming({grade}),rootRitualTiming(id));
  assert.deepEqual([-1,0,1].map(realmBand),["mortal","refinement","foundation"]);
  assert.equal(breakthroughTiming({major:true,realmIndex:-1}).film,"bt-major");
  assert.equal(breakthroughTiming({major:true,realmIndex:0}).film,"bt-major-foundation");
  assert.equal(breakthroughTiming({major:false,realmIndex:0}).film,"bt-minor");
  assert.equal(breakthroughTiming({major:true,success:false,realmIndex:-1}).film,"bt-failure");
  assert.equal(breakthroughTiming({major:false,success:false,realmIndex:0}).film,"bt-failure-green");
  assert.equal(dantianTiming("mortal").film,"dantian-mortal");
  assert.equal(dantianTiming("refinement").film,"dantian-refinement");
});
test("time covers every drawing with continuous, unquantized premultiplied crossfades and a wraparound loop",()=>{
  for(const s of Object.values(RITUAL_FILMS)) {
    const loop=s.film.startsWith("dantian");
    assert.ok(s.frames>1 && s.frames<=s.rows*s.cols);
    assert.equal(s.frames*1000/s.durationMs,60,"authored timeline samples per second: "+s.film);
    for(let i=0;i<s.frames;i++){
      const fractional=i+.41371;
      const {n,next,mix,opacity}=inkExposure(s.film,fractional/s.frames,loop);
      assert.equal(n,i);
      assert.equal(next,Math.min(i+1,s.frames-1)===i && loop ? 0 : Math.min(i+1,s.frames-1));
      assert.ok(Math.abs(mix-(i===s.frames-1&&!loop?0:.41371))<1e-10);
      assert.ok(opacity>=0 && opacity<=1);
    }
    assert.equal(inkExposure(s.film,0,loop).opacity,loop?1:0);
    assert.equal(inkExposure(s.film,1,loop).opacity,loop?1:0);
    if(loop) assert.deepEqual(inkExposure(s.film,1,true),inkExposure(s.film,0,true));
  }
});

let version=0;
async function rig() {
  const imgs=[],q=new Map();
  let token=0;
  const orig=new Map(["Image","requestAnimationFrame","cancelAnimationFrame"].map(k=>[k,globalThis[k]]));
  class Fake {
    constructor(){imgs.push(this);this.complete=false;}
    ready(w,h=w){this.naturalWidth=w;this.naturalHeight=h;this.complete=true;this.onload?.();}
  }
  Object.assign(globalThis,{Image:Fake,requestAnimationFrame:fn=>{q.set(++token,fn);return token;},cancelAnimationFrame:id=>q.delete(id)});
  const api=await import("../public/root-ritual.js?spec="+ ++version);
  const ctx=()=>({canvas:{width:384,height:256,dataset:{},hidden:false},hits:[],clears:[],save(){},restore(){},setTransform(){},
    clearRect(...a){this.clears.push(a);},drawImage(...a){this.hits.push([this.globalAlpha,this.globalCompositeOperation,...a]);}});
  return {api,imgs,q,ctx,tick(ms){const pending=[...q.values()];q.clear();for(const cb of pending)cb(ms);},
    ready(item){const s=item.score;item.image.ready(s.cell*s.cols,s.cell*s.rows);},
    close(){for(const [k,v] of orig){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}};
}
test("on-demand ATLAS: same registration for adjacent centers, correct crops/weights, fresh replay clock",async()=>{
  const r=await rig();
  try {
    const c=r.ctx(),s=r.api.rootRitualTiming("heaven"),item=r.api.warmRitual(s),p=r.api.newInkPlayback(s,c);
    assert.equal(p.sheet,item);assert.equal(r.imgs.length,1);assert.equal(item.image.fetchPriority,"high");
    assert.match(item.image.src,/\/assets\/solar-ink\/root-heavenly\.webp$/);
    assert.equal(r.api.nextInkFrame(p,0),-1);
    r.ready(item);assert.equal(r.api.nextInkFrame(p,400),0);
    const u=(Math.floor(s.frames/2)+.3782)/s.frames;
    r.api.nextInkFrame(p,400+s.durationMs*u);
    assert.equal(c.canvas.dataset.inkState,"painting");
    const [left,right]=c.hits.slice(-2);
    assert.equal(left[1],"source-over");assert.equal(right[1],"lighter");
    assert.ok(Math.abs(left[0]-.6218)<1e-9 && Math.abs(right[0]-.3782)<1e-9);
    for(const [, ,image,x,y,w,h,dx,dy,dw,dh] of [left,right]){
      assert.equal(image,item.image);assert.deepEqual([w,h],[s.cell,s.cell]);
      assert.ok(x>=0&&x+w<=s.cell*s.cols&&y>=0&&y+h<=s.cell*s.rows);
      assert.deepEqual([dx,dy,dw,dh],[64,0,256,256]);
    }
    p.last=null;
    assert.ok(Math.abs(r.api.nextInkFrame(p,3_600_000)-u)<1e-9);
    assert.equal(r.api.nextInkFrame(p,3_600_000+s.durationMs),1);
    const again=r.api.newInkPlayback(s,c);
    assert.equal(again.sheet,item);assert.equal(r.api.nextInkFrame(again,7_000_000),0);
    assert.equal(c.canvas.dataset.cel,"0");assert.equal(r.imgs.length,1);
  } finally {r.close();}
});
test("cold miss, invalid shape, timeout, null/lost surface all reach the real outcome",async()=>{
  const r=await rig();
  try {
    const {newInkPlayback,breakthroughTiming,rootRitualTiming,nextInkFrame}=r.api;
    const s=breakthroughTiming({major:true}),p=newInkPlayback(s,r.ctx());
    assert.equal(nextInkFrame(p,0),-1);assert.equal(nextInkFrame(p,700),-1);
    p.last=null;assert.equal(nextInkFrame(p,65000),-1);
    assert.equal(nextInkFrame(p,65549),-1);
    assert.equal(nextInkFrame(p,65550),0);assert.equal(p.state,"fallback");assert.equal(p.ctx.canvas.hidden,true);
    r.ready(p.sheet); // Still warms the same atlas; this attempt must never repaint.
    assert.equal(nextInkFrame(p,65980),1);assert.equal(p.ctx.hits.length,0);
    const replay=newInkPlayback(s,r.ctx());assert.equal(replay.sheet,p.sheet);
    assert.equal(nextInkFrame(replay,100000),0);assert.equal(replay.state,"painting");
    const d=newInkPlayback(s,r.ctx());d.ctx.drawImage=()=>{throw Error("lost");};
    assert.equal(nextInkFrame(d,1),0);assert.equal(nextInkFrame(d,500),0);assert.equal(d.state,"fallback");
    const b=newInkPlayback(rootRitualTiming("mythic"),r.ctx());
    b.sheet.image.ready(314,159);assert.equal(nextInkFrame(b,0),0);assert.equal(b.state,"fallback");
    const e=newInkPlayback(rootRitualTiming("epic"),r.ctx());e.sheet.image.onerror();
    assert.equal(nextInkFrame(e,0),0);assert.equal(e.state,"fallback");
    const h=newInkPlayback(s,null);assert.equal(nextInkFrame(h,0),0);assert.equal(nextInkFrame(h,500),1);
  } finally {r.close();}
});
test("ambient is painted when active, truly paused when hidden, static and network-light for reduced motion, and cleans up",async()=>{
  const r=await rig();
  try{
    const c=r.ctx(),surface=c.canvas,img={},scope={dataset:{},querySelector:x=>x==="img"?img:surface};
    surface.getContext=()=>c;surface.hidden=true;const control=r.api.mountDantian(scope);
    control.sync("mortal",true,true);assert.match(img.src,/dantian-mortal-still\.webp$/);
    assert.equal(r.q.size,0);assert.equal(r.imgs.length,0);assert.equal(scope.dataset.mode,"still");
    control.sync("mortal",true,false);assert.equal(r.q.size,1);assert.equal(r.imgs.length,1);
    r.imgs[0].ready(1152,960);r.tick(100);r.tick(350);
    assert.equal(surface.dataset.cel,"15");assert.equal(scope.dataset.mode,"painting");
    control.sync("mortal",false,false);assert.equal(r.q.size,0);
    control.sync("mortal",true,false);r.tick(10000);assert.equal(surface.dataset.cel,"15");
    control.sync("refinement",true,false);assert.equal(surface.hidden,true);assert.match(img.src,/dantian-refinement-still\.webp$/);
    r.imgs[1].ready(1152,960);r.tick(10300);assert.equal(surface.dataset.cel,"15");
    control.sync("refinement",true,true);assert.equal(surface.hidden,true);assert.equal(r.q.size,0);
    control.sync("refinement",true,false);control.destroy();assert.equal(r.q.size,0);
  } finally {r.close();}
});
test("no effect sheet is on the Welcome critical path; no sitter animation or scaling",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  const css=readFileSync(new URL("../public/styles.css",import.meta.url),"utf8");
  assert.doesNotMatch(html,/<link[^>]+(?:solar-ink\/|root-ordinary|bt-major|dantian)/);
  assert.doesNotMatch(css,/meditation-breath|\.hall-seat[^{}]*{[^{}]*\bscale\s*:/);
});
