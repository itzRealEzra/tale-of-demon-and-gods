import {mark} from "./assets/rework/effects/pigment.js";
/* Lower-elixir-field renderer. The current is sampled on a shaded sphere;
 * only the pigment travels. The seat, center, and pearl silhouette never move.
 * ctx: cleared identity-transform Canvas2D; phase: one breath [0,1);
 * realm: display name or the corresponding lower-case realm band. */
(() => {
  "use strict";
  const TAU = 2 * Math.PI;
  const N = 56, TX = 256, TY = 96;
  const ink = [
    { shadow:[43,45,47], vein:[126,132,131], light:[205,207,200], fire:[238,235,219], mist:[164,173,168] },
    { shadow:[28,59,45], vein:[71,137,91], light:[155,206,139], fire:[227,239,179], mist:[109,182,133] },
    { shadow:[27,55,63], vein:[76,133,145], light:[156,200,196], fire:[223,233,202], mist:[120,172,183] },
    { shadow:[43,34,62], vein:[111,81,151], light:[188,164,221], fire:[246,223,185], mist:[148,107,183] },
    { shadow:[58,43,52], vein:[151,91,105], light:[225,181,153], fire:[255,238,201], mist:[192,126,115] }
  ];
  // These asymmetrical sweeps wrap down and around the pearl, not in a HUD ring.
  const sweeps = [
    [-11,16, -36,15, -38,-4, -19,-16, -10,-23, -17,-32, -28,-33, 3.8, .4],
    [12,18, 33,6, 17,-12, 24,-22, 28,-28, 35,-29, 37,-27, 2.9, 2.6],
    [-9,13, -15,25, -3,30, 10,26, 21,25, 24,18, 29,16, 2.4, 4.8],
    [-14,5, -27,1, -16,-13, -10,-20, -7,-27, -8,-34, -15,-39, 1.45, 3.1]
  ];
  const palettes = new WeakMap();
  let geometry, field;
  const clamp = (v, l=0, h=1) => Math.min(h,Math.max(l,v));
  const rgba = (c,a) => "rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";

  function surface(reference, size) {
    const c = reference.ownerDocument ? reference.ownerDocument.createElement("canvas") : new OffscreenCanvas(size,size);
    c.width = c.height = size;
    return c;
  }
  function ramp(c) {
    const arr = new Uint8Array(256*3);
    const stops = [[0,c.shadow],[.46,c.vein],[.79,c.light],[1,c.fire]];
    for (let i=0, j=0;i<256;i++) {
      const q=i/255;
      while (j<2 && q>stops[j+1][0]) j++;
      const t=(q-stops[j][0])/(stops[j+1][0]-stops[j][0]);
      for (let k=0;k<3;k++) arr[3*i+k]=Math.round(stops[j][1][k]*(1-t)+stops[j+1][1][k]*t);
    }
    return arr;
  }
  function prepare() {
    if (geometry) return;
    // A caustic-flow cylinder. Circular harmonics make the longitude seamless.
    field=new Uint8Array(TX*TY);
    for (let iy=0;iy<TY;iy++) {
      const y=(iy/(TY-1)-.5)*3.4;
      for (let ix=0;ix<TX;ix++) {
        const a=TAU*ix/TX;
        const k=y+ .35*Math.sin(a+.48*y) + .18*Math.cos(2*a-2.4*y);
        const bend=2.45*k+.73*Math.sin(a-1.9*k)+.40*Math.sin(2*a+3.2*k);
        const crest=.5+.5*Math.sin(2*a+3.3*bend+.52*Math.sin(a-4*bend));
        const hair=Math.pow(.5+.5*Math.sin(3*a+11*k+.82*Math.sin(2*a+1.4*k)),9);
        const bloom=.5+.5*Math.cos(a-1.85*k+.5*Math.sin(a+2.45*k));
        field[iy*TX+ix]=Math.round(255*clamp(.09+.28*bloom+.43*crest*crest+.22*hair*(.35+.65*bloom)));
      }
    }
    const size=N*N, ids=[], us=[], rows=[], lights=[], gleams=[], alpha=[];
    const rad=N/2-2;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
      const u=(x+.5-N/2)/rad, v=(y+.5-N/2)/rad;
      const r=Math.hypot(u,v);
      if (r>1.015) continue;
      const z=Math.sqrt(Math.max(0,1-r*r));
      // Tilt the mineral strata away from latitude bands.
      const h=.889*u+.458*v, j=-.458*u+.889*v;
      us.push((Math.atan2(h,z)/TAU+.5)*TX);
      rows.push(Math.round(clamp(.5+Math.asin(clamp(j,-1,1))/Math.PI)*(TY-1))*TX);
      const diffuse=clamp((-.44*u-.58*v+.59*z+.20)/1.23);
      // Luminous volume beneath a slimmer, darker crescent at lower right.
      lights.push(.10+.29*diffuse+.14*(1-r*r));
      const salt=.22*Math.exp(-((u+.30)**2/.052+(v+.39)**2/.028));
      const rim=.17*Math.pow(r,6)*clamp(.55-.6*u-.38*v);
      // A crooked seam of silver breaks inside the volume, rather than a
      // hard specular dot on the surface of a glass bead.
      const seam=v+.10+.28*u+.13*Math.sin(3.7*u+.4);
      const ember=.32*Math.exp(-seam*seam/.028-(u+.17)**2/.32);
      gleams.push(salt+rim+ember);
      // The dark side dissolves into the robe; no closed metallic contour.
      const edge=clamp((r-.48)/.52), dim=clamp(.72*u+.69*v+.32);
      const density=.83+.06*(1-r)-edge*edge*(.26+.45*dim);
      alpha.push(Math.round(255*clamp((1.013-r)*34)*density));
      ids.push((y*N+x)*4);
    }
    geometry={ids:new Uint16Array(ids),us:new Float32Array(us),rows:new Uint16Array(rows),lights:new Float32Array(lights),gleams:new Float32Array(gleams),alpha:new Uint8Array(alpha)};
  }
  // Halo and soft debossed undertone are painted once per active realm.
  function makeLayer(ctx, version) {
    const c=ink[version], ref=ctx.canvas, host=surface(ref,128), h=host.getContext("2d");
    const core=surface(ref,N), s=core.getContext("2d");
    h.translate(64,64);
    const glow=h.createRadialGradient(-1,0,1,0,0,47);
    for (const [t,a] of [[0,.40],[.22,.37],[.42,.29],[.59,.17],[.77,.055],[.91,.014],[1,0]]) glow.addColorStop(t,rgba(c.mist,a));
    h.fillStyle=glow; h.fillRect(-48,-48,96,96);
    // Borrow a small patch of cloth for the radiance: offset transparent
    // washes sit outside the nucleus with no ring or hard painted outline.
    for (const [x,y,rx,ry,turn,strength] of [[-9,-5,27,15,-.64,.23],[8,4,24,10,-.72,.18],[-8,7,16,12,.38,.12]]) {
      h.save();h.translate(x,y);h.rotate(turn);h.scale(rx,ry);
      const wash=h.createRadialGradient(0,0,0,0,0,1);
      wash.addColorStop(0,rgba(c.light,strength));wash.addColorStop(.48,rgba(c.light,strength*.55));wash.addColorStop(1,rgba(c.light,0));
      h.fillStyle=wash;h.fillRect(-1,-1,2,2);h.restore();
    }
    const ground=h.createRadialGradient(1,1,13,1,2,27);
    ground.addColorStop(0,rgba(c.shadow,0)); ground.addColorStop(.48,rgba(c.shadow,.075)); ground.addColorStop(1,rgba(c.shadow,0));
    h.fillStyle=ground; h.fillRect(-29,-27,58,59);
    const varnish=ctx.createLinearGradient(-15,25,9,-35);
    varnish.addColorStop(0,rgba(c.vein,.18)); varnish.addColorStop(.38,rgba(c.light,.75));
    varnish.addColorStop(.62,rgba(c.mist,.55)); varnish.addColorStop(1,rgba(c.light,.07));
    return {core,s,pixels:s.createImageData(N,N),lut:ramp(c),halo:host,varnish};
  }

  function pearl(layer,a,p) {
    const {ids,us,rows,lights,gleams,alpha}=geometry;
    const d=layer.pixels.data, lut=layer.lut, shift=p*TX;
    const breath=.50+.50*Math.cos(a), second=TX*(.735-.033*Math.sin(a));
    for (let i=0;i<ids.length;i++) {
      const ax=us[i]+shift, ai=Math.floor(ax), f=ax-ai, row=rows[i];
      const a0=field[row+(ai&255)], a1=field[row+((ai+1)&255)];
      const bx=us[i]-shift+second, bi=Math.floor(bx), bfrac=bx-bi;
      const b0=field[row+(bi&255)], b1=field[row+((bi+1)&255)];
      const flow=(a0+(a1-a0)*f)/255, deep=(b0+(b1-b0)*bfrac)/255;
      const intensity=lights[i]+gleams[i]*(.76+.35*deep+.13*breath)+(.32+.08*breath)*flow+.146*deep;
      const l=Math.round(255*clamp(intensity))*3, o=ids[i];
      d[o]=lut[l]; d[o+1]=lut[l+1]; d[o+2]=lut[l+2]; d[o+3]=alpha[i];
    }
    layer.s.putImageData(layer.pixels,0,0);
  }
  function silk(ctx,v,a,pigment) {
    const [x0,y0,x1,y1,x2,y2,x3,y3,x4,y4,x5,y5,x6,y6,w,seed]=v;
    const wave=Math.sin(a+seed), lag=Math.sin(a+seed-.9), tip=1.8*wave, w1=w*(1+.16*lag);
    ctx.beginPath(); ctx.moveTo(x0,y0);
    ctx.bezierCurveTo(x1-w1*.5,y1+lag,x2-w1*.65,y2+wave,x3,y3);
    ctx.bezierCurveTo(x4+tip*.26,y4,x5+tip*.8,y5-lag,x6+tip,y6+lag);
    ctx.bezierCurveTo(x5+tip*.8+.32*w1,y5-lag+1,x4+tip*.26+.65*w1,y4+1,x3+.45*w1,y3+.55);
    ctx.bezierCurveTo(x2+w1,y2+wave+1.6,x1+w1,y1+lag+.6,x0,y0);
    ctx.fillStyle=pigment;ctx.fill();
  }
  function draw(ctx, phase=0, realm="mortal") {
    if (!ctx || !ctx.canvas || !ctx.canvas.width || !ctx.canvas.height) return;
    const n=Number.isFinite(phase)?phase-Math.floor(phase):0, a=n*TAU;
    const name=String(realm).toLowerCase();
    const band=name.includes("nascent")?4:name.includes("core")?3:name.includes("foundation")?2:name.includes("refin")?1:0;
    const w=ctx.canvas.width,h=ctx.canvas.height,k=Math.min(w,h)/128, color=ink[band];
    prepare();
    ctx.save();
    try {
      ctx.setTransform(k,0,0,k,w/2,h/2);ctx.imageSmoothingEnabled=true;
      let set=palettes.get(ctx);
      if (!set) {set=[];palettes.set(ctx,set);}
      const layer=set[band]||(set[band]=makeLayer(ctx,band));
      const breath=.5+.5*Math.cos(a);
      ctx.globalAlpha=.80+.20*breath;ctx.drawImage(layer.halo,-64,-64);
      ctx.globalAlpha=1;
      for (let i=0;i<sweeps.length;i++) silk(ctx,sweeps[i],a,layer.varnish);
      // Two washes breathe out of phase; both are 2π-periodic, including
      // position, opacity and rotation at the loop boundary. No frame reset.
      const dye="rgb("+color.vein.join(",")+")";
      for(let j=0;j<2;j++){
        const v=a+j*Math.PI, b=.5+.5*Math.sin(v), sign=j?-1:1;
        mark(ctx,"silk",sign*(9+3*b),-5-2*b,20+4*b,33+5*b,
          sign*(.52+.14*Math.cos(v))+(j?0:Math.PI),.19+.19*b,dye);
      }
      pearl(layer,a,n);
      ctx.drawImage(layer.core,-22,-22,44,44);
      mark(ctx,"pearl",0,0,42,42,-.08+.055*Math.sin(a),.56+.12*breath,"rgb("+color.light.join(",")+")");
      // A few suspended inklings catch light separately, then sink back.
      for(let i=0;i<3;i++){
        const v=a+i*2.12, q=.5+.5*Math.sin(v);
        const x=[-21,15,-12][i]+2.2*Math.sin(v), y=[-16,-24,23][i]+2.5*Math.cos(v);
        ctx.fillStyle=rgba(color.light,.09+.31*q*q);
        ctx.beginPath();ctx.ellipse(x,y,.54+.38*q,.78+.55*q,-.58,0,TAU);ctx.fill();
      }
    } finally {ctx.restore();}
  }
  globalThis.DantianInkVfx=Object.freeze({draw});
})();
