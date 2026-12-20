/* A seekable Hall ceremony. Four separate wet-ink paths and the release
   sculpture are original Canvas2D geometry: no sprites or readbacks. */
export const HALL_GRAPHIC_FRAMES = 192;
const LAST = HALL_GRAPHIC_FRAMES - 1, PI = Math.PI, TAU = PI * 2;
const FIRST_CONTACT = .512, INK_SPENT = .944;
const VORTEX_EDGE=.460, VORTEX_THROAT=.105, VORTEX_SWEEP=.635;
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const unit = v => clamp(v,0,1);
const lerp = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,x) => { const t=unit((x-a)/(b-a)); return t*t*(3-2*t); };
const out = t => 1-(1-unit(t))**3;
const fract = x => x-Math.floor(x);
const seed = (i,k=0) => fract(Math.sin(i*187.91+k*29.818+9.34)*40792.136);
const color=(a,b,t)=>a.map((x,i)=>Math.round(lerp(x,b[i],t)));
const rgba=(c,a=1)=>"rgba("+c.join(",")+","+unit(a)+")";
const IVORY = [255,248,226], GILT = [196,165,106], VOID = [23,21,24];
const palettes={
  mortal:[[25,25,25],[58,58,58],[137,137,137],[212,212,212],[245,245,245]],
  refinement:[[13,37,25],[29,74,51],[75,151,98],[151,210,138],[219,245,190]],
  foundation:[[21,30,65],[42,76,106],[88,141,185],[164,219,238],[221,245,253]],
  core:[[26,19,48],[65,39,100],[126,82,173],[194,155,232],[242,220,255]],
  nascent:[[40,21,32],[89,35,67],[162,72,101],[233,132,162],[255,219,226]]
};
const palette=id=>palettes[Object.hasOwn(palettes,id)?id:"mortal"];
function linear(ctx,x,y,xx,yy,stops){
  const g=ctx.createLinearGradient(x,y,xx,yy);
  for(const [at,c,a] of stops)g.addColorStop(at,rgba(c,a));
  return g;
}
function radial(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [at,c,a] of stops)g.addColorStop(at,rgba(c,a));
  return g;
}
function fill(ctx,p,a=1){
  if(a<=0)return;
  ctx.fillStyle=p;ctx.globalAlpha=unit(a);ctx.fill();
}
function points(ctx,arr){
  ctx.beginPath();ctx.moveTo(...arr[0]);for(let i=1;i<arr.length;i++)ctx.lineTo(...arr[i]);ctx.closePath();
}
function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);}
function faceted(ctx,arr,c,a=1){points(ctx,arr);fill(ctx,rgba(c),a);}
function curve(ctx,arr,reverse=false){
  const q=reverse?arr.slice().reverse():arr;
  for(let i=0;i<q.length-1;i++){
    const a=q[Math.max(i-1,0)],b=q[i],c=q[i+1],d=q[Math.min(i+2,q.length-1)];
    ctx.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,
      c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]);
  }
}
function band(ctx,a,b){
  ctx.beginPath();ctx.moveTo(...a[0]);curve(ctx,a);ctx.lineTo(...b[b.length-1]);curve(ctx,b,true);ctx.closePath();
}
const ellipse=(a,r,sy=.66,tilt=-.14)=>{
  const x=Math.cos(a)*r,y=Math.sin(a)*r*sy;
  return [x*Math.cos(tilt)-y*Math.sin(tilt),x*Math.sin(tilt)+y*Math.cos(tilt)];
};
function smoothSamples(start,end,n,fn){
  return Array.from({length:n+1},(_,j)=>fn(lerp(start,end,j/n)));
}
function orbitBand(ctx,start,end,r,w,sy=.66,tilt=-.14,ripple=0){
  const half=(a,j)=>Math.max(.0005,w*.5*(.29+.71*Math.sin(PI*j)**.64));
  const arc=(j,side)=>{
    const a=lerp(start,end,j),rr=r+ripple*(Math.sin(a*5+.3)+.52*Math.sin(a*9-1.2));
    return ellipse(a,rr+side*half(a,j),sy,tilt);
  };
  band(ctx,smoothSamples(0,1,7,j=>arc(j,1)),smoothSamples(0,1,7,j=>arc(j,-1)));
}

/* True reveal gate first; both results share identical sampled charge art.
   "carpet" remains the visibility key for four independent ink streams. */
