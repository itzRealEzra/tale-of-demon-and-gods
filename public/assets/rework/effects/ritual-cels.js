// Each performance uses paintings registered to the same fixed origin. Only the
// selected sheet is requested. Frames are blended in premultiplied alpha so
// translucent flames do not blink darker between two adjacent keys on iOS.
const sheets=new Map(), decodeWork=new WeakMap(), decoded=new WeakMap();
const cell=208, layout={root:[36,6],major:[60,8],minor:[38,8],failure:[40,8]};
const clamp=n=>Math.max(0,Math.min(1,n));
export const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
export function getPlate(id){
 if(sheets.has(id)){const im=sheets.get(id);sheets.delete(id);sheets.set(id,im);return im;}
 if(typeof Image!=="function")return null;
 const im=new Image();im.decoding="async";im.src=new URL("./cel-sequences/"+id+".webp",import.meta.url).href;
 sheets.set(id,im);while(sheets.size>4)sheets.delete(sheets.keys().next().value);
 return im;
}
// This is an isolated procedural-performance experiment, not a release.
export function warmPlate(id){
 const im=getPlate(id); if(!im)return Promise.resolve();
 if(!decodeWork.has(im)){
  const gate=typeof im.decode==="function"?im.decode():im.complete?Promise.resolve():new Promise(resolve=>{
    im.addEventListener("load",resolve,{once:true});im.addEventListener("error",resolve,{once:true});});
  decodeWork.set(im,Promise.resolve(gate).then(async()=>{
    if(!im.naturalWidth||typeof createImageBitmap!=="function")return;
    try{const b=await createImageBitmap(im); if(sheets.get(id)===im)decoded.set(im,b);else b.close?.();}catch{}
  }).catch(()=>{}));
 }
 return decodeWork.get(im);
}
export function plate(ctx,t,kind,id,x,y,size,weight=1){
 const im=getPlate(id);if(!im?.complete||!im.naturalWidth||!size)return false;
 if(t<=0||t>=1||weight<=.001)return true;
 const [n,cols]=layout[kind],u=clamp(t)*(n-1),i=Math.floor(u),q=u-i,src=decoded.get(im)||im;
 ctx.save();
 try{
  const base=ctx.globalAlpha*weight;ctx.imageSmoothingEnabled=true;ctx.globalCompositeOperation="lighter";
  const mark=(idx,v)=>{if(v<=.001)return;ctx.globalAlpha=base*v;
   ctx.drawImage(src,(idx%cols)*cell,Math.floor(idx/cols)*cell,cell,cell,x-size*.5,y-size*.5,size,size);};
  mark(i,1-q);mark(Math.min(i+1,n-1),q);
 }finally{ctx.restore();}
 return true;
}
// A physical, colored point of light remains visible even on a very slow
// connection or if a nonessential illustration is unavailable.
export function light(g,t,x,y,size,ink){
 const vis=ease(0,.16,t)*(1-ease(.72,1,t));if(vis<.002)return;
 const radius=size*(.035+.058*Math.sin(Math.PI*t));
 const q=g.createRadialGradient(x-radius*.13,y-radius*.16,0,x,y,radius);
 q.addColorStop(0,"rgba(244,222,172,.90)");q.addColorStop(.18,"rgba("+ink+",.86)");q.addColorStop(.47,"rgba("+ink+",.47)");q.addColorStop(1,"rgba("+ink+",0)");
 g.save();g.globalAlpha*=vis;g.fillStyle=q;g.fillRect(x-radius,y-radius,radius*2,radius*2);g.restore();
}
