// Reeds, the Five Winds, and the Night Almanac. All coordinates and motion are
// original. No image fetches or clocks: the caller owns visibility, motion settings,
// input and game-state commits. A normalized frame can be replayed or cancelled.
const PI = Math.PI, TAU = PI * 2, {sin,cos} = Math;
const limit = x => Math.max(0,Math.min(1,Number.isFinite(x) ? x : 0));
const ease = (a,b,x) => { let u=limit((x-a)/(b-a)); return u*u*(3-2*u); };
const lerp = (a,b,x) => a+(b-a)*x;
const wink = (p,a,b,c,d) => ease(a,b,p)*(1-ease(c,d,p));
const INK='#203139', COLD='#b5cdd3', IVORY='#eee2c5', BRASS='#be9262', HALL_INK='#53423c';
const FIVE=['#80a394','#b78a78','#c5ae76','#91acbc','#8b91ac'];
const ROOTS={
  cloud:['#66919a','#9fbfc1'], flame:['#a57467','#d8a18d'],
  frost:['#839cb5','#c5d7dc'], mountain:['#a38c66','#d4b686'],
  heaven:['#85a394','#b6c5ac'], star:['#95869d','#cdbbcd']
};
const rootKey = val => {
  const k = String(typeof val==='object' && val ? val.id || val.grade : val || 'cloud').toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROOTS,k) ? k : ({heavenly:'heaven',mythic:'star',common:'cloud',uncommon:'flame',rare:'frost',epic:'mountain'})[k] || 'cloud';
};
const timing = (durationMs,revealAt)=>Object.freeze({durationMs,revealAt});
const ordinary=timing(2200,.66), heavenly=timing(2700,.66), mythic=timing(3050,.66);
const minor=timing(1550,.58), major=timing(2600,.62), failed=timing(1300,.55);
export function rootRitualTiming(root) {
  const k=rootKey(root); return k==='heaven'?heavenly:k==='star'?mythic:ordinary;
}
export function breakthroughTiming({major:isMajor=false,success=true}={}) {
  return !success?failed:isMajor?major:minor;
}
function seedOf(v) {
  if (Number.isFinite(v)) return ((v%997)+997)%997;
  let h=0; for(const c of String(v??'')) h=(h*31+c.charCodeAt(0))%997;
  return h;
}
function grain(i,s) { const f=sin(71.398*i+4.777*s)*43758.5; return f-Math.floor(f); }

