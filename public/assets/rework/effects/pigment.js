// Airy watercolor light, painted as four transparent bitmaps. Hue variations are
// baked once per realm; renderers only transform and composite small bitmaps.
const files = {silk:"silk-current", flare:"prism-glint", fragments:"suspended-facets", pearl:"pearl-petals"};
const source = new Map(), toned = new Map(), roots=["cloud","flame","frost","mountain","heaven","star"];
function imageFor(id){
  if(source.has(id))return source.get(id);
  if(typeof Image!=="function")return null;
  if(!files[id]&&!roots.includes(id))return null;
  const i=new Image(); i.decoding="async";
  i.src = files[id] ? new URL("./"+files[id]+".webp",import.meta.url).href :
    new URL("../sigils/root-"+id+".webp",import.meta.url).href;
  source.set(id,i);return i;
}
export function warmMarks(...ids){for(const id of ids)imageFor(id);}
export function ready(id){const im=imageFor(id);return Boolean(im && im.complete && im.naturalWidth);}
function pigment(id,color){
  const im=imageFor(id);
  if(!im || !im.complete || !im.naturalWidth)return null;
  if(!color)return im;
  const key=id+"|"+color;if(toned.has(key))return toned.get(key);
  // source-atop limits the dye to the actual paint, so its transparency never
  // becomes a rectangular matte. Keep texture/paper highlights underneath.
  const c=typeof OffscreenCanvas==="function"?new OffscreenCanvas(im.width,im.height):document.createElement("canvas");
  c.width=im.width;c.height=im.height;
  const g=c.getContext("2d");if(!g)return im;
  g.drawImage(im,0,0);g.globalCompositeOperation="source-atop";g.globalAlpha=.65;
  g.fillStyle=color;g.fillRect(0,0,c.width,c.height);
  if(toned.size>=64)toned.delete(toned.keys().next().value);
  toned.set(key,c);return c;
}
export function mark(g,id,x,y,w,h,angle,alpha,color){
  if(alpha<=.002||w<=0||h<=0)return false;
  const im=pigment(id,color);if(!im)return false;
  g.save();g.translate(x,y);if(angle)g.rotate(angle);g.globalAlpha*=Math.min(1,alpha);
  g.drawImage(im,-w/2,-h/2,w,h);g.restore();return true;
}
