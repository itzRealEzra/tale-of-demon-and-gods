import {mark, warmMarks, ready} from "./assets/rework/effects/pigment.js";
/* Layered mineral washes, lacquered seals and independently timed foil glints.
 * The caller owns animation timing and gameplay state. */
(() => {
  "use strict";
  const TAU = Math.PI * 2, cache = new Map();
  const ids = ["cloud","flame","frost","mountain","heaven","star"];
  const grades = ["common","uncommon","rare","epic","heavenly","mythic"];
  const palettes = [
    ["#203e50","#477b87","#96c5bb","#ccad77"],
    ["#562e47","#a94c53","#df855f","#e9b66f"],
    ["#29384d","#526783","#a7c6d2","#d7b7a0"],
    ["#303d49","#5f7880","#a69670","#d7ae65"],
    ["#233b4e","#477787","#c9bd99","#c8775c"],
    ["#312f49","#755273","#ae7790","#e1a868"]
  ];
  const clip = t => Math.max(0,Math.min(1,t));
  function ease(t){t=clip(t); return t*t*(3-2*t);}
  const step=(a,b,t)=>ease((t-a)/(b-a));
  function rand(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
  function layer(box,draw,seed=1) {
    const [x,y,w,h]=box, d=1.65;
    const canvas=typeof OffscreenCanvas==="function" ? new OffscreenCanvas(Math.ceil(w*d),Math.ceil(h*d)) : document.createElement("canvas");
    canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);
    const c=canvas.getContext("2d",{alpha:true}); if(!c)throw Error("Root pigment canvas unavailable");
    c.setTransform(d,0,0,d,-x*d,-y*d);c.lineCap="round";c.lineJoin="round";draw(c);
    // Flecks of paper tooth live IN the ink, never in a rectangular backing.
    const r=rand(seed);c.globalCompositeOperation="source-atop";
    // Broad softly bleeding mineral washes + a few broken bristle pulls.
    // Baked once per part, so the paper tooth follows the illustrated surface.
    for(let n=0;n<Math.ceil(w*h/170);n++){
      const u=x+r()*w,v=y+r()*h,l=3+r()*7,rr=1.4+r()*3;
      c.save();c.translate(u,v);c.rotate(-.72+r()*.47);c.scale(l,rr);
      const g=c.createRadialGradient(-.12,.04,.02,0,0,1);const col=n%3?"#192b3c":"#eed1a5";
      g.addColorStop(0,col+"54");g.addColorStop(.53,col+"2b");g.addColorStop(1,col+"00");
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(let n=0;n<Math.ceil(w*h/62);n++){
      const u=x+r()*w,v=y+r()*h,l=1.5+r()*7,rr=r();c.globalAlpha=.17+rr*.18;
      c.strokeStyle=rr>.71?"#e4c391":"#253344";c.lineWidth=.18+r()*.46;
      c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+l*.4,v-l*.4,u+l,v-l*(.31+.4*r()));c.stroke();
    }
    for(let n=0;n<Math.ceil(w*h/21);n++){
      c.globalAlpha=.10+r()*.19;c.fillStyle=n%4?"#172a37":"#e8ca98";
      const lx=x+r()*w,ly=y+r()*h, lw=.27+r()*1.1;
      c.fillRect(lx,ly,lw,.21+r()*.65);
    }
    c.globalCompositeOperation="destination-out";
    for(let n=0;n<Math.floor(w*h/48);n++){
      const u=x+r()*w,v=y+r()*h;c.globalAlpha=.11+r()*.36;
      c.fillRect(u,v,.28+r()*.76,.24+r()*.52);
    }
    return {canvas,x,y,w:canvas.width/d,h:canvas.height/d};
  }
  function pigment(c,x,y,x2,y2,...colors){
    const g=c.createLinearGradient(x,y,x2,y2);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  const fill=(c,d,col)=>{c.fillStyle=col;c.fill(new Path2D(d));};
  const line=(c,d,col,w=1)=>{c.lineWidth=w;c.strokeStyle=col;c.stroke(new Path2D(d));};
  function dot(c,x,y,rx,ry,col,r=0){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,r,0,TAU);c.fill();}
  function stamp(c,l,x=0,y=0,sx=1,sy=sx,angle=0,alpha=1){
    if(alpha<=.001||sx<=.001||sy<=.001)return;
    c.save();c.globalAlpha*=alpha;c.translate(x,y);if(angle)c.rotate(angle);c.scale(sx,sy);
    c.drawImage(l.canvas,l.x,l.y,l.w,l.h);c.restore();
  }
  // An off-axis hooked tip, split belly and fine vein make one washstroke.
  function plume(c,x,y,sx,sy,angle,cols){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
    fill(c,"M 0 0 C -5 -5 -14 -16 -8 -30 Q -5 -39 4 -46 Q 0 -38 2 -32 C 10 -23 8 -10 0 0 Z",
      pigment(c,-8,-42,8,-7,cols[2],cols[1],cols[0]));
    line(c,"M 0 -2 Q -6 -20 2 -42",cols[3],.76);
    line(c,"M -3 -18 Q -7 -22 -7 -26 M -3 -14 Q 2 -19 4 -24",cols[2],.6);
    c.restore();
  }
  function ambient(P,k){
    const sprites={};
    sprites.mist=layer([-57,-21,114,42],c=>{
      const g=c.createRadialGradient(-3,1,0,0,0,55);g.addColorStop(0,P[1]+"5c");g.addColorStop(.43,P[2]+"39");g.addColorStop(1,P[1]+"00");
      c.save();c.scale(1,.34);c.fillStyle=g;c.fillRect(-55,-55,110,110);c.restore();
      fill(c,"M -54 5 C -42 7 -32 0 -25 0 Q -32 4 -35 5 C -12 1 0 -6 15 -4 Q 9 -3 5 -1 Q 29 -7 51 -8 C 31 -3 18 2 4 3 Q 10 1 14 -1 C -4 -1 -28 10 -54 5 Z",P[2]+"6e");
    },100+k);
    sprites.mote=layer([-5,-6,10,12],c=>{fill(c,"M 0 -5 C -1 -2 -3 -1 -3 1 Q -3 4 1 4 C 3 1 1 0 0 -5 Z",P[3]);},43);
    return sprites;
  }
  function koi(P){
    return layer([-47,-30,92,64],c=>{
      const G=pigment(c,-30,-15,21,13,P[0],P[1],P[2],P[0]);
      fill(c,"M -18 -4 C -6 -19 18 -17 32 -8 Q 43 -2 35 6 C 24 12 9 10 -4 4 Q -12 1 -20 6 Z",G);
      fill(c,"M -17 -4 C -31 -3 -37 -17 -45 -19 Q -43 -8 -34 0 Q -40 4 -43 14 Q -34 13 -26 8 L -18 6 Z",pigment(c,-44,-16,-17,9,P[2],P[1],P[0]));
      fill(c,"M -1 -10 Q 1 -26 12 -27 Q 7 -21 9 -15 L 15 -13 Z M 11 6 Q 6 19 -7 23 Q -4 16 -4 10 Z",P[1]);
      line(c,"M -39 -13 Q -31 -2 -22 1 M -38 10 L -23 3 M -4 19 L 4 8 M 4 -17 L 8 -23",P[2],1);
      line(c,"M 22 -11 Q 16 0 26 7 M 28 4 Q 35 4 39 1 Q 41 5 43 5",P[0],1.3);
      for(let i=0;i<6;i++)for(let j=0;j<3;j++){let x=-10+i*5+j%2*2,y=-8+j*4.8;line(c,"M"+x+" "+y+"q4 4 7 0",j===0?P[2]:P[3]+"aa",.85);}
      dot(c,31,-4,2,2,P[0]);dot(c,31.4,-4.6,.7,.65,P[3]);
    },1001);
  }
  function lotus(P){
    const petal=layer([-17,-48,34,51],c=>{plume(c,0,1,1.43,1,0,P);},112);
    const heart=layer([-15,-18,30,33],c=>{
      for(let i=0;i<10;i++){const a=i*TAU/10, x=Math.cos(a)*10,y=Math.sin(a)*5-4;
        line(c,"M0 8 Q"+x+" 1 "+x+" "+(y-3),P[3],.8);dot(c,x,y-3,1.2,1.8,P[3]);}
      fill(c,"M -9 4 Q -7 -1 1 -2 Q 8 -1 10 3 Q 6 9 -1 10 Q -6 9 -9 4 Z",pigment(c,0,-4,0,10,P[3],P[1],P[0]));
    }); return {petal,heart};
  }
  function lunar(P){
    const moon=layer([-55,-54,110,108],c=>{
      fill(c,"M 28 -41 C 2 -46 -29 -28 -30 -2 C -32 23 -12 39 14 43 C -17 53 -50 32 -49 2 C -49 -29 -16 -55 14 -47 Z",pigment(c,-37,-40,15,42,P[2],P[1],P[0]));
      line(c,"M 17 -44 C -15 -47 -44 -23 -44 1 Q -45 31 -13 41",P[3],1.5);
      line(c,"M -43 8 Q -40 28 -25 34 M -37 -23 L -32 -29 M -6 -43 L 3 -44",P[2],1);
      for(let i=0;i<13;i++){let a=2.1+i*.17;dot(c,-1+Math.cos(a)*44, Math.sin(a)*43, .75+(i%3)*.25,.6,P[3]);}
    },212);
    const branch=layer([-65,-15,132,52],c=>{
      fill(c,"M -63 31 C -44 33 -23 17 -7 15 Q 9 11 27 1 Q 44 -7 62 -9 Q 41 -2 29 4 Q 11 16 -7 19 Q -22 21 -35 30 Q -47 36 -63 31 Z",pigment(c,-54,26,58,-8,P[0],P[1],P[0]));
      line(c,"M -33 27 Q -27 17 -33 13 Q -34 8 -30 3 M 0 14 Q 4 6 12 2 Q 17 0 20 -8 M 31 3 Q 43 7 50 3",P[0],2.2);
      for(const [x,y] of [[-30,3],[-33,12],[20,-8],[11,2],[45,4],[50,-7],[57,-8]]){
        for(let j=0;j<5;j++){const a=j*TAU/5;dot(c,x+Math.cos(a)*2.5,y+Math.sin(a)*2.5,2.3,1.8,j%2?P[2]:P[3],a);}
        dot(c,x,y,1,1,P[0]);}
    },122);
    const hare=layer([-27,-42,56,69],c=>{
      fill(c,"M -13 17 C -25 10 -21 -8 -10 -13 Q -2 -18 5 -11 Q 6 -21 13 -23 C 10 -30 9 -35 12 -38 Q 16 -37 18 -24 Q 20 -38 27 -40 Q 29 -32 22 -20 C 28 -16 26 -11 27 -8 Q 26 -4 19 -3 Q 16 1 14 4 Q 15 12 19 16 Q 15 18 9 15 Q -2 22 -13 17 Z",pigment(c,10,-30,-8,19,P[2],P[2],P[1],P[0]));
      dot(c,-19,7,5,4,P[2]);line(c,"M 12 -35 Q 16 -31 16 -25 M 24 -35 L 20 -23 M -11 1 Q -1 -3 4 6 Q 8 13 0 15 M 8 -10 Q 13 -6 21 -6",P[1],1.3);
      dot(c,21,-14,1.55,1.2,P[0]);dot(c,22,-14.4,.48,.4,P[3]);
    },232);
    return {moon,branch,hare};
  }
  function landscape(P){
    const peak=layer([-44,-60,87,111],c=>{
      fill(c,"M -43 45 Q -40 38 -35 24 L -30 22 Q -27 16 -24 5 L -20 9 Q -16 5 -15 -7 L -9 -15 Q -8 -28 -4 -35 Q 0 -42 3 -54 Q 6 -51 6 -46 L 9 -44 Q 10 -37 12 -32 L 15 -35 Q 16 -24 20 -19 L 22 -9 26 -10 Q 25 -4 29 1 Q 34 10 38 13 L 40 26 Q 44 34 37 43 Q 20 49 13 46 Q -8 53 -18 48 L -28 50 Z",pigment(c,-29,-12,27,17,P[2],P[1],P[0],P[1]));
      fill(c,"M -39 39 L -30 23 -23 10 -18 11 -12 -7 -8 -13 -2 -33 3 -54 2 -35 -3 -21 -2 -16 -10 1 -9 7 -17 15 -22 28 Z",P[3]+"ca");
      fill(c,"M 3 -53 L 9 -35 7 -21 14 -17 11 -7 20 1 19 7 29 18 27 28 36 36 16 32 10 19 2 18 0 7 -6 7 -2 -9 0 -15 -3 -19Z",P[0]+"be");
      const r=rand(273);
      for(let i=0;i<26;i++){let y=-34+i*2.9, w=(y+52)*.31, x=(r()-.47)*w;line(c,"M"+x+" "+y+"l-2.6 4 1.2 2 -3 4",i%4?P[0]+"8f":P[3],.45+r()*.85);}
      // Break the foot of each peak into the surrounding valley mist.
      c.save();c.globalCompositeOperation="destination-out";
      const fog=c.createLinearGradient(0,24,0,48);
      fog.addColorStop(0,"#0000");fog.addColorStop(.45,"#0003");fog.addColorStop(.85,"#000b");fog.addColorStop(1,"#000");
      c.fillStyle=fog;c.fillRect(-44,24,88,28);c.restore();
    },333);
    const pine=layer([-49,-50,100,94],c=>{
      fill(c,"M -30 41 Q -25 32 -10 24 Q 1 14 -4 5 Q -10 -5 1 -15 Q 9 -22 6 -36 L 9 -42 Q 12 -21 5 -14 Q -2 -3 4 8 Q 10 18 -4 28 L -17 39 Z",P[0]);
      line(c,"M -3 18 Q -12 8 -23 7 Q -29 4 -32 -2 M 1 -2 Q 13 -11 23 -9 L 32 -15 M 3 -14 Q -4 -22 -18 -26 M 7 -25 Q 15 -35 27 -34",P[0],2.4);
      const r=rand(657);
      for(const [x,y,s] of [[-29,-1,12],[-17,6,11],[-15,-26,12],[23,-34,12],[30,-15,11],[19,-10,10],[7,-39,10]]){
        for(let i=0;i<13;i++){let ox=x+(r()-.5)*s*1.5, oy=y+r()*2, ex=ox+(r()-.5)*s*1.1,ey=oy-2-r()*5;
          line(c,"M"+ox+" "+oy+"Q"+ox+" "+(oy-2)+" "+ex+" "+ey,i%4?P[0]:P[1],.7+r()*.8);}
      }
    },549);
    return {peak,pine};
  }
  function celestial(P){
    const plumeP=[P[0],P[1],"#d2c7a7","#c89463"];
    const wing=layer([-8,-28,88,54],c=>{
      fill(c,"M 0 4 Q 10 -11 35 -15 Q 51 -19 74 -24 Q 64 -15 55 -10 L 72 -16 Q 65 -7 56 -4 Q 60 -4 62 -5 Q 52 -1 42 1 Q 54 1 63 -2 Q 53 6 47 7 L 51 6 Q 44 10 31 11 Q 44 11 48 9 Q 29 25 8 16 Z",pigment(c,6,15,48,-20,P[0],P[1],plumeP[2],P[0]));
      for(let i=0;i<8;i++){let x=19+i*5.4,y=14-i*4.8;
        line(c,"M 2 8 Q "+(x*.47)+" "+(y+4)+" "+x+" "+y,(i%2?P[0]:plumeP[2])+"c8",1.05);}
      line(c,"M 1 4 Q 22 -13 47 -16",plumeP[3],1.6);
    },445);
    const body=layer([-63,-41,136,78],c=>{
      fill(c,"M -45 21 Q -32 18 -19 8 Q -6 -2 9 -3 C 23 -2 25 -9 21 -17 Q 18 -27 29 -29 Q 39 -32 46 -28 L 60 -27 48 -23 Q 41 -23 35 -23 Q 27 -23 30 -15 C 37 -2 26 6 18 11 Q 8 21 -13 17 L -35 27 -27 18 Z",pigment(c,-23,22,36,-28,P[0],P[1],"#c8c5ab","#ddd2ac"));
      fill(c,"M 33 -28 Q 40 -34 47 -28 L 43 -26 36 -26 Z",P[3]);fill(c,"M 45 -28 L 65 -30 47 -25 Z",plumeP[3]);
      line(c,"M -8 16 Q -25 29 -46 30 L -59 34 M -5 16 Q -20 32 -41 34",P[0],1.15);
      fill(c,"M 35 -25 Q 19 -25 26 -14 Q 33 -1 23 3 Q 28 -2 23 -10 Q 14 -25 29 -28 Z",P[1]+"ba");
      line(c,"M 29 -22 Q 23 -19 27 -12 Q 32 -2 24 3 M -19 13 Q -5 5 10 4",P[0],.9);
      dot(c,42,-26,1.7,1.35,P[0]);dot(c,42.6,-26.6,.45,.45,"#e2c8a2");
    },444);
    return {wing,body};
  }
  function astral(P){
    const body=layer([-71,-67,141,143],c=>{
      const shape="M 43 36 C 12 71 -57 68 -62 27 C -68 -4 -25 -13 -17 -26 C -7 -44 -18 -58 -39 -57 C -18 -64 6 -54 3 -33 C 2 -9 -42 -2 -44 21 C -48 47 1 60 32 34 Z";
      fill(c,shape,pigment(c,-50,38,12,-39,P[0],P[1],P[2],P[0]));
      line(c,"M -37 -58 Q -8 -67 -7 -44 C -4 -11 -62 -11 -54 26 Q -49 53 -11 55",P[3],1.6);
      line(c,"M -54 27 Q -48 49 -20 50 M -42 43 L -34 45 M -47 6 Q -36 -4 -26 -9 M -12 -40 Q -10 -50 -18 -55",P[2],1.4);
      const r=rand(852);const path=new Path2D(shape);c.save();c.clip(path);
      for(let y=-64;y<66;y+=5.2)for(let x=-67; x<48;x+=6.3){
        let xx=x+(Math.round(y/5.2)%2)*3+(r()-.5)*2.2,yy=y+(r()-.5)*2.8;
        const q=r(),qx=1+r()*1.4;line(c,"M"+xx+" "+yy+"q"+qx+" -2.6 3.7 -.3l-.7 1.3",q>.87?P[3]+"be":q>.55?P[2]+"a5":P[0]+"9e",.47+r()*.35);
      }c.restore();
      for(const [x,y,a] of [[-33,-55,-.8],[-22,-50,-.55],[-13,-40,-.3],[-13,-27,-.45],[-26,-12,.8],[-40,-5,1.3],[-54,6,1.25],[-57,21,1.7],[-53,33,2.2],[-42,44,2.6],[-27,51,2.9],[-9,55,3],[6,54,3.4]]){
        c.save();c.translate(x,y);c.rotate(a);const sz=.62+.29*r();c.scale(sz,sz*(.68+r()*.45));
        fill(c,"M -3 1 Q 0 -6 5 -11 Q 4 -6 5 -4 Q 7 -4 9 -5 Q 6 1 1 2 Z",pigment(c,5,-11,2,2,P[3],P[1],P[0]));c.restore();}
    },554);
    const head=layer([-33,-44,82,77],c=>{
      // A long whiskered snout with a forked antler, pointed ear and flowing beard.
      fill(c,"M -20 17 Q -20 7 -15 0 L -29 -13 Q -18 -11 -11 -7 Q -16 -21 -7 -26 Q -6 -18 0 -15 L 7 -20 18 -12 20 -7 33 -7 Q 43 -8 43 -2 L 38 4 23 7 Q 18 13 30 9 Q 26 18 14 18 L 4 13 Q -5 18 -8 28 Q -10 25 -10 17 Q -17 24 -25 29 Q -24 25 -19 16 Q -24 20 -30 21 Q -23 17 -20 11 Z",pigment(c,-18,18,24,-15,P[0],P[1],P[2],P[3]));
      fill(c,"M -6 -18 Q -7 -27 -18 -31 L -27 -40 -23 -40 -17 -35 -17 -41 -14 -39 -13 -33 -6 -29 -8 -40 -5 -40 -1 -26 2 -21 Z M 5 -17 Q 11 -23 12 -35 L 9 -40 13 -39 15 -34 20 -42 22 -41 17 -29 23 -31 25 -30 15 -23 12 -17 Z",pigment(c,-7,-41,3,-18,P[3],P[2],P[1]));
      line(c,"M -14 -4 Q -2 -12 9 -8 L 16 -4 M 35 -4 Q 38 -5 39 -2 M 7 10 Q 14 13 23 8 M 13 -2 Q 5 -2 3 2",P[0],2);
      dot(c,13,-4,2.65,1.75,"#e8b663",-.25);dot(c,14,-4.2,.55,1.1,P[0]);
      line(c,"M 12 3 Q 28 6 40 2 M -9 8 L -15 18 M -1 10 L -6 21 M 15 -9 L 20 -8",P[3],1.05);
      line(c,"M 35 2 Q 51 0 46 -10 Q 44 -16 48 -20 M 26 7 C 37 13 43 9 48 5 M 7 14 Q 2 24 -15 29",P[3],1.15);
    },555);
    return {body,head};
  }
  const artists=[
    P=>({fish:koi(P)}),lotus,lunar,landscape,celestial,astral
  ];
  function prepare(k){
    let s=cache.get(k);if(s)return s;
    const P=palettes[k];
    s={...ambient(P,k),...artists[k](P)};
    cache.set(k,s);return s;
  }
  function brush(c,p,a,r,angle,span,width,col) {
    // Freehand tapered sweep. Streaks develop from tip to belly, not spins of a ring.
    if(p<=.01||a<=.008)return;
    const pts=[],inner=[],n=18;
    for(let i=0;i<=n;i++){
      const u=i/n, f=u*p, th=angle+f*span, swell=Math.sin(Math.PI*u)**.72,
        rr=r+Math.sin(f*4.9+angle)*6+f*8,
        w=width*swell*(.72+.28*Math.cos(f*13+angle));
      pts.push([Math.cos(th)*(rr+w),Math.sin(th)*(rr+w)*.72]);
      inner.push([Math.cos(th)*(rr-w),Math.sin(th)*(rr-w)*.72]);
    }
    c.save();c.globalAlpha*=a;c.beginPath();c.moveTo(...pts[0]);for(const pt of pts)c.lineTo(...pt);
    for(let j=n;j>=0;j--)c.lineTo(...inner[j]);c.closePath();c.fillStyle=col;c.fill();c.restore();
  }
  function luminous(c,x,y,r,col,a){
    if(a<=.005||r<.25)return;
    c.save();c.globalAlpha*=a;c.translate(x,y);
    const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col+"bc");g.addColorStop(.22,col+"80");g.addColorStop(.58,col+"35");g.addColorStop(1,col+"00");
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
  }
  function crest(c,k,s,P,t){
    const build=step(.09,.55,t), up=step(.22,.61,t), bloom=step(.36,.69,t), late=step(.63,.96,t);
    const drift=Math.sin(t*TAU),breathe=Math.sin((t-.36)*Math.PI*2);
    switch(k){
    case 0: {
      // A pair of scaled azure carp turns through a slanted bank of cloud.
      const f=step(.12,.59,t), a=-1.6+f*1.03+.27*t;
      stamp(c,s.mist,-12,-7,1.3,.91,-.45,build*.87);
      for(let j=0;j<2;j++){
        const th=a+j*Math.PI, x=33*Math.cos(th),y=18*Math.sin(th);
        stamp(c,s.fish,x,y,(j?.80:1)*(.52+.48*f),j?.67:.92,th+1.68,step(.13+.11*j,.5+.07*j,t));
      }
      brush(c,up,.78,45,2.35,1.30,1.1,P[2]);break;
    }
    case 1:{
      // Rooted flame-lotus: separate petals open from the seat of the blossom.
      for(let j=0;j<7;j++){
        const q=j-3,d=Math.abs(q),b=step(.10+d*.035,.49+d*.035,t);
        stamp(c,s.petal,0,17,.81+.28*b,(.38+.85*b)*(1-.055*d),q*(.045+.40*b)+.035*drift*q,b);
      }
      for(let j=0;j<5;j++){
        const q=j-2,d=Math.abs(q),b=step(.22+d*.024,.65,t);
        stamp(c,s.petal,0,19,.66+.05*b,(.18+.65*b)*(1-.06*d),q*(.2+.45*b)+.03*breathe,b);
      }
      stamp(c,s.heart,0,13,.73+.39*bloom,1,0,bloom);
      luminous(c,1,10,20,P[3],bloom*.55);break;
    }
    case 2:{
      // Moon-hare above a dark, flowering bank. A single hanging crescent,
      // not a disc, keeps the background visible through its lunar silhouette.
      stamp(c,s.moon,-4,-1,.83+.27*build,1,-.17+.12*build,build);
      stamp(c,s.branch,0,8,.72+.40*build,1,-.12+.1*build,build);
      stamp(c,s.hare,3,3,.86+.18*up,.84+.17*up+.012*breathe,-.075+.06*up,up);
      for(let j=0;j<5;j++){let q=step(.4+j*.039,.97,t);if(q>0)stamp(c,s.mote,11+j*9-q*10,-27+(j%3)*9+q*25,.36,.46,.6+j*.23+q,Math.sin(Math.PI*q)*.9);}
      break;
    }
    case 3:{
      // Hand-cut rock faces surface from separate washes; the pine catches gold.
      stamp(c,s.peak,-32,10,.77,.30+.56*build,-.18,build*.76);
      stamp(c,s.peak,32,10,.82,.22+.56*build,.22,build*.73);
      stamp(c,s.mist,9,6,1.19,.81,-.13,build);
      stamp(c,s.peak,2,4,1.06,.18+1.04*up,-.07,up);
      stamp(c,s.pine,-24,8,.54,.48+.13*bloom,-.12,bloom);
      stamp(c,s.mist,0,42,1.44,1,-.09,up);
      brush(c,bloom,.79,54,-2.9,1.19,1.12,P[3]);break;
    }
    case 4:{
      // Five mineral pigments interleave into the wing, with an articulated downstroke.
      const five=["#c48772","#729a99","#bbab76","#778aa7","#a795ab"];
      for(let j=0;j<5;j++)
        brush(c,step(.13+j*.026,.64,t),step(.18,.61,t)*.71,34+j*7,1.89+j*.13,1.48+.11*j,1.3+j*.2,five[j]);
      const flight=step(.19,.60,t),settle=step(.60,.89,t);
      stamp(c,s.wing,-9,1,.55+.34*flight,.44+.5*flight,-2.49+.47*flight-.18*settle,flight*.82);
      stamp(c,s.body,0,0,.76+.34*flight,1.06,-.12+.055*drift,up);
      stamp(c,s.wing,-4,2,.81+.28*flight,.43+.6*flight,-1.64+.67*flight-.19*settle,flight);
      break;
    }
    case 5:{
      // The ink gathers into a coiled, antlered dragon around an exposed pearl.
      brush(c,build,build*.82,45,1.72,2.85,3.6,P[1]);
      const w=step(.18,.55,t), h=step(.35,.62,t);
      stamp(c,s.body,-2,-1,.75+.25*w,.68+.37*w,-.13+.11*w,w);
      stamp(c,s.head,29,31,.68+.27*h,.68+.27*h,-.56-.14*h-.035*breathe,h);
      const px=47,py=-17; luminous(c,px,py,9+10*bloom,P[3],bloom);
      dot(c,px,py,1.5+2.3*bloom,1.45+2.2*bloom,"#e6c99e");
      for(let j=0;j<7;j++){const a=-1.42+j*.65,r=29+j%3*9, x=6+Math.cos(a)*r,y=-29+Math.sin(a)*r*.64;
        const lit=step(.42+j*.023,.68+j*.014,t);
        if(lit){c.save();c.globalAlpha*=lit*.8;dot(c,x,y,j===0?1.9:1.05,j===0?2.15:.95,P[3]);c.restore();}}
      break;
    }}
    // The flare is restricted to the illustrated silhouette, never the whole panel.
    if(k>=3)brush(c,step(.49,.72,t),(1-late)*up*.68,64,-.66,1.25,1.4,P[3]);
  }
  function key(tier){
    const raw=String(tier?.id||tier?.grade||tier||"cloud").trim().toLowerCase();
    const i=ids.indexOf(raw);return i>=0?i:Math.max(0,grades.indexOf(raw));
  }
  function draw(c,progress,tier){
    if(!c||!c.canvas)return;
    const W=c.canvas.width,H=c.canvas.height,size=Math.min(W,H);
    const t=clip(Number(progress)||0),k=key(tier),P=palettes[k];
    c.save();
    try{
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);if(!size||t<=0||t>=1)return;
      const s=prepare(k);c.globalCompositeOperation="source-over";c.globalAlpha=step(0,.075,t)*(1-step(.82,1,t));
      c.imageSmoothingEnabled=true;c.translate(W/2,H/2);c.scale(size/196,size/196);
      const charge=step(0,.27,t),gather=step(.18,.62,t),unwind=step(.61,.93,t);
      luminous(c,-1,2,22+36*gather,P[2],(.43+.16*(k>=3))*charge*(1-unwind*.72));
      const m=1+.12*gather;
      stamp(c,s.mist,-20+15*gather,18-7*gather,m,1.17,-.23,charge*(.80-.34*unwind));
      stamp(c,s.mist,22-12*gather,-19+8*gather,.77+.2*gather,.85,-.42,charge*.72);
      brush(c,step(.015,.44,t),charge*(1-.65*unwind),40,-2.94,.95+gather*1.15,3.1,P[1]);
      brush(c,step(.06,.50,t),charge*(1-.68*unwind),49,.12,1.61,1.75,P[2]);
      warmMarks(ids[k],"silk","flare");if(k>=3)warmMarks("fragments");
      // Two fine currents tighten independently; the old spirit silhouette is
      // the underpainting, not a second competing focal point behind the seal.
      const seal=ready(ids[k])?step(.47,.68,t):0,pool=charge*(1-step(.53,.83,t));
      mark(c,"silk",-21+13*gather,-5,56+17*gather,87,-.75+1.24*gather,.80*pool,P[1]);
      mark(c,"silk",21-11*gather,9,45,64,2.34+.70*gather,.61*pool,P[2]);
      c.save();c.globalAlpha*=1-.80*seal;crest(c,k,s,P,t);c.restore();
      const jewel=52+(k>=3?48:38)*step(.48,.74,t);
      mark(c,ids[k],0,0,jewel,jewel,0,seal);
      const glint=step(.61,.67,t)*(1-step(.70,.86,t));
      mark(c,"flare",jewel*.17,-jewel*.22,27,23,-.18,.93*glint,P[3]);
      if(k>=3){
        const orbit=step(.32,.55,t)*(1-step(.67,.88,t));
        mark(c,"fragments",0,2,147,126,-.78+.77*gather,.78*orbit,P[3]);
        if(k>=4)mark(c,"flare",-jewel*.30,jewel*.13,20,18,.61,.67*glint,P[2]);
      }
      // Irregular foil shavings follow an outward curling path, not a screen flash.
      const count=k<3?12:k===5?24:18;
      for(let i=0;i<count;i++){
        const seed=((i*19+7)%count)/count;
        const q=clip((t-.23-seed*.30)/(.41+seed*.14));
        if(!(q>0&&q<1))continue;
        const a=i*2.39996+q*(.40+seed*.5), r=18+seed*15+q*(37+seed*14);
        const z=(.16+.26*seed)*Math.sin(Math.PI*q)**.4;
        stamp(c,s.mote,Math.cos(a)*r,Math.sin(a)*r*.81,z,z*1.45,a+q,Math.sin(Math.PI*q)*.95);
      }
    }finally{c.restore();}
  }
  globalThis.RootInkVfx=Object.freeze({draw});
})();
