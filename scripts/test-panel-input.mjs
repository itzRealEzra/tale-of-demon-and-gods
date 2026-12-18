/**
 * Optional acceptance test, using Playwright Chromium's trusted touch injection.
 * Pass a reachable explicit local game URL (or start a loopback file server).
 * PLAYWRIGHT_PACKAGE may name an existing Playwright installation.
 * Safari/system history and real hardware audio still need a physical iPhone.
 */
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE || "playwright");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../public");
const mime={".js":"text/javascript",".html":"text/html",".css":"text/css",".mp3":"audio/mpeg",".webp":"image/webp",".woff2":"font/woff2",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,"http://localhost").pathname;
  if(p==="/earlier"){res.setHeader("Content-Type","text/html");res.end("<title>Before game</title>");return;}
  const f=path.resolve(root,"."+decodeURIComponent(p==="/"?"/index.html":p));
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
let browser;
try {
  const base="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  for(const [width,height] of [[320,568],[390,844]]) {
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true,
      userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"});
    const page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[];
    page.on("pageerror",e=>errors.push(String(e)));
    await page.goto(base+"/earlier");await page.goto(base+"/");
    const screen=()=>page.evaluate(()=>document.querySelector("#game")?.dataset.screen ?? "other document: "+location.pathname);
    const act=key=>page.locator('[data-action="'+key+'"]').tap();
    const swipe=async(from,to,y)=>{
      const touch=(type,x)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x==null?[]:[{x:Math.round(x),y:Math.round(y),id:1,radiusX:2,radiusY:2,force:1}]});
      await touch("touchStart",from);
      for(let i=1;i<=9;i++) await touch("touchMove",from+(to-from)*i/9);
      await touch("touchEnd");await page.waitForTimeout(90);
    };
    async function noNavigation(panel) {
      const y=height*.44;
      const step=()=>page.locator(".step-track").getAttribute("aria-valuenow");
      const previousStep=panel==="character"?await step():null;
      for(const [a,b] of [[3,width*.67],[width-3,width*.33],[width*.22,width*.8],[width*.8,width*.22]]) {
        await swipe(a,b,y);assert.equal(await screen(),panel,width+" "+panel+" "+a+" to "+b);
        if(previousStep!==null) assert.equal(await step(),previousStep);
      }
    }
    await noNavigation("welcome");
    const c=await page.locator("[data-action=continue-game]").boundingBox();
    await swipe(c.x+c.width*.5,3,c.y+c.height*.5);assert.equal(await screen(),"welcome","dragging off Continue must not enter");
    await act("continue-game"); assert.equal(await screen(),"character","explicit Continue after drags"); await noNavigation("character");await page.locator("#cultivator-name").fill("Lan");
    await page.locator("#character-form [type=submit]").tap();await noNavigation("character");
    await act("seek-root");await noNavigation("root");await act("reroll");await page.waitForSelector("#root-name");
    await act("keep");await act("enter-cultivation");
    const camera=()=>page.locator(".main-game-view").evaluate(e=>Number(e.style.getPropertyValue("--valley-camera")));
    const focal=()=>page.locator(".main-game-world").evaluate(e=>{
      const world=e.getBoundingClientRect(), art=e.querySelector(".world-landscape").getBoundingClientRect();
      return (world.left+world.width/2-art.left)/art.width;});
    assert.ok(Math.abs(await focal()-.67)<.003,"bridge/compound in the first crop");
    const middle=await camera();await swipe(2,width*.78,height*.50);const left=await camera();assert.ok(left<middle);
    await swipe(width-2,width*.22,height*.50);assert.ok((await camera())>left);assert.equal(await screen(),"main");
    for(let i=0;i<8;i++)await swipe(width-2,width*.22,height*.50);
    assert.ok((await camera())<=1);assert.ok((await camera())>.98);
    await act("recenter-valley");assert.ok(Math.abs(await focal()-.67)<.003);
    await swipe(width-2,width*.44,height*.50); const parked=await camera();
    await act("enter-hall");await noNavigation("cultivation");await act("back-valley");assert.equal(await screen(),"main");assert.ok(Math.abs(await camera()-parked)<.001);
    await page.goBack();assert.equal(await page.title(),"Before game");await page.goForward();assert.ok((await screen())!==null);
    assert.deepEqual(errors,[]);console.log(width+"x"+height+": explicit navigation, isolated portrait/map drags, both edges, camera bounds and native history passed.");
    await context.close();
  }
} finally {await browser?.close();await new Promise(ok=>server.close(ok));}
