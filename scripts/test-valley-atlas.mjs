import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";
import {mountValleyCranes,planCraneFlock} from "../public/valley-cranes.js";

const read=file=>readFileSync(new URL("../public/"+file,import.meta.url),"utf8").replace(/\r\n/g,"\n");
const app=read("app.js"), page=read("index.html");
const before=(source,start,end)=>{
  const a=source.indexOf(start), b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,`missing source window ${start} → ${end}`);
  return source.slice(a,b);
};
const lobby=before(app,"function renderMain()","function openWelcome()");
const voidTags=new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);

// The lobby is a static HTML template with a few data expressions. Preserve
// tag ancestry so an accessible action elsewhere on the page cannot be
// mistaken for an entrance registered to the pannable map itself.
function elements(template){
  const result=[], stack=[];
  for(const match of template.matchAll(/<\/?([a-z][\w-]*)\b([^<>]*)>/gi)){
    const [token,name,raw]=match;
    if(token.startsWith("</")){
      const index=stack.findLastIndex(el=>el.name===name);
      if(index>=0)stack.length=index;
      continue;
    }
    const data=new Map([...raw.matchAll(/([\w:-]+)(?:\s*=\s*"([^"]*)")?/g)]
      .map(([,key,value])=>[key,value??true]));
    const item={name,data,parents:[...stack],classes:String(data.get("class")??"").split(/\s+/),index:match.index};
    result.push(item);
    if(!voidTags.has(name)&&!token.endsWith("/>"))stack.push(item);
  }
  return result;
}
const one=(items,label)=>{assert.equal(items.length,1,label);return items[0];};

test("the lobby has one accessible Inner Hall landmark inside the map and no old controls",()=>{
  const tags=elements(lobby);
  const world=one(tags.filter(el=>el.classes.includes("main-game-world")),"one pannable map region");
  assert.equal(world.data.get("role"),"region");
  const entrance=one(tags.filter(el=>el.data.get("data-action")==="enter-hall"),"exactly one way into the Hall");
  assert.equal(entrance.name,"button");
  assert.equal(entrance.data.get("type"),"button");
  assert.ok(entrance.classes.includes("atlas-hall")&&entrance.parents.includes(world),
    "the live map button must move with the map, not sit in an external bottom dock");
  if(entrance.data.has("aria-label"))assert.equal(entrance.data.get("aria-label"),"Inner Hall");
  assert.ok(!entrance.data.has("aria-describedby"),"hidden ready text must not describe an ineligible entrance");
  assert.ok(!entrance.data.has("hidden")&&!entrance.data.has("disabled")&&entrance.data.get("tabindex")!=="-1");
  assert.ok(entrance.parents.every(el=>!el.data.has("inert")&&el.data.get("aria-hidden")!=="true"));
  const buttonMarkup=before(lobby,lobby.slice(entrance.index).match(/^<button[^>]*>/)[0],"</button>");
  assert.match(buttonMarkup,/>\s*Inner Hall\s*</,"a real text label remains when art fails");
  const label=one(tags.filter(el=>el.classes.includes("atlas-hall__label")),"one separate visible label");
  const ready=one(tags.filter(el=>el.classes.includes("hall-entry-ready")),"one progressive readiness note");
  assert.equal(label.parents.at(-1),entrance);
  assert.equal(ready.parents.at(-1),entrance,"the same destination exposes breakthrough readiness");
  assert.equal(ready.data.get("id"),"hall-entry-status");
  assert.equal(ready.data.get("hidden"),true);
  const mapImage=one(tags.filter(el=>el.classes.includes("atlas-paint")),"one reference-led atlas painting");
  const mapLayer=one(mapImage.parents.filter(el=>el.classes.includes("world-landscape")),"the moving map art plane");
  assert.ok(entrance.parents.includes(mapLayer),"painting and portal must share the same camera transform");
  for(const id of ["atlas-sky","atlas-mist"]){
    const decorative=one(tags.filter(el=>el.classes.includes(id)),id+" is a separate depth");
    assert.ok(decorative.parents.includes(world)&&!decorative.parents.includes(mapLayer));
    assert.equal(decorative.data.get("aria-hidden"),"true");
  }
  const flock=one(tags.filter(el=>el.classes.includes("atlas-flock")),"one decorative full-atlas flock");
  assert.equal(flock.parents.at(-1),mapLayer,"the flock shares the real atlas camera");
  assert.equal(flock.data.get("aria-hidden"),"true");
  assert.ok(!flock.data.has("tabindex"),"decorative flight cannot take keyboard focus");
  const clip=one(tags.filter(el=>el.name==="clipPath"&&el.data.get("id")==="atlas-hall-hit"),"one normalized Hall hit outline");
  assert.equal(clip.data.get("clipPathUnits"),"objectBoundingBox");
  assert.ok(clip.parents.includes(mapLayer),"the hit outline is registered with the atlas");
  const outline=one(tags.filter(el=>el.name==="polygon"&&el.parents.includes(clip)),"one traced pavilion silhouette");
  const vertices=String(outline.data.get("points")).trim().split(/\s+/).map(pair=>pair.split(",").map(Number));
  assert.ok(vertices.length>=12&&vertices.every(pair=>pair.length===2&&pair.every(n=>n>=0&&n<=1)),
    "the pavilion uses a genuinely shaped normalized target rather than a rectangular overlay");
  const plaque=one(tags.filter(el=>el.name==="rect"&&el.parents.includes(clip)),"the label is included separately in the same native target");
  const rect=["x","y","width","height"].map(key=>Number(plaque.data.get(key)));
  assert.ok(rect.every(n=>n>0&&n<1)&&rect[0]+rect[2]<=1&&rect[1]+rect[3]<=1);
  assert.ok(Math.max(...vertices.map(p=>p[1]))<rect[1],"the pointer target has separate pavilion and plaque regions");

  const assets=read("gameplay-asset-manifest.js");
  assert.ok(assets.includes("valley/cloudstep-atlas.webp")&&app.includes("valley/cloudstep-atlas.webp"),
    "the live atlas must ship and preload");
  const artFile=readFileSync(new URL("../public/assets/valley/cloudstep-atlas.webp",import.meta.url));
  assert.equal(artFile.toString("ascii",0,4),"RIFF");
  assert.equal(artFile.toString("ascii",8,12),"WEBP");
  const crane=read("assets/valley/atlas-crane.svg");
  assert.match(crane,/<svg\b[^>]*viewBox=/);
  assert.match(crane,/<path\b/);
  assert.doesNotMatch(crane,/<(?:script|image|foreignObject)\b|(?:src|href)="https?:/i);

  const version=page.match(/href="\.\/ink-valley-atlas\.css\?v=([^"]+)"/)?.[1];
  assert.match(version??"",/valley-opt-1/);
  const css=read("ink-valley-atlas.css");
  const depth=["sky","mist"].map(name=>{
    const rules=[...css.matchAll(new RegExp(`\\.valley-atlas \\.atlas-${name}\\s*\\{([^}]+)\\}`,"g"))];
    const rule=rules.find(m=>m[1].includes("--valley-camera"))?.[1]??"";
    const multiplier=Number(rule.match(/var\(--valley-camera[^)]*\)\)\s*\*\s*([\d.]+)%/)?.[1]);
    assert.ok(multiplier>0,name+" must pan with, but at a different depth from, the map");
    return multiplier;
  });
  assert.equal(new Set(depth).size,2,"sky and mist should retain separate parallax depths");
  const clickTarget=cssBody(css,".valley-atlas .atlas-hall {");
  assert.match(clickTarget,/clip-path:\s*url\(#atlas-hall-hit\)/);
  assert.match(clickTarget,/background:\s*transparent/);
  assert.match(clickTarget,/min-height:\s*(?:4[4-9]|[5-9]\d)px/);
  const focus=cssBody(css,".atlas-hall:focus-visible .atlas-hall__label");
  assert.match(focus,/outline:\s*(?:2|3)px\s+solid/);
  const ariaFocus=before(app,'app.addEventListener("focusin", event => {','let valleyPanClickUntil');
  assert.match(ariaFocus,/atlas-hall__label[\s\S]*setValleyCamera\(valleyVantage\(\),true\)/,
    "keyboard focus finds the visible Hall label even if the pavilion starts offscreen");
  const reduced=css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced,/:is\(\.atlas-sky,\.atlas-mist\)\s*\{\s*transform:\s*none/);
  assert.doesNotMatch(reduced,/\.world-landscape[^{}]*\{[^}]*\b(?:transform|translate|left|width|height)\s*:/,
    "reduced motion never disables or changes the atlas camera or reference box");

  assert.doesNotMatch(lobby,/world-cultivation-bar|open-market(?:-shortcut)?|recenter-valley|market-plaque|market-shortcut/,
    "the bottom dock and both Market triggers must not be rendered");
  assert.doesNotMatch(buttonMarkup,/gameSettingsButton\(|data-action="game-settings"/);
  assert.match(app,/state\.screen\s*!==\s*"main"\)\s*app\.insertAdjacentHTML\("beforeend",gameSettingsButton\(\)\)/,
    "other screens still expose the existing settings and sound control");
  assert.match(app,/function openMarketDialog\s*\(/,"this is a lobby UI change, not a deletion of Market logic");
  assert.match(app,/case "buy-qi-pellet":/,"existing exchange logic remains available to future interfaces");
});

test("map gestures and keyboard navigation keep the Hall route and the return camera intact",()=>{
  assert.match(app,/case "enter-hall":[\s\S]{0,230}\benterHall\(\);/);
  assert.match(app,/case "back-valley":\s*showValley\(true\);/);
  const entry=before(app,"function enterHall()","function speakHallOutcome()");
  assert.match(entry,/if\s*\(state\.screen\s*!==\s*"main"\s*\|\|\s*!cultivation\)\s*return/);
  assert.match(entry,/state\.screen\s*=\s*"cultivation";/);
  const back=before(app,"function showValley(returning = false)","function enterHall()");
  assert.match(back,/returning\s*\?\s*app\.querySelector\("\[data-action='enter-hall'\]"\)\s*:\s*world/,
    "Back restores focus to the visible map entrance");
  assert.doesNotMatch(back,/valleyCamera\s*=/,"back navigation must not forcibly reset the stored camera");
  assert.match(app,/arrowleft:\s*state\.valleyCamera\s*-\s*\.125\s*,\s*arrowright:\s*state\.valleyCamera\s*\+\s*\.125\s*,\s*home:0\s*,\s*end:1\s*,\s*c:/);
  const touch=before(app,'app.addEventListener("touchend", event => {','}, { passive: false });');
  assert.match(touch,/hold\.moved[\s\S]*state\.screen\s*!==\s*hold\.screen[\s\S]*document\.elementFromPoint/,
    "a moved, stale, or off-target touch cannot qualify as a Hall tap");
  const hallClick=before(app,'case "enter-hall":','case "start-cultivation":');
  const lock=hallClick.match(/performance\.now\(\)\s*<\s*([\w$]+)/)?.[1];
  assert.ok(lock,"a primary pointer cannot dispatch a stale click after panning");
  const up=before(app,'document.addEventListener("pointerup",','document.addEventListener("pointercancel",');
  assert.match(up,new RegExp(`if\\s*\\([^)]*\\.dragging\\)\\s*${lock}\\s*=`),
    "only the end of an actual pan locks the compatibility click");
  for(const [detail,time,visits] of [[1,456,0],[0,456,1],[1,801,1]]){
    let entered=0;
    runInNewContext("switch(action){" + hallClick.replace(/\breturn;/g,"break;") + "}",{
      action:"enter-hall",event:{detail},performance:{now:()=>time},
      [lock]:800,enterHall:()=>entered++
    });
    assert.equal(entered,visits,"pan suppresses only a stale pointer click, not keyboard or a new tap");
  }
  const pose=before(app,"function valleyVantage(","function setValleyCamera(");
  assert.match(pose,/\.5\b/,"center on the atlas landmark rather than the former bridge crop");
  assert.doesNotMatch(pose,/\.67\b|\.715\b/,"retire the previous landscape-camera composition");
});

test("the borderless Qi meter wins the CSS cascade and retains real progress semantics",()=>{
  const sheets=[...page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\.\/([^?"#]+)/g)].map(x=>x[1]);
  const meterIndex=sheets.indexOf("ink-qi-meter.css");
  for(const old of ["ink-hall-hud.css","ink-hub-folio.css"]){
    const oldIndex=sheets.indexOf(old);
    assert.ok(oldIndex>=0&&meterIndex>oldIndex,`the new meter must override the old frame in ${old}`);
  }
  const css=read("ink-qi-meter.css");
  const body=css.match(/\.cultivation-view #hall-qi\s*\{([^}]+)\}/)?.[1];
  const frame=css.match(/\.cultivation-view #hall-qi::after\s*\{([^}]+)\}/)?.[1];
  assert.match(body??"",/border:\s*0\s*;/);
  assert.match(body??"",/border-image:\s*none\s*;/);
  assert.match(frame??"",/content:\s*none\s*;/);
  assert.match(frame??"",/border-image:\s*none\s*;/);
  assert.doesNotMatch(css,/qi-frame\.webp|--folio-qi-frame-art/);
  assert.match(css,/\.qi-fill\s*\{[^}]*clip-path:[^;]*var\(--progress,/,
    "brush fill responds to the existing live percentage");
  assert.match(css,/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition:\s*none/);
  assert.match(app,/<div class="qi-gauge" id="hall-qi" role="progressbar" aria-label="Qi toward next breakthrough">/);
  assert.match(app,/id="hall-qi-total"/);
  assert.match(app,/setAttribute\("aria-valuenow",/);
  const updateGauge=before(app,'update("#hall-qi-total",','const start = panel.querySelector(');
  for(const [qi,required,progress,now,label] of [
    [13,25,"52%","13","13 / 25 Qi"],
    [43,25,"100%","25","43 / 25 Qi"],
    [43,null,"100%",undefined,"43 Qi"]
  ]){
    const attrs=new Map(), properties=new Map(), labels=new Map();
    const gauge={
      style:{setProperty:(key,value)=>properties.set(key,value)},
      setAttribute:(key,value)=>attrs.set(key,value),
      removeAttribute:key=>attrs.delete(key)
    };
    runInNewContext(updateGauge,{
      qi,required,rate:2,countQi:String,update:(key,value)=>labels.set(key,value),
      panel:{querySelector:()=>gauge}
    });
    assert.equal(properties.get("--progress"),progress);
    assert.equal(labels.get("#hall-qi-total"),label,"visible text must never cap stored Qi at the threshold");
    assert.equal(attrs.get("aria-valuenow"),now,"only the progressbar is bounded by the threshold");
    assert.equal(attrs.get("role"),required===null?"img":"progressbar");
  }
});

function cssBody(style,header){
  const at=style.indexOf(header);
  const begin=header.endsWith("{")?at+header.length-1:style.indexOf("{",at+header.length);
  assert.ok(style.includes(header)&&begin>=0,"missing CSS block: "+header);
  let nesting=1,end=begin+1;
  for(;nesting&&end<style.length;end++){
    if(style[end]==="{")nesting++;
    else if(style[end]==="}")nesting--;
  }
  assert.equal(nesting,0,"unclosed CSS block: "+header);
  return style.slice(begin+1,end-1);
}

test("the crane articulates both feathered wings independently of map and flight motion",()=>{
  const svg=read("assets/valley/atlas-crane.svg");
  const animation=svg.match(/<style\b[^>]*>([\s\S]*?)<\/style>/)?.[1];
  assert.ok(animation,"translating a static SVG is not a wingbeat");
  assert.doesNotMatch(svg,/<(?:script|image|foreignObject|animateMotion)\b|\son\w+\s*=|(?:src|href)="https?:/i);
  const nodes=elements(svg), strokes=[], hinges=[];
  const sharedWing=cssBody(animation,".crane-wing {");
  assert.match(sharedWing,/transform-box:\s*view-box/,"hinges use the native artwork coordinates");
  const clock=Number(sharedWing.match(/animation-duration:\s*([\d.]+)s/)?.[1]);
  assert.ok(clock>.5&&clock<6,"wing motion is distinct from the slow overall flight");
  assert.match(sharedWing,/animation-iteration-count:\s*infinite/);
  for(const [side,name] of [["far","craneFarStroke"],["near","craneNearStroke"]]){
    const cls="crane-wing--"+side;
    const wing=one(nodes.filter(tag=>tag.name==="g"&&tag.classes.includes(cls)),"one "+side+" articulated wing");
    assert.ok(nodes.filter(tag=>tag.name==="path"&&tag.parents.includes(wing)).length>=3,
      "feather plates and fine marks move with the "+side+" wing, not as a flat bar");
    assert.ok(nodes.some(tag=>tag.name==="circle"&&!tag.parents.includes(wing)),
      "the eye and body must remain independently steady while the wing flexes");
    const attached=cssBody(animation,"."+cls);
    const pivot=attached.match(/transform-origin:\s*([\d.]+px\s+[\d.]+px)/)?.[1];
    assert.ok(pivot,"rotation must pivot on a physical shoulder");
    hinges.push(pivot);
    assert.match(attached,new RegExp(`animation-name:\\s*${name}\\s*;`));
    const keyframes=cssBody(animation,"@keyframes "+name);
    const geometry=[...keyframes.matchAll(/transform:\s*rotate\((-?[\d.]+)deg\)\s*scaleY\(([\d.]+)\)/g)]
      .map(([,rotate,flex])=>[Number(rotate),Number(flex)]);
    assert.ok(new Set(geometry.map(p=>p.join(","))).size>=4,
      "the wing must have intermediate geometric poses, not a static shift or blinking silhouette");
    const angles=geometry.map(([r])=>r), compression=geometry.map(([,y])=>y);
    assert.ok(Math.max(...angles)-Math.min(...angles)>10&&Math.max(...compression)-Math.min(...compression)>.18,
      "measurable shoulder draw and feather flex must both change during the cycle");
    strokes.push(geometry);
  }
  assert.notEqual(hinges[0],hinges[1],"near and far wings have distinct shoulders");
  assert.notDeepEqual(strokes[0],strokes[1],"the two wings do not move as one rigid layer");

  const reduced=cssBody(animation,"@media (prefers-reduced-motion: reduce)");
  const reducedRule=[...reduced.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
  for(const side of ["far","near"]){
    const wing=nodes.find(tag=>tag.name==="g"&&tag.classes.includes("crane-wing--"+side));
    const staticRule=reducedRule.find(([,selector,declarations])=>
      wing.classes.some(cls=>selector.includes("."+cls))&&/animation:\s*none/.test(declarations));
    assert.ok(staticRule,"reduced motion stops the embedded "+side+" wing, not just the parent glide");
    assert.match(staticRule[2],/transform:\s*none/);
  }

  const stage=read("ink-valley-cranes.css"), flyer=read("valley-cranes.js");
  const stageRules=[...stage.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
  assert.ok(stageRules.some(([,sel,d])=>/\.atlas-flock\b/.test(sel)&&/\.atlas-flock-track\b/.test(sel)&&
    /position:\s*absolute/.test(d)&&/inset:\s*0/.test(d)&&/pointer-events:\s*none/.test(d)),
    "the whole atlas-sized flock and each bird track are entirely decorative");
  assert.match(stage,/animation:\s*atlas-flock-crossing\s+var\(--flock-duration\)\s+linear\s+var\(--flock-delay\)/);
  assert.doesNotMatch(stage+flyer,/--valley-camera|100(?:vw|dvw|svw|lvw)\b/,
    "birds must receive panning only through their real atlas ancestor");
  const crossing=cssBody(stage,"@keyframes atlas-flock-crossing");
  const waypoints=[...crossing.matchAll(/transform:\s*translate\(var\(--flock-x([012])\),var\(--flock-y([012])\)\)/g)];
  assert.deepEqual(waypoints.map(([,x,y])=>[x,y]),[["0","0"],["1","1"],["2","2"]],
    "airway transforms use authored, source-rooted columns and heights");
  assert.match(cssBody(stage,'[data-crane-mode="still"] .atlas-flock-track {'),
    /translate\(var\(--flock-rest-x\),var\(--flock-rest-y\)\)[\s\S]*animation:\s*none/);
  const reducedStage=cssBody(stage,"@media (prefers-reduced-motion: reduce)");
  assert.match(reducedStage,/animation:\s*none/);
  const marker="crane-wingbeat-1", assets=read("gameplay-asset-manifest.js");
  for(const file of ["atlas-crane.svg","atlas-crane-still.svg"]){
    const asset="valley/"+file+"?v="+marker;
    assert.ok(flyer.includes('"./assets/'+asset+'"')&&assets.includes('"'+asset+'"'),
      "live flock and Welcome preload must key the same exact crane: "+file);
  }
  const flyerVersion=app.match(/from "\.\/valley-cranes\.js\?v=([^"]+)"/)?.[1];
  const styleVersion=page.match(/href="\.\/ink-valley-cranes\.css\?v=([^"]+)"/)?.[1];
  assert.ok(flyerVersion&&flyerVersion===styleVersion,"the new stage and module reach players together");
  assert.match(page,/app\.js\?v=[^"]*valley-opt-1(?:-public-font-1)?"/);
  assert.match(app,/mountValleyCranes\(app\.querySelector\("\.atlas-flock"\),reducedMotion\)/);
  assert.match(app,/function render\(\)\s*\{\s*detachValleyCranes\?\.\(\)/,
    "leaving or rendering a scene tears down the old flock owner first");

  const still=read("assets/valley/atlas-crane-still.svg");
  assert.doesNotMatch(still,/<(?:style|animate\w*|set|script|image|foreignObject)\b|\s(?:style|on\w+)\s*=|(?:src|href)="https?:/i,
    "the reduced-motion SVG must be intrinsically still, without relying on media query propagation");
  const paintTags=new Set(["svg","path","circle","linearGradient","stop"]);
  const drawing=source=>elements(source).filter(tag=>paintTags.has(tag.name))
    .map(tag=>[tag.name,tag.data]);
  assert.deepEqual(drawing(still),drawing(svg),"the static version preserves the same native vessel, feathers and pigments");
});

test("Valley readiness describes the Hall only when ready and keeps one deadline",()=>{
  const sync=before(app,"function syncValleyReady()","function showValley(");
  const attrs=new Map(), timers=new Map();
  const button={setAttribute:(key,val)=>attrs.set(key,val),removeAttribute:key=>attrs.delete(key)};
  const note={hidden:true,id:"hall-entry-status",closest:tag=>tag==="button"?button:null};
  let sequence=0;
  const engine={started:false,qi:0,rate:3,required:25,canBreakthrough:false};
  const view={hidden:false};
  const context={
    app:{inert:false,querySelector:s=>s===".hall-entry-ready"?note:null},
    document:view,state:{screen:"main"},cultivation:{snapshot:()=>engine},readyWake:undefined,
    clearTimeout:id=>timers.delete(id),
    setTimeout:(fn,ms)=>{const id=++sequence;timers.set(id,{fn,ms});return id;}
  };
  const refresh=()=>runInNewContext(sync+"; syncValleyReady();",context);
  refresh();
  assert.ok(note.hidden&&!attrs.size&&!timers.size,"not started: no claim, hidden control text, no timer");
  Object.assign(engine,{started:true,qi:13});
  refresh();refresh();
  assert.equal(timers.size,1,"stable screen refresh replaces the existing deadline");
  assert.equal([...timers.values()][0].ms,4000);
  Object.assign(engine,{qi:25,canBreakthrough:true});
  refresh();
  assert.ok(!note.hidden&&!timers.size);
  assert.equal(attrs.get("aria-describedby"),note.id);
  Object.assign(engine,{qi:12,canBreakthrough:false});
  refresh();
  assert.ok(note.hidden&&!attrs.size&&timers.size===1,"post-attempt ineligibility retracts the claim and schedules one new deadline");
  view.hidden=true;
  refresh();
  assert.equal(timers.size,0,"Valley never polls cultivation in a hidden document");
});

test("Valley swipes accumulate logical deltas but commit only once per frame",()=>{
  const paint=before(app,"let valleyCameraFrame =","const valleySizeObserver");
  const finish=before(app,"function endValleyDrag()","function useScreenAction(");
  const move=before(app,'document.addEventListener("pointermove",','document.addEventListener("pointerup",');
  const key=before(app,'document.addEventListener("keydown", (event) => {\n  if (app.inert','function openRootDialog(');
  const writes=[], pending=new Map(), events=new Map(), captures=[], classes=new Set(), notices=[];
  const state={screen:"main",valleyCamera:.5,valleyFramed:true,valleyHintSeen:true};
  const selectedView={style:{setProperty:(name,value)=>writes.push([name,value])}};
  const world={isConnected:true,
    classList:{add:value=>classes.add(value),remove:value=>classes.delete(value)},
    hasPointerCapture:id=>captures.includes(id),
    releasePointerCapture:id=>captures.splice(captures.indexOf(id),1)};
  const appNode={inert:false,querySelector:s=>s===".main-game-view"?selectedView:null};
  let nextFrame=0;
  const context={
    state,app:appNode,document:{addEventListener:(name,fn)=>events.set(name,fn)},
    valleyDrag:{world,pointerId:19,x:250,y:200,travel:-512,dragging:false},
    actionTouch:{moved:false},captureLivePointer:(_world,id)=>captures.push(id),
    valleyVantage:()=>.5,announce:text=>notices.push(text),iosGame:true,
    hideValleyHint:()=>{state.valleyHintSeen=true;},
    requestAnimationFrame:fn=>{const id=++nextFrame;pending.set(id,fn);return id;},
    cancelAnimationFrame:id=>pending.delete(id)
  };
  runInNewContext(paint+finish+move+key,context);
  const swipe=(clientX,clientY=200,pointerId=19)=>events.get("pointermove")({clientX,clientY,pointerId});
  const keypress=key=>events.get("keydown")({key,target:{matches:s=>s===".main-game-world"},preventDefault(){}});
  swipe(250,230);swipe(230,200,123);
  assert.equal(pending.size,0,"vertical and unrelated-pointer motion do not queue a frame");
  swipe(234);swipe(218);swipe(186);
  assert.equal(state.valleyCamera,.625);
  assert.ok(classes.has("is-dragging")&&context.actionTouch.moved&&captures.includes(19));
  assert.equal(pending.size,1);
  assert.equal(writes.length,0,"a burst of real pointer handlers never writes inline before the frame");
  const step=()=>{const [id,fn]=[...pending][0];pending.delete(id);fn();};
  step();
  assert.deepEqual(writes,[["--valley-camera",.625]]);
  swipe(-326);assert.equal(state.valleyCamera,1);
  swipe(-318);assert.equal(state.valleyCamera,.984375,"reverse at a clamp without first unwinding the overscroll");
  assert.equal(pending.size,1);
  keypress("Home");
  assert.equal(state.valleyCamera,0);
  assert.equal(pending.size,0,"synchronous keyboard navigation invalidates the queued drag paint");
  assert.deepEqual(writes.at(-1),["--valley-camera",0]);
  assert.equal(notices.pop(),"Western edge of the Valley.");
  swipe(-382);
  assert.equal(pending.size,1);
  runInNewContext("endValleyDrag();",context);
  assert.equal(pending.size,0);
  assert.deepEqual(writes.at(-1),["--valley-camera",.125],"drag release flushes the final sample before route changes");
  assert.ok(!classes.has("is-dragging")&&!captures.length);
  const tally=writes.length;
  runInNewContext("setValleyCamera(.2,false,true);",context);
  state.screen="cultivation";step();
  assert.equal(writes.length,tally,"an already queued map paint cannot touch the next screen");
  assert.equal(state.valleyCamera,.2);
  assert.match(lobby,/style="--valley-camera:\$\{state\.valleyCamera\}"/,"re-render uses the last logical camera");
  const worldPaint=cssBody(read("ink-valley-atlas.css"),'layout="desktop"] .valley-atlas .world-landscape {');
  assert.match(worldPaint,/left:\s*0\s*;/);
  assert.match(worldPaint,/transform:\s*translate3d\(calc\(\(100cqw\s*-\s*100%\)\s*\*\s*var\(--valley-camera/);
  assert.doesNotMatch(worldPaint,/left:[^;]*--valley-camera|transition:[^;]*\bleft\b/,
    "continuous panning changes a transform rather than layout position");
});

test("flock plans vary but stay offscreen to offscreen on the atlas itself",()=>{
  const counts=new Set(), variants=new Set();
  for(let seed=1;seed<=48;seed++){
    let word=seed*1234567;
    const plan=planCraneFlock(()=>((word=(Math.imul(word,1664525)+1013904223)>>>0)/2**32));
    const {birds,firstDelay,quiet,duration}=plan;
    counts.add(birds.length);variants.add(JSON.stringify(birds));
    assert.ok(firstDelay>0&&quiet>=8,"neither an immediate jump nor a constant loop");
    assert.ok(birds.every((bird,i)=>bird.x0>1.015&&bird.x2<-.02&&bird.x0>bird.x1&&bird.x1>bird.x2&&
      bird.y0>.08&&bird.y0<.27&&bird.y2>.08&&bird.y2<.27&&bird.restX>0&&bird.restX<1&&
      bird.width>5&&bird.width<8&&(!i||bird.x0>birds[i-1].x0)),
      "all birds start and finish beyond the real atlas, with spaced routes in the air and on-map resting points");
    assert.ok(Math.abs(duration-Math.max(...birds.map(bird=>bird.delay+bird.duration)))<.00011,
      "clear the flock only when the last wing exits");
  }
  assert.deepEqual([...counts].sort(),[2,3,4]);
  assert.equal(variants.size,48,"changing random seeds changes the flight rather than a fixed overlay");
});

test("flock wires normal/still wing assets and cleans up independent motion with the scene",()=>{
  const pending=new Map(), globals=new Map(), preferences=new Map();
  const keyframes=()=>({
    children:[],style:{props:new Map(),setProperty(key,value){this.props.set(key,value);}},
    append(node){this.children.push(node);}
  });
  let next=0;
  const motion={matches:false,addEventListener:(k,fn)=>preferences.set(k,fn),removeEventListener:k=>preferences.delete(k)};
  const doc={
    hidden:false,createElement:keyframes, createDocumentFragment:keyframes,
    defaultView:{
      setTimeout:(fn,ms)=>{const id=++next;pending.set(id,{fn,ms});return id;},
      clearTimeout:id=>pending.delete(id)
    },
    addEventListener:(k,fn)=>globals.set(k,fn),removeEventListener:k=>globals.delete(k)
  };
  const container={
    ownerDocument:doc,isConnected:true,dataset:{},children:[],
    replaceChildren(...nodes){this.children=nodes.flatMap(node=>node.children);}
  };
  const detach=mountValleyCranes(container,motion,()=>.5);
  const tick=()=>{
    assert.equal(pending.size,1);const [id,{fn,ms}]=[...pending][0];pending.delete(id);fn();return ms;
  };
  assert.equal(container.dataset.craneMode,"waiting");
  assert.equal(container.children.length,0);
  assert.ok(tick()>0);
  assert.equal(container.dataset.craneMode,"flight");
  assert.equal(container.children.length,3);
  for(const track of container.children){
    assert.equal(track.className,"atlas-flock-track");
    const image=one(track.children,"one wing image per decorated track");
    assert.match(image.src,/atlas-crane\.svg\?v=crane-wingbeat-1$/);
    assert.equal(image.alt,"");
    assert.equal(image.draggable,false);
    assert.ok(Number.parseFloat(track.style.props.get("--flock-x0"))>100);
    assert.ok(Number.parseFloat(track.style.props.get("--flock-x2"))<0);
  }
  assert.ok(tick()>13500);
  assert.equal(container.children.length,0,"no flourish remains in the quiet interval");
  assert.equal(container.dataset.craneMode,"waiting");
  assert.ok([...pending.values()][0].ms>8000);
  motion.matches=true;preferences.get("change")();
  assert.equal(container.dataset.craneMode,"still");
  assert.equal(container.children.length,3);
  assert.equal(pending.size,0);
  assert.ok(container.children.every(track=>/atlas-crane-still\.svg\?v=crane-wingbeat-1$/.test(track.children[0].src)));
  doc.hidden=true;globals.get("visibilitychange")();
  assert.equal(container.children.length,0);
  assert.equal(pending.size,0);
  doc.hidden=false;motion.matches=false;globals.get("visibilitychange")();
  assert.equal(container.dataset.craneMode,"waiting");
  assert.equal(pending.size,1);
  detach();detach();
  assert.ok(!pending.size&&!globals.size&&!preferences.size&&!container.children.length);
  assert.ok(!Object.hasOwn(container.dataset,"craneMode"));
});