export function hallDantianPhases({frame=0,revealFrame=149,revealed,kind="major",durationMs=7800}={}){
  const gate=clamp(revealFrame,1,LAST-1), release=revealed??frame>=gate;
  const q=unit(frame/gate), t=release?unit((frame-gate)/(LAST-gate)):0;
  const failed=release&&kind==="failure", won=release&&!failed, alive=frame>0&&frame<LAST;
  const majorWon=won&&kind==="major", minorWon=won&&kind==="minor";
  const pulse=.72+.28*(.5+.5*Math.cos(TAU*2.8*frame*durationMs/(LAST*1000)));
  const arrive=smooth(.039,.175,q), pull=smooth(.115,FIRST_CONTACT+.035,q);
  const radialLock=1, finish=smooth(.870,INK_SPENT,q), absorbed=q>=INK_SPENT;
  const convergence=.94*smooth(.57,INK_SPENT,q);
  const contact=q>=FIRST_CONTACT;
  const feed=alive&&!release?smooth(FIRST_CONTACT,FIRST_CONTACT+.045,q)*(1-smooth(.795,INK_SPENT,q)):0;
  // The last brush tips cross the pearl's footprint before vanishing;
  // no spent ink may reappear on either side of the result.
  const intake=alive&&!release?arrive*(1-finish):0;
  const caught=smooth(FIRST_CONTACT,.808,q);
  const supply=intake*(1-smooth(.585,.781,q));
  const surface=intake*smooth(.252,.487,q);
  const flow=intake*smooth(.303,.515,q);
  const flash=majorWon&&alive?smooth(.086,.18,t)*(1-smooth(.20,.37,t)):0;
  const settle=minorWon&&alive?smooth(0,.115,t)*(1-smooth(.24,.61,t)):0;
  return {
    q, tail:t, intake, carpet:intake, convergence, failed, majorWon, minorWon,
    supply, surface, flow, pull, caught, contact, feed, radialLock, finish, absorbed, settle,
    minorFlourish:minorWon&&alive?smooth(.01,.135,t)*(1-smooth(.38,.61,t)):0,
    minorGather:minorWon&&alive?smooth(.125,.64,t):0,
    minorKnot:minorWon&&alive?smooth(.18,.34,t)*(1-smooth(.48,.80,t)):0,
    orbit:surface, armSpan:lerp(1.10,.018,convergence),
    glint:alive?caught*pulse:0,
    glow:alive?(release?lerp(.90,.30,smooth(.23,.92,t))*pulse*(.93+.15*settle):
      caught*(.25+.75*smooth(.63,.94,q))*pulse):0,
    dissolve:failed?smooth(.015,.85,t):0,
    dissolveRadius:failed?lerp(.10,.33,smooth(.02,.77,t)):0,
    crack:majorWon&&alive?smooth(.02,.108,t)*(1-smooth(.30,.49,t)):0,
    crackReach:majorWon?out((t-.012)/.28):0,
    flash,
    burst:majorWon&&alive?smooth(.30,.43,t)*(1-smooth(.53,.91,t)):0,
    spread:majorWon?out((t-.28)/.64):0,
    fragments:majorWon&&alive?smooth(.15,.25,t)*(1-smooth(.56,.96,t)):0,
    seal:majorWon&&alive?smooth(.135,.29,t)*(1-smooth(.71,.985,t)):0,
    afterglow:majorWon&&alive?smooth(.66,.76,t)*(1-smooth(.88,1,t)):0,
    // The room falls away while the ink is swallowed, then returns after
    // the decision. There is no branch hint before the real outcome gate.
    dim:alive?.68*(release?1-smooth(majorWon?.27:.10,majorWon?.83:.62,t):smooth(.53,.951,q)):0,
    resolved:majorWon?t>=.66:minorWon&&t>=.19,
    promoted:majorWon&&t>=.66
  };
}

