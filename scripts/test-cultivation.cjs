"use strict";

// node --test scripts/test-cultivation.cjs (or run beside cultivation-engine.js in a staging folder)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const candidates = [path.join(__dirname, "../public/cultivation-engine.js"), path.join(__dirname, "cultivation-engine.js")];
const file = candidates.find(p => fs.existsSync(p));
assert.ok(file, "Expected production module in public/ or alongside the test");
const context = vm.createContext({});
new vm.Script(fs.readFileSync(file, "utf8"), { filename: file }).runInContext(context);
const { create, realms } = context.CultivationEngine;
const MAX_VALID_ROLL = 1 - Number.EPSILON / 2;
function harness(roll = 0, opts = {}) {
  let time = 1_000_000, value = roll, rngCalls = 0;
  const e = create({ now: () => time, random: () => { rngCalls++; return typeof value === "function" ? value() : value; }, ...opts });
  return { e, s: () => e.snapshot(), advance(ms) { time += ms; }, setRoll(v) { value = v; },
    calls: () => rngCalls, afford() { const s = e.snapshot(); assert.notEqual(s.required, null);
      time += 1000 * Math.ceil(Math.max(0, s.required - s.qi) / s.rate); assert.ok(e.snapshot().canBreakthrough); } };
}
function resolve(h) { const event = h.e.attempt(); assert.ok(event); assert.ok(h.e.finish(event.id)); return event; }

test("starts as a single Mortal stage; waiting and early clicks earn/spend nothing", () => {
  const h = harness(); h.advance(60000);
  const s = h.s();
  assert.equal(s.realmLabel, "Mortal Realm"); assert.equal(s.stage, 0); assert.equal(s.rate, 1);
  assert.equal(s.started, false); assert.equal(s.qi, 0); assert.equal(s.required, 25);
  assert.equal(s.failureLoss, 0); assert.equal(s.chance, 1); assert.equal(s.kind, "major");
  assert.equal(s.pending, null); assert.equal(s.canBreakthrough, false); assert.equal(h.e.attempt(), null); assert.equal(h.calls(), 0);
  assert.equal(h.e.start(), true); h.advance(999); assert.equal(h.s().qi, 0);
  assert.equal(h.e.start(), false); h.advance(1); assert.equal(h.s().qi, 1);
  h.advance(23000); assert.equal(h.s().qi, 24); assert.equal(h.e.attempt(), null);
  h.advance(1000); assert.equal(h.s().canBreakthrough, true); assert.equal(h.calls(), 0);
});

test("market Qi grants require an active session and cannot alter a pending breakthrough", () => {
  const h = harness();
  assert.equal(h.e.grantQi(25), false);
  assert.equal(h.e.start(), true);
  assert.equal(h.e.grantQi(0), false);
  assert.equal(h.e.grantQi(-1), false);
  assert.equal(h.e.grantQi(1.5), false);
  h.advance(1000);
  assert.equal(h.e.grantQi(25), true);
  assert.equal(h.s().qi, 26);
  const event = h.e.attempt();
  assert.equal(event.success, true);
  assert.equal(h.e.grantQi(25), false);
  assert.equal(h.e.finish(event.id), true);
  assert.equal(h.e.grantQi(25), true);
  assert.equal(h.s().qi, 26);
  assert.equal(h.e.grantQi(Number.MAX_SAFE_INTEGER), false);
});

test("first breakthrough guarantees a single success at the highest roll and preserves surplus", () => {
  const h = harness(MAX_VALID_ROLL); h.e.start(); h.advance(100000);
  const a = h.e.attempt(); assert.equal(a.success, true); assert.equal(a.from, "Mortal Realm");
  assert.equal(a.to, "Qi Refinement Realm I"); assert.equal(a.chance, 1);
  assert.equal(a.cost, 25); assert.equal(a.spent, 25); assert.equal(a.loss, 0);
  assert.equal(a.fromRate, 1); assert.equal(a.toRate, 3); assert.equal(h.s().qi, 75);
  assert.equal(h.s().required, 60); assert.equal(h.s().failureLoss, 12); assert.equal(h.s().pending, a);
  assert.equal(h.s().canBreakthrough, false); assert.equal(h.e.attempt(), null); assert.equal(h.calls(), 1);
  assert.equal(h.e.finish("not-this-id"), false); assert.equal(h.s().pending, a);
  assert.equal(h.e.finish(a.id), true); assert.equal(h.e.finish(a.id), false);
  h.setRoll(0.90 - Number.EPSILON);
  const b = resolve(h); assert.equal(b.kind, "minor"); assert.equal(b.chance, 0.90);
  assert.equal(b.cost, 60); assert.equal(b.spent, 60);
  assert.equal(b.toRate, 4); assert.equal(h.s().qi, 15); assert.equal(h.s().realmLabel, "Qi Refinement Realm II");
});

