/* Original Hall spell graphics. All silhouettes are drawn from closed, seekable
   vector geometry. No image fetches, random state, filters, or extra canvases. */
export const HALL_GRAPHIC_FRAMES = 192;
const LAST = HALL_GRAPHIC_FRAMES - 1;
const TAU = Math.PI * 2;
const unit = n => Math.min(1, Math.max(0,n));
const bend = (a,b,n) => { const t=unit((n-a)/(b-a)); return t*t*(3-2*t); };
const lerp = (a,b,t) => a+(b-a)*t;
const easeOut = t => 1-(1-t)*(1-t)*(1-t);
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));

const DEFAULT = {
  light:[249,218,164], mid:[177,141,96], dark:[28,32,34],
  paper:[222,208,181], smoke:[83,83,75]
};
function readColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const hex=value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex) {
    const full=hex.length===3 ? hex.replace(/./g,c=>c+c) : hex;
    return [0,2,4].map(i=>parseInt(full.slice(i,i+2),16));
  }
  const rgb=value.match(/^rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)/i);
  return rgb ? rgb.slice(1,4).map(n=>clamp(+n,0,255)) : fallback;
}
function pigment(palette) {
  const gold=readColor(palette?.light,DEFAULT.light);
  const ash=readColor(palette?.mid,DEFAULT.mid);
  const ink=readColor(palette?.dark,DEFAULT.dark);
  const blend=(a,b,f)=>a.map((n,i)=>Math.round(lerp(n,b[i],f)));
  return {
    light:blend(DEFAULT.light,gold,.58),
    mid:blend(DEFAULT.mid,ash,.65),
    dark:blend(DEFAULT.dark,ink,.37),
    paper:blend(DEFAULT.paper,gold,.29),
    smoke:blend(DEFAULT.smoke,ash,.34)
  };
}
const rgba = ([r,g,b],a) => "rgba("+r+","+g+","+b+","+unit(a)+")";
function gradient(ctx,x0,y0,x1,y1,stops) {
  const g=ctx.createLinearGradient(x0,y0,x1,y1);
  for (const [p,c,a] of stops) g.addColorStop(p,rgba(c,a));
  return g;
}
function closed(ctx, pts) {
  const tail=pts[pts.length-1], head=pts[0];
  ctx.moveTo((head[0]+tail[0])*.5,(head[1]+tail[1])*.5);
  for (let i=0;i<pts.length;i++) {
    const p=pts[i], next=pts[(i+1)%pts.length];
    ctx.quadraticCurveTo(p[0],p[1],(p[0]+next[0])*.5,(p[1]+next[1])*.5);
  }
  ctx.closePath();
}
function aperture(ctx,x,y,rx,ry,turn) {
  const c=Math.cos(turn), s=Math.sin(turn);
  ctx.moveTo(x+c*rx,y+s*rx);
  ctx.ellipse(x,y,rx,ry,turn,0,TAU);
  ctx.closePath();
}

/* A brush pull is a moving filled silhouette, not a stroke with a blur. Shape,
   twist, cross section and scallop frequencies evolve independently. */