// Preserve the caller's state (including HiDPI transforms), clear both ends of
// every run, and never stretch the brushwork on a rectangular backing store.
function frame(c,p,render) {
  if(!c || !c.canvas) return;
  const w=c.canvas.width,h=c.canvas.height;
  c.save();
  try {
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,w,h);
    p=limit(p);
    if(!w || !h || !p || p>=1) return;
    c.globalCompositeOperation='source-over';
    c.shadowBlur=0; c.shadowOffsetX=0; c.shadowOffsetY=0;
    c.setLineDash([]);
    c.lineJoin='round';c.lineCap='round';
    c.globalAlpha=ease(0,.085,p)*(1-ease(.83,1,p));
    const scale=Math.min(w,h)/512;
    c.setTransform(scale,0,0,scale,w/2,h/2);
    render(c,p);
  } finally { c.restore(); }
}
// Soft transparent pigment: even at its peak a wash only covers a local area.
function veil(c,x,y,rx,ry,color,opacity) {
  if(opacity<=.001||rx<=0||ry<=0) return;
  c.save(); c.translate(x,y); c.scale(rx,ry); c.globalAlpha*=opacity;
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.55,color+'77');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function dot(c,x,y,rx,ry,rot,color,a=1) {
  if(a<=.001||rx<=0||ry<=0)return;
  c.save();c.globalAlpha*=a;c.fillStyle=color;c.beginPath();
  c.ellipse(x,y,rx,ry,rot,0,TAU);c.fill();c.restore();
}
function xy(d,u) {
  const v=1-u,a=v*v*v,b=3*v*v*u,e=3*v*u*u,f=u*u*u;
  return [a*d[0]+b*d[2]+e*d[4]+f*d[6],a*d[1]+b*d[3]+e*d[5]+f*d[7]];
}
function tangent(d,u) {
  const v=1-u;
  return Math.atan2(v*v*(d[3]-d[1])+2*v*u*(d[5]-d[3])+u*u*(d[7]-d[5]),
                    v*v*(d[2]-d[0])+2*v*u*(d[4]-d[2])+u*u*(d[6]-d[4]));
}
function poly(c,points,color,thickness,a,close=false) {
  if(a<=.001||points.length<2)return;
  c.save();c.globalAlpha*=a;c.strokeStyle=color;c.lineWidth=thickness;
  c.beginPath();c.moveTo(...points[0]);for(let j=1;j<points.length;j++)c.lineTo(...points[j]);
  if(close)c.closePath();c.stroke();c.restore();
}
function curveLine(c,d,width,color,a=1) {
  if(a<=.001)return; c.save();c.globalAlpha*=a;c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.moveTo(d[0],d[1]);c.bezierCurveTo(...d.slice(2));c.stroke();c.restore();
}
// A split quill laid on its side: a wash, a bristle ridge, and a deliberate gap
// in the lighter edge. Width tapers on both the cut-in and the lifting end.
function quill(c,d,width,body,edge,a=1,lo=0,hi=1,phase=0) {
  lo=limit(lo);hi=limit(hi);const span=hi-lo;
  if(span<.005||a<=.003)return;
  const steps=Math.max(3,Math.ceil(24*span)),l=[],r=[],ridge=[];
  for(let j=0;j<=steps;j++) {
    const f=j/steps,u=lo+span*f,[x,y]=xy(d,u),ang=tangent(d,u);
    const w=width*(.035+.965*Math.pow(Math.max(0,sin(PI*f)),.67))*
      (.90+.10*sin(9*u+phase))*(1+.045*sin(39*u+phase));
    const nx=-sin(ang)*w,ny=cos(ang)*w;
    l.push([x+nx,y+ny]);r.push([x-nx*.78,y-ny*.78]);
    ridge.push([x+nx*.54,y+ny*.54]);
  }
  c.save();c.globalAlpha*=a;c.fillStyle=body;c.beginPath();c.moveTo(...l[0]);
  for(let j=1;j<l.length;j++)c.lineTo(...l[j]);
  for(let j=r.length-1;j>=0;j--)c.lineTo(...r[j]);
  c.closePath();c.fill();
  if(edge && steps>=5) {
    poly(c,ridge.slice(1,Math.ceil(steps*.68)+1),edge,Math.min(1.8,.65+width*.13),.82);
    poly(c,ridge.slice(Math.ceil(steps*.78)),edge,Math.min(1.1,.4+width*.1),.57);
  }
  c.restore();
}
function arc(c,x,y,rx,ry,rot,start,end,color,w,a) {
  if(a<=.001||end-start<.006||rx<=0||ry<=0)return;
  c.save();c.globalAlpha*=a;c.strokeStyle=color;c.lineWidth=w;c.beginPath();
  c.ellipse(x,y,rx,ry,rot,start,end);c.stroke();c.restore();
}
function spark(c,x,y,s,color,a=1) {
  if(a<=.001||s<=0)return; c.save();c.translate(x,y);c.globalAlpha*=a;c.fillStyle=color;
  c.beginPath();c.moveTo(0,-s);c.quadraticCurveTo(.9,-1,s*.72,0);
  c.quadraticCurveTo(.8,.8,0,s);c.quadraticCurveTo(-.8,.8,-s*.72,0);
  c.quadraticCurveTo(-.8,-.8,0,-s);c.fill();c.restore();
}