test("a later major still fails at its threshold roll and loses one fifth of the requirement", () => {
  const h = harness(); h.e.start();
  for (let i = 0; i < 10; i++) { h.afford(); resolve(h); }
  const ready = h.s();
  assert.equal(ready.realmLabel, "Qi Refinement Realm X");
  assert.equal(ready.required, 720); assert.equal(ready.chance, 0.70); assert.equal(ready.failureLoss, 144);
  assert.equal(h.e.grantQi(780 - ready.qi), true);
  h.setRoll(0.70);
  const a = h.e.attempt();
  assert.equal(a.success, false); assert.equal(a.kind, "major"); assert.equal(a.chance, 0.70);
  assert.equal(a.spent, 144); assert.equal(a.loss, 144); assert.equal(a.cost, 720);
  assert.equal(h.s().qi, 636); assert.equal(h.s().realmLabel, "Qi Refinement Realm X");
  assert.equal(h.s().rate, 12); assert.equal(h.s().canBreakthrough, false);
  assert.equal(h.e.attempt(), null); assert.equal(h.e.finish(a.id), true); assert.equal(h.e.finish(a.id), false);
  h.advance(7000); assert.equal(h.s().qi, 720);
  h.setRoll(0.70 - Number.EPSILON);
  const b = resolve(h);
  assert.equal(b.success, true); assert.equal(b.to, "Foundation Establishment Realm I");
  assert.equal(b.spent, 720); assert.equal(h.s().qi, 0);
});

test("a later exact-threshold penalty hides Breakthrough until the shortfall is earned again", () => {
  const h = harness(MAX_VALID_ROLL); h.e.start(); h.afford();
  const first = resolve(h); assert.equal(first.success, true); assert.equal(h.s().qi, 0);
  h.afford(); assert.equal(h.s().qi, 60);
  const miss = resolve(h); assert.equal(miss.success, false); assert.equal(miss.loss, 12);
  assert.equal(h.s().qi, 48); assert.equal(h.s().canBreakthrough, false); assert.equal(h.e.attempt(), null);
  h.advance(3999); assert.equal(h.s().qi, 57); assert.equal(h.s().canBreakthrough, false);
  h.advance(1); assert.equal(h.s().qi, 60); assert.equal(h.s().canBreakthrough, true);
});

test("minor failure leaves the current stage/rate and costs its own exact 20% only", () => {
  const h = harness(); h.e.start(); h.advance(100000); resolve(h);
  h.setRoll(0.90); const a = resolve(h);
  assert.equal(a.success, false); assert.equal(a.spent, 12); assert.equal(h.s().qi, 63);
  assert.equal(h.s().realmLabel, "Qi Refinement Realm I"); assert.equal(h.s().rate, 3);
  assert.equal(h.s().canBreakthrough, true);
});

test("background/hidden-panel catchup matches active ticks, is uncapped, and never double-pays focus events", () => {
  const active = harness(), suspended = harness();
  active.e.start(); suspended.e.start();
  for (let i = 0; i < 480; i++) { active.advance(125); active.s(); }
  suspended.advance(60000);
  assert.equal(active.s().qi, 60); assert.equal(suspended.s().qi, 60);
  suspended.advance(86_400_000);
  assert.equal(suspended.s().qi, 86460); assert.equal(suspended.s().qi, 86460);
  assert.equal(suspended.s().canBreakthrough, true);
});

test("a reversed wall clock does not debit, double-pay, or lose the original tick boundary", () => {
  const h = harness(); h.e.start(); h.advance(2500); assert.equal(h.s().qi, 2);
  h.advance(-2000); assert.equal(h.s().qi, 2);
  h.advance(2499); assert.equal(h.s().qi, 2);
  h.advance(1); assert.equal(h.s().qi, 3);
});

test("an upgrade between ticks never retroactively applies its multiplier", () => {
  const h = harness(); h.e.start(); h.advance(25500);
  const a = h.e.attempt(); assert.equal(h.s().qi, 0); assert.equal(h.s().rate, 3);
  h.advance(499); assert.equal(h.s().qi, 0);
  h.advance(1); assert.equal(h.s().qi, 2); // 0.5s * old 1/s + 0.5s * new 3/s
  h.advance(1000); assert.equal(h.s().qi, 5); assert.equal(h.e.finish(a.id), true);
});

