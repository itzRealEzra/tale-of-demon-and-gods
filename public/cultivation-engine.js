/* Session-only cultivation. Load as a classic script or side-effect import. */
(() => {
  "use strict";

  const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  // Each new realm supplies its incoming major and the minor steps within it.
  // Costs and increments are divisible by five so every 20% penalty is exact.
  const defaults = [
    { name: "Qi Refinement Realm", entryCost: 25, majorChance: 1, majorMultiplier: 3,
      minorBaseCost: 60, minorCostStep: 20, minorChance: 0.90, minorRateStep: 1 },
    { name: "Foundation Establishment Realm", entryCost: 720, majorChance: 0.70, majorMultiplier: 3,
      minorBaseCost: 900, minorCostStep: 150, minorChance: 0.85, minorRateStep: 3 },
    { name: "Core Formation Realm", entryCost: 20000, majorChance: 0.65, majorMultiplier: 3,
      minorBaseCost: 24000, minorCostStep: 3000, minorChance: 0.80, minorRateStep: 9 },
    { name: "Nascent Soul Realm", entryCost: 600000, majorChance: 0.60, majorMultiplier: 3,
      minorBaseCost: 720000, minorCostStep: 72000, minorChance: 0.72, minorRateStep: 27 }
  ];
  const isPositive = n => Number.isSafeInteger(n) && n > 0;
  const isChance = n => Number.isFinite(n) && n > 0 && n <= 1;
  function configure(list) {
    if (!Array.isArray(list) || !list.length) throw new TypeError("At least one realm is required");
    return Object.freeze(list.map(row => {
      if (!row || typeof row.name !== "string" || !row.name.trim() ||
          ![row.entryCost, row.minorBaseCost].every(n => isPositive(n) && n % 5 === 0) ||
          !Number.isSafeInteger(row.minorCostStep) || row.minorCostStep < 0 || row.minorCostStep % 5 !== 0 ||
          ![row.majorChance, row.minorChance].every(isChance) ||
          !isPositive(row.majorMultiplier) || row.majorMultiplier < 2 || !isPositive(row.minorRateStep)) {
        throw new TypeError("Invalid realm configuration");
      }
      return Object.freeze({ ...row, name: row.name.trim() });
    }));
  }
  const REALMS = configure(defaults);
  let eventId = 0;

  function create({ now = Date.now, random = Math.random, realms: overrides } = {}) {
    const realms = overrides === undefined ? REALMS : configure(overrides);
    if (typeof now !== "function" || typeof random !== "function") throw new TypeError("Invalid clock or RNG");
    let started = false, qi = 0, rate = 1, realm = -1, stage = 0;
    let lastMs = 0, phase = 0, unposted = 0, pending = null, rolling = false;
    const label = (r, s) => r < 0 ? "Mortal Realm" : realms[r].name + " " + ROMAN[s];
    function readClock() {
      const t = now();
      if (!Number.isFinite(t)) throw new RangeError("Clock must return finite milliseconds");
      return Math.floor(t);
    }
    function settle() {
      if (!started) return;
      const t = readClock();
      if (t <= lastMs) return;
      const elapsed = t - lastMs;
      lastMs = t;
      // Post once per elapsed second, independent of panel, renderer or throttled timers.
      // Keep the partial second at the rate in force when it was earned. Never reprice
      // old time after a breakthrough and never cap Qi at a breakthrough threshold.
      const total = phase + elapsed;
      phase = total % 1000;
      if (total < 1000) { unposted += elapsed * rate; return; }
      const complete = unposted + (elapsed - phase) * rate;
      qi += Math.floor(complete / 1000);
      unposted = (complete % 1000) + phase * rate;
    }
    function next() {
      if (realm === -1 || stage === 10) {
        const entry = realms[realm + 1];
        return entry ? { realm: realm + 1, stage: 1, kind: "major", cost: entry.entryCost,
          chance: entry.majorChance, newRate: rate * entry.majorMultiplier } : null;
      }
      const row = realms[realm];
      return { realm, stage: stage + 1, kind: "minor", cost: row.minorBaseCost + (stage - 1) * row.minorCostStep,
        chance: row.minorChance, newRate: rate + row.minorRateStep };
    }
    function snapshot() {
      settle();
      const n = next();
      return Object.freeze({
        started, qi, rate, realmIndex: realm, stage, realmLabel: label(realm, stage), pending,
        nextRealmLabel: n ? label(n.realm, n.stage) : null, required: n ? n.cost : null,
        failureLoss: n && n.chance < 1 ? n.cost / 5 : 0, chance: n ? n.chance : null, kind: n ? n.kind : null,
        canBreakthrough: Boolean(started && !rolling && !pending && n && qi >= n.cost)
      });
    }
    function start() {
      if (started) return false;
      lastMs = readClock();
      started = true;
      return true;
    }
    function grantQi(amount) {
      if (!started || pending || rolling || !isPositive(amount)) return false;
      settle();
      if (!Number.isSafeInteger(qi + amount)) return false;
      qi += amount;
      return true;
    }
    function attempt() {
      if (!started || pending || rolling) return null;
      settle();
      const n = next();
      if (!n || qi < n.cost) return null;
      rolling = true;
      try {
        const roll = random();
        if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError("RNG must return a number in [0, 1)");
        const success = roll < n.chance;
        const loss = success ? 0 : n.cost / 5;
        const spent = success ? n.cost : loss;
        const event = Object.freeze({ id: ++eventId, success, kind: n.kind, from: label(realm, stage),
          to: label(n.realm, n.stage), cost: n.cost, chance: n.chance, loss, spent,
          fromRate: rate, toRate: success ? n.newRate : rate });
        qi -= spent;
        if (success) { realm = n.realm; stage = n.stage; rate = n.newRate; }
        pending = event;
        return event;
      } finally { rolling = false; }
    }
    function finish(id) {
      if (!pending || pending.id !== id) return false;
      pending = null;
      return true;
    }
    return Object.freeze({ snapshot, start, grantQi, attempt, finish });
  }

  globalThis.CultivationEngine = Object.freeze({ create, realms: REALMS });
})();
