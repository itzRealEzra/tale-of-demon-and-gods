/* Original, seekable Hall art, drawn at the registered Dantian and stone floor.
   No stock textures, sprite atlases, off-screen buffers or pixel readbacks. */
export const HALL_GRAPHIC_FRAMES=192;
const LAST=HALL_GRAPHIC_FRAMES-1, PI=Math.PI, TAU=PI*2;
const unit=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=unit((x-a)/(b-a));return t*t*(3-2*t);};
const ease=x=>1-(1-x)**3;
const C={
  mortal:[[24,24,24],[55,55,55],[123,123,123],[205,205,205],[242,242,242]],
  refinement:[[13,37,25],[29,74,51],[75,151,98],[151,210,138],[219,245,190]],
  foundation:[[21,30,65],[42,76,106],[88,141,185],[164,219,238],[221,245,253]],
  core:[[26,19,48],[65,39,100],[126,82,173],[194,155,232],[242,220,255]],
  nascent:[[40,21,32],[89,35,67],[162,72,101],[233,132,162],[255,219,226]]
};
const rgba=([r,g,b],a=1)=>"rgba("+r+","+g+","+b+","+unit(a)+")";
function shade(ctx,x0,y0,x1,y1,stops){
  const g=ctx.createLinearGradient(x0,y0,x1,y1);
  for(const [at,c,a] of stops) g.addColorStop(at,rgba(c,a));
  return g;
}
function radial(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [at,c,a] of stops) g.addColorStop(at,rgba(c,a));
  return g;
}
function fill(ctx,paint,alpha=1,rule){
  ctx.fillStyle=paint;ctx.globalAlpha=alpha;rule?ctx.fill(rule):ctx.fill();
}
function poly(ctx,points){
  ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();
}
const disk=(ctx,x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU);};

/* One frame owns all art and both gates. Before reveal the two outcomes
   are identical. On failure some material is rejected and unravels. */
export function hallDantianPhases({frame,revealFrame=149,revealed,kind="major",durationMs=7800}){
  const gate=Math.min(190,Math.max(1,revealFrame));
  const released=revealed??frame>=gate;
  const q=unit(frame/gate), t=released?unit((frame-gate)/(LAST-gate)):0;
  const failed=released&&kind==="failure", wins=released&&!failed;
  const alive=frame>0&&frame<LAST;
  const pulse=.68+.32*(.5+.5*Math.cos(TAU*2.8*frame*durationMs/(LAST*1000)));
  const glow=alive?smooth(0,.15,q)*(released?mix(.83,.32,smooth(.17,.79,t))*pulse:(.52+.48*smooth(.3,.95,q))*pulse):0;
  return {
    glow,
    carpet:alive?(failed? .48*(1-smooth(.04,.79,t)) : !released ?
      smooth(.12,.34,q)*(1-.52*smooth(.76,1,q)):.48*(1-smooth(0,.115,t))):0,
    convergence:released ? (failed?mix(.94,.49,smooth(.01,.67,t)):mix(.94,1,smooth(0,.12,t))) : .94*smooth(.24,1,q),
    dissolve:failed?smooth(.01,.82,t):0,
    crack:wins&&alive?smooth(0,.115,t)*(1-smooth(.31,.54,t)):0,
    crackReach:wins?ease(unit(t/.255)):0,
    burst:wins&&alive?smooth(.30,.42,t)*(1-smooth(.53,.85,t)):0,
    spread:wins?ease(unit((t-.30)/.62)):0,
    promoted:wins&&t>=.64,
    tail:t
  };
}

