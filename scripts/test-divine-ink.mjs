import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rootRitualTiming, breakthroughTiming, inkExposure } from "../public/root-ritual.js";

const roots = ["cloud","flame","frost","mountain","heaven","star"];
const filmIds = ["root-ordinary","root-epic","root-heavenly","root-mythic","bt-minor","bt-major","bt-failure"];
test("the real rolled id selects its painted score, including Epic, Heavenly and Mythic", () => {
  assert.deepEqual(roots.map(id => rootRitualTiming({id}).film),
    ["root-ordinary","root-ordinary","root-ordinary","root-epic","root-heavenly","root-mythic"]);
  for (const [grade,i] of [["Common",0],["Epic",3],["Heavenly",4],["Mythic",5]]) {
    assert.equal(rootRitualTiming({grade}),rootRitualTiming(roots[i]));
  }
  assert.equal(breakthroughTiming({success:false,major:true}).film,"bt-failure");
  assert.equal(breakthroughTiming({success:false,major:false}).film,"bt-failure");
  assert.equal(breakthroughTiming({success:true,major:true}).film,"bt-major");
  assert.equal(breakthroughTiming({success:true,major:false}).film,"bt-minor");
});

test("every score exposes all 16 ordered cels and holds a readable crest; ends are transparent", () => {
  for (const id of filmIds) {
    const seen = new Set();
    for (let i=0;i<=1000;i++) {
      const {n,mix,opacity} = inkExposure(id,i/1000);
      assert.ok(n>=0 && n<16 && mix>=0 && mix<=1 && opacity>=0 && opacity<=1);
      if (mix===0 && opacity>.2) seen.add(n);
    }
    assert.deepEqual([...seen],Array.from({length:16},(_,i)=>i));
    assert.equal(inkExposure(id,0).opacity,0);
    assert.equal(inkExposure(id,1).opacity,0);
  }
});

let version=0;
async function rig() {
  const images = [];
  class MockImage {
    constructor() { images.push(this); this.complete=false; }
    ready(width=1024,height=width) {
      this.naturalWidth=width; this.naturalHeight=height; this.complete=true;
      this.onload?.();
    }
  }
  const original = globalThis.Image;
  globalThis.Image = MockImage;
  const api = await import("../public/root-ritual.js?spec=" + ++version);
  const ctx = () => {
    const hits=[], clears=[];
    return {canvas:{width:640,height:512,dataset:{},hidden:false}, hits, clears,
      setTransform(){},save(){},restore(){},clearRect(...rect){clears.push(rect);},
      drawImage(...args){hits.push({args,alpha:this.globalAlpha,blend:this.globalCompositeOperation});}};
  };
  return {api, images, ctx, close(){if (original===undefined) delete globalThis.Image; else globalThis.Image=original;}};
}
test("one on-demand load; drawable cels crop square and center-fit; a repeated outcome starts at zero", async () => {
  const r=await rig(); try {
    const art=r.api.rootRitualTiming("heaven"), c=r.ctx();
    const item=r.api.warmRitual(art), p=r.api.newInkPlayback(art,c);
    assert.equal(p.sheet,item); assert.equal(r.images.length,1); assert.equal(item.image.fetchPriority,"high");
    assert.match(item.image.src,/\/assets\/divine-ink\/root-heavenly\.webp$/);
    assert.equal(r.api.nextInkFrame(p,0),-1);
    item.image.ready(); assert.equal(r.api.nextInkFrame(p,200),0);
    r.api.nextInkFrame(p,200+art.durationMs*.55); assert.equal(c.canvas.dataset.inkState,"painting");
    assert.ok(c.hits.length>0);
    for(const {args:[image,sx,sy,sw,sh,x,y,w,h]} of c.hits) {
      assert.equal(image,item.image); assert.equal(sw,256); assert.equal(sh,256);
      assert.ok(sx+sw<=1024 && sy+sh<=1024); assert.deepEqual([x,y,w,h],[64,0,512,512]);
    }
    p.last=null; // Hidden / rotated for an hour: active time has not advanced.
    assert.equal(r.api.nextInkFrame(p,3_600_000),.55);
    assert.equal(r.api.nextInkFrame(p,3_600_000+art.durationMs),1);
    assert.deepEqual(c.clears.at(-1),[0,0,640,512]);
    const again=r.api.newInkPlayback(art,c); assert.equal(again.sheet,item);
    assert.equal(r.api.nextInkFrame(again,5_000_000),0); assert.equal(c.canvas.dataset.cel,"0");
    assert.equal(r.images.length,1);
  } finally { r.close(); }
});
test("a slow sheet, missing ink, malformed grid or lost context cannot block the result", async () => {
  const r=await rig(); try {
    const art=r.api.breakthroughTiming({major:true});
    const c=r.ctx(), p=r.api.newInkPlayback(art,c);
    assert.equal(r.api.nextInkFrame(p,0),-1); assert.equal(r.api.nextInkFrame(p,800),-1);
    p.last=null; assert.equal(r.api.nextInkFrame(p,1_000_000),-1);
    assert.equal(r.api.nextInkFrame(p,1_000_600),0); assert.equal(p.state,"fallback");
    assert.equal(c.canvas.hidden,true); r.images[0].ready(1536);
    assert.equal(r.api.nextInkFrame(p,1_001_100),1); assert.equal(c.hits.length,0);
    const b=r.api.newInkPlayback(r.api.rootRitualTiming("mythic"),r.ctx());
    b.sheet.image.ready(1024,768);
    assert.equal(r.api.nextInkFrame(b,1),0); assert.equal(b.state,"fallback");
    const d=r.api.newInkPlayback(r.api.rootRitualTiming("epic"),r.ctx());
    d.sheet.image.onerror(); assert.equal(r.api.nextInkFrame(d,0),0); assert.equal(d.state,"fallback");
    const e=r.api.newInkPlayback(art,r.ctx()); e.ctx.drawImage=()=>{throw Error("lost");};
    assert.equal(r.api.nextInkFrame(e,0),0); assert.equal(r.api.nextInkFrame(e,500),0);
    assert.equal(e.state,"fallback"); assert.equal(r.api.nextInkFrame(e,1000),1);
  } finally { r.close(); }
});
test("an absent canvas still reaches the real result; loading is off the Welcome critical path", async () => {
  const r=await rig(); try {
    const p=r.api.newInkPlayback(r.api.rootRitualTiming("cloud"),null);
    assert.equal(r.api.nextInkFrame(p,100),0); assert.equal(r.api.nextInkFrame(p,900),1);
    assert.equal(r.images.length,0);
    const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
    assert.doesNotMatch(html,/<link[^>]+(?:divine-ink\/|root-ordinary|bt-major)/);
  } finally { r.close(); }
});
