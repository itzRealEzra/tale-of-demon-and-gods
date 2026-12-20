/* A seekable Hall ceremony. Four separate wet-ink paths and the release
   sculpture are original Canvas2D geometry: no sprites or readbacks. */
export const HALL_GRAPHIC_FRAMES = 192;
const LAST = HALL_GRAPHIC_FRAMES - 1, PI = Math.PI, TAU = PI * 2;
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
  const arrive=smooth(.040,.203,q), pull=smooth(.275,.680,q);
  const radialLock=smooth(.465,.655,q), finish=smooth(.868,.944,q), absorbed=q>=.944;
  const convergence=.94*smooth(.46,.944,q);
  // The last brush tips cross the pearl's footprint before vanishing;
  // no spent ink may reappear on either side of the result.
  const intake=alive&&!release?arrive*(1-finish):0;
  const caught=smooth(.480,.864,q);
  const supply=intake*(1-smooth(.48,.66,q));
  const surface=intake*smooth(.252,.487,q);
  const flow=intake*smooth(.303,.515,q);
  const flash=majorWon&&alive?smooth(.086,.18,t)*(1-smooth(.20,.37,t)):0;
  const settle=minorWon&&alive?smooth(0,.115,t)*(1-smooth(.24,.61,t)):0;
  return {
    q, tail:t, intake, carpet:intake, convergence, failed, majorWon, minorWon,
    supply, surface, flow, pull, caught, radialLock, finish, absorbed, settle,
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
    resolved:majorWon?t>=.66:minorWon&&t>=.19,
    promoted:majorWon&&t>=.66
  };
}