// The sketch gives four inward, clockwise hooks, a broad wet belly and
// a tucked point. The circular guide in the drawing is NOT a painted rail.
// Each fixed path still starts at its own distant Hall source.
const INLETS=[
  {angle:-.920,radius:1.478,delay:.004,sweep:1.03,rake:.11},
  {angle:.870,radius:1.480,delay:.022,sweep:1.14,rake:-.13},
  {angle:2.370,radius:1.432,delay:0,sweep:1.06,rake:-.10},
  {angle:4.110,radius:1.532,delay:.015,sweep:1.17,rake:.09}
];
function roomBound(v,lo,hi){
  const sign=v<0?-1:1, cap=v<0?lo:hi, r=Math.abs(v);
  const shoulder=cap*.88, edge=cap-shoulder;
  return r<=shoulder?v:sign*(shoulder+edge*Math.tanh((r-shoulder)/edge));
}
function farOrigin(L,source){
  const [x,y]=ellipse(source.angle,source.radius,L.sy,L.tilt);
  return [roomBound(x,L.left,L.right),roomBound(y,.83,.656)];
}
function pathBearing(f,r){
  const t=1-unit(r/f.distance), eased=t*t*(3-2*t);
  // The four remote trajectories keep their prior launch and receive the
  // same clockwise steering only once inside the near-waist pocket. Each
  // still has its own dry channel and feeds the same fixed pearl.
  const vortex=VORTEX_SWEEP*(1-smooth(VORTEX_THROAT,VORTEX_EDGE,r));
  return f.angle+f.sweep*(eased+f.rake*eased*(1-eased))+vortex;
}
function inkFaceShift(L,f,r,angle){
  // Shift the whole cross-section of the upper-left path, not its tips
  // separately. The contour rounds the measured west cheek, then rejoins
  // the original route below it while the face mask remains a fail-safe.
  const h=L.head;
  if(f.i!==3||!h)return 0;
  const px=Math.cos(angle)*r, py=Math.sin(angle)*r*L.heightScale;
  const v=Math.abs(py-h.cy)/h.rh;
  if(v>=1.70)return 0;
  const crossSection=Math.min(r*.22,f.width*.83);
  const left=h.cx-h.rw*(.628+.625*(1-smooth(.28,1.27,v)))-crossSection;
  const pull=px-left;
  if(pull<=0)return 0;
  return Math.min(.245,pull)*smooth(0,.052,pull)*(1-smooth(1.16,1.70,v))*
    smooth(.085,.17,r)*(1-smooth(.79,.96,r/f.distance));
}
function wetPoint(L,f,r,side=0){
  const angle=pathBearing(f,r), bend=inkFaceShift(L,f,r,angle);
  if(!side)return [Math.cos(angle)*r-bend,Math.sin(angle)*r];
  const u=unit((r-f.lo)/(f.hi-f.lo)), shape=Math.sin(PI*u**1.03)**.51;
  // The two rims curve together but their pigment pressure is unequal:
  // a heavy convex wash, a less saturated throat, and no metal outline.
  const grain=.88+.114*Math.sin(u*44.1+f.i*1.31-r*8.9+L.q*5.4)
    +.063*Math.sin(u*84.7-f.i*.83+L.q*9.3);
  const pressure=.76+.24*Math.sin(r*3.84+f.i*.71+L.q*15.6)**2;
  const edge=.102*Math.sin(u*18.4+f.i*1.5-L.q*6.8)+.058*Math.sin(u*43.2-f.i);
  const heel=.56+.44*smooth(.065,.41,r);
  const belly=.72+.28*smooth(.19,.70,u);
  const throat=1-smooth(VORTEX_THROAT,VORTEX_EDGE,r);
  const body=Math.min(lerp(.230,.174,throat),f.width*grain*pressure*heel*belly/Math.max(r,.012));
  const offset=clamp(shape*body*side*(1+(.135+edge)*side),-.27,.27);
  return [Math.cos(angle+offset)*r-bend,Math.sin(angle+offset)*r];
}
function wetEdges(L,f,lo,hi,left,right,segments=13){
  return [left,right].map(side=>smoothSamples(lo,hi,segments,r=>wetPoint(L,f,r,side)));
}
function pathStrip(ctx,L,f,lo,hi,left,right,n=11){
  if(hi-lo<.003)return false;
  const mid=(left+right)*.5, half=(right-left)*.5;
  const sides=[-1,1].map(k=>smoothSamples(lo,hi,n,r=>{
    const u=unit((r-lo)/(hi-lo));
    return wetPoint(L,f,r,mid+k*half*(.08+.92*Math.sin(PI*u)**.59));
  }));
  band(ctx,...sides);
  return true;
}
function planOrbit(p,{left=1.024,right=1.024}={},showPath=false,head,heightScale=1){
  const plan={sy:.53,tilt:-.078,q:p.q,left,right,radialLock:1,head,heightScale};
  const streams=INLETS.map((d,i)=>{
    const origin=farOrigin(plan,d), distance=Math.hypot(...origin);
    const axis=origin.map(v=>v/distance);
    const contactAt=FIRST_CONTACT+.67*d.delay;
    const head=smooth(.089+.52*d.delay,contactAt,p.q)**1.18;
    const drain=smooth(.583+.51*d.delay,.928+.005*i,p.q)**1.16;
    const lo=lerp(distance-.127-.026*seed(i,4),.013+.005*seed(i,8),head);
    const hi=Math.max(lo+.007,lerp(distance,.019+.006*seed(i,6),drain));
    const width=(.077+.033*seed(i,2))*(.74+.26*smooth(.13,.37,p.q));
    const gain=p.intake*smooth(.043+d.delay,.148+d.delay,p.q);
    const law={i,lane:i,lo,hi,angle:Math.atan2(axis[1],axis[0]),origin,axis,distance,
      sweep:d.sweep,rake:d.rake,width,gain,head,drain,contacted:p.q>=contactAt};
    const center=smoothSamples(lo,hi,24,r=>wetPoint(plan,law,r));
    const [a,b]=wetEdges(plan,law,lo,hi,-1,1,44);
    const outline=a.concat(b.slice(1,-1).reverse());
    const midpoint=center[12], depth=smooth(-.19,.24,midpoint[1]);
    const path=showPath?smoothSamples(0,distance,48,r=>{
      const [x,y]=wetPoint(plan,law,r);return {r,x,y};
    }):undefined;
    return {...law,center,outline,depth,path};
  });
  const gap=streams.map(({angle},i)=>(streams[(i+1)%4].angle-angle+TAU)%TAU);
  const sources=streams.map(f=>{
    const [x,y]=f.center[14];
    return {id:"hall-source-"+f.i,i:f.i,launch:f.origin,x,y,radius:Math.hypot(x,y),lo:f.lo,hi:f.hi,
      travel:f.head,alpha:f.gain,rear:f.depth<.5};
  });
  const flowMarks=streams.flatMap(f=>Array.from({length:6},(_,j)=>{
    const u=fract(p.q*3.04+f.i*.168+j*.157);
    const t=lerp(f.hi,f.lo,u**1.13);
    const side=-.62+1.19*seed(f.i*6+j,6);
    const [x,y]=wetPoint(plan,f,t,side);
    return {id:f.i+"-"+j,mark:j,fold:f.i,lane:f.i,t,side,cycle:u,x,y};
  }));
  return {...plan,gap,streams,flowMarks,sources};
}
/* Same native-coordinate contours consumed by Canvas; no seam, shared
   floor coat, outer halo, or scattering is part of the moving ink. */