// Two brush-painted fingerlings carry opposite ends of a thread. Their bellies
// catch the moon, their tail forks flex, and they leave the emblem space open.
function fingerling(c,x,y,heading,size,body,edge,p,phase,a) {
  c.save();c.translate(x,y);c.rotate(heading);c.scale(size,size);c.globalAlpha*=a;
  const wag=3.2*sin(p*TAU*1.75+phase);
  const tail=[-9,0,-15,-.6,-20,wag,-28,wag];
  quill(c,[-16,0,-23,1,-30,-6+wag,-36,-9+wag],3.4,body,edge,.9);
  quill(c,[-16,0,-24,2,-29,5+wag,-34,10+wag],3.1,body,edge,.80);
  quill(c,tail,2.8,body,null,.85);
  quill(c,[-4,2,1,5,-2,10,-7,13],2.8,body,edge,.82);
  quill(c,[-2,-2,2,-5,1,-8,-4,-11],2.35,body,edge,.8);
  c.beginPath();c.moveTo(12,-.5);c.bezierCurveTo(11,-6,-1,-8,-8,-5);
  c.bezierCurveTo(-11,-3,-15,-.9,-20,.2);c.bezierCurveTo(-11,.6,-11,4,-3,5.2);
  c.bezierCurveTo(4,6,12,4,12,-.5);c.closePath();c.fillStyle=body;c.fill();
  quill(c,[-16,.1,-5,-3,3,-5,8,-2.5],1.7,edge,'#f5ead2',.78);
  dot(c,-4.8,.65,3.5,2,-.2,INK,.32);dot(c,2.4,1.1,2.4,1.6,.1,INK,.43);
  dot(c,7.3,-2.1,1.25,1.25,0,'#253238');dot(c,7.6,-2.4,.42,.42,0,IVORY);
  c.restore();
}
const riverA=[[-169,55,-144,-78,-56,-83,-3,-5],[-3,-5,55,90,146,73,164,-43]];
function ordinaryRoot(c,p,key,seed) {
  const [base,shine]=ROOTS[key],reveal=ease(.55,.84,p),vig=wink(p,.03,.18,.76,.96);
  const travel=ease(.02,.79,p),lean=(grain(2,seed)-.5)*.21;
  veil(c,0,0,143,100,INK,.30*vig);
  veil(c,-13,-5,79,52,base,.18*wink(p,.08,.30,.47,.7));
  c.save();c.rotate(lean);
  for(let j=0;j<2;j++){
    c.save();if(j)c.rotate(PI);
    const tone=j?shine:base,edge=j?'#efe5d3':shine;
    const u=limit(travel+(j?-.014:.014));
    for(let i=0;i<2;i++){
      const d=riverA[i],hi=limit(u*2-i),lo=limit((u-.55)*2-i);
      quill(c,d,6.6-i,INK,null,.48*vig,lo,hi,seed%11+i);
      quill(c,d,3.7-i*.6,tone,edge,.88*vig,lo,hi,seed%11+i);
      if(hi-lo>.13){
        c.save();c.translate(-1.8,6.2);
        quill(c,d,1.05,edge,null,.47*vig,Math.min(hi,lo+.085),Math.max(lo,hi-.024));c.restore();
      }
    }
    const idx=u<.5?0:1,local=idx?2*u-1:u*2,d=riverA[idx],[x,y]=xy(d,local);
    fingerling(c,x,y,tangent(d,local),1.10,tone,edge,p,j*1.3+seed%4,.97*vig);
    // A few ink droplets at the outer swoop; unlike confetti their positions
    // are fixed to the curved stroke, never random across consecutive frames.
    for(let q=0;q<5;q++){
      const t=q/5,pt=xy(riverA[1],.28+t*.63);
      const f=wink(p,.27+t*.16,.43+t*.12,.73,.93);
      dot(c,pt[0]-8+q,pt[1]+9+t*9,1.1+3.3*t,1+.72*t,-.48,tone,.62*f);
    }
    c.restore();
  }
  c.restore();
  if(key==='mountain') {
    // A small ochre landscape on the reverse of the register, an Epic accent
    // rather than the full canopy or star-script reserved for the rarest rolls.
    const ridge=wink(p,.24,.48,.59,.79),u=ease(.24,.54,p);
    quill(c,[-93,36,-67,38,-48,8,-34,5],4.2,'#9b855e','#d5bd8b',.83*ridge,0,u);
    quill(c,[-34,5,-20,16,-10,-11,9,-30],4.8,'#a48d64','#e1ca9b',ridge,0,u);
    quill(c,[9,-30,21,-15,34,6,48,5],4.2,'#ac9571','#e2cfa5',.93*ridge,0,u);
    quill(c,[47,5,62,13,70,1,86,-2],2.3,'#a49070','#d5bd8b',.75*ridge,0,u);
    quill(c,[-54,38,-28,36,-9,18,5,15],1.5,'#d2bc90',null,.72*ridge,0,u);
  }
  const seal=wink(p,.15,.40,.53,.72);
  if(seal>.001) {
    c.save();c.rotate(-.45+.27*p);
    const lift=12+23*ease(.15,.50,p);
    arc(c,0,0,lift,lift*.77,0,.18,2.64,shine,1.45,.7*seal);
    arc(c,0,0,lift,lift*.77,0,3.36,5.79,shine,1.45,.7*seal);
    quill(c,[-6,12,-10,-2,-4,-14,9,-20],3,base,IVORY,seal*(1-reveal));c.restore();
  }
}
// Five silk wind-tallies, painted in mineral pigments. Each long fold opens
// toward a different compass bearing; their individual knots stay visible.
function fiveWinds(c,p,seed) {
  const s=ease(.04,.66,p),open=ease(.43,.78,p),end=wink(p,.03,.18,.82,.99);
  veil(c,0,0,147,147,'#273537',.43*end);
  veil(c,0,0,125,105,'#aeb29c',.22*wink(p,.15,.38,.54,.74));
  c.save();c.rotate(-.45+.47*ease(.05,.72,p)+(grain(7,seed)-.5)*.13);
  const sort=[2,0,4,1,3];
  for(let j=0;j<5;j++){
    const order=sort[j],ink=FIVE[j],born=ease(.035+.03*order,.39+.034*order,p);
    if(!born)continue;
    c.save();c.rotate(j*TAU/5);
    const length=.57+.43*born;
    c.scale(length,length);c.translate(6*open,-30*open);
    const u=born;
    // The ribbon doubles back at its elbow. A second thinner turn is its
    // folded reverse, not five identical petals radiating from the center.
    const ribbon=[6,-15,8,-49,72,-59,63,-101];
    const returnFold=[63,-101,59,-120,32,-123,44,-143];
    quill(c,ribbon,10.3,'#354046',null,.80*end,0,u);
    quill(c,ribbon,7.65,ink,'#eadbb1',.98*end,0,u,j*.7);
    quill(c,returnFold,5.6,ink,'#e5d6b2',.94*end,0,ease(.34,1,born),j);
    quill(c,[44,-143,50,-151,59,-149,65,-157],1.8,'#c5b285',IVORY,.91*end,0,ease(.59,1,born));
    curveLine(c,[20,-26,32,-45,70,-58,73,-89],.85,'#e7ddbd',.44*end*born);
    if(born>.60){
      const a=ease(.60,.99,born)*end;
      poly(c,[[47,-121],[55,-132],[62,-131]],'#cec096',1,a*.76);
      dot(c,61.5,-131,2.1,2.1,0,ink,a);
      dot(c,53,-146,1.35,1.35,0,IVORY,.65*a);
    }
    c.restore();
  }
  const seal=wink(p,.15,.38,.48,.69),radius=15+18*s;
  if(seal>.001)for(let j=0;j<5;j++){
    const a=TAU*j/5-.8;
    arc(c,0,0,radius,radius,0,a,a+.86,FIVE[j],4.7,seal);
    spark(c,cos(a)*radius,sin(a)*radius,3,IVORY,seal*.82);
  }
  c.restore();
}
// The almanac is read in three marks: an oblique comet, a veiled moon, then
// the star-script. No blinking stars or full-screen white frames.
const skyMarks=[[-155,-24],[-113,-70],[-80,-58],[-47,-106],[-15,-116],[45,-143],[78,-111],[121,-124],[150,-74],[140,-22],[111,31],[138,65],[101,109],[47,137],[-92,122],[-134,83]];
function nightAlmanac(c,p,seed) {
  const reveal=ease(.52,.80,p),disc=wink(p,.10,.35,.78,.97),r=25+32*ease(.06,.42,p);
  const y=-16-63*reveal,roll=(grain(4,seed)-.5)*.11;
  c.save();c.rotate(roll);
  const deep=wink(p,.015,.24,.79,.98);
  veil(c,0,-10,190,161,'#172537',.64*deep);
  veil(c,0,y,104,92,'#88748e',.44*disc);
  // A deliberate asymmetry leaves room for the real icon after the eclipse.
  // The eclipsed disc is a pooled wash with a mottled interior and two broken
  // dry edges, rather than an opaque flat circle laid over the landscape.
  veil(c,-1,y,r*1.11,r*1.05,'#4a4355',.48*disc);
  if(disc>.001){
    c.save();c.translate(-1,y);c.scale(r,r*.96);
    c.beginPath();c.ellipse(0,0,1,1,0,0,TAU);c.clip();
    const wash=c.createLinearGradient(-.75,-.8,.8,.85);
    wash.addColorStop(0,'#534d60');wash.addColorStop(.41,'#303646');wash.addColorStop(1,'#555062');
    c.globalAlpha*=.92*disc;c.fillStyle=wash;c.fillRect(-1,-1,2,2);
    veil(c,-.30,.28,.66,.38,'#93828e',.28);veil(c,.49,-.13,.59,.42,'#172c3c',.43);
    arc(c,-.16,.13,.9,.83,-.3,.20,1.21,'#b4a5ae',.017,.37);
    arc(c,.06,-.08,.84,.86,.1,1.02,1.63,'#a297a6',.024,.30);
    c.restore();
  }
  if(disc>.001){
    c.save();c.translate(0,y);c.rotate(-.48);c.scale(r/60,r/60);c.globalAlpha*=disc;
    c.beginPath();c.moveTo(-51,28);c.bezierCurveTo(-69,-10,-47,-55,-7,-59);
    c.bezierCurveTo(22,-62,48,-44,54,-23);c.bezierCurveTo(35,-48,10,-52,-13,-48);
    c.bezierCurveTo(-40,-42,-54,-12,-51,28);c.closePath();c.fillStyle='#d7c3a2';c.fill();
    arc(c,-2,0,64,62,0,2.38,4.95,'#ac93a6',1.4,.67);c.restore();
  }
  const ring=wink(p,.13,.44,.82,.98),sky=ease(.17,.70,p);
  for(let j=0;j<3;j++) {
    const a=j*2.13+.21,extent=.92+sky*.53;
    arc(c,-7,-10,147+11*reveal,72+12*reveal,-.47,a,a+extent,'#99859e',j===1?2:1.45,ring*(.91-j*.10));
  }
  const comet=ease(.015,.68,p),trail=wink(p,.015,.17,.65,.90);
  quill(c,[-174,93,-123,108,-78,68,-21,38],7.3,'#776a83','#c1aabe',.95*trail,0,limit(comet*1.8));
  quill(c,[-21,38,32,1,123,-11,173,-75],4.1,'#b8a5b3','#ead9b3',trail,0,limit(comet*1.8-.8));
  quill(c,[-157,105,-110,103,-65,76,-16,53],1.35,'#e4d3b4',null,.75*trail,0,limit(comet*1.8));
  const routes=[[0,1,2,3,4],[5,6,7,8],[8,9,10,11,12,13],[14,15]];
  for(let j=0;j<routes.length;j++){
    const route=routes[j];
    for(let i=1;i<route.length;i++){
      const u=ease(.20+j*.045+i*.025,.48+j*.05+i*.031,p);
      if(!u)continue;const a=skyMarks[route[i-1]],b=skyMarks[route[i]];
      poly(c,[a,[lerp(a[0],b[0],u),lerp(a[1],b[1],u)]],'#b2a6bd',1.25,ring*.72);
    }
  }
  skyMarks.forEach(([x,y0],i) => {
    const u=ease(.16+grain(i,seed)*.30,.54+grain(i,seed)*.17,p)*deep;
    const size=2.2+grain(i+8,seed)*3.8;
    if(i===1||i===6||i===12||i===15){veil(c,x,y0,11,11,'#d5bdac',.48*u);spark(c,x,y0,size+1,'#eddbb6',u);}
    else dot(c,x,y0,size*.45,size*.45,0,'#ded5d2',u*.96);
  });
  c.restore();
}
export function drawRootRitual(ctx,t,rootOrId='cloud',seed=0) {
  const k=rootKey(rootOrId),s=seedOf(seed);
  frame(ctx,t,(c,p)=>k==='heaven'?fiveWinds(c,p,s):k==='star'?nightAlmanac(c,p,s):ordinaryRoot(c,p,k,s));
}


