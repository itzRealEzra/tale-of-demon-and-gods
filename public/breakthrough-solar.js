import "./breakthrough-palettes.js?v=realm-cinema-1";
import {getPlate,warmPlate,plate,light,ease} from "./assets/rework/effects/ritual-cels.js";
// No person, platform or camera is baked into these frames. Every paint plate
// shares the Dantian's fixed pixel origin with the seated illustration underneath.
function choose(o){
 const fail=o.success===false||o.kind==="failure",k=fail?"failure":o.kind==="major"||o.major===true?"major":"minor";
 const from=o.fromRealm??o.realm??-1,to=o.toRealm??from;
 const {source,target}=globalThis.BreakthroughPalettes.transition(from,to,k,!fail);
 return [k,source,target];
}
function warm(o={}){const [k,p,q]=choose(o);return Promise.all([warmPlate(k+"-"+p.id),...(q.id!==p.id?[warmPlate(k+"-"+q.id)]:[])]);}
function draw(g,t,o={}){
 if(!g?.canvas||!Number.isFinite(t))return;
 const [k,p,q]=choose(o),w=g.canvas.width,h=g.canvas.height,x=o.x??w/2,y=o.y??h/2,s=Math.min(w,h);
 if(!s||t<=0||t>=1){if(t===0)warm(o);return;}
 const source=k+"-"+p.id,target=k+"-"+q.id;
 // The earned realm color arrives on the crest, not before the pressure breaks.
 if(target!==source)getPlate(target);
 const b=target!==source?ease(.71,.79,t):0;
 const im=getPlate(target);const blend=im?.naturalWidth&&im.complete?b:0;
 let ok=plate(g,t,k,source,x,y,s,1-blend);
 if(blend>0)ok=plate(g,t,k,target,x,y,s,blend)||ok;
 if(!ok)light(g,t,x,y,s,p.body);
}
globalThis.BreakthroughSolar=Object.freeze({draw,warm});