// The four Hall launch points share an affine projection, not pigment.
// Their initial angles put two low and two farther back. Re-spacing those
// angles and adding the SAME radius-wise twist to each lane keeps four dry
// channels open, even while the tips curl faster than the draining tails.
const INLETS=[
  {angle:-.920,radius:1.478,delay:.004},
  {angle:.870,radius:1.480,delay:.022},
  {angle:2.370,radius:1.432,delay:0},
  {angle:4.110,radius:1.532,delay:.015}
];
// Soft walls contain the silhouettes without chopping off tips. This is
// a monotonic projection shared by every point, so it cannot join lanes.
function roomBound(v,lo,hi){
  const sign=v<0?-1:1, cap=v<0?lo:hi, r=Math.abs(v);
  const shoulder=cap*.88, edge=cap-shoulder;
  return r<=shoulder?v:sign*(shoulder+edge*Math.tanh((r-shoulder)/edge));
}
function projected(L,a,r){
  const [x,y]=ellipse(a,r,L.sy,L.tilt);
  return [roomBound(x,L.left,L.right),roomBound(y,.83,.656)];
}
function laneBearing(L,f,r){
  const bend=t=>unit((1.555-t)/1.51)**1.28;
  const tangent=L.twist*bend(r);
  // Past the last bend all four radial approaches keep their own bearing.
  // The source pearl is the only place the four projected axes can meet.
  const straight=L.twist*bend(.315);
  const lead=L.radialLock*(1-smooth(.315,.62,r));
  return f.angle+L.spin+lerp(tangent,straight,lead);
}
function wetPoint(L,f,r,side=0){
  const u=unit((r-f.lo)/(f.hi-f.lo));
  const taper=Math.sin(PI*u**.83)**.83;
  const grain=.92+.070*Math.sin(u*36.7+f.i*1.11)+.042*Math.sin(u*67.9-f.i*.73);
  const bow=.047*Math.sin(u*6.8+f.i*.62)*taper;
  const edge=.11*Math.cos(u*15.4+f.i*2.1)+.038*Math.sin(u*42.5-f.i);
  const wash=taper*(f.width*grain*side*(1+edge*side)+bow);
  return projected(L,laneBearing(L,f,r)+clamp(wash,-f.cap,f.cap),r);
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
function planOrbit(p,{left=1.024,right=1.024}={}){
  const sy=.53, tilt=-.078;
  const open=smooth(.27,.53,p.q);
  const spin=.09*smooth(.15,.35,p.q)+.83*smooth(.315,.645,p.q);
  const twist=.24+1.99*smooth(.195,.632,p.q);
  const angles=INLETS.map((d,i)=>lerp(d.angle,-.79+i*TAU/4,open));
  const gap=angles.map((a,i)=>(angles[(i+1)%4]-a+TAU)%TAU);
  const plan={sy,tilt,spin,twist,radialLock:p.radialLock,left,right};
  const streams=INLETS.map((d,i)=>{
    const head=smooth(.175+d.delay,.594+d.delay,p.q)**1.12;
    const drain=smooth(.257+d.delay,.909-.006*i,p.q)**1.42;
    const lo=lerp(d.radius-.174-.039*seed(i,4),.013+.006*seed(i,8),head);
    const hi=Math.max(lo+.006,lerp(d.radius,.018+.007*seed(i,6),drain));
    const cap=Math.min(.411,gap[i]*.34,gap[(i+3)%4]*.34);
    const width=.266*(.56+.44*smooth(.16,.45,p.q))*(.90+.24*seed(i,2))*(1-.54*p.radialLock*(1-smooth(.095,.46,hi)));
    const gain=p.intake*smooth(.041+d.delay,.146+d.delay,p.q);
    const law={i,lane:i,lo,hi,angle:angles[i],cap,width,gain,head,drain};
    const center=smoothSamples(lo,hi,24,r=>wetPoint(plan,law,r));
    const [left,right]=wetEdges(plan,law,lo,hi,-1,1,38);
    // The actual fill is one nonzero contour, with fine sampling instead
    // of extra curves overshooting the next angular lane at the torn edge.
    const outline=left.concat(right.slice(1,-1).reverse());
    const midpoint=center[12], depth=smooth(-.19,.24,midpoint[1]);
    return {...law,center,outline,depth};
  });
  const sources=streams.map((f,i)=>{
    const d=INLETS[i], launch=projected(plan,d.angle,d.radius);
    const [x,y]=f.center[14];
    return {id:"hall-source-"+i,i,launch,x,y,radius:Math.hypot(x,y),lo:f.lo,hi:f.hi,
      travel:f.head,alpha:f.gain,rear:f.depth<.5};
  });
  const flowMarks=streams.flatMap(f=>Array.from({length:5},(_,j)=>{
    const u=fract(p.q*1.99+f.i*.178+j*.184);
    const t=lerp(f.hi,f.lo,u**1.13);
    const side=-.61+1.15*seed(f.i*5+j,6);
    const [x,y]=wetPoint(plan,f,t,side);
    return {id:f.i+"-"+j,fold:f.i,lane:f.i,t,side,cycle:u,x,y};
  }));
  return {...plan,gap,streams,flowMarks,sources};
}
/* Same native-coordinate contours consumed by Canvas; no seam, shared
   floor coat, outer halo, or scattering is part of the moving ink. */
export function hallOrbitLayout(options={}){
  return planOrbit(hallDantianPhases(options),options.room);
}
function drawStream(ctx,p,L,f,P,front){
  const opacity=f.gain*(front?lerp(.49,.96,f.depth):lerp(1,.69,f.depth));
  if(opacity<.012)return;
  const [deep,shade,body,rim,light]=P, dark=color(deep,VOID,.14), silver=color(body,rim,.53);
  const mid=f.hi-f.lo, pick=(q,side=0)=>wetPoint(L,f,lerp(f.lo,f.hi,q),side);
  const from=pick(0),to=pick(1),a=pick(.17),b=pick(.85);
  ctx.save();
  // Solid graphite pooling sets the profile. Tapered, notched hems come
  // from the moving position function; shape remains even without glints.
  points(ctx,f.outline);
  fill(ctx,linear(ctx,...from,...to,[[0,shade,.08],[.13,shade,.61],[.29,dark,.93],
    [.47,shade,.96],[.63,dark,.97],[.78,body,.84],[.92,shade,.67],[1,body,.17]]),opacity);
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
    const end=Math.min(f.hi-.014*mid,m.t+mid*(.075+.13*seed(f.i,m.cycle*9)));
    if(end-m.t<.003)continue;
    const hue=seed(f.i,m.side+7)>.56?silver:body;
    if(pathStrip(ctx,L,f,m.t,end,m.side-.21,m.side+.20,7)){
      const [x,y]=pick(unit((m.t-f.lo)/mid),m.side);
      fill(ctx,linear(ctx,x,y,...wetPoint(L,f,end,m.side),[
        [0,deep,.06],[.19,shade,.60],[.46,hue,.78],[.69,body,.60],[1,deep,0]]),
        opacity*(.33+.38*Math.sin(PI*m.cycle))*(1-.55*p.dissolve));
    }
  }
  const grains=front?14:11;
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
function drawWash(ctx,p,P,front,room){
  if(p.intake<.008)return;
  const L=planOrbit(p,room);
  for(const f of L.streams)drawStream(ctx,p,L,f,P,front);
  if(room)fadeInkAtHallEdge(ctx,room);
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
function drawTrailingFilaments(ctx,p,P,front){
  if(!p.majorWon||!p.resolved||p.tail>.985)return;
  const [deep,,body,rim,light]=P;
  const phase=front?.10:PI+.10;
  const strength=smooth(.64,.77,p.tail)*(1-smooth(.80,.986,p.tail));
  for(let i=0;i<3;i++){
    const a=phase+i*1.02, r=.76+i*.063+.025*p.spread;
    const b=a+.82+.16*seed(i,6),w=(.008+.006*(i%2))*(1-p.tail*.54);
    orbitBand(ctx,a,b,r,w,.42,-.12,.011);
    fill(ctx,linear(ctx,-r,0,r,0,[[0,deep,0],[.23,body,.64],[.49,rim,.91],[.62,light,.95],[.86,rim,.54],[1,deep,0]]),strength*(front?.52:.34));
  }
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

/* The orbit reaches upward in screen space, but its upper strands travel
   behind the performer. Feather the clear window on the cleared front
   surface only; the matching rear bodies keep the arc continuous outside
   the sitter. A waist-to-floor fraction keeps the transition above the
   center animation but below the face, including short portrait views. */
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
  const {layer,x,y,radius,frame,realm,targetRealm,floorY}=options;
  if(!ctx||![x,y,radius,frame].every(Number.isFinite)||radius<=0||frame<=0||frame>=LAST||
    (layer!=="front"&&layer!=="rear"))return;
  const p=hallDantianPhases(options),front=layer==="front",source=palette(realm);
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
    ctx.save();
    ctx.scale(1,clamp(.83+floor*.25,.85,1));
    drawWash(ctx,p,source,front,room);
    drawWave(ctx,p,source,front);
    drawShards(ctx,p,source,front);
    drawTrailingFilaments(ctx,p,source,front);
    if(front){
      drawFracture(ctx,p,source);drawFlash(ctx,p,source);
      if(p.surface>.008||p.flow>.008||p.burst>.007||p.fragments>.008||p.crack>.006||p.flash>.004||
        (p.majorWon&&p.resolved&&p.tail<.985))sendUpperBandsBehind(ctx,floor);
    }
    ctx.restore();
    if(front)drawPearl(ctx,p,pearl);
  }finally{ctx.restore();}
}