export function hallOrbitLayout(options={}){
  return planOrbit(hallDantianPhases(options),options.room,true);
}
function drawStream(ctx,p,L,f,P){
  // All incoming pigment is on the foreground canvas now; retain the
  // pressure of the previous paired coats without laying a second wash.
  const opacity=f.gain*lerp(.88,.97,f.depth);
  if(opacity<.012)return;
  const [deep,shade,body,rim,light]=P, dark=color(deep,VOID,.14), silver=color(body,rim,.53);
  const mid=f.hi-f.lo, pick=(q,side=0)=>wetPoint(L,f,lerp(f.lo,f.hi,q),side);
  const from=pick(0),to=pick(1),a=pick(.17),b=pick(.85);
  ctx.save();
  // Solid graphite pooling sets the profile. Tapered, notched hems come
  // from the moving position function; shape remains even without glints.
  points(ctx,f.outline);
  fill(ctx,linear(ctx,...from,...to,[[0,body,.44],[.11,shade,.87],[.25,dark,.96],
    [.44,shade,.97],[.64,dark,.98],[.81,body,.90],[.94,shade,.72],[1,body,.21]]),opacity);
  ctx.clip();
  const strip=(lo,hi,l,r)=>pathStrip(ctx,L,f,lerp(f.lo,f.hi,lo),lerp(f.lo,f.hi,hi),l,r);
  // Two uneven pools trade values across the wash. Dim hematite and
  // pewter read as wet pigment, rather than making a chrome cutting edge.
  if(strip(.105,.965,-.84,.31))
    fill(ctx,linear(ctx,...a,...b,[[0,shade,.03],[.19,body,.74],[.37,shade,.86],
      [.61,body,.75],[.80,silver,.56],[1,deep,.06]]),opacity*.84);
  if(strip(.144,.914,.27,.91))
    fill(ctx,linear(ctx,...a,...b,[[0,body,0],[.19,color(body,rim,.24),.71],[.39,deep,.89],
      [.66,shade,.93],[.82,dark,.68],[1,body,.19]]),opacity*.91);
  if(strip(.24,.88,-1.05,-.66))
    fill(ctx,linear(ctx,...a,...b,[[0,deep,0],[.24,deep,.75],[.46,shade,.86],
      [.59,deep,.94],[.81,shade,.55],[1,deep,.04]]),opacity*.78);
  // Traveling marbling: colored, filled slips converge down their OWN
  // current. They vanish inside its clip, never float into the dry space.
  for(const m of L.flowMarks){
    if(m.lane!==f.lane)continue;
    const end=Math.min(f.hi-.014*mid,m.t+mid*(.075+.13*seed(f.i,m.mark+9)));
    if(end-m.t<.003)continue;
    const hue=seed(f.i,m.side+7)>.56?silver:body;
    if(pathStrip(ctx,L,f,m.t,end,m.side-.21,m.side+.20,7)){
      const [x,y]=pick(unit((m.t-f.lo)/mid),m.side);
      fill(ctx,linear(ctx,x,y,...wetPoint(L,f,end,m.side),[
        [0,deep,.06],[.19,shade,.60],[.46,hue,.78],[.69,body,.60],[1,deep,0]]),
        opacity*(.34+.44*Math.sin(PI*m.cycle))*(.86+.14*p.feed));
    }
  }
  const grains=14;
  for(let j=0;j<grains;j++){
    const key=f.i*17+j, r0=.11+.78*seed(key,3);
    const r1=Math.min(.987,r0+.013+.071*seed(key,5)),side=-.96+1.86*seed(key,7);
    if(strip(r0,r1,side-.038,side+.11+.16*seed(key,9)))
      fill(ctx,rgba(j%6===0?color(silver,light,.17):j%3===0?dark:shade),
        opacity*(.23+.36*seed(key,11))*(1-.40*p.dissolve));
  }
  for(let j=0;j<3;j++){
    const key=f.i*3+j, tail=.16+.42*fract(p.q*1.35+key*.173);
    const end=Math.min(.915,tail+.20+.15*seed(key,12));
    const side=-.44+.43*j, w=.034+.032*seed(key,4);
    if(strip(tail,end,side-w,side+w))
      fill(ctx,linear(ctx,...pick(tail,side),...pick(end,side),[[0,shade,0],[.29,body,.45],
        [.49,silver,.64],[.60,body,.43],[.90,body,.23],[1,deep,0]]),opacity*.63);
  }
  ctx.restore();
}
function fadeInkAtHallEdge(ctx,room){
  // Projecting a wide curl against the safe margin can pack its opaque
  // edge into one pixel. Feather only the already-painted distant ink,
  // before the Dantian and release layers are drawn on this canvas.
  ctx.save();
  ctx.globalCompositeOperation="destination-out";
  ctx.globalAlpha=1;
  for(const side of [-1,1]){
    const edge=side<0?-room.left:room.right;
    const interior=edge-side*room.feather;
    ctx.fillStyle=linear(ctx,interior,0,edge,0,[
      [0,VOID,0],[.25,VOID,.12],[.60,VOID,.59],[.86,VOID,.94],[1,VOID,1]]);
    ctx.fillRect(side<0?edge-.06:interior,-.92,room.feather+.06,1.84);
  }
  ctx.restore();
}
function drawWash(ctx,p,P,room,head,heightScale){
  const L=planOrbit(p,room,false,head,heightScale);
  for(const f of L.streams)drawStream(ctx,p,L,f,P);
  if(room)fadeInkAtHallEdge(ctx,room);
}
function inkFaceAperture(face,x,y,radius){
  const measured=face&&[face.x,face.y,face.width,face.height].every(Number.isFinite)&&
    face.width>0&&face.height>0;
  // Canvas backing-pixel registration is supplied by the mounted actor.
  // The fallback is a conservative portrait aperture for direct callers.
  const cx=measured?(face.x+face.width/2-x)/radius:0;
  const cy=measured?(face.y+face.height/2-y)/radius:-.455;
  const guard=clamp(5.0/radius,.010,.040);
  const rw=Math.SQRT2*((measured?face.width/(2*radius):.12)+guard);
  const rh=Math.SQRT2*((measured?face.height/(2*radius):.15)+guard);
  return {cx,cy,rw,rh,measured};
}
function protectFaceFromInk(ctx,{cx,cy,rw,rh}){
  // The full padded rect fits inside the solid ellipse; feather only
  // outside it. The mask erases the incoming ink, never the actor or pearl.
  const edge=1.245, gx=cx/rw, gy=cy/rh;
  ctx.save();
  ctx.scale(rw,rh);
  ctx.globalCompositeOperation="destination-out";ctx.globalAlpha=1;
  ctx.fillStyle=radial(ctx,gx,gy,edge,[[0,VOID,1],[1/edge,VOID,1],
    [.893,VOID,.67],[.957,VOID,.145],[1,VOID,0]]);
  ctx.fillRect(gx-edge,gy-edge,2*edge,2*edge);
  ctx.restore();
}