function knot(style,u) {
  const {x,y,rx,ry,start,sweep,seed,turn,spread}=style;
  const a=start+sweep*u;
  const rough=spread*(.43*Math.sin(u*15.4+turn*2.1+seed)
    +.23*Math.sin(u*35.7-turn*2.9+seed*.51));
  const px=x+Math.cos(a)*rx*(1+rough);
  const py=y+Math.sin(a)*ry*(1+rough)+spread*.15*Math.sin(u*10.8+turn);
  return [px,py];
}
function crossSection(style,u) {
  const p=knot(style,u);
  const a=knot(style,Math.max(0,u-.014)), b=knot(style,Math.min(1,u+.014));
  const dx=b[0]-a[0],dy=b[1]-a[1],hyp=Math.hypot(dx,dy)||1;
  const taper=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.53);
  const roll=.73+.20*Math.sin(u*13.7-style.turn*2.7+style.seed)
    +.081*Math.sin(u*30.1+style.turn*3.6+style.seed*.84);
  return [p[0],p[1],-dy/hyp,dx/hyp,style.thick*(.035+.965*taper)*roll];
}
function brush(ctx,style,fill,alpha,{inner=false,holes=false}={}) {
  if (alpha<.009 || style.thick<.002) return;
  const out=[], inside=[], sections=18;
  for (let i=0;i<=sections;i++) {
    const u=i/sections;
    const [x,y,nx,ny,w]=crossSection(style,u);
    if (inner) {
      const offset=.12+.28*Math.sin(u*8.8+style.turn+style.seed*.64);
      const width=w*(.31+.16*Math.sin(u*15.9-style.turn*1.7));
      out.push([x+nx*w*offset+nx*width,y+ny*w*offset+ny*width]);
      inside.push([x+nx*w*offset-nx*width,y+ny*w*offset-ny*width]);
    } else {
      const rough=.22*Math.sin(u*25.4+style.seed+style.turn*3)
        +.09*Math.sin(u*55.3-style.seed-style.turn*5);
      const r=w*(1+rough), l=w*(.71-rough*.55);
      out.push([x+nx*r,y+ny*r]);
      inside.push([x-nx*l,y-ny*l]);
    }
  }
  ctx.beginPath();
  closed(ctx,out.concat(inside.reverse()));
  if (holes) {
    const shifts=[.35+.045*Math.sin(style.turn*2+style.seed),.66-.05*Math.sin(style.turn*2.4+style.seed)];
    for (const [i,u] of shifts.entries()) {
      const [x,y,nx,ny,w]=crossSection(style,u);
      const len=Math.max(.006,Math.min(.051,w*(1.03-i*.24)));
      aperture(ctx,x-nx*w*.08,y-ny*w*.08,len,w*(i?.195:.24),Math.atan2(-nx,ny));
    }
  }
  ctx.globalAlpha=alpha;
  ctx.fillStyle=fill;
  // Only the actual paper/show-through gaps are transparent. Alternate
  // strokes are nested so the mass keeps soft apparent depth.
  ctx.fill(holes ? "evenodd" : "nonzero");
}
const slipPatterns=[
  [-2.97,3.49,.59,.27,-.082,.112,.26],
  [-4.56,3.02,.54,.225,.006,.091,2.84],
  [-2.40,2.89,.46,.30,-.100,.086,5.17],
  [.11,2.91,.57,.101,.083,.083,2.18],
  [-.20,2.47,.44,.116,.111,.061,5.28],
];
function cloudPass(ctx,clock,front,P) {
  const {intake:q,tail,energy,failed,revealed}=clock;
  const grow=bend(.014,.29,q);
  const wind=bend(.045,.89,q);
  const packed=bend(.54,.96,q);
  const sink=failed&&revealed?bend(.01,.56,tail):0;
  const disperse=revealed?bend(0,.81,tail):0;
  const angle=q*3.8+wind*.58+Math.sin(q*TAU*1.35)*.15;
  const squeeze=1-.41*packed;
  const hold=failed?1-.49*sink:1-.18*disperse;
  const pressX=lerp(.012,-.004,bend(.47,1,q));
  const opacity=energy*(1-bend(.79,.999,tail));
  const strands=front ? [3,4] : [0,1,2];
  for (const i of strands) {
    const [start,sweep,rx,ry,y,thick,seed]=slipPatterns[i];
    const delay=bend(i===0?.025:i===1?.10:i===2?.18:i===3?.105:.22,
      i===0?.25:i===1?.39:i===2?.49:i===3?.37:.53,q);
    if (delay<.003) continue;
    const side=i%2===0?1:-1;
    const drift=front?.085:.16;
    const motion=q*1.13+tail*.58+seed*.14;
    const style={
      x:pressX+(1-packed)*drift*Math.sin(angle+seed)*(.52+.48*grow)+
         (revealed?side*(failed?.035:.105)*disperse:0),
      y:y+Math.sin(motion*2.1)*.017*(1-packed)
        +(failed?sink*.22:disperse*.10),
      rx:rx*(.82+.18*grow)*squeeze*hold*(1+.30*disperse),
      ry:ry*(.65+.35*grow)*(1-.35*packed)*(1-.76*sink),
      start:start+(front?.19:.68)*angle*side+Math.sin(q*13+seed)*.15*(1-packed),
      sweep:changingSweep(sweep,packed,i,q),
      thick:thick*(.57+.43*grow)*(1+.18*packed)*hold*(1-.20*disperse),
      seed,turn:motion,spread:lerp(.085,.16,grow)*(1-.48*packed)
    };
    const weight=opacity*delay*(front?(i===3?.79:.53):(i===0?.86:i===1?.83:.64));
    const fill=gradient(ctx,-style.rx*.74,style.y-style.ry*.64,style.rx*.74,style.y+style.ry*.74,[
      [0,P.dark,.19],[.15,P.dark,.89],[.34,P.smoke,.75],[.49,P.dark,.94],
      [.66,P.mid,.74],[.83,P.dark,.89],[1,P.dark,.25]
    ]);
    brush(ctx,style,fill,weight,{holes:true});
    const glaze=gradient(ctx,style.rx*.69,style.y-style.ry*.48,-style.rx*.52,style.y+style.ry*.61,[
      [0,P.paper,0],[.14,P.mid,.37],[.36,P.paper,.68],[.52,P.dark,.26],
      [.69,P.light,.57],[.85,P.paper,.25],[1,P.mid,0]
    ]);
    const veins={...style,rx:style.rx*.94,y:style.y-.011,sweep:style.sweep*.88,thick:style.thick*.72};
    brush(ctx,veins,glaze,weight*.82,{inner:true});
  }
}
function changingSweep(sweep,packed,i,q) {
  return sweep+packed*(i<3?.50:.31)+.23*Math.sin(q*9.7+i*1.04)*(1-packed);
}