// Actual scene-sized ink lobes. The five control silhouettes are reshaped
// each frame; interference and gradient deposits form folds, not line art.
function wedge(ctx,at,span,inner,outer,offset){
  function v(a,k,b=0){return [Math.cos(a)*k,Math.sin(a)*k+b];}
  ctx.moveTo(...v(at,inner,offset));
  ctx.bezierCurveTo(...v(at-.30*span,outer*.65,offset),...v(at+.10*span,outer*.99,offset),...v(at+.53*span,outer,offset));
  ctx.bezierCurveTo(...v(at+1.00*span,outer*.98,offset),...v(at+1.16*span,outer*.74,offset),...v(at+1.42*span,inner*.91,offset));
  ctx.bezierCurveTo(...v(at+1.08*span,inner*.80,offset),...v(at+.81*span,inner*.55,offset),...v(at+.65*span,inner*.78,offset));
  ctx.bezierCurveTo(...v(at+.32*span,inner*1.07,offset),...v(at+.23*span,inner*.87,offset),...v(at,inner,offset));
  ctx.closePath();
}
const FOLDS=[
  [-2.76,1.41,.94,.40],[-1.78,1.11,1.11,.30],[-.76,1.46,.87,.34],
  [.33,1.47,1.08,.38],[1.42,1.23,.97,.38],[2.43,1.35,.93,.30]
];
const speck=(i,s)=>((i*73+s*31)%131)/131;
function drawCarpet(ctx,p,front,floor,P,frame){
  if(p.carpet<.008)return;
  const [deep,shadow,body,rim,light]=P;
  const xR=mix(.99,.115,p.convergence), yR=mix(.218,.066,p.convergence);
  const y=mix(floor+.064,.005,p.convergence);
  ctx.save();
  // Separate near and far lobes through the sitter, not in front of the face.
  const seam=y+.015;
  ctx.beginPath();ctx.rect(-1.12,front?seam:-1,2.24,front?.73:1+seam);
  ctx.clip();ctx.translate(0,y);ctx.scale(1,yR/xR);
  const A=p.carpet*(front?.98:.9);
  const fragments=p.dissolve;
  let angle=frame*.026;
  for(const [i,[turn,span,size,core]] of FOLDS.entries()){
    const a=turn+angle+fragments*(i%2?-.33:.40), shell=xR*size*(1+fragments*.16);
    const inset=xR*core*(1+fragments*.60);
    const dy=fragments*Math.sin(i*3.4)*shell*.49;
    const s=span*(1-fragments*.49);
    const tone=shade(ctx,Math.cos(a)*shell,Math.sin(a)*shell+dy,Math.cos(a+s)*shell,Math.sin(a+s)*shell+dy,
      [[0,deep,.01],[.17,shadow,.82],[.31,body,.83],[.44,shadow,.95],[.62,deep,.93],[.83,shadow,.74],[1,deep,0]]);
    ctx.beginPath();wedge(ctx,a,s,inset,shell,dy);fill(ctx,tone,A);
    ctx.beginPath();wedge(ctx,a+.095,s*.88,inset*.99,shell*.82,dy+.018*shell);
    fill(ctx,shade(ctx,-shell,shell-dy,shell,-shell+dy,[[0,deep,.28],[.30,shadow,.75],
      [.57,body,.76],[.74,body,.40],[1,deep,.04]]),A*.89);
    // Wet rim, broken by irregular inner ribbons and low-alpha outer creases.
    ctx.beginPath();wedge(ctx,a+.34,s*.71,inset*.99,shell*.65,dy);
    fill(ctx,shade(ctx,-shell,dy,shell,dy+.019,[[0,shadow,.08],[.33,rim,.65],
      [.49,body,.65],[.62,deep,.44],[.8,rim,.51],[1,shadow,0]]),A*.84);
    ctx.beginPath();wedge(ctx,a+.45,s*.66,inset*.78,shell*.43,dy);
    fill(ctx,shade(ctx,0,-shell,0,shell,[[0,deep,.04],[.50,deep,.78],[.76,deep,.91],[1,deep,.1]]),A*.8);
    for(let j=0;j<8;j++){
      const a0=a+.1+s*(.10+speck(j,i)*.94);
      const r=shell*mix(.43,.89,speck(j+7,i)), w=(.004+.008*speck(j+4,i))*xR;
      const x=Math.cos(a0)*r, yy=Math.sin(a0)*r+dy;
      ctx.beginPath();poly(ctx,[[x-w*3,yy-w],[x+w,yy-w*.4],[x+w*2,yy+w],[x-w,yy+w*.6]]);
      fill(ctx,rgba(j%4===0?light:deep,.77),A*(1-fragments*.26));
    }
  }
  ctx.restore();

  // Several curled free tips lift from the carpet into the center. Each
  // short stretched fold physically shrinks into the absorbing pearl.
  const feed=smooth(.16,.60,p.convergence)*p.carpet*(1-p.dissolve);
  if(!front||feed<.01)return;
  for(const [i,side] of [-1,1,-1].entries()){
    const x=side*xR*(.36+i*.13), bottom=mix(floor+.11,.034,p.convergence), w=xR*(.18-i*.034);
    ctx.beginPath();ctx.moveTo(x+w,bottom);
    ctx.bezierCurveTo(x-w,bottom+.08*xR,x*.42,-.12*yR,.016*side,.008);
    ctx.bezierCurveTo(x*.32,.018+xR*.026,x*.41,bottom-.19*xR,x-w,bottom-.046*xR);
    ctx.bezierCurveTo(x+w*.31,bottom+.015,x+w*.65,bottom-.02,x+w,bottom);ctx.closePath();
    fill(ctx,shade(ctx,0,0,x,bottom,[[0,light,.26],[.13,rim,.89],[.40,body,.82],[.81,deep,.71],[1,deep,.03]]),feed*.94);
  }
}