// Uneven, angular crystal clefts. Stagger their growth and add narrow bright
// bevels next to actual dark wedges; they read before the outward release.
const clefts=[
  [[0,0],[-.061,-.025],[-.143,-.081],[-.228,-.058],[-.330,-.135],[-.462,-.113],[-.650,-.187]],
  [[0,0],[-.028,-.058],[-.074,-.112],[-.067,-.196],[-.151,-.258],[-.169,-.350]],
  [[0,0],[.051,-.035],[.089,-.094],[.169,-.137],[.159,-.211],[.291,-.289],[.389,-.381]],
  [[0,0],[.065,-.003],[.153,-.039],[.211,-.013],[.359,-.084],[.506,-.041],[.741,-.122]],
  [[0,0],[.057,.039],[.160,.055],[.205,.101],[.339,.087],[.530,.156],[.660,.219]],
  [[0,0],[.017,.078],[.071,.116],[.122,.163],[.126,.233],[.234,.307]],
  [[0,0],[-.044,.058],[-.133,.084],[-.136,.153],[-.298,.192],[-.391,.292]],
  [[0,0],[-.078,.009],[-.153,.035],[-.221,.082],[-.367,.076],[-.498,.158],[-.654,.132]]
];
const splinters=[
  [[-.22,-.058],[-.294,-.026],[-.352,-.056],[-.456,-.025]],
  [[.169,-.137],[.201,-.156],[.266,-.131],[.343,-.156]],
  [[.359,-.084],[.392,-.142],[.465,-.166],[.495,-.202]],
  [[.339,.087],[.408,.046],[.456,.066],[.533,.022]],
  [[-.221,.082],[-.257,.118],[-.346,.117],[-.432,.190]],
  [[.126,.233],[.079,.265],[.029,.251],[-.020,.298]]
];
function fracturePath(ctx,path,reach,opacity,P,inset=.009){
  const [deep,shade,body,rim,light]=P;
  const extent=(path.length-1)*unit(reach);
  for(let j=1;j<=Math.ceil(extent);j++){
    const [x,y]=path[j-1], end=path[j];
    const f=unit(extent-j+1),xx=lerp(x,end[0],f),yy=lerp(y,end[1],f);
    const norm=Math.hypot(xx-x,yy-y);if(norm<.0009)continue;
    const dx=(yy-y)/norm,dy=(x-xx)/norm;
    const w=inset*(1-(j-1)/(path.length+.26)),u=w*(j===Math.ceil(extent)?.18:.73);
    const A=[x+dx*w,y+dy*w],B=[xx+dx*u,yy+dy*u],C=[xx-dx*u*.7,yy-dy*u*.7];
    const D=[x-dx*w*1.3,y-dy*w*1.3];
    faceted(ctx,[A,B,C,D],deep,opacity*.94);
    faceted(ctx,[A,B,[xx+dx*u*.37,yy+dy*u*.37],[x+dx*w*.40,y+dy*w*.40]],
      j%3?color(light,IVORY,.30):rim,opacity*.98);
    if(j%2===0){
      faceted(ctx,[A,[x+dx*w*3.1,y+dy*w*3.1],B],body,opacity*.45);
      faceted(ctx,[D,[xx-dx*u*2.7,yy-dy*u*2.7],C],shade,opacity*.43);
    }
  }
}
function drawFracture(ctx,p,P){
  if(p.crack<.006)return;
  for(let i=0;i<clefts.length;i++)
    fracturePath(ctx,clefts[i],p.crackReach*1.20-.036*((i*5)%8),p.crack,P,.0099+seed(i,2)*.004);
  for(let i=0;i<splinters.length;i++)
    fracturePath(ctx,splinters[i],(p.crackReach-.55)*3.4-i*.064,p.crack*.81,P,.0048);
}
function drawFlash(ctx,p,P){
  if(p.flash<.004)return;
  const [deep,,body,rim,light]=P;
  const r=.10+.079*p.flash;
  circle(ctx,0,0,r);
  fill(ctx,radial(ctx,0,0,r,[[0,light,1],[.25,light,.82],[.48,rim,.42],[.74,body,.14],[1,deep,0]]),p.flash*.96);
  // Clipped angled coronet, local to the Dantian, never a viewport flash.
  for(let i=0;i<9;i++){
    const a=i*TAU/9-.11+seed(i,1)*.19;
    const tip=ellipse(a,(.14+seed(i,6)*.24)*(.71+.29*p.flash),.63,-.08);
    const l=ellipse(a-.32,.030+seed(i,2)*.024,.77,-.08);
    const q=ellipse(a+.24,.041+seed(i,9)*.021,.75,-.08);
    const m=ellipse(a+.13,Math.hypot(...tip)*.40,.89,0);
    faceted(ctx,[[0,0],l,tip,m,q],i%4===0?color(IVORY,GILT,.18):IVORY,p.flash*(i%3?.70:.94));
    faceted(ctx,[l,tip,q],light,p.flash*.43);
  }
}
function releaseRibbon(ctx,a,b,crest,width,sy,P,opacity,facets){
  const [deep,shade,body,rim,light]=P, B=color(rim,IVORY,.37);
  orbitBand(ctx,a,b,crest,width,sy,-.095,.010+crest*.011);
  fill(ctx,linear(ctx,-crest,-crest,crest,crest,[[0,deep,.55],[.17,shade,.98],[.35,body,1],
    [.56,B,1],[.68,light,.96],[.79,body,.98],[1,deep,.53]]),opacity*.98);
  orbitBand(ctx,a+.022,b-.035,crest+width*.30,width*.29,sy,-.095,.010+crest*.011);
  fill(ctx,linear(ctx,-crest,-.2,crest,.2,[[0,GILT,.45],[.27,light,.91],[.49,B,.80],[.76,IVORY,.98],[1,rim,.49]]),opacity);
  orbitBand(ctx,a+.09,b-.10,crest-width*.27,width*.22,sy,-.095,.008);
  fill(ctx,rgba(deep,.76),opacity*.81);
  if(facets){
    for(let j=0;j<3;j++){
      const t=lerp(a+.10,b-.10,(j+.55)/3),v=crest+width*.25;
      const A=ellipse(t-.015,v-width*.44,sy,-.095);
      const B=ellipse(t+.042,v+width*.29,sy,-.095);
      const C=ellipse(t+.096,v-width*.09,sy,-.095);
      faceted(ctx,[A,B,C],j%2?IVORY:GILT,opacity*.63);
    }
  }
}
function drawWave(ctx,p,P,front){
  if(p.burst<.007)return;
  const R=lerp(.065,1.035,p.spread), phase=front?-.035:PI-.035, sy=front?.405:.36;
  for(let i=0;i<4;i++){
    const a=phase+i*PI/4+.06+seed(i,2)*.034, b=a+.57+seed(i,6)*.15;
    const width=lerp(.121,.052,p.spread)*(i%2?.77:1.15);
    releaseRibbon(ctx,a,b,R*(.95+(i%3)*.017),width,sy,P,p.burst*(front?1:.80),true);
    releaseRibbon(ctx,a+.09,b+.025,R*(.74+seed(i,8)*.063),width*.48,sy,P,p.burst*(front?.45:.33),false);
  }
}
function drawShards(ctx,p,P,front){
  if(p.fragments<.008)return;
  const [deep,shade,body,rim,light]=P;
  const gl=p.fragments, move=out((p.tail-.15)/.85),fall=smooth(.16,.92,p.tail);
  for(let i=0;i<20;i++){
    const a=(i+.12+.72*seed(i,3))*TAU/20-.37;
    if((Math.sin(a)>.05)!==front)continue;
    const r=lerp(.06,.44+.64*seed(i,8),move);
    const [x,y0]=ellipse(a,r,.55,-.09),y=y0+.026*fall*fall;
    const len=(.012+.048*seed(i,10))*(1-.61*fall),w=len*(.25+.26*seed(i,20));
    const th=a+.68*seed(i,4)+fall*(i%2?.7:-.45);
    const x1=Math.cos(th)*len,y1=Math.sin(th)*len;
    const xx=Math.cos(th+PI/2)*w,yy=Math.sin(th+PI/2)*w;
    const A=[x-x1*.75,y-y1*.75],B=[x+xx,y+yy],C=[x+x1,y+y1],D=[x-xx*.62,y-yy*.62];
    const k=gl*(.50+.49*seed(i,2));
    faceted(ctx,[A,B,C,D],deep,k);
    faceted(ctx,[A,B,C],i%3===0?color(IVORY,GILT,.32):light,k*.94);
    faceted(ctx,[A,C,D],i%3===0?rim:body,k*.77);
    if(i%4===0&&p.tail>.29){
      const e=[x-x1*(2.0+.3*fall),y-y1*(2.0+.3*fall)];
      faceted(ctx,[e,A,[x-xx*.13,y-yy*.13]],light,k*.42);
    }
  }
}
// A thin celestial engraving, drawn in the plane of the floor only after
// the fracture starts. Its eight fixed petal wedges and metal relief are
// original paths, not glyph textures or another loop of incoming ink.
const sealGeometry=(()=>{
  const halves=[];
  for(const front of [false,true]){
    const azimuth=front?0:PI, petal=[], inset=[], gild=[], etch=[];
    const at=(a,r)=>ellipse(a,r,.415,-.085);
    const point=(commands,operation,p)=>commands.push([operation,...p]);
    function ribbon(list,a,b,r,w){
      // Build static smooth Bézier contours once, reused under the current
      // seat transform. The tapered gaps remain visible at portrait scale.
      const commands=list;
      const collect={
        beginPath(){},
        moveTo:(...p)=>commands.push(["moveTo",...p]),
        lineTo:(...p)=>commands.push(["lineTo",...p]),
        bezierCurveTo:(...p)=>commands.push(["bezierCurveTo",...p]),
        closePath:()=>commands.push(["closePath"])
      };
      orbitBand(collect,a,b,r,w,.415,-.085,0);
    }
    for(let i=0;i<4;i++){
      const a=azimuth+(i+.5)*PI/4;
      ribbon(etch,a-.36,a+.36,.522,.012);
      ribbon(etch,a-.28,a+.28,.346,.010);
      ribbon(inset,a-.31,a+.31,.485,.027);
      point(petal,"moveTo",at(a,.401));
      petal.push(["bezierCurveTo",...at(a-.23,.426),...at(a-.13,.541),...at(a,.620)]);
      petal.push(["bezierCurveTo",...at(a+.065,.556),...at(a+.218,.460),...at(a,.401)],["closePath"]);
      point(gild,"moveTo",at(a,.455));
      gild.push(["bezierCurveTo",...at(a-.098,.491),...at(a-.052,.548),...at(a,.586)]);
      gild.push(["bezierCurveTo",...at(a+.051,.532),...at(a+.076,.492),...at(a,.455)],["closePath"]);
      const gap=a+PI/8;
      point(gild,"moveTo",at(gap-.019,.488));point(gild,"lineTo",at(gap,.522));
      point(gild,"lineTo",at(gap+.019,.488));point(gild,"lineTo",at(gap,.453));gild.push(["closePath"]);
    }
    halves.push([etch,petal,inset,gild]);
  }
  return halves;
})();
let sealPaths;
function fillEngraving(ctx,half,pass,paint,alpha){
  if(alpha<.006)return;
  const parts=sealGeometry[half][pass];
  // Path2D is only a cached representation of the same vector commands.
  // Keep the direct Canvas2D path for renderers without Path2D.
  if(typeof globalThis.Path2D==="function"){
    sealPaths??=sealGeometry.map(list=>list.map(commands=>{
      const path=new Path2D();
      for(const [op,...args] of commands)path[op](...args);
      return path;
    }));
    ctx.fillStyle=paint;ctx.globalAlpha=unit(alpha);ctx.fill(sealPaths[half][pass]);
  }else{
    ctx.beginPath();
    for(const [op,...args] of parts)ctx[op](...args);
    fill(ctx,paint,alpha);
  }
}
function drawCelestialSeal(ctx,p,P,front){
  if(p.seal<.007)return;
  const [deep,shade,body,rim,light]=P, half=front?1:0;
  const alpha=p.seal*(front?.88:.86);
  const form=lerp(.66,1,smooth(.135,.51,p.tail));
  ctx.save();ctx.translate(0,.071);ctx.scale(form,form);
  fillEngraving(ctx,half,0,rgba(color(rim,IVORY,.20)),alpha*.72);
  fillEngraving(ctx,half,1,rgba(shade),alpha*.90);
  fillEngraving(ctx,half,2,linear(ctx,-.54,-.17,.54,.17,[[0,body,.58],[.23,rim,.88],
    [.46,light,1],[.67,IVORY,.86],[.85,rim,.87],[1,body,.60]]),alpha);
  fillEngraving(ctx,half,3,rgba(color(GILT,IVORY,.36)),alpha*.88);
  ctx.restore();
}

