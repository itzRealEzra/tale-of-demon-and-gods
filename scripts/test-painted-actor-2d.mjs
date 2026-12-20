import assert from "node:assert/strict";
import test from "node:test";
import { actorChestOffsets, actorMotionWeights } from "../public/hall-actor.js";
import { TUTORIAL_ACTORS } from "../public/character-tutorial-anchors.js";

const seats = Object.values(TUTORIAL_ACTORS).map(actor => actor.seated);
const pinned = (u,v,x,y,seated) => actorMotionWeights(u,v,x,y,seated).every(weight => weight === 0);

test("all six seated Dantian landmarks and their near edges are pinned", () => {
  assert.equal(seats.length, 6);
  for (const { waist: [wx,wy], contact: [hem,left,right] } of seats) {
    const x = wx/576, y = wy/648;
    for (const u of [left,(left+right)/2,right]) assert.ok(pinned(u/576,hem/648,x,y,true));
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

test("meditation keeps the same breath at 48% of the standing-strength stroke", () => {
  const width = 215, height = 245;
  const near = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-12);
  for (const attention of [0,.5,1]) for (const breath of [-1,0,1]) {
    const old = [width * breath * (.025+.018*attention), height * breath * (.0062+.0048*attention)];
    const standing = actorChestOffsets(width,height,breath,attention,0,false);
    const seated = actorChestOffsets(width,height,breath,attention,0,true);
    near(standing[0],old[0]);
    near(standing[1],old[1]);
    near(seated[0],old[0]*.48);
    near(seated[1],old[1]*.48);
  }
});

test("quiet respiration does not scale breakthrough recoil", () => {
  const width = 215, height = 245, recoil = .8;
  for (const seated of [false,true]) {
    const base = actorChestOffsets(width,height,1,1,0,seated);
    const impact = actorChestOffsets(width,height,1,1,recoil,seated);
    assert.equal(impact[0],base[0]);
    assert.ok(Math.abs((impact[1]-base[1])+height*recoil*.006)<1e-12);
  }
});