// Wispy sails roll above the perspective ring. Each is a filled,
// tapered fold with a second reflected rim and a perforated dark pocket.
function liftedMist(ctx,p,front,floor,P,frame){
  const lift=p.carpet*(1-smooth(.64,.96,p.convergence));
  if(lift<.015)return;
  const [deep,shadow,body,rim,light]=P;
  for(const [i,side] of [-1,1].entries()){
    for(const j of [0,1]){
      if(front !== Boolean(j))continue;
      const breath=Math.sin(frame*.085+i*2.7+j*1.3);
      const x=side*mix(.83+j*.005,.13,p.convergence);
      const y=mix(floor+(front?.12:-.033),.04,p.convergence);
      const scale=mix(.92,.31,p.convergence)*(1+p.dissolve*.14);
      const thick=(.76+breath*.16)*(1-p.dissolve*.27);
      ctx.save();ctx.translate(x,y);ctx.scale(-side*scale,scale*thick);
      const opacity=lift*(front?.84:.97);
      ctx.beginPath();ctx.moveTo(-.23,.051);
      ctx.bezierCurveTo(-.145,.022,-.14,-.004,-.091,-.042);
      ctx.bezierCurveTo(-.034,-.088,-.01,-.096,.049,-.11);
      ctx.bezierCurveTo(.123,-.128,.225,-.138,.248,-.184);
      ctx.bezierCurveTo(.260,-.214,.209,-.228,.164,-.215);
      ctx.bezierCurveTo(.238,-.262,.331,-.249,.329,-.184);
      ctx.bezierCurveTo(.327,-.117,.244,-.081,.198,-.072);
      ctx.lineTo(.279,-.077);ctx.lineTo(.243,-.058);
      ctx.bezierCurveTo(.169,-.033,.258,-.014,.415,-.047);
      ctx.bezierCurveTo(.309,.035,.255,.056,.194,.047);
      ctx.bezierCurveTo(.121,.035,.074,.092,-.122,.080);ctx.closePath();
      ctx.moveTo(.075,-.039);ctx.bezierCurveTo(.094,-.07,.183,-.104,.235,-.126);
      ctx.bezierCurveTo(.201,-.088,.181,-.053,.075,-.039);ctx.closePath();
      fill(ctx,shade(ctx,0,-.23,.05,.078,[[0,deep,.20],[.19,rim,.69],[.31,body,.88],
        [.52,shadow,.97],[.77,deep,.90],[1,deep,0]]),opacity,"evenodd");
      ctx.beginPath();ctx.moveTo(-.132,.029);
      ctx.bezierCurveTo(-.031,-.048,.12,-.093,.199,-.108);
      ctx.bezierCurveTo(.247,-.116,.257,-.145,.280,-.161);
      ctx.bezierCurveTo(.274,-.075,.176,-.065,.128,-.054);
      ctx.bezierCurveTo(.051,-.036,-.058,.023,-.132,.029);ctx.closePath();
      fill(ctx,shade(ctx,-.11,.024,.225,-.13,[[0,deep,0],[.32,body,.52],[.49,rim,.93],
        [.71,light,.56],[1,shadow,.02]]),opacity*.92);
      ctx.beginPath();ctx.moveTo(.111,.011);
      ctx.bezierCurveTo(.170,-.014,.219,.019,.315,-.012);
      ctx.bezierCurveTo(.280,.024,.193,.032,.111,.011);ctx.closePath();
      fill(ctx,shade(ctx,.12,.02,.31,-.014,[[0,deep,.02],[.43,rim,.60],[1,shadow,0]]),opacity*.7);
      for(let k=0;k<13;k++){
        const x=.01+.29*speck(k,i), yy=.043-x*.71+(.035+.02*breath)*speck(k+9,j);
        ctx.beginPath();poly(ctx,[[x-.018,yy+.008],[x+.009,yy-.006],[x+.026,yy-.003],[x+.012,yy+.003]]);
        fill(ctx,rgba(k%4===0?light:deep,.75),opacity);
      }
      ctx.restore();
    }
  }
}