function drawCalmAfterglow(ctx,p,P){
  if(p.afterglow<.006)return;
  const [deep,,body,rim,light]=P;
  const r=.130+smooth(.70,1,p.tail)*.048;
  ctx.save();ctx.scale(1,.61);
  circle(ctx,0,0,r);
  fill(ctx,radial(ctx,0,0,r,[[0,light,.31],[.31,rim,.33],[.60,body,.16],[1,deep,0]]),p.afterglow*.77);
  ctx.restore();
}

// The small rite belongs to the Dantian, not to the floor. Two interrupted
// spirals press toward the waist, their taper formed in the path itself.
// All three groups have the same commands with or without native Path2D.
const minorMeridian=(()=>{
  const body=[],veins=[],knot=[
    ["moveTo",-.158,.034],
    ["bezierCurveTo",-.099,-.012,-.052,-.049,-.015,-.044],
    ["bezierCurveTo",-.047,-.078,-.051,-.108,-.041,-.132],
    ["bezierCurveTo",-.023,-.086,.004,-.073,.031,-.042],
    ["bezierCurveTo",.064,-.065,.114,-.056,.169,-.031],
    ["bezierCurveTo",.108,-.019,.075,.016,.042,.021],
    ["bezierCurveTo",.052,.049,.045,.075,.021,.101],
    ["bezierCurveTo",.016,.065,-.012,.056,-.023,.029],
    ["bezierCurveTo",-.059,.054,-.112,.044,-.158,.034],
    ["closePath"]
  ];
  function trace(list,a,r,w,start,end,pressure){
    const collect={
      beginPath(){},
      moveTo:(...p)=>list.push(["moveTo",...p]),
      lineTo:(...p)=>list.push(["lineTo",...p]),
      bezierCurveTo:(...p)=>list.push(["bezierCurveTo",...p]),
      closePath:()=>list.push(["closePath"])
    };
    const side=k=>smoothSamples(start,end,11,t=>{
      const angle=a+2.04*t;
      const stem=r*(1-.67*t)+.008*Math.sin(t*TAU);
      const f=(t-start)/(end-start);
      const width=w*Math.sin(PI*f)**.67*(.69+.31*Math.sin(t*9+pressure)**2);
      return [Math.cos(angle)*(stem+(k-.1)*width),Math.sin(angle)*(stem+(k-.1)*width)];
    });
    band(collect,side(1),side(-1));
  }
  for(const [a,r,w,pressure] of [[-.79,.286,.043,.18],[2.31,.308,.046,1.12]]){
    trace(body,a,r,w,0,1,pressure);
    trace(veins,a+.029,r+.010,w*.31,.13,.91,pressure);
  }
  return [body,veins,knot];
})();
let minorPaths;
function fillMinorPath(ctx,index,paint,alpha){
  if(alpha<.008)return;
  const commands=minorMeridian[index];
  if(typeof globalThis.Path2D==="function"){
    minorPaths??=minorMeridian.map(shape=>{
      const path=new Path2D();
      for(const [op,...args] of shape)path[op](...args);
      return path;
    });
    ctx.fillStyle=paint;
    ctx.globalAlpha=unit(alpha);
    ctx.fill(minorPaths[index]);
  }else{
    ctx.beginPath();
    for(const [op,...args] of commands)ctx[op](...args);
    fill(ctx,paint,alpha);
  }
}
function drawMinorMeridian(ctx,p,P){
  const [deep,shade,body,rim,light]=P;
  if(p.minorFlourish>=.008){
    // The plane is shallow enough that rotation cannot reach the face.
    // Contraction and clockwise carriage share the original Hall frame.
    const inner=lerp(1,.35,p.minorGather);
    ctx.save();ctx.translate(0,.020);ctx.scale(inner,inner*.57);ctx.rotate(.16+1.17*p.minorGather);
    const pigment=linear(ctx,-.25,-.070,.23,.100,[[0,shade,.74],[.28,body,1],[.52,rim,.96],
      [.68,body,.94],[.84,rim,.98],[1,shade,.83]]);
    fillMinorPath(ctx,0,pigment,p.minorFlourish*.95);
    fillMinorPath(ctx,1,rgba(light),p.minorFlourish*.81);
    ctx.restore();
  }
  if(p.minorKnot>=.008){
    // A cut-brush four-tip stroke, not a radial flash. It gathers toward
    // the stationary source-colored nucleus and disappears below it.
    const inner=lerp(1,.56,smooth(.30,.80,p.tail));
    ctx.save();ctx.translate(0,.005);ctx.scale(inner,inner*.82);ctx.rotate(-.15);
    const pigment=linear(ctx,-.14,.020,.13,-.05,[[0,shade,.15],[.23,body,.62],[.47,rim,.96],
      [.55,light,.94],[.70,rim,.83],[1,deep,.10]]);
    fillMinorPath(ctx,2,pigment,p.minorKnot*.82);
    ctx.restore();
  }
}

