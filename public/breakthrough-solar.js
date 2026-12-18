import {mark,warmMarks} from "./assets/rework/effects/pigment.js";
import "./breakthrough-palettes.js?v=realm-cinema-1";
// The seated figure, mat and camera never move. Each brush is baked once; the
// continuous motion comes from their independently phased streams and fragments.
(() => {
  "use strict";
  const TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos, clamp = v => Math.min(1, Math.max(0, v));
  const ease = (a, b, x) => { const n = clamp((x - a) / (b - a)); return n * n * (3 - 2 * n); };
  const env = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));
  const rgba = (c, a) => "rgba(" + c + "," + clamp(a) + ")";
  const bank = new Map();
  function rng(seed) {return () => {seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
  function makeTile(size, paint) {
    const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(size,size) : document.createElement("canvas");
    c.width=size;c.height=size;
    const g=c.getContext("2d");
    if (!g) throw Error("No alpha canvas");
    g.translate(size/2,size/2);g.scale(size/2,size/2);
    g.lineCap="round";g.lineJoin="round";paint(g);
    return c;
  }
  function glow(g, x, y, radius, stops) {
    const q=g.createRadialGradient(x,y,0,x,y,radius);
    for(const [at,ink] of stops) q.addColorStop(at,ink);
    g.fillStyle=q;g.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  // Periodic angular relief: no spoke grid and no seam at the east rim.
  const relief=a => .700+.017*sin(3*a+.4)+.011*sin(7*a-.3)+.006*sin(13*a+1.5)+.003*sin(21*a);
  function strip(g,a,b,r1,r2,ink,step) {
    const n=Math.max(4,Math.ceil((b-a)/step));g.beginPath();
    for(let j=0;j<=n;j++){const t=j/n,u=a+(b-a)*t,r=r1(u,t);
      if(!j)g.moveTo(cos(u)*r,sin(u)*r);else g.lineTo(cos(u)*r,sin(u)*r);}
    for(let j=n;j>=0;j--){const t=j/n,u=a+(b-a)*t,r=r2(u,t);g.lineTo(cos(u)*r,sin(u)*r);}
    g.closePath();g.fillStyle=ink;g.fill();
  }
  function corona(g,p) {
    const random=rng(70923);
    // Translucent curved mantle, built in thin glazes. The whole center stays clear.
    for(let k=0;k<5;k++){
      const d=k*.011;
      strip(g,0,TAU,u=>relief(u)-.070+d,u=>relief(u)+.006+d*.38,rgba(p.body,.031+k*.016),.05);
    }
    // The sunward quadrant is a thick molten lip, opposed by a cool underside.
    // This deliberate dark/light seam keeps the shell readable against pale silk.
    const flank=(u,t)=>relief(u)-.018+.015*sin(10*u);
    strip(g,-1.03,.31,(u,t)=>flank(u,t)-.046*sin(Math.PI*t),flank,rgba(p.copper,.74),.019);
    strip(g,-1.06,.36,flank,(u,t)=>flank(u,t)+.070*Math.pow(Math.max(0,sin(Math.PI*t)),.6),rgba(p.amber,.95),.019);
    strip(g,-.85,-.06,(u,t)=>flank(u,t)+.045*sin(Math.PI*t),(u,t)=>flank(u,t)+.066*sin(Math.PI*t),rgba(p.paleGold,.99),.021);
    strip(g,1.85,2.55,(u,t)=>relief(u)-.035*sin(Math.PI*t),(u,t)=>relief(u)+.018*sin(Math.PI*t),rgba(p.amber,.75),.025);
    strip(g,2.72,4.19,(u,t)=>relief(u)-.052*sin(Math.PI*t),relief,rgba(p.shade,.75),.028);
    // Sunward banks carry a warm, broken edge only on two arcs of the corona.
    for(const [a,b] of [[-.98,.15],[1.92,2.46]]){
      const ang=(a+b)/2;glow(g,cos(ang)*relief(ang),sin(ang)*relief(ang),.085,
        [[0,rgba(p.sun,.50)],[.36,rgba(p.sun,.24)],[1,rgba(p.sun,0)]]);
      for(let i=0;i<4;i++){const off=.004*i;
        strip(g,a+.025*i,b-.032*i,u=>relief(u)+off,(u,t)=>relief(u)+off+.011*sin(Math.PI*t),rgba(p.sun,.53),.027);}
    }
    // Broken fold and cooled underside. Draw a family of uneven hand-brushed crescents.
    for(let i=0;i<92;i++){
      const a=random()*TAU,arc=.08+random()*.98, off=(random()-.55)*.085, width=.003+random()*.020;
      const r=(u,t)=>relief(u)+off+.006*sin(15*u+off*50)*sin(Math.PI*t);
      const lead=i%5===0?p.sun:(i%3?p.light:p.deep);
      strip(g,a,a+arc,r,(u,t)=>r(u,t)+width*Math.pow(Math.max(0,sin(Math.PI*t)),.63),rgba(lead,.16+random()*.6),.045);
    }
    // Scalloped prominences: asymmetric streamers bend back into the pressure front.
    const knots=[[-2.53,.24,.12],[-2.23,.17,.05],[-1.31,.16,.06],[-.69,.40,.17],[-.22,.22,.07],[.67,.21,.12],[1.19,.14,.045],[2.14,.32,.17],[2.67,.2,.08]];
    for(const [a,len,h] of knots){
      for(let i=0;i<7;i++){
        const off=(i-3)*.004,apex=.35+i*.035;
        const r=(u,t)=>relief(u)+h*Math.pow(Math.max(0,sin(Math.PI*Math.pow(t,.7+i*.055))),1.5)*(1+.22*sin(8*t+apex))+off*sin(Math.PI*t);
        strip(g,a+off,a+len+off,r,(u,t)=>r(u,t)+(.007+.006*(i%3))*Math.pow(Math.max(0,sin(Math.PI*t)),.75),rgba(i<2?p.sun:i<5?p.body:p.light,.24+(i%3)*.15),.018);
      }
    }
    // Powder spray hugs individual folds, never filling the empty center.
    for(let i=0;i<200;i++){
      const a=random()*TAU;const r=relief(a)+.015+.12*random()**3;
      const x=cos(a)*r,y=sin(a)*r,s=.0019+.005*random()**3;
      g.fillStyle=rgba(i%4?p.body:p.sun,.14+.40*random());
      g.fillRect(x,y,s*1.5,s);
    }
  }
  function plume(g,p) {
    // A flare is a folded tongue of gas, not a radial spoke: one root, a dense
    // lee edge and a hooked, translucent tip. Local x is the direction of escape.
    const random=rng(6914);
    const foot=g.createLinearGradient(-.36,0,.81,0);
    foot.addColorStop(0,rgba(p.shade,.18));foot.addColorStop(.23,rgba(p.body,.67));
    foot.addColorStop(.51,rgba(p.amber,.79));foot.addColorStop(.82,rgba(p.paleGold,.85));foot.addColorStop(1,rgba(p.amber,.15));
    g.beginPath();g.moveTo(-.37,.10);g.bezierCurveTo(.04,.13,.08,-.58,.63,-.45);
    g.bezierCurveTo(.94,-.35,.89,-.11,.54,-.08);
    g.bezierCurveTo(.63,-.15,.68,-.18,.64,-.24);
    g.bezierCurveTo(.45,-.43,.24,.02,-.15,.16);g.closePath();g.fillStyle=foot;g.fill();
    // A secondary flick leaves a notch of negative space in the curling silhouette.
    g.beginPath();g.moveTo(-.20,.14);g.bezierCurveTo(.15,.18,.24,-.11,.70,.07);
    g.bezierCurveTo(.47,-.02,.31,.29,-.20,.14);g.fillStyle=rgba(p.amber,.78);g.fill();
    for(let i=0;i<18;i++){
      const v=i/17, tip=.66+.16*sin(Math.PI*v), h=.31+.20*v;
      const q=g.createLinearGradient(-.30,0,.87,0);
      q.addColorStop(0,rgba(p.deep,.02));q.addColorStop(.30,rgba(p.body,.24));q.addColorStop(.62,rgba(i%4===0?p.sun:p.light,.27+.28*v));q.addColorStop(1,rgba(p.sun,0));
      g.beginPath();g.moveTo(-.32,.025+v*.13);
      g.bezierCurveTo(.02,-.025-v*.08,.12,-h,tip,-.20+.08*v);
      g.bezierCurveTo(.86,-.14,.74,-.03,.54,.015);
      g.bezierCurveTo(.65,-.08,.72,-.15,tip-.065,-.155+.07*v);
      g.bezierCurveTo(.12,-h+.055,.09,.09-v*.1,-.32,.025+v*.13);
      g.fillStyle=q;g.fill();
    }
    for(let i=0;i<34;i++){
      const u=random(),x=.02+.78*u, y=-.42*sin(Math.PI*u)+.12*random()-.01;
      g.fillStyle=rgba(i%3?p.body:p.sun,.32+random()*.45);g.beginPath();
      g.ellipse(x,y,.004+.012*random(),.0045,-.4,0,TAU);g.fill();
    }
  }
  function pearl(g,p) {
    glow(g,0,0,.97,[[0,rgba(p.sun,.38)],[.34,rgba(p.light,.29)],[.53,rgba(p.body,.17)],[.76,rgba(p.deep,.08)],[1,rgba(p.deep,0)]]);
    // Local chiaroscuro, not a screen flash: charcoal occlusion below the pearl
    // plus a warm metallic rim make the Mortal seed visible even on gray robes.
    g.save();g.beginPath();g.ellipse(.018,.047,.455,.448,-.26,0,TAU);
    g.fillStyle=rgba(p.shade,.90);g.fill();g.restore();
    g.save();g.beginPath();g.arc(0,0,.43,0,TAU);g.clip();
    const q=g.createRadialGradient(-.14,-.19,.012,.02,.03,.49);
    [[0,rgba(p.sun,.99)],[.24,rgba(p.light,.98)],[.66,rgba(p.body,.96)],[.89,rgba(p.deep,.99)],[1,rgba(p.shade,.94)]].forEach(([n,c])=>q.addColorStop(n,c));
    g.fillStyle=q;g.fillRect(-.5,-.5,1,1);
    // Turbulent bands in the pearl, like pigment marbling in an agate bead.
    const random=rng(944);
    for(let i=0;i<15;i++){
      const y=-.38+i*.055,w=.008+random()*.028;
      g.beginPath();g.moveTo(-.49,y-.07);
      g.bezierCurveTo(-.19,y+.24+.07*sin(i),.02,y-.24,.57,y+.015);
      g.bezierCurveTo(.10,y-.19+w,-.19,y+.24+w,-.49,y-.07+w);
      g.closePath();g.fillStyle=rgba(i%4===0?p.sun:i%3?p.body:p.shade,.22+random()*.27);g.fill();
    }
    g.restore();
    g.lineWidth=.072;g.strokeStyle=rgba(p.shade,.89);g.beginPath();g.arc(0,0,.418,.15,2.32);g.stroke();
    g.lineWidth=.049;g.strokeStyle=rgba(p.sun,.98);g.beginPath();g.arc(-.007,-.004,.422,3.43,4.61);g.stroke();
    g.fillStyle=rgba(p.sun,.91);g.beginPath();g.ellipse(-.143,-.143,.082,.027,-.59,0,TAU);g.fill();
    g.lineWidth=.025;g.strokeStyle=rgba(p.light,.8);g.beginPath();g.arc(0,0,.429,3.15,4.95);g.stroke();
    g.lineWidth=.011;g.strokeStyle=rgba(p.sun,.79);g.beginPath();g.arc(0,0,.447,3.66,4.37);g.stroke();
  }
  function filament(g,p){
    const random=rng(271);
    // A swept, folded sash of qi. The forks and grain rotate as a single brush impression.
    for(let k=0;k<28;k++){
      const a=-2.8+random()*.50,b=.3+random()*.85,off=random()*.17;
      const r=(u,t)=>.18+.59*t+.022*sin(2.6*u+.5)+off*sin(Math.PI*t);
      strip(g,a,b,r,(u,t)=>r(u,t)+(.006+.014*(k%3))*sin(Math.PI*t),rgba(k%4?p.body:p.sun,.18+random()*.45),.065);
    }
  }
  // Long incoming river of ink. Use negative space, torn ends and overlapping
  // dry brush marks, rather than identical concentric arcs.
  function river(g,p) {
    const rand=rng(14947);
    const axes=(s,j)=> {
      const fan=(1-s)*(.4+.6*sin(Math.PI*s));
      return [-.89+1.08*s+.055*sin(8*s+j)*sin(Math.PI*s),
        .36*sin(4.7*s-.34)+.11*sin(12*s+.42)-.045+(j-.5)*.32*fan];
    };
    for(let k=0;k<41;k++){
      const lane=rand(),a=rand()*.24,b=.76+rand()*.24,w=(.004+.057*rand()**2);
      const row=[];
      for(let j=0;j<=25;j++){
        const u=j/25,s=a+(b-a)*u,pt=axes(s,lane);
        row.push([pt[0],pt[1],w*Math.pow(sin(Math.PI*u),.60)*(.70+.30*sin(11*s+lane*14))]);
      }
      g.beginPath();row.forEach(([x,y,d],i)=>i?g.lineTo(x,y+d):g.moveTo(x,y+d));
      for(let i=row.length-1;i>=0;i--)g.lineTo(row[i][0],row[i][1]-row[i][2]*.55);
      g.closePath();g.fillStyle=rgba([p.shade,p.deep,p.body,p.body,p.light,p.sun][k%6],.18+.54*rand());g.fill();
    }
    for(let i=0;i<108;i++){
      const s=rand(),[x,y]=axes(s,rand()*1.9-.45);
      g.fillStyle=rgba(i%3?p.deep:p.light,.18+rand()*.40);g.beginPath();
      g.ellipse(x,y,.004+.015*rand(),.002+.004*rand(),-.36+.8*sin(8*s),0,TAU);g.fill();
    }
  }
  // A chipped piece of the threshold. It is NOT a glyph or a rune font: the
  // silhouette, mineral cleavage, foil edge and branching vein were drawn here.
  function shell(g,p) {
    const rand=rng(443);
    g.save();
    g.beginPath();g.moveTo(-.68,.10);
    g.bezierCurveTo(-.48,-.16,-.36,-.32,-.12,-.42);
    g.lineTo(-.075,-.37);g.lineTo(.13,-.52);g.lineTo(.48,-.48);
    g.lineTo(.59,-.31);g.lineTo(.71,-.26);g.lineTo(.60,-.11);
    g.bezierCurveTo(.26,-.21,-.18,-.04,-.49,.21);g.lineTo(-.61,.15);g.closePath();
    const q=g.createLinearGradient(-.42,.21,.16,-.56);
    q.addColorStop(0,rgba(p.shade,.85));q.addColorStop(.48,rgba(p.deep,.94));q.addColorStop(.76,rgba(p.body,.87));q.addColorStop(1,rgba(p.light,.91));
    g.fillStyle=q;g.fill();g.clip();
    for(let i=0;i<20;i++){
      const x=rand()*1.6-.8,y=rand()*.8-.56,w=.01+.08*rand();
      g.beginPath();g.moveTo(x,y);g.lineTo(x+.06+w,y-w*.35);g.lineTo(x+w*.25,y+.10+w);g.closePath();
      g.fillStyle=rgba(i%5===0?p.light:i%3?p.body:p.shade,.14+.35*rand());g.fill();
    }
    g.lineWidth=.023;g.strokeStyle=rgba(p.sun,.92);g.beginPath();g.moveTo(-.53,-.08);
    g.lineTo(-.18,-.38);g.lineTo(-.081,-.33);g.lineTo(.14,-.48);g.lineTo(.47,-.45);g.stroke();
    g.lineWidth=.010;g.strokeStyle=rgba(p.shade,.87);g.beginPath();g.moveTo(.2,-.48);
    g.lineTo(.09,-.38);g.lineTo(.11,-.33);g.lineTo(-.02,-.22);g.lineTo(-.06,-.06);g.stroke();
    g.restore();
  }
  const makers={front:corona,pearl,plume,sash:filament,river,shell};
  function tiles(p,k) {
    const id=p.id+":"+k;
    if(!bank.has(id))bank.set(id,makeTile(k==="front"?320:k==="pearl"||k==="shell"?128:192,g=>makers[k](g,p)));
    return bank.get(id);
  }
  function stamp(g,tile,sz,angle,alpha,squash=1) {
    if(alpha<.003||sz<.002)return;
    g.save();g.rotate(angle);g.scale(1,squash);g.globalAlpha=clamp(alpha);
    g.drawImage(tile,-sz,-sz,2*sz,2*sz);g.restore();
  }
  const entrances = [[-2.94,.89,.79],[-.27,.82,1.10],[-1.86,.56,.93],[1.03,.48,1.25]];
  const shards = [[-2.5,.24,.22],[-1.56,.32,.22],[-.47,.27,.19],[.62,.29,.23],[1.58,.26,.20],[2.49,.30,.21]];
  const solarJets=[[-2.43,.005,.40],[-.61,.06,.51],[.68,.18,.31],[2.12,.05,.46],[2.70,.25,.24]];
  const palettes=()=>globalThis.BreakthroughPalettes;
  function colors(options) {
    const from=options.fromRealm??options.realm??-1;
    const k=options.kind==="failure"?"failure":options.kind==="major"?"major":"minor";
    const to=options.toRealm??from;
    return palettes().transition(from,to,k,k!=="failure"&&options.success!==false);
  }
  // A moving charge travelling DOWN a sinuous tributary. Particles in a stream
  // share the direction of its brush instead of orbiting randomly like sparks.
  function rivers(g,t,p,grand) {
    const w=env(0,.10,.34,.57,t);
    if(w<.002)return;
    const focus=ease(.18,.56,t), count=grand?4:2, ink=tiles(p,"river");
    for(let i=0;i<count;i++) {
      const [a,reach,rate]=entrances[i], strength=w*(i>1?.56:.97);
      const amp=reach*(1-.47*focus), drift=.12*sin(4.8*t+i)-.12*focus;
      const angle=a-Math.PI+drift;
      g.save();g.rotate(angle);
      stamp(g,ink,amp,0,strength,.78);
      for(let j=0;j<(i<2?6:3);j++) {
        const u=(j*.179 + t*1.75*rate+.10*i)%1;
        const x=(-.91+.98*u)*amp,y=(.36*sin(4.7*u-.34)+.11*sin(12*u+.42)-.045)*amp*.78;
        g.beginPath();g.moveTo(x,y);
        g.quadraticCurveTo(x-.023,y+.012*cos(6*u),x-.037,y+.022*cos(6*u));
        g.globalAlpha=strength*Math.pow(Math.max(0,sin(Math.PI*u)),.68);
        g.strokeStyle=rgba(j%3?p.light:p.sun,.91);g.lineWidth=.0037+.001*(j%3);g.stroke();
      }
      g.restore();
    }
  }
  // The threshold closes around the pearl segment by segment. On success its
  // broken plates lift out, on failure they fall and sink before forming a wave.
  function threshold(g,t,p,grand,fail) {
    const born=ease(.19,.35,t);
    if(born<.002||t>.85)return;
    const close=ease(.32,.56,t),kick=ease(.635,.84,t),fade=1-ease(.71,.85,t);
    const n=grand?6:4, facet=tiles(p,"shell");
    for(let i=0;i<n;i++){
      const [a,gap,sz]=shards[grand?i:[0,2,3,5][i]];
      const lag=1-ease(.19+i*.012,.37+i*.008,t);
      const start=gap+.13*lag,loc=start*(1-.47*close);
      const r=loc+(fail?-.075:.29+.034*(i%3))*kick;
      const angle=a+.34*(1-close)+(.06+.023*i)*kick*(i%2?1:-1);
      g.save();g.translate(cos(angle)*r,sin(angle)*r*.72+ (fail?.135:0)*kick);
      g.rotate(angle+Math.PI/2+.13*sin(i*2)+(.40+.13*(i%3))*kick*(i%2?1:-1));
      stamp(g,facet,sz*(.55+.45*born)*(1-.24*kick),0,.85*born*fade);
      const gleam=env(.42+.014*i,.575+.006*i,.66,.77,t), peak=clamp((t-.44-i*.012)/.16);
      if(gleam>.003){
        const line=[[.050,-.086],[.016,-.055],[.029,-.041],[-.002,-.020],[-.008,.007],[-.035,.038]];
        const draw=(color,lw,alpha)=>{
          g.beginPath();g.moveTo(line[0][0],line[0][1]);
          const reach=peak*(line.length-1);
          for(let j=0;j<line.length-1&&j<reach;j++){
            const f=Math.min(1,reach-j);
            g.lineTo(line[j][0]+(line[j+1][0]-line[j][0])*f,line[j][1]+(line[j+1][1]-line[j][1])*f);
          }
          g.lineWidth=lw;g.strokeStyle=rgba(color,alpha);g.stroke();
        };
        g.globalAlpha=gleam*(fail?.56:1);
        draw(p.shade,.013,.65);draw(p.sun,.0055,.96);
      }
      g.restore();
    }
  }
  function rainfall(g,t,p,major,fail) {
    // Aftershock: broken pigment falls on the outer robe. As the wave dies,
    // quieter specks turn back toward the warm center; there is no solid disc.
    const count=major?28:14;
    for(let i=0;i<count;i++) {
      const start=(fail?.63:.74)+.004*(i%13),u=clamp((t-start)/(1-start));
      if(u<=0||u>=1)continue;
      const a=(i%3===0?-2.5:i%3===1?-.6:2.1)+.73*sin(i*1.71);
      const reach=(.42+.37*((i*37)%29)/29)*(major?1:.67)*(fail?.56:1);
      const drift=u*(.17+.08*cos(i));
      const r=reach*(fail?.65+.3*u:.78+.20*sin(Math.PI*u))*(i%4===0?1-.43*u:1);
      const x=cos(a)*r+.054*sin(4*u+i)*u,y=sin(a)*r*.70+drift;
      const alpha=sin(Math.PI*u)**.9*(fail?.73:.92);
      const s=(.0055+.0041*(i%4))*(1-.40*u);
      g.save();g.translate(x,y);g.rotate(a+.5+i*.42+u*(i%2?1.7:-1.1));
      g.globalAlpha=alpha;g.fillStyle=rgba(i%5===0?p.sun:i%3?p.body:p.deep,1);
      g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(s*.1,-s*.48,s*1.45,-s*.16);
      g.quadraticCurveTo(s*.32,s*.55,-s,0);g.fill();g.restore();
    }
  }
  // Lengths are fractions of half the smaller canvas dimension. No DOM motion,
  // full-surface fill, clipping matte, simulation randomness or wall-clock drift.
  function draw(g,progress,options={}) {
    if(!g||!Number.isFinite(progress)||progress<=0||progress>=1)return;
    const w=g.canvas.width,h=g.canvas.height,R=Math.min(w,h)*.5;
    if(!R)return;
    const t=clamp(progress),fail=options.kind==="failure"||options.success===false;
    const major=options.kind==="major"||options.major===true;
    const {source:p,target:q}=colors(options);
    const breath=env(0,.18,.60,.725,t), compress=ease(.34,.59,t);
    const release=fail?.635:major?.64:.595, birth=clamp((t-release)/(1-release));
    g.save();
    try{
      g.translate(options.x??w/2,options.y??h/2);g.scale(R,R);
      g.globalCompositeOperation="source-over";g.lineCap="round";g.lineJoin="round";
      const dye="rgb("+p.body+")", bright="rgb("+p.light+")", newDye="rgb("+q.body+")";
      rivers(g,t,p,major);threshold(g,t,p,major,fail);
      // Perimeter qi folds inward under pressure. Stamps never move the actor.
      const coil=env(.06,.24,.45,.64,t);
      if(coil>.002){
        const x=.23*(1-compress*.77), width=major?.41:.31, height=major?.98:.72;
        mark(g,"silk",-x,-.025,width,height,-.76+.76*compress,coil*.95,dye);
        mark(g,"silk",x,.045,width*.76,height*.81,2.37+.54*compress,coil*.70,bright);
      }
      const poised=env(.28,.45,.56,release,t);
      if(poised>.002)mark(g,"fragments",0,0,(major?1.04:.71)*(1-.28*compress),(major?.92:.63)*(1-.28*compress),-.85+.76*compress,poised*.84,dye);
      if(breath>.002) {
        const coiling=env(.08,.27,.48,.61,t);
        if(coiling>.004){
          const cloud=tiles(p,"sash"),count=major?3:2;
          for(let i=0;i<count;i++)
            stamp(g,cloud,(.67-.38*compress)*(1-.10*i),-.72+TAU*i/count+1.27*t+.32*compress,coiling*(.79-.13*i),.72);
        }
        const beat=1+.054*sin(18*t)*(1-.85*compress);
        const orb=(.145+.22*ease(.04,.39,t)-.152*compress)*(major?1:.85);
        stamp(g,tiles(p,"pearl"),orb*beat,0,breath);
        mark(g,"pearl",0,0,orb*1.82,orb*1.82,-.12+.18*compress,breath*.90,bright);
      }
      if(t>=release&&birth<1){
        if(fail){
          const loss=1-ease(.20,.81,birth);
          for(let i=0;i<2;i++)
            stamp(g,tiles(p,"sash"),(.30-.20*birth)*(1-.19*i),.4+3*i-.97*birth,(.77-.17*i)*loss*ease(0,.17,birth),.76);
          stamp(g,tiles(p,"pearl"),.16*(1-.83*ease(0,.82,birth)),0,loss);
        } else {
          const front=tiles(q,"front"),max=major?1.04:.66;
          const u=ease(0,1,birth),r=max*(.075+.925*(1-(1-birth)**1.65));
          const alpha=env(0,.15,.56,.91,birth);
          stamp(g,front,r,-.23+.16*u,alpha*(major?1:.83),major?.88:.70);
          if(major){
            const gas=tiles(q,"plume");
            for(const [a,start,length] of solarJets){
              const k=clamp((birth-start)/(.86-start)), strength=env(0,.18,.48,1,k);
              if(strength<=.003)continue;
              const aa=a+.13*u-.23,cast=r*(.70+.01*sin(4*a));
              g.save();g.translate(cos(aa)*cast,sin(aa)*cast*.88);g.rotate(aa);
              stamp(g,gas,length*(.23+.77*ease(0,.79,k)),.13+.69*ease(.06,.87,k),strength*(1-.10*k),.89+.24*k);
              g.restore();
            }
            const after=clamp((birth-.22)/.78);
            if(after>0) stamp(g,front,.66*(.12+.88*(1-(1-after)**1.53)),1.04+.15*after,.31*env(0,.18,.55,1,after),.78);
          }
          // The crest shivers into separated facets, preserving a hollow
          // wave through which the seated character stays plainly visible.
          const flakes=env(.02,.26,.57,.91,birth), waveD=2*r;
          if(flakes>.002){
            mark(g,"fragments",0,0,waveD,waveD*(major?.82:.71),-.10+.30*u,flakes*(major?.91:.66),newDye);
            if(major)mark(g,"flare",r*.72,-r*.38,.20*(1-u*.5),.17*(1-u*.5),-.29,flakes*.72,"rgb("+q.sun+")");
          }
          // A short local color handover, followed by a genuinely hollow front.
          // Do not turn the screen white or hide the figure inside a filled bloom.
          stamp(g,tiles(q,"pearl"),(major?.245:.17)*(1-.57*birth),-.12,env(0,.085,.18,.39,birth)*.93);
        }
      }
      rainfall(g,t,fail?p:q,major,fail);
    } finally {g.restore();}
  }
  // Warm only real Hall brushes, never load any artwork on Welcome.
  function warm(options={}) {
    const {source:p,target:q}=colors(options);
    warmMarks("pearl","silk","fragments","flare");
    for(const k of ["pearl","sash","shell","river"])tiles(p,k);
    if(options.kind!=="failure"){tiles(q,"pearl");tiles(q,"front");if(options.kind!=="minor")tiles(q,"plume");}
  }
  globalThis.BreakthroughSolar=Object.freeze({draw,warm});
})();