/* A cloud body has an irregular pigment edge and several smaller internal
   deposits. Clouds do not share an evenly blurred circular outline. */
function cloud(ctx,{x,y,w,h,seed,age,alpha,hot},P) {
  if (alpha<.008 || w<.002 || h<.002) return;
  const shape=[];
  for (let i=0;i<17;i++) {
    const a=TAU*i/17;
    const n=1+.17*Math.sin(a*3+seed+age*2.4)+.115*Math.sin(a*6-seed*1.7-age*3.3)
      +.07*Math.cos(a*9+seed*.61+age*3.6);
    shape.push([x+Math.cos(a)*w*n,y+Math.sin(a)*h*n]);
  }
  const fog=ctx.createRadialGradient(x-w*.20,y-h*.27,w*.018,x,y,Math.max(w,h)*1.19);
  fog.addColorStop(0,rgba(hot?P.paper:P.dark,hot?.83:.89));
  fog.addColorStop(.32,rgba(hot?P.mid:P.smoke,.74));
  fog.addColorStop(.65,rgba(P.dark,.57));
  fog.addColorStop(1,rgba(P.dark,0));
  ctx.beginPath(); closed(ctx,shape);
  ctx.globalAlpha=alpha; ctx.fillStyle=fog; ctx.fill();
  if (alpha>.14 && hot) {
    ctx.beginPath();
    closed(ctx,[
      [x-w*.77,y-h*.16],[x-w*.34,y-h*.50],[x+w*.20,y-h*.55],
      [x+w*.60,y-h*.12],[x+w*.16,y-h*.18],[x-w*.19,y+h*.02]
    ]);
    ctx.globalAlpha=alpha*.36; ctx.fillStyle=rgba(P.paper,.74); ctx.fill();
  }
}

/* Gemini's two-lobed ink gesture begins with a hanging drop. The moving
   narrow waist and offset lobes produce a real silhouette change as the
   drop compresses. Rear only, so the sitter stays readable. */
