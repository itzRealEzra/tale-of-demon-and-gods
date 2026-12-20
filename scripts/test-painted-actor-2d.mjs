import assert from "node:assert/strict";
import test from "node:test";
import { actorMotionWeights } from "../public/hall-actor.js";

const waists = [[.50073,.70801],[.49913,.72068],[.50054,.69883],[.49966,.71656],[.50035,.71522],[.50057,.72365]];
const pinned = (u,v,x,y,seated) => actorMotionWeights(u,v,x,y,seated).every(weight => weight === 0);

test("all six seated Dantian landmarks and their near edges are pinned", () => {
  for (const [x,y] of waists) {
    for (const dx of [-.04,0,.04]) for (const dy of [-.04,0,.04]) {
      assert.ok(pinned(x+dx,y+dy,x,y,true));
    }
  }
});

test("standing feet and seated robe hems never pick up idle motion", () => {
  for (const seated of [false,true]) for (const v of [.91,.94,1]) {
    for (let i=0;i<=64;i++) assert.ok(pinned(i/64,v,.5,seated ? .70 : .63,seated));
  }
});

test("cloth regions have separate, bounded motion above the pinned support", () => {
  for (const seated of [false,true]) {
    const maxima=[0,0,0];
    for (let i=0;i<=32;i++) for (let j=0;j<=32;j++) {
      const w=actorMotionWeights(i/32,j/32,.5,seated ? .70 : .63,seated);
      for (let k=0;k<3;k++) {
        assert.ok(w[k]>=0&&w[k]<=1);
        maxima[k]=Math.max(maxima[k],w[k]);
      }
    }
    for (const m of maxima) assert.ok(m>.40);
  }
});
