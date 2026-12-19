import "../../../public/breakthrough-palettes.js?v=realm-cinema-2";
import {getPlate,warmPlate,plate,light,ease} from "./assets/rework/effects/ritual-cels.js";
const DIVINE_LOOP_URL = "./assets/rework/effects/divine-qi-loop.webp?v=divine-loop-1";
const DIVINE_CELL = 256;
let divineLoopPromise = null;
let divineLoopImage = null;
function warmDivineLoop() {
 if (divineLoopImage?.complete && divineLoopImage.naturalWidth) return Promise.resolve(divineLoopImage);
 if (divineLoopPromise) return divineLoopPromise;
 divineLoopPromise = new Promise(resolve => {
  const image = new Image(); image.decoding = "async";
  image.onload = () => { divineLoopImage = image; resolve(image); };
  image.onerror = () => resolve(null);
  image.src = new URL(DIVINE_LOOP_URL, import.meta.url).href;
  if (image.complete && image.naturalWidth) { divineLoopImage = image; resolve(image); }
 });
 return divineLoopPromise;
}
function drawDivineLoop(g,t,o,x,y,size) {
 const image=divineLoopImage;
 if(!image?.complete||image.naturalWidth!==DIVINE_CELL*6||image.naturalHeight!==DIVINE_CELL*4)return false;
 const elapsed=Math.max(0,t*(o.durationMs??4200));
 const frame=Math.floor(elapsed*24/1000)%24;
 const reveal=ease(0.025,0.16,t)*(1-ease(0.86,1,t));
 if(reveal<=0.002)return true;
 const radius=size*(.52+.14*ease(.08,.4,t));
 g.save();
 g.translate(x,y); g.rotate(-elapsed*Math.PI*2/5000);
 g.globalAlpha*=.32*reveal;
 g.globalCompositeOperation="screen";
 g.imageSmoothingEnabled=true; g.imageSmoothingQuality="high";
 g.drawImage(image,(frame%6)*DIVINE_CELL,Math.floor(frame/6)*DIVINE_CELL,DIVINE_CELL,DIVINE_CELL,
  -radius/2,-radius/2,radius,radius);
 g.restore();
 return true;
}
// No person, platform or camera is baked into these frames. Every paint plate
// shares the Dantian's fixed pixel origin with the seated illustration underneath.
function choose(o){
 const fail=o.success===false||o.kind==="failure",k=fail?"failure":o.kind==="major"||o.major===true?"major":"minor";
 const from=o.fromRealm??o.realm??-1,to=o.toRealm??from;
 const {source,target}=globalThis.BreakthroughPalettes.transition(from,to,k,!fail);
 return [k,source,target];
}
function warm(o={}){const [k,p,q]=choose(o);return Promise.all([warmDivineLoop(),warmPlate(k+"-"+p.id),...(q.id!==p.id?[warmPlate(k+"-"+q.id)]:[])]);}
function draw(g,t,o={}){
 if(!g?.canvas||!Number.isFinite(t))return;
 const [k,p,q]=choose(o),w=g.canvas.width,h=g.canvas.height,x=o.x??w/2,y=o.y??h/2,s=Math.min(w,h);
 if(!s||t<=0||t>=1){if(t===0)warm(o);return;}
 const source=k+"-"+p.id,target=k+"-"+q.id;
 // The earned realm color arrives on the crest, not before the pressure breaks.
 if(target!==source)getPlate(target);
 const b=target!==source?ease(.71,.79,t):0;
 const im=getPlate(target);const blend=im?.naturalWidth&&im.complete?b:0;
 drawDivineLoop(g,t,o,x,y,s);
 let ok=plate(g,t,k,source,x,y,s,1-blend);
 if(blend>0)ok=plate(g,t,k,target,x,y,s,blend)||ok;
 if(!ok)light(g,t,x,y,s,p.body);
}
globalThis.BreakthroughSolar=Object.freeze({draw,warm});