function splitGourd(ctx,clock,P) {
  const {intake:q,tail,failed,revealed,energy}=clock;
  const show=bend(.035,.32,q)*(revealed?1-bend(0,failed?.38:.18,tail):1);
  if (show<.008) return;
  const gather=bend(.13,.78,q);
  const neck=bend(.46,.95,q);
  const gravity=failed&&revealed?bend(.01,.56,tail):0;
  // Keep the upper wash beside the shoulder where the rear plane remains
  // visible, then curl the heavier lower lobe back to the fixed waist.
  const retention=bend(.38,.87,q);
  const x=lerp(-.244,-.090,gather)+.022*Math.sin(q*10)-.150*retention;
  const top=lerp(-.472,-.145,gather)+gravity*.27;
  const height=lerp(.447,.234,gather)*(1-.56*gravity);
  const width=lerp(.129,.162,bend(.14,.73,q))*(1-.27*neck);
  const spine=u=>x+(height*lerp(.30,-.045,gather)*u
    +.036*Math.sin((u*.96+q*.26)*TAU)*(1-.38*neck)
    +.102*neck*bend(.43,.89,u));
  const near=[],far=[];
  for(let i=0;i<=22;i++){
    const u=i/22;
    const taper=Math.pow(Math.max(0,Math.sin(u*Math.PI)),.64);
    const belly=Math.exp(-Math.pow((u-.72)/.243,2));
    const shoulder=Math.exp(-Math.pow((u-.265)/.153,2));
    const rough=.091*Math.sin(u*39-q*8.4)+.052*Math.sin(u*61+q*11.7);
    const profile=(.15+1.06*belly+shoulder*(.13+.86*neck)+rough)*taper;
    const px=spine(u),py=top+height*u;
    near.push([px+width*profile*(.77+.22*Math.sin(q*9.6+u*TAU)),py]);
    far.push([px-width*profile*(1.12+.13*Math.sin(q*11.3-u*8.2)),py]);
  }
  ctx.beginPath();closed(ctx,near.concat(far.reverse()));
  if(neck>.11) {
    aperture(ctx,spine(.30)-width*.045,top+height*.30,width*.097*neck,height*.040*neck,-.42);
    aperture(ctx,spine(.73)-width*.070,top+height*.73,width*.22*neck,height*.063*neck,.73);
  }
  ctx.globalAlpha=show*energy*.82;
  ctx.fillStyle=gradient(ctx,x-width*.68,top,x+width*.83,top+height,[
    [0,P.dark,.25],[.22,P.dark,.82],[.39,P.smoke,.91],[.53,P.mid,.63],
    [.62,P.dark,.95],[.78,P.smoke,.77],[.91,P.dark,.74],[1,P.dark,.12]
  ]);
  ctx.fill("evenodd");
  cloud(ctx,{x:lerp(x,spine(.71),retention)-width*.23,y:top+height*.71,w:width*.46,h:height*.114,
    seed:7.83,age:q*1.31,alpha:show*energy*.54,hot:true},P);
}