// Even on the success beat a layer can be genuinely empty. The adapter
// uses exactly these gates to avoid raster work until a layer has paint.
export function hallGraphicsLayerActive(p,front){
  const ring=p.seal>=.007||p.burst>=.007||p.fragments>=.008;
  return ring||front&&(p.intake>=.008||p.glow>=.007||p.crack>=.006||p.flash>=.004||p.afterglow>=.006||
    p.minorFlourish>=.008||p.minorKnot>=.008);
}

function drawPearl(ctx,p,P){
  if(p.glow<.007)return;
  const [deep,shade,base,rim,light]=P;
  const orbitEnergy=smooth(.44,.99,p.q), r=.029+.017*p.glow+.011*orbitEnergy;
  const l=p.glow*(p.failed?1-.25*p.dissolve:1);
  const halo=r*(2.1+.51*p.glint);
  circle(ctx,0,0,halo);
  fill(ctx,radial(ctx,0,0,halo,[[0,light,.82],[.27,rim,.55],[.52,base,.21],[.77,base,.064],[1,deep,0]]),l*.84);
  circle(ctx,0,0,r*1.03);
  fill(ctx,radial(ctx,-r*.23,-r*.28,r*1.26,[[0,light,1],[.27,light,.95],[.54,rim,.90],
    [.75,base,.93],[.88,shade,1],[1,deep,.32]]),l*.98);
  // A stationary solid waist nucleus with reflected, swept forge facets.
  for(let i=0;i<4;i++){
    const a=p.q*2.8+i*TAU/4+.10, r1=r*(.65+.12*p.glint);
    const pt=ellipse(a,r1,.90,0),q=ellipse(a+.37,r1*.84,.90,0);
    const tip=ellipse(a+.56,r1*.29,1,0);
    faceted(ctx,[pt,q,tip],i%2===0?light:base,l*(.35+.39*p.glint));
  }
  const flare=rgba(IVORY,.95);
  points(ctx,[[-r*.33,-r*.36],[-r*.22,-r*.51],[r*.26,-r*.43],[r*.40,-r*.28],[r*.10,-r*.32]]);
  fill(ctx,flare,l*(.64+.23*p.glint));
}

