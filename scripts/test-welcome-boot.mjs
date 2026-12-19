import test from "node:test";
import assert from "node:assert/strict";
import { loadBootBytes,makeAssetJobs,runWelcomeBoot } from "../public/welcome-boot.js";

test("the active orientation, all ordinary assets, and exact version queries are used", () => {
  const manifest = {
    common:{image:["./assets/hero.webp?v=7","./assets/wide.webp?v=3"],audio:["./assets/a.mp3"]},
    ios:{image:["./assets/hero.webp?v=7","./assets/tall.webp?v=2"]},
    desktop:{file:["./assets/wide-only.svg?v=1"]}
  };
  assert.deepEqual(makeAssetJobs(manifest,"ios",{criticalImages:["./assets/hero.webp?v=7"]}).map(x=>x.id),[
    "./assets/hero.webp?v=7","./assets/wide.webp?v=3","./assets/tall.webp?v=2","./assets/a.mp3"
  ]);
});

test("Welcome cannot pass a healthy run until each asset and critical decode completes", async () => {
  let releaseDecode, beginDecode;
  const started = new Promise(resolve=>{beginDecode=resolve});
  const decoded = new Promise(resolve=>{releaseDecode=resolve});
  let bytes=0, result;
  class Image {
    set src(url) {
      this.naturalWidth=10; this.naturalHeight=10;
      queueMicrotask(()=>this.onload?.());
    }
    decode() { beginDecode(); return decoded; }
  }
  const host={Image,fetch:async (url,options)=>{
    assert.equal(url,"./assets/music.mp3");
    assert.equal(options.cache,"force-cache");
    return {ok:true,arrayBuffer:async()=>{bytes++;return new ArrayBuffer(7);}};
  }};
  const jobs=makeAssetJobs({common:{image:["./assets/cover.webp"],audio:["./assets/music.mp3"]}},"ios",
    {criticalImages:["./assets/cover.webp"],host});
  const finished=runWelcomeBoot(jobs,{runLimit:5000}).then(value=>{result=value;});
  await started; await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(bytes,1);
  assert.equal(result,undefined);
  releaseDecode();
  await finished;
  assert.deepEqual(result,{ready:true,missing:[],timedOut:false,total:2});
});

test("a failed batch exposes only failed entries and retry reuses completed work", async () => {
  const completed=new Set(), calls=[];
  const jobs=[
    {id:"hero",load:()=>{calls.push("hero");return true;}},
    {id:"hall",load:()=>{calls.push("hall");return calls.filter(id=>id==="hall").length===2;}},
    {id:"audio",load:()=>{calls.push("audio");return true;}}
  ];
  const first=await runWelcomeBoot(jobs,{completed,concurrency:2});
  assert.deepEqual(first.missing,["hall"]);assert.equal(first.ready,false);
  const retry=await runWelcomeBoot(jobs,{completed,concurrency:2});
  assert.equal(retry.ready,true);
  assert.deepEqual(calls,["hero","hall","audio","hall"]);
});

test("a black-holed request cannot block the loading screen or starve the deadline", async () => {
  let visited=[];
  const jobs=Array.from({length:13},(_,i)=>({id:String(i),load:signal=>{
    visited.push([String(i),signal]);return new Promise(()=>{});
  }}));
  const result=await runWelcomeBoot(jobs,{concurrency:6,runLimit:30,itemLimit:1000});
  assert.equal(result.timedOut,true);assert.equal(result.missing.length,13);
  assert.equal(visited.length,6);assert.ok(visited.every(([,signal])=>signal.aborted));
});

test("an unavailable, empty, or partial audio asset cannot report ready, and no playback API is used", async () => {
  const signal=new AbortController().signal;
  assert.equal(await loadBootBytes("./unavailable.mp3",signal,{fetch:async()=>({ok:false})}),false);
  assert.equal(await loadBootBytes("./empty.mp3",signal,{fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)})}),false);
  assert.equal(await loadBootBytes("./partial.mp3",signal,{fetch:async()=>({ok:true,status:206,arrayBuffer:async()=>new ArrayBuffer(12)})}),false);
});

test("the first paint is the static loader and an app module failure reveals Reload", async () => {
  const {readFileSync}=await import("node:fs");
  const {runInNewContext}=await import("node:vm");
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  assert.match(html, /data-screen="loading"/);
  assert.match(html, /id="startup-fatal" hidden><a href="\.\/">Reload the game/);
  const handler=html.match(/<script type="module"[^>]* onerror="([^"]+)"/)[1];
  const status={textContent:"Loading"}, progress={hidden:false}, fatal={hidden:true};
  let onReady;
  const document={readyState:"loading",addEventListener:(name,fn)=>{assert.equal(name,"DOMContentLoaded");onReady=fn;},
    querySelector:selector=>selector.includes("progress") ? progress : status,getElementById:()=>fatal};
  runInNewContext(handler,{document});
  assert.equal(fatal.hidden,true);
  onReady();
  assert.equal(fatal.hidden,false);
  assert.equal(progress.hidden,true);
  assert.equal(status.textContent,"The game could not start.");
});