function fan(ctx,clock,P) {
  const {tail,major}=clock;
  if (!major || tail>.44) return;
  const flare=(.58+.42*bend(0,.075,tail))*(1-bend(.16,.43,tail));
  const extension=easeOut(unit(tail/.27));
  for (const side of [-1,1]) {
    const lean=side*(.13+.053*extension);
    const span=lerp(.25,side<0?.68:.57,extension);
    const lift=lerp(.15,side<0?.38:.31,extension);
    const shape=[
      [lean*.22,-.018],[lean*.89,-.094],[side*(span*.42),-lift*.53],
      [side*(span*.72),-lift*.73],[side*span,-lift*.93],
      [side*(span*.93),-lift*.57],[side*(span*.68),-lift*.30],
      [side*(span*.96),-lift*.43],[side*(span*.75),-lift*.092],
      [side*(span*.45),.014],[lean*.19,.041]
    ];
    ctx.beginPath();closed(ctx,shape);
    const g=gradient(ctx,lean*.15,.015,side*span,-lift,[
      [0,P.light,.65],[.21,P.dark,.95],[.40,P.smoke,.95],
      [.53,P.paper,.82],[.67,P.dark,.92],[.82,P.mid,.65],[1,P.dark,.03]
    ]);
    ctx.globalAlpha=flare*.91;ctx.fillStyle=g;ctx.fill();
    for(let i=0;i<3;i++){
      const n=i+1;
      cloud(ctx,{x:side*span*(.35+.17*n),y:-lift*(.24+.153*n),
        w:(.067+.021*n)*(1+.26*extension),h:.024+.011*n,seed:(side+4)*n*.74,
        age:tail*1.8,alpha:flare*(.46-.041*n),hot:i!==1},P);
    }
  }
}
function releaseFloor(ctx,clock,front,floor,P) {
  const {tail,major}=clock;
  // Major releases throw a dense leading mass into the bay, then the
  // outermost pigment continues more slowly across the stone. A minor
  // uses only the original smaller arc and never acquires this impulse.
  const travel=major
    ? .76*easeOut(unit(tail/.43))+.24*bend(.08,.85,tail)
    : easeOut(unit(tail/.75));
  const initial=bend(0,.095,tail);
  const strength=major
    ? (.74+.26*initial)*(1-bend(.28,.98,tail))
    : (.56+.44*initial)*(1-bend(.24,.97,tail));
  if (strength<.008) return;
  const span=major?lerp(.23,.89,travel):lerp(.11,.55,travel);
  const depth=lerp(.038,major?.117:.102,travel)*(1-.56*bend(.41,1,tail));
  // The two arcs belong to one perspective-flattened floor event. Their
  // differing path erosion is what breaks the annulus into discrete waves.
  const turns=front ? [0.046,1.13,2.19] : [3.11,4.18,5.27];
  const layerGain=major?(front?1:.86):(front?.93:.72);
  for (const [i,start] of turns.entries()) {
    const style={x:.011*Math.sin(tail*6+i*.46),y:floor-.013*(1-travel),
      rx:span*(1+.042*Math.sin(i*6.1+tail*5)),ry:depth*(.91+.076*i),
      start:start+(i===1?-.018:.041)*Math.sin(tail*9+i),
      sweep:1.12+.21*Math.sin(i*1.9-tail*5.1),
      thick:(major?lerp(.061,.083,initial):lerp(.035,.052,initial))*(1-.76*tail)*(front?1:.79),
      seed:5.1+i*1.78+(front?0:3.5),turn:tail*2.9,spread:.16-.07*travel};
    const fill=gradient(ctx,-span*.78,floor-depth*.7,span*.6,floor+depth,major?[
      [0,P.dark,.41],[.17,P.dark,.96],[.37,P.smoke,.94],[.49,P.paper,.87],
      [.59,P.mid,.86],[.69,P.dark,.97],[.85,P.smoke,.88],[1,P.dark,.29]
    ]:[
      [0,P.dark,.31],[.16,P.dark,.88],[.38,P.mid,.79],
      [.54,P.light,.86],[.63,P.smoke,.91],[.78,P.dark,.81],[1,P.dark,.22]
    ]);
    brush(ctx,style,fill,strength*layerGain,{holes:true});
    if (initial>.1) brush(ctx,{...style,ry:style.ry*.92,y:style.y-.011,sweep:style.sweep*.93},
      rgba(P.paper,major?.77:.82),strength*layerGain*(major?.67:.78),{inner:true});
  }
  // Broader pigment banks bridge the moving cut silhouettes rather than
  // resolving to a smooth ring with a single uniform outline.
  for (let i=0;i<5;i++) {
    const n=i/4, side=front?1:-1;
    const a=(front?.27:3.41)+n*2.51+(i%2?.091:-.08)*travel;
    const lobes=.43+.57*bend(.01,.14+(.025*i),tail);
    cloud(ctx,{x:Math.cos(a)*span*.97,
      y:floor+Math.sin(a)*depth+side*.014*travel,
      w:((major?.061:.042)+(major?.035:.028)*Math.sin(n*3.14))*(1+.42*travel),
      h:((major?.025:.019)+(major?.013:.010)*Math.sin(n*3.14))*(1-.43*tail),
      seed:4.7+i*2.2+side,age:tail*3,
      alpha:strength*lobes*(major?(front?.76:.64):(front?.65:.53)),hot:i!==1},P);
  }
}
function failureClouds(ctx,clock,front,floor,P) {
  const {tail}=clock;
  const present=bend(.04,.32,tail)*(1-bend(.49,.98,tail));
  if (present<.004) return;
  const fall=bend(.06,.57,tail);
  // Weight drops inward and downward. The small spill cannot form an
  // expanding success ring; each pocket lingers briefly on the stone.
  for(let i=0;i<(front?5:4);i++) {
    const p=front?(i-2)/2:(i-1.5)/1.5;
    const wave=Math.sin(i*2.64);
    cloud(ctx,{
      x:p*(.25-.12*fall+.051*bend(.62,.9,tail))+.020*wave*fall,
      y:lerp(front?.077:-.044,floor+.019*wave,fall),
      w:(.051+.020*(1-Math.abs(p)))*(.70+.5*fall), h:(.039+.019*wave)*(1-.51*fall),
      seed:i*3.1+(front?1.7:6.3),age:tail*2.4,alpha:present*(front?.72:.64),hot:false
    },P);
  }
}
const FRACTIONS=Array.from({length:38},(_,i)=>{
  const seed=i+1;
  const val=k=>{const m=Math.sin((seed*23.47+k*91.77)*.71)*40391.111;return m-Math.floor(m);};
  return {n:val(1),a:val(2),b:val(3),c:val(4),d:val(5),e:val(6)};
});
function flecks(ctx,clock,front,floor,P) {
  const {intake:q,tail,failed,revealed,major,energy}=clock;
  const show=energy*(1-bend(.58,.995,tail));
  const drift=revealed?easeOut(tail):0;
  for(let i=(front?21:0);i<(front?38:21);i++) {
    const s=FRACTIONS[i];
    const b=bend(.05+s.a*.32,.20+s.a*.42,q);
    const a=s.n*TAU+q*(1.6+s.b*2.9)+Math.sin(q*9.3+s.e*TAU)*.23;
    const r=lerp(.58,.18,bend(.1,.98,q))*(.43+s.c*.74);
    const force=revealed&&!failed ? (.16+s.b*.30)*(major?1:.87)*drift : 0;
    const x=Math.cos(a)*(r+force)+.09*(1-q)*Math.sin(s.a*TAU);
    const y=front
      ? Math.min(floor+.045,lerp(.034,floor*.84,s.d)+Math.sin(a)*r*.12+drift*.061)
      : Math.sin(a)*(r+force)*.68+(failed?drift*floor*.78:drift*.065);
    if ((i%4===3 && s.d+q*.80<.8)||b<.02) continue;
    const shine=failed&&revealed ? false : i%4===0||front&&i%5===1;
    const scale=(.0019+.0048*s.e*s.e)*(revealed&&!failed?1+drift*.71:1);
    const length=scale*(1.24+s.a*.89);
    const op=b*show*(.25+s.b*.55)*(shine?.88:.58)*(1-.35*drift);
    if (op<.017) continue;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(a+s.a*6+drift*2);
    ctx.beginPath();
    ctx.moveTo(-length,-scale*.10);
    ctx.quadraticCurveTo(-scale*.53,-scale*.90,scale*.35,-scale*.69);
    ctx.lineTo(length,scale*.09);
    ctx.quadraticCurveTo(scale*.38,scale*.7,-scale*.24,scale*.68);
    ctx.closePath();
    ctx.fillStyle=rgba(shine?P.paper:i%3===0?P.smoke:P.dark,1);
    ctx.globalAlpha=op;ctx.fill();
    ctx.restore();
  }
}