// The Inner Hall has warmer wood, stone and lamp-light. Successful minor
// stages unspool around the sitter. A major transition opens an actual gate.
function meridianCircuit(c,p,seed) {
  const draw=ease(.015,.67,p),settle=ease(.44,.80,p),visible=wink(p,.015,.14,.77,.99);
  const drift=(grain(1,seed)-.5)*8;
  veil(c,0,53,127,40,'#68584b',.30*visible);
  veil(c,0,51,95,29,'#c3a06d',.27*wink(p,.12,.38,.64,.86));
  const strokes=[
    [-116,47,-101,95,47,82,88,50],
    [88,50,122,19,55,15,-7,-3],
    [-7,-3,-78,-25,-64,-44,-52,-52],
    [-52,-52,-35,-80,38,-69,52,-111]
  ];
  for(let j=0;j<strokes.length;j++){
    const u=limit(draw*4-j),lo=limit((draw-.65)*4-j),d=strokes[j];
    c.save();c.translate(.3,1.2);quill(c,d,j%2?5.7:7.5,'#776453',null,.74*visible,lo,u,seed*.03);c.restore();
    quill(c,d,j%2?4.0:6.1,j%2?'#ac9373':BRASS,'#f0d4a5',visible,lo,u,seed*.03);
    c.save();c.translate(2.3,5.8);quill(c,d,1.25,'#d5c3a2',null,.73*visible,lo,u);c.restore();
  }
  // Three pressure points ascend the outer edge, rather than painting over the
  // character's face. Each reaches a gentle steady intensity, not a flash.
  const nodes=[[-88,68],[-63,-34],[41,-85]];
  for(let i=0;i<nodes.length;i++){
    const u=wink(p,.17+i*.12,.31+i*.12,.73,.97);
    const [x,y]=nodes[i];veil(c,x,y,13,13,'#d7b47e',.66*u);
    dot(c,x,y,2.8,3.3,-.15,'#f0d5a7',u);
    arc(c,x,y,7.3,6.2,0,-1.9,.75,'#cab68c',.95,u*.80);
  }
  const a=wink(p,.56,.74,.83,.99);
  quill(c,[37+drift,-91,56+drift,-96,51+drift,-113,63+drift,-124],2.9,'#c0a079','#eddbb6',a);
  quill(c,[35+drift,-91,39+drift,-99,35+drift,-105,38+drift,-110],1.4,'#c0a079',null,a*.70);
  arc(c,0,54,84+19*settle,22+2*settle,0,.12,2.78,'#d9c6a1',1.4,.72*visible);
}
function gateHalf(c,p,side,visible) {
  const built=ease(.06,.43,p),open=ease(.39,.76,p);
  if(!built)return;
  c.save();c.scale(side,1);
  const x=24+64*open,foot=91,rise=foot-160*built;
  const dark='#675446',bronze='#b18b65',rim='#dfc6a2';
  // Stone base, tapered lintel and swept eaves: two gates move apart. Split
  // brush edges suggest old joinery without imposing hard geometric panels.
  quill(c,[x,foot,x-3,foot-24,x+1,rise+20,x+1,rise],6.9,dark,bronze,.95*visible,0,1,.7);
  quill(c,[x-1,foot-1,x-2,foot-25,x-2,rise+14,x-1,rise-1],2.45,bronze,rim,visible);
  quill(c,[x+9,foot-3,x+10,foot-29,x+8,rise+16,x+7,rise+5],1.6,bronze,rim,.9*visible);
  const roof=ease(.17,.51,p);
  const d=[x-20,rise+4,x-6,rise-3,x+32,rise+2,x+53,rise-23];
  quill(c,d,6.4,dark,bronze,visible,0,roof);
  quill(c,[x-21,rise-1,x+3,rise-7,x+34,rise-2,x+56,rise-30],4.4,bronze,rim,visible,0,roof);
  quill(c,[x-16,rise-7,x+7,rise-15,x+29,rise-6,x+51,rise-28],1.35,rim,null,.79*visible,0,roof);
  quill(c,[x-15,foot+6,x-5,foot+1,x+12,foot+7,x+22,foot+4],4.1,bronze,rim,.99*visible);
  if(roof>.55){
    const a=ease(.55,.97,roof)*visible;
    curveLine(c,[x+32,rise-8,x+31,rise+3,x+35,rise+12,x+34,rise+20],1.05,rim,a*.87);
    dot(c,x+34,rise+21,2.4,3,0,bronze,a);
    quill(c,[x+34,rise+22,x+33,rise+25,x+37,rise+29,x+34,rise+32],1.6,bronze,rim,a*.8);
  }
  c.restore();
}
function mountainGate(c,p,seed) {
  const gate=wink(p,.025,.20,.77,.98),open=ease(.38,.77,p),breath=wink(p,.15,.44,.62,.88);
  const gold='#c5a274',paper='#e9d6ad',dark='#715e50';
  veil(c,0,18,155,126,'#584c43',.42*gate);
  // Warm sidelight only: the sitter and all UI remain legible in mid-effect.
  veil(c,-26-65*open,-7,36,101,gold,.35*breath);
  veil(c, 24+65*open,-7,36,101,gold,.33*breath);
  for(const side of [-1,1])gateHalf(c,p,side,gate);
  const floor=wink(p,.03,.22,.75,.98);
  for(let j=0;j<2;j++){
    const k=j?-.035:.04;
    arc(c,2,92,81+35*open+j*17,18+7*open+j*3,k,.06,3.02,j?BRASS:paper,j?1.4:2,.78*floor);
    arc(c,2,92,81+35*open+j*17,18+7*open+j*3,k,3.48,5.81,dark,j?1.1:2.4,.64*floor);
  }
  const crown=wink(p,.34,.61,.81,.99),y=-87-30*open;
  if(crown>.001){
    arc(c,0,y,24,24,0,3.34,5.96,paper,1.9,.84*crown);
    arc(c,0,y,17.8,17.8,0,-.09,2.83,gold,1.35,.84*crown);
    // The silhouette of a mountain pass sits in the open transom.
    quill(c,[-24,y+7,-13,y+6,-8,y-8,0,y-13],2.9,BRASS,paper,crown);
    quill(c,[0,y-13,5,y-5,10,y+4,22,y+7],2.65,BRASS,paper,crown);
    dot(c,0,y-23,2.7,2.7,0,IVORY,crown);
  }
  for(let j=0;j<8;j++){
    const off=grain(j+1,seed),a=wink(p,.22+off*.19,.54+off*.08,.75,.98);
    const side=j%2?1:-1,x=side*(47+off*78+open*8),sy=68-off*70-46*ease(.26,.83,p);
    quill(c,[x,sy,x-side*3,sy-2,x+side*1.4,sy-5,x+side*1.3,sy-7-off*4],.9+off,'#d1bd97',null,.69*a);
  }
}
// A failed crossing gathers, buckles and descends in ash. No rising lights,
// victory gate, or late success cue. Arithmetic belongs to the game engine.
function interruptedSeal(c,p,seed) {
  const breakOpen=ease(.30,.64,p),fall=ease(.40,.9,p),g=wink(p,.025,.23,.77,.99);
  const r=61-12*ease(.09,.34,p),cy=31+12*fall;
  veil(c,0,cy,107,49,'#4b4546',.38*g);
  for(const side of [-1,1]){
    c.save();c.translate(side*(3+9*breakOpen),cy+side*2.8*breakOpen);c.scale(side,1);
    c.rotate(.05+.15*breakOpen);
    arc(c,0,0,r,22,0,-1.25,1.19,'#625453',4,.86*g);
    arc(c,0,0,r+1,25,0,-1.32,.94,'#bb9585',2,.83*g);
    arc(c,0,0,r+8,29,0,-.88,.76,'#b1a094',.94,.63*g);c.restore();
  }
  const fissure=wink(p,.23,.46,.70,.88);
  // Split wax imprints travel apart slightly and sink. The broken inner
  // silhouette is still readable on the sunlit architecture of the Hall.
  for(const sign of [-1,1]){
    c.save();c.translate(sign*(3+7*breakOpen),cy+(sign>0?4:1)*fall);c.scale(sign,1);
    quill(c,[0,-14,12,-17,26,-12,29,-3],4.0,'#886f67','#c2a796',.75*g);
    quill(c,[29,-3,28,6,15,10,6,9],2.8,'#8d776e','#baa393',.71*g);c.restore();
  }
  poly(c,[[-4,cy-25],[3,cy-15],[-5,cy-5],[4,cy+2],[-2,cy+12]],'#6f6561',2.1,.98*fissure);
  poly(c,[[-3,cy-24],[4,cy-14],[-4,cy-5],[5,cy+2]],'#d1bb9f',.95,.92*fissure);
  for(let j=0;j<10;j++){
    const u=limit((p-.32-.14*grain(j,seed))/.50),o=sin(PI*u);
    if(o<=.001)continue;
    const gx=grain(j+25,seed),x=(gx-.5)*114+sin(j)*u*4,y=cy-13+gx*13+(18+gx*25)*u*u;
    dot(c,x,y,1.6+gx*2.5,1.15+gx*1.65,-.31,'#8f7970',o*.91);
  }
}
export function drawBreakthrough(ctx,t,{major:isMajor=false,success=true,seed=0}={}) {
  const s=seedOf(seed);
  frame(ctx,t,(c,p)=>!success?interruptedSeal(c,p,s):isMajor?mountainGate(c,p,s):meridianCircuit(c,p,s));
}