// Irregular network, radial from the pearl but pulled away from the face.
// Angular fissures are filled wedges with a lit bevel, not a uniform web.
const CUTS=[
 [[-.065,-.034],[-.13,-.071],[-.23,-.058],[-.34,-.134],[-.52,-.104],[-.69,-.190]],
 [[-.045,-.047],[-.08,-.084],[-.08,-.16],[-.13,-.232],[-.121,-.285]],
 [[.040,-.051],[.087,-.079],[.148,-.175],[.235,-.182],[.327,-.249],[.456,-.276]],
 [[.065,-.012],[.13,-.038],[.242,-.016],[.304,-.072],[.487,-.055],[.675,-.138]],
 [[.062,.043],[.13,.069],[.258,.065],[.316,.128],[.444,.123],[.588,.219]],
 [[.016,.060],[.036,.124],[.15,.158],[.13,.215],[.224,.306]],
 [[-.029,.046],[-.097,.084],[-.139,.164],[-.246,.193],[-.314,.288],[-.45,.30]],
 [[-.078,.009],[-.177,.037],[-.206,.093],[-.383,.13],[-.49,.117],[-.62,.184]]
];
const TWIGS=[
 [[-.23,-.058],[-.29,-.014],[-.383,-.019],[-.488,.035],[-.64,.032]],
 [[.148,-.175],[.188,-.111],[.304,-.072]],
 [[.242,-.016],[.227,.032],[.258,.065]],
 [[.444,.123],[.488,.071],[.56,.068],[.64,.026]],
 [[-.139,.164],[-.206,.093],[-.30,.075],[-.338,.036]],
 [[.036,.124],[-.001,.163],[-.074,.176],[-.13,.231]]
];
function fissure(ctx,path,a,reach,weight,P,scale){
  const [deep,,body,rim,light]=P;
  if(reach<=0)return;
  const pairs=[[0,0],...path], length=pairs.length-1, last=Math.min(length,Math.ceil(length*reach));
  const xs=pairs.slice(0,last+1).map(([x,y],i)=>{
    if(i===last && last>0){
      const [px,py]=pairs[i-1], f=length*reach-i+1;
      return [mix(px,x,f)*scale,mix(py,y,f)*scale];
    }
    return [x*scale,y*scale];
  });
  for(let i=1;i<xs.length;i++){
    const [x,y]=xs[i-1], [xx,yy]=xs[i], len=Math.hypot(xx-x,yy-y)||1;
    const dx=(yy-y)/len,dy=(x-xx)/len;
    const w=weight*(1-(i-1)/(length+.8))*(i===last?.83:1);
    ctx.beginPath();poly(ctx,[[x+dx*w,y+dy*w],[xx+dx*w*.42,yy+dy*w*.42],
      [xx-dx*w*.66,yy-dy*w*.66],[x-dx*w,y-dy*w]]);
    fill(ctx,rgba(deep,.98),a);
    ctx.beginPath();poly(ctx,[[x+dx*w,y+dy*w],[xx+dx*w*.44,yy+dy*w*.44],
      [xx+dx*w*.13,yy+dy*w*.13],[x+dx*w*.45,y+dy*w*.45]]);
    fill(ctx,rgba(i%3===0?rim:light,i%3===0?.79:.97),a);
    if(i===2||i===4){
      ctx.beginPath();poly(ctx,[[x,y],[x+dx*w*4,y+dy*w*4],[xx,yy],[xx-dx*w*1.1,yy-dy*w*1.1]]);
      fill(ctx,rgba(body,.48),a*.73);
    }
  }
}
function drawCrack(ctx,p,P){
  if(p.crack<.008)return;
  const scale=.73+.32*p.crackReach;
  for(const [i,path] of CUTS.entries())
    fissure(ctx,path,p.crack,unit(p.crackReach*1.45-((i*3)%8)*.057),.0085*(.76+(i%3)*.27),P,scale);
  for(const [i,path] of TWIGS.entries()){
    // Start the secondary edge on the existing pane, not the pearl.
    if(p.crackReach<.58)continue;
    ctx.save();ctx.translate(path[0][0]*scale,path[0][1]*scale);
    const local=path.slice(1).map(([x,y])=>[x-path[0][0],y-path[0][1]]);
    fissure(ctx,local,p.crack*.84,unit((p.crackReach-.57)*3-i*.10),.0049,P,scale);
    ctx.restore();
  }
}
function drawBurst(ctx,p,front,P){
  if(p.burst<.008)return;
  const [deep,shadow,body,rim,light]=P;
  const radius=mix(.069,1.02,p.spread);
  // Expanding from the same exact origin, visibly elliptical in perspective.
  ctx.save();ctx.scale(1,.38);
  const phase=front?0:PI;
  for(const [i,a] of [phase+.02,phase+1.14,phase+2.18].entries()){
    const shell=radius*(1-i*.032), w=1.46-i*.09;
    ctx.beginPath();wedge(ctx,a,w,shell*(.79-i*.025),shell,0);
    fill(ctx,shade(ctx,-shell,-shell,shell,shell,[[0,deep,.36],[.24,shadow,.87],
      [.39,body,1],[.57,rim,.98],[.74,light,.99],[.90,body,.92],[1,deep,.31]]),p.burst*.94);
    ctx.beginPath();wedge(ctx,a+.09,w*.78,shell*.79,shell*.945,0);
    fill(ctx,rgba(light,.67),p.burst*(1-p.spread*.66));
  }
  ctx.restore();
  for(let i=0;i<14;i++){
    const theta=phase+(i+.4)/14*PI, rr=radius*(.62+.43*speck(i,3));
    const x=Math.cos(theta)*rr,y=Math.sin(theta)*rr*.41, len=mix(.009,.027,speck(i,1));
    ctx.beginPath();poly(ctx,[[x-len,y+.006],[x-len*.42,y-len*.35],[x+len,y-.003],[x+len*.14,y+.008]]);
    fill(ctx,rgba(i%3===0?light:body,.84),p.burst);
  }
}
function drawPearl(ctx,p,P){
  if(p.glow<.01)return;
  const [deep,,body,rim,light]=P;
  const reach=.055+.159*p.glow;
  disk(ctx,0,0,reach);
  fill(ctx,radial(ctx,0,0,reach,[[0,light,1],[.20,rim,.80],[.42,body,.46],[.72,body,.13],[1,deep,0]]),p.glow);
  disk(ctx,0,0,.019+.029*p.glow);
  fill(ctx,radial(ctx,0,0,.019+.029*p.glow,[[0,light,1],[.55,light,.93],[1,rim,.17]]),p.glow);
}
const color=id=>C[Object.hasOwn(C,id)?id:"mortal"];
export function drawHallBreakthroughGraphics(ctx, options={}){
  const {layer,x,y,radius,frame,realm,targetRealm,floorY}=options;
  if(!ctx||![x,y,radius,frame].every(Number.isFinite)||radius<=0||
    (layer!=="front"&&layer!=="rear"))return;
  const p=hallDantianPhases(options);
  if(frame<=0||frame>=LAST)return;
  const front=layer==="front", P=color(p.promoted?(targetRealm??realm):realm);
  const floor=Number.isFinite(floorY)?Math.max(.07,Math.min(.53,(floorY-y)/radius)):.23;
  ctx.save();
  try{
    ctx.translate(x,y);ctx.scale(radius,radius);ctx.globalCompositeOperation="source-over";
    drawCarpet(ctx,p,front,floor,P,frame);
    liftedMist(ctx,p,front,floor,P,frame);
    drawBurst(ctx,p,front,color(realm));
    if(front){drawCrack(ctx,p,color(realm));drawPearl(ctx,p,P);}
  }finally{ctx.restore();}
}