/* Coordinates are in caller canvas units. Caller owns clearing, layer order,
   timebase, reduced motion and the explicit reveal decision; this routine
   can paint any frame out of order with the same result. */
export function drawHallBreakthroughGraphics(ctx,{
  layer,x,y,radius,frame,kind="major",palette,
  revealFrame=Math.round(LAST*.78),revealed,floorY
}={}) {
  if (!ctx || ![x,y,radius,frame].every(Number.isFinite) || radius<=0 ||
    (layer!=="rear"&&layer!=="front")) return;
  const f=clamp(Math.floor(frame),0,LAST);
  const gate=Number.isFinite(revealFrame)?clamp(revealFrame,1,LAST-1):Math.round(LAST*.78);
  const released=typeof revealed==="boolean"?revealed:f>=gate;
  const intake=released?1:unit(Math.min(f,gate-.001)/gate);
  const tail=released?unit((f-gate)/(LAST-gate)):0;
  if (f===0 || tail===1) return;
  const failed=kind==="failure", major=kind==="major";
  const energy=bend(.01,.25,intake)*(released?1-bend(.53,.99,tail):1);
  if (energy<.004) return;
  const front=layer==="front";
  const floor=Number.isFinite(floorY)?clamp((floorY-y)/radius,.066,.42):.22;
  const clock={intake,tail,failed,major,revealed:released,energy};
  const P=pigment(palette);
  ctx.save();
  try {
    ctx.translate(x,y); ctx.scale(radius,radius);
    ctx.globalCompositeOperation="source-over";
    if (front) {
      // Even the tightest pressure cannot climb over the sitter's chest.
      ctx.beginPath();
      ctx.rect(-1.1,-.092,2.2,1.1);
      ctx.clip();
    }
    if (!front) splitGourd(ctx,clock,P);
    if (released&&!failed&&!front) fan(ctx,clock,P);
    if (released&&!failed) releaseFloor(ctx,clock,front,floor,P);
    cloudPass(ctx,clock,front,P);
    if (released&&failed) failureClouds(ctx,clock,front,floor,P);
    flecks(ctx,clock,front,floor,P);
  } finally { ctx.restore(); }
}