/* Keep the existing face-height protection for the two-layer release.
   Intake instead has its own narrowly registered face-only aperture. */
function sendUpperBandsBehind(ctx,floor){
  const back=-(.273+floor*.075), fade=back+.121;
  ctx.save();
  ctx.globalCompositeOperation="destination-out";
  ctx.globalAlpha=1;
  ctx.fillStyle=linear(ctx,0,back,0,fade,[[0,VOID,1],[.28,VOID,.86],[.68,VOID,.34],[1,VOID,0]]);
  ctx.fillRect(-1.23,-1.04,2.46,1.04+fade);
  ctx.restore();
}

export function drawHallBreakthroughGraphics(ctx,options={}){
  const {layer,x,y,radius,frame,realm,targetRealm,floorY,faceBounds}=options;
  if(!ctx||![x,y,radius,frame].every(Number.isFinite)||radius<=0||frame<=0||frame>=LAST||
    (layer!=="front"&&layer!=="rear"))return;
  const p=options.phases??hallDantianPhases(options),front=layer==="front",source=palette(realm);
  if(!hallGraphicsLayerActive(p,front))return;
  // The painted pearl stays exactly at the waist; only the outer ornament
  // is limited relative to floor contact. Never move the origin to fit art.
  const floor=Number.isFinite(floorY)?clamp((floorY-y)/radius,.23,.83):.48;
  const pearl=p.promoted?palette(targetRealm??realm):source;
  const width=ctx.canvas?.width, margin=Number.isFinite(width)?Math.max(3,width*.020):0;
  const room=Number.isFinite(width)&&width>1?{
    left:clamp((x-margin)/radius,.30,1.024),right:clamp((width-x-margin)/radius,.30,1.024),
    feather:clamp(width*.028/radius,.044,.072)
  }:undefined;
  ctx.save();
  try{
    ctx.translate(x,y);ctx.scale(radius,radius);ctx.globalCompositeOperation="source-over";
    const heightScale=clamp(.83+floor*.25,.85,1);
    if(front&&p.intake>=.008){
      const aperture=inkFaceAperture(faceBounds,x,y,radius);
      ctx.save();ctx.scale(1,heightScale);
      drawWash(ctx,p,source,room,aperture.measured?aperture:undefined,heightScale);
      ctx.restore();
      protectFaceFromInk(ctx,aperture);
    }
    ctx.save();ctx.scale(1,heightScale);
    // The fracture reads ahead of this seal; the fast outer shell overtakes
    // its etched petals while the quieter central shape remains behind.
    drawCelestialSeal(ctx,p,source,front);
    drawWave(ctx,p,source,front);
    drawShards(ctx,p,source,front);
    if(front){
      drawFracture(ctx,p,source);drawFlash(ctx,p,source);
      if(p.burst>=.007||p.fragments>=.008||p.crack>=.006||p.flash>=.004||p.seal>=.007)
        sendUpperBandsBehind(ctx,floor);
    }
    ctx.restore();
    if(front){
      if(p.majorWon&&(p.burst>=.007||p.fragments>=.008||p.crack>=.006||p.flash>=.004||p.seal>=.007))
        protectFaceFromInk(ctx,inkFaceAperture(faceBounds,x,y,radius));
      if(p.minorFlourish>=.008||p.minorKnot>=.008){
        drawMinorMeridian(ctx,p,source);
        const aperture=inkFaceAperture(faceBounds,x,y,radius);
        // Ordinary seated bounds are well above this localized flourish.
        // If the pose does intersect its conservative envelope, keep the
        // same measured padded-face protection as the wider ink/release.
        if(aperture.cy+1.245*aperture.rh>-.205)protectFaceFromInk(ctx,aperture);
      }
      drawCalmAfterglow(ctx,p,pearl);
      drawPearl(ctx,p,pearl);
    }
  }finally{ctx.restore();}
}