test("four realms progress through distinct I to X stages and stop honestly at Nascent Soul X", () => {
  const h = harness(); h.e.start(); h.afford(); resolve(h);
  const numerals = ["I","II","III","IV","V","VI","VII","VIII","IX","X"];
  for (let stage = 1; stage < 10; stage++) {
    const s = h.s(); assert.equal(s.realmLabel, "Qi Refinement Realm " + numerals[stage - 1]);
    assert.equal(s.stage, stage); assert.equal(s.required, 60 + 20 * (stage - 1)); assert.equal(s.chance, 0.90);
    h.afford(); const a = resolve(h); assert.equal(a.kind, "minor"); assert.equal(a.to, "Qi Refinement Realm " + numerals[stage]);
    assert.equal(a.toRate, a.fromRate + 1);
  }
  const x = h.s(); assert.equal(x.realmLabel, "Qi Refinement Realm X"); assert.equal(x.rate, 12);
  assert.equal(x.required, 720); assert.equal(x.failureLoss, 144); assert.equal(x.chance, 0.70);
  h.afford(); const major = resolve(h); assert.equal(major.kind, "major"); assert.equal(major.to, "Foundation Establishment Realm I");
  assert.equal(h.s().stage, 1); assert.equal(h.s().rate, 36); assert.equal(h.s().required, 900); assert.equal(h.s().chance, 0.85);
  for (let stage = 1; stage < 10; stage++) { h.afford(); assert.equal(resolve(h).toRate, 36 + 3 * stage); }
  const foundation = h.s(); assert.equal(foundation.realmLabel, "Foundation Establishment Realm X");
  assert.equal(foundation.rate, 63); assert.equal(foundation.required, 20000); assert.equal(foundation.chance, 0.65);
  h.afford(); assert.equal(resolve(h).to, "Core Formation Realm I");
  assert.equal(h.s().rate, 189); assert.equal(h.s().required, 24000); assert.equal(h.s().chance, 0.80);
  for (let stage = 1; stage < 10; stage++) { h.afford(); assert.equal(resolve(h).toRate, 189 + 9 * stage); }
  const core = h.s(); assert.equal(core.realmLabel, "Core Formation Realm X");
  assert.equal(core.rate, 270); assert.equal(core.required, 600000); assert.equal(core.chance, 0.60);
  h.afford(); assert.equal(resolve(h).to, "Nascent Soul Realm I");
  assert.equal(h.s().rate, 810); assert.equal(h.s().required, 720000); assert.equal(h.s().chance, 0.72);
  for (let stage = 1; stage < 10; stage++) { h.afford(); assert.equal(resolve(h).toRate, 810 + 27 * stage); }
  const last = h.s(); assert.equal(last.realmLabel, "Nascent Soul Realm X"); assert.equal(last.rate, 1053); assert.equal(last.required, null);
  assert.equal(last.failureLoss, 0); assert.equal(last.nextRealmLabel, null); assert.equal(last.canBreakthrough, false);
  h.advance(10000); assert.equal(h.s().qi, last.qi + last.rate * 10); assert.equal(h.e.attempt(), null);
});

test("realm list is extensible without changing progression code; final X never discards stored Qi", () => {
  const small = { ...realms[0], name: "Test Realm", entryCost: 5, minorBaseCost: 5, minorCostStep: 0 };
  const next = { ...small, name: "Next Test Realm", majorMultiplier: 2 };
  const h = harness(0, { realms: [small, next] }); small.name = "Mutated";
  h.e.start(); h.advance(200000); const a = resolve(h); assert.equal(a.to, "Test Realm I");
  for (let i = 1; i < 10; i++) resolve(h);
  const nextMajor = resolve(h); assert.equal(nextMajor.to, "Next Test Realm I"); assert.equal(nextMajor.toRate, nextMajor.fromRate * 2);
  assert.throws(() => create({ realms: [{ ...next, entryCost: 12 }] }), /Invalid realm/);
  const custom = harness(MAX_VALID_ROLL, { realms: [{ ...next, majorChance: 0.75 }] });
  custom.e.start(); custom.afford();
  const miss = resolve(custom);
  assert.equal(miss.success, false); assert.equal(miss.loss, 1);
  assert.equal(custom.s().realmLabel, "Mortal Realm");
});

test("reentrant or invalid RNG cannot drain more than once or leave the engine stuck", () => {
  const h = harness(); h.e.start(); h.advance(100000);
  h.setRoll(() => { assert.equal(h.e.attempt(), null); assert.equal(h.s().canBreakthrough, false); return 1; });
  assert.throws(() => h.e.attempt(), /RNG/); assert.equal(h.s().qi, 100); assert.equal(h.s().canBreakthrough, true);
  h.setRoll(0); const a = resolve(h); assert.equal(a.spent, 25); assert.equal(h.calls(), 2);
});

test("fresh characters have isolated progress and stale animation IDs cannot unlock another character", () => {
  const one = harness(), two = harness(); one.e.start(); one.advance(25000); const a = one.e.attempt();
  assert.equal(two.s().started, false); assert.equal(two.s().qi, 0); assert.equal(two.s().realmLabel, "Mortal Realm");
  two.e.start(); two.advance(25000); const b = two.e.attempt();
  assert.notEqual(a.id, b.id); assert.equal(two.e.finish(a.id), false); assert.equal(two.s().pending, b);
  assert.equal(one.e.finish(a.id), true); assert.equal(two.e.finish(b.id), true);
});
