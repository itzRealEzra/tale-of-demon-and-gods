/* Inner Hall: transparent, continuous solar-wash choreography.
   Stateless per draw, apart from a small lazily baked bank of brush textures. */
(() => {
  "use strict";
  const TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos, clamp = v => Math.min(1, Math.max(0, v));
  const ease = (a, b, x) => { const n = clamp((x - a) / (b - a)); return n * n * (3 - 2 * n); };
  const env = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t));
  const rgba = (c, a) => "rgba(" + c + "," + clamp(a) + ")";
  const silver = {shade:"52,56,64", deep:"97,107,114", body:"146,151,149", light:"202,203,192", sun:"221,213,183"};
  const viridian = {shade:"32,63,58", deep:"59,104,82", body:"118,159,106", light:"188,204,138", sun:"236,200,120"};
  const amber = "238,172,78", copper = "145,92,43", paleGold = "248,221,146";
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
    strip(g,-1.03,.31,(u,t)=>flank(u,t)-.046*sin(Math.PI*t),flank,rgba(copper,.74),.019);
    strip(g,-1.06,.36,flank,(u,t)=>flank(u,t)+.070*Math.pow(Math.max(0,sin(Math.PI*t)),.6),rgba(amber,.95),.019);
    strip(g,-.85,-.06,(u,t)=>flank(u,t)+.045*sin(Math.PI*t),(u,t)=>flank(u,t)+.066*sin(Math.PI*t),rgba(paleGold,.99),.021);
    strip(g,1.85,2.55,(u,t)=>relief(u)-.035*sin(Math.PI*t),(u,t)=>relief(u)+.018*sin(Math.PI*t),rgba(amber,.75),.025);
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
    foot.addColorStop(.51,rgba(amber,.79));foot.addColorStop(.82,rgba(paleGold,.85));foot.addColorStop(1,rgba(amber,.15));
    g.beginPath();g.moveTo(-.37,.10);g.bezierCurveTo(.04,.13,.08,-.58,.63,-.45);
    g.bezierCurveTo(.94,-.35,.89,-.11,.54,-.08);
    g.bezierCurveTo(.63,-.15,.68,-.18,.64,-.24);
    g.bezierCurveTo(.45,-.43,.24,.02,-.15,.16);g.closePath();g.fillStyle=foot;g.fill();
    // A secondary flick leaves a notch of negative space in the curling silhouette.
    g.beginPath();g.moveTo(-.20,.14);g.bezierCurveTo(.15,.18,.24,-.11,.70,.07);
    g.bezierCurveTo(.47,-.02,.31,.29,-.20,.14);g.fillStyle=rgba(amber,.78);g.fill();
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
  function tiles(p,k) {
    const id=(p===silver?"s":"v")+k;
    if(!bank.has(id))bank.set(id,makeTile(k==="front"?320:k==="pearl"?112:176,g=>(k==="front"?corona:k==="pearl"?pearl:k==="plume"?plume:filament)(g,p)));
    return bank.get(id);
  }
  function stamp(g,tile,sz,angle,alpha,squash=1) {
    if(alpha<.003||sz<.002)return;
    g.save();g.rotate(angle);g.scale(1,squash);g.globalAlpha=clamp(alpha);
    g.drawImage(tile,-sz,-sz,2*sz,2*sz);g.restore();
  }
  // Lengths below are fractions of half the smaller canvas dimension.
  function draw(g,progress,options={}) {
    if(!g||!Number.isFinite(progress)||progress<=0||progress>=1)return;
    const w=g.canvas.width,h=g.canvas.height,R=Math.min(w,h)*.5;
    if(!R)return;
    const t=clamp(progress),major=options.kind==="major",fail=options.kind==="failure";
    const mortal=/mortal/i.test(options.realm||"mortal"), p=mortal?silver:viridian;
    const charge=env(0,.18,.615,.745,t), compress=ease(.26,.62,t);
    const release=major?.64:fail?.56:.57;
    const birth=clamp((t-release)/(1-release));
    g.save();
    try{
      g.translate(options.x??w/2,options.y??h/2);g.scale(R,R);
      g.globalCompositeOperation="source-over";
      if(charge>.003) {
        // Three unequal coils spiral in, then briefly disappear into the held pearl.
        const cloud=tiles(p,"sash"),count=major?3:2;
        for(let i=0;i<count;i++){
          const brushSize=(.61-.35*compress)*(1-.105*i);
          stamp(g,cloud,brushSize,-1.05+TAU*i/count+.86*t+.23*compress,charge*(.98-.16*i)*(1-.82*ease(.48,.62,t)),.82);
        }
        const countDust=major?21:13;
        for(let i=0;i<countDust;i++){
          const u=(i*.61803398875+t*(.44+.017*(i%4)))%1;
          const a=i*2.39996+1.5*u+.48*t;
          const r=(.085+.51*(1-u)**1.32)*(1-.43*compress);
          const x=cos(a)*r,y=sin(a)*r*.73;
          g.globalAlpha=charge*.86*Math.pow(sin(Math.PI*u),1.2);
          g.fillStyle=rgba(i%5?p.body:p.light,1);g.beginPath();
          g.ellipse(x,y,.003+.003*(i%3),.002+.001*(i%2),a,0,TAU);g.fill();
        }
        const beat=1+.045*sin(14*t)*charge, orb=(.17+.19*ease(.06,.42,t)-.10*compress)*(major?1: .84);
        stamp(g,tiles(p,"pearl"),orb*beat,0,charge);
      }
      if(t>=release&&birth<1){
        // Failure breaks inward. No growing wave or success-colored flash.
        if(fail){
          const hold=1-ease(.20,.94,birth);
          for(let i=0;i<2;i++)stamp(g,tiles(p,"sash"),(.35-.23*birth)*(1-.17*i),.6+3*i-.78*birth,(.72-.15*i)*hold*ease(0,.12,birth),.75);
          stamp(g,tiles(p,"pearl"),.15*(1-.81*ease(0,.86,birth)),0,hold);
          for(let i=0;i<8;i++){
            const a=i*2.4+.2,u=clamp((birth-.035*(i%3))/.96),r=.06+.25*u;
            const x=cos(a)*r,y=sin(a)*r*.26+.12*u*u;
            g.fillStyle=rgba(i%2?p.body:p.deep,.8);g.globalAlpha=sin(Math.PI*u)**1.5;
            g.beginPath();g.ellipse(x,y,.007*(1-.65*u),.0035,a,0,TAU);g.fill();
          }
        } else {
          const q=viridian;
          // Major pressure release: a green/gold rim emerges from the silver seed.
          // Its core is physically empty. After the peak only the travelling front remains.
          const front=tiles(q,"front"),max=major?1.02:.63;
          const u=ease(0,1,birth),r=max*(.115+.885*(1-(1-birth)**1.64));
          const alpha=env(0,.13,.66,1,birth);
          stamp(g,front,r,-.23+.10*u,alpha*(major?1:.78), major?.91:.70);
          if(major){
            // Prominences sprout at different times and independent angles, open,
            // shear and evaporate; the shell never resembles a single rigid wheel.
            const gas=tiles(q,"plume");
            const jets=[[-2.41,.01,.42],[-.61,.08,.53],[.68,.17,.29],[2.12,.04,.49],[2.70,.25,.23]];
            for(const [a,start,length] of jets){
              const k=clamp((birth-start)/(.86-start)), strength=env(0,.19,.52,1,k);
              if(strength<=.003)continue;
              const aa=a+.10*u-.23,cast=r*(.70+.01*sin(4*a));
              g.save();g.translate(cos(aa)*cast,sin(aa)*cast*.91);g.rotate(aa);
              const lengthNow=length*(.23+.77*ease(0,.79,k));
              stamp(g,gas,lengthNow,.13+.64*ease(.06,.87,k),strength*(1-.10*k),.89+.24*k);
              g.restore();
            }
          }
          const back=clamp((birth-.19)/.81);
          if(major&&back>0) stamp(g,front,.63*(.14+.86*(1-(1-back)**1.6)),1.08+.15*back,.29*env(0,.18,.55,1,back),.82);
          const sparks=major?27:10;
          for(let i=0;i<sparks;i++) {
            const cycle=clamp((birth-(i%7)*.019)/(1-(i%7)*.019));
            const a=(i%3===0?-.58:i%3===1?2.10:-2.62)+.58*sin(i*1.72);
            const rr=max*(.08+.78*(1-(1-cycle)**(1.15+.27*(i%4))))*(.72+.28*(i%5)/4);
            g.globalAlpha=.94*sin(Math.PI*cycle)**1.2;
            g.fillStyle=rgba(i%3===0?amber:i%3===1?q.light:q.deep,1);g.beginPath();
            g.ellipse(cos(a)*rr,sin(a)*rr*.90,(.007+.003*(i%3))*(1-.38*cycle),.0045,a+.64,0,TAU);g.fill();
          }
          const flame=env(0,.08,.15,.47,birth);
          stamp(g,tiles(q,"pearl"),(major?.25:.16)*(1-.6*birth),-.12,flame*.93);
        }
      }
    } finally {g.restore();}
  }
  // Optional narrow warm-up: call from an idle slot on Hall entry only.
  function warm(options={}) {
    const p=/mortal/i.test(options.realm||"mortal")?silver:viridian;
    tiles(p,"pearl");tiles(p,"sash");
    if(options.kind!=="failure"){tiles(viridian,"pearl");tiles(viridian,"front");if(options.kind!=="minor")tiles(viridian,"plume");}
  }
  globalThis.BreakthroughSolar=Object.freeze({draw,warm});
})();
