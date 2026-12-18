import {warmPlate,plate,light} from "./assets/rework/effects/ritual-cels.js";
// No clock, random roll, result or UI state is owned by the painter.
const ids=["cloud","flame","frost","mountain","heaven","star"];
const grades=["common","uncommon","rare","epic","heavenly","mythic"];
const dyes=["101,174,173","209,95,69","133,186,218","194,147,87","119,185,165","179,111,180"];
function key(v){const n=String(v?.id||v?.grade||v||"cloud").trim().toLowerCase();const i=ids.indexOf(n);return i<0?Math.max(0,grades.indexOf(n)):i;}
function warm(v="cloud"){return warmPlate("root-"+ids[key(v)]);}
function draw(g,t,v){
 if(!g?.canvas||!Number.isFinite(t))return;
 const {width:w,height:h}=g.canvas,k=key(v),s=Math.min(w,h);
 // The runtime clears before dispatch; direct renderer previews use the same contract.
 g.save();try{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);
 if(!s||t<=0||t>=1)return;
 if(!plate(g,t,"root","root-"+ids[k],w/2,h/2,s))light(g,t,w/2,h/2,s,dyes[k]);
 }finally{g.restore();}
}
globalThis.RootInkVfx=Object.freeze({draw,warm});
