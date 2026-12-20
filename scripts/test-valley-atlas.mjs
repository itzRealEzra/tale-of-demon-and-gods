import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=file=>readFileSync(new URL("../public/"+file,import.meta.url),"utf8");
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
  assert.equal(entrance.data.get("aria-describedby"),"hall-entry-status");
  assert.ok(!entrance.data.has("hidden")&&!entrance.data.has("disabled")&&entrance.data.get("tabindex")!=="-1");
  assert.ok(entrance.parents.every(el=>!el.data.has("inert")&&el.data.get("aria-hidden")!=="true"));
  const buttonMarkup=before(lobby,lobby.slice(entrance.index).match(/^<button[^>]*>/)[0],"</button>");
  assert.match(buttonMarkup,/>\s*Inner Hall\s*</,"a real text label remains when art fails");
  assert.match(buttonMarkup,/hall-entry-ready/,"the same destination exposes breakthrough readiness");
  const mapImage=one(tags.filter(el=>el.classes.includes("atlas-paint")),"one reference-led atlas painting");
  const mapLayer=one(mapImage.parents.filter(el=>el.classes.includes("world-landscape")),"the moving map art plane");
  assert.ok(entrance.parents.includes(mapLayer),"painting and portal must share the same camera transform");
  for(const id of ["atlas-sky","atlas-mist"]){
    const decorative=one(tags.filter(el=>el.classes.includes(id)),id+" is a separate depth");
    assert.ok(decorative.parents.includes(world)&&!decorative.parents.includes(mapLayer));
    assert.equal(decorative.data.get("aria-hidden"),"true");
  }
  const flight=one(tags.filter(el=>el.classes.includes("atlas-flight")),"one route in atlas coordinates");
  const bird=one(tags.filter(el=>el.classes.includes("atlas-crane")),"one decorative crane");
  assert.equal(flight.parents.at(-1),mapLayer,"the flight track shares the real atlas camera");
  assert.equal(bird.parents.at(-1),flight,"the crane must fly on the atlas track, not follow the viewport");
  assert.equal(flight.data.get("aria-hidden"),"true");
  const assets=read("gameplay-asset-manifest.js");
  for(const art of ["valley/cloudstep-atlas.webp","valley/atlas-crane.svg"])
    assert.ok(assets.includes(art)&&app.includes(art),art+" must ship and preload, not exist only in the art archive");
  const artFile=readFileSync(new URL("../public/assets/valley/cloudstep-atlas.webp",import.meta.url));
  assert.equal(artFile.toString("ascii",0,4),"RIFF");
  assert.equal(artFile.toString("ascii",8,12),"WEBP");
  const crane=read("assets/valley/atlas-crane.svg");
  assert.match(crane,/<svg\b[^>]*viewBox=/);
  assert.match(crane,/<path\b/);
  assert.doesNotMatch(crane,/<(?:script|image|foreignObject)\b|(?:src|href)="https?:/i);

  assert.match(page,/href="\.\/ink-valley-atlas\.css\?v=valley-atlas-1-crane-world-1"/);
  const css=read("ink-valley-atlas.css");
  const depth=["sky","mist"].map(name=>{
    const rules=[...css.matchAll(new RegExp(`\\.valley-atlas \\.atlas-${name}\\s*\\{([^}]+)\\}`,"g"))];
    const rule=rules.find(m=>m[1].includes("--valley-camera"))?.[1]??"";
    const multiplier=Number(rule.match(/var\(--valley-camera[^)]*\)\)\s*\*\s*([\d.]+)%/)?.[1]);
    assert.ok(multiplier>0,name+" must pan with, but at a different depth from, the map");
    return multiplier;
  });
  assert.equal(new Set(depth).size,2,"sky and mist should retain separate parallax depths");
  assert.match(css,/\.atlas-hall:focus-visible\s*\{[^}]*outline:\s*2px/);
  assert.match(css,/\.atlas-hall\s*\{[^}]*min-height:\s*(?:4[4-9]|[5-9]\d)px/);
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

  const stage=read("ink-valley-atlas.css");
  const rules=[...stage.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
  const track=rules.find(([,selector,d])=>/\.atlas-flight\s*$/.test(selector)&&/animation:\s*atlas-crane-flight/.test(d))?.[2];
  assert.ok(track,"the full atlas flight wrapper, not an image in the viewport, owns the flight");
  assert.ok(rules.some(([,selector,d])=>/\.atlas-flight\b/.test(selector)&&/position:\s*absolute/.test(d)));
  assert.match(track,/inset:\s*0\s*;/,"percentage flight coordinates need the full atlas box");
  for(const [,selector,d] of rules.filter(([,sel])=>/\.atlas-(flight|crane)\b/.test(sel))){
    assert.doesNotMatch(d,/--valley-camera/,"the crane must receive panning only from its atlas ancestor");
    assert.doesNotMatch(d,/pointer-events:\s*auto/,"the decorative flight cannot intercept taps");
  }
  assert.ok(rules.some(([,selector,d])=>/\.atlas-flight\b/.test(selector)&&/pointer-events:\s*none/.test(d)),
    "the entire flight plane is pointer-transparent");
  const motion=cssBody(stage,"@keyframes atlas-crane-flight");
  const transforms=[...motion.matchAll(/transform:\s*([^;]+)/g)].map(m=>m[1].trim());
  const percentage=/^translate\(\s*(-?[\d.]+)%\s*,\s*(-?[\d.]+)%\s*\)$/;
  assert.ok(transforms.length>=4&&transforms.every(value=>percentage.test(value)),
    "flight waypoints are atlas percentages, not viewport lengths, camera offsets or image-relative rotation");
  const xs=transforms.map(value=>Number(value.match(percentage)[1]));
  assert.ok(Math.max(...xs)-Math.min(...xs)>40,"the crane must follow its own appreciable route across the atlas");
  const origin=track.match(/transform:\s*([^;]+)/)?.[1]?.trim();
  assert.ok(percentage.test(origin??""));
  const reducedStage=cssBody(stage,"@media (prefers-reduced-motion: reduce)");
  const resting=cssBody(reducedStage,".atlas-flight");
  assert.match(resting,/animation:\s*none/);
  assert.match(reducedStage,/\.atlas-flight,\s*\.valley-atlas \.atlas-crane img\s*\{[^}]*animation:\s*none/,
    "reduced motion stops the separate body bank as well as the atlas-local glide");
  const parked=resting.match(/transform:\s*([^;]+)/)?.[1]??origin;
  assert.equal(parked.replace(/\s/g,""),origin.replace(/\s/g,""),
    "reduced motion parks the crane at its authored point on the atlas, not on the screen");
  assert.doesNotMatch(resting,/\b(?:inset|left|width|height)\s*:/,"reduced motion keeps the same atlas-sized flight plane");
  const marker="crane-wingbeat-1", assets=read("gameplay-asset-manifest.js");
  for(const file of ["atlas-crane.svg","atlas-crane-still.svg"]){
    const asset="valley/"+file+"?v="+marker;
    assert.ok(app.includes('"./assets/'+asset+'"')&&assets.includes('"'+asset+'"'),
      "fetch and Welcome preload must key the same exact crane: "+file);
  }
  assert.match(app,/gameplay-asset-manifest\.js\?v=boot-tutorial-2d-2-valley-atlas-1-crane-wingbeat-1-still-1"/);
  assert.match(page,/app\.js\?v=[^"]*valley-atlas-1-crane-wingbeat-1-still-1-crane-world-1"/);

  // Select a separate still in the document itself. A cached external SVG
  // may not re-evaluate its own media query after motion changes mid-session.
  const tags=elements(lobby);
  const carrier=one(tags.filter(tag=>tag.classes.includes("atlas-crane")),"one decorative crane carrier");
  const picture=one(tags.filter(tag=>tag.name==="picture"&&tag.parents.includes(carrier)),
    "the browser owns reactive animated/still source selection");
  const source=one(tags.filter(tag=>tag.name==="source"&&tag.parents.includes(picture)),"one reduced-motion source");
  const fallback=one(tags.filter(tag=>tag.name==="img"&&tag.parents.includes(picture)),"one ordinary-motion image");
  assert.ok(source.index<fallback.index,"picture must consider the still source before the animated fallback");
  assert.equal(source.data.get("media"),"(prefers-reduced-motion: reduce)");
  assert.equal(source.data.get("srcset"),"${stillCrane}");
  assert.equal(fallback.data.get("src"),"${valleyCrane}");
  assert.equal(fallback.data.get("alt"),"");

  const still=read("assets/valley/atlas-crane-still.svg");
  assert.doesNotMatch(still,/<(?:style|animate\w*|set|script|image|foreignObject)\b|\s(?:style|on\w+)\s*=|(?:src|href)="https?:/i,
    "the reduced-motion SVG must be intrinsically still, without relying on media query propagation");
  const paintTags=new Set(["svg","path","circle","linearGradient","stop"]);
  const drawing=source=>elements(source).filter(tag=>paintTags.has(tag.name))
    .map(tag=>[tag.name,tag.data]);
  assert.deepEqual(drawing(still),drawing(svg),"the static version preserves the same native vessel, feathers and pigments");
});
