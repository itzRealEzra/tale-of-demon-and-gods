/* Cinematic pigments sampled against the Hall's dark timber and the seated silk.
   This is presentation data, not a progression registry. RGB triplets also work
   inside rgba() and CSS custom properties without reparsing on every frame. */
(() => {
  "use strict";

  // Five values sculpt the pearl; three sunward inks give the pressure front
  // a silhouette distinct from its interior. A failed channel only exposes
  // a small warm fracture; its pearl and settling light keep the source hue.
  const fields = ["shade", "deep", "body", "light", "sun", "copper", "amber", "paleGold", "fracture"];
  function band(id, name, values) {
    const palette = {id, name};
    fields.forEach((field, i) => { palette[field] = values[i]; });
    return Object.freeze(palette);
  }
  const mortal = band("mortal", "Mortal Realm", [
    "40,43,48", "82,89,96", "150,154,154", "203,209,207", "230,226,210",
    "101,93,85", "181,179,165", "225,224,211", "161,105,79"
  ]);
  const refinement = band("refinement", "Qi Refinement Realm", [
    "24,50,40", "49,94,67", "100,161,99", "169,209,132", "228,229,156",
    "121,78,42", "228,163,73", "250,224,149", "178,101,67"
  ]);
  const foundation = band("foundation", "Foundation Establishment Realm", [
    "25,39,68", "44,70,117", "85,129,186", "146,191,216", "211,230,224",
    "63,72,116", "124,196,217", "222,235,228", "177,108,93"
  ]);
  const core = band("core", "Core Formation Realm", [
    "37,35,55", "73,67,109", "124,115,174", "183,173,220", "235,225,247",
    "174,114,57", "218,161,83", "245,221,165", "188,107,127"
  ]);
  const nascent = band("nascent", "Nascent Soul Realm", [
    "49,43,53", "91,67,78", "157,111,119", "221,182,154", "252,236,196",
    "164,101,66", "222,167,92", "255,231,174", "195,91,94"
  ]);
  const palettes = Object.freeze({mortal, refinement, foundation, core, nascent});

  // Engine index -1 is Mortal. Keep unknown entries unassigned rather than
  // pretending a newly configured realm is one of the currently painted ones.
  function resolve(ref) {
    if (typeof ref === "number") {
      return ref === -1 ? mortal : ref === 0 ? refinement : ref === 1 ? foundation : ref === 2 ? core : ref === 3 ? nascent : null;
    }
    if (typeof ref !== "string") return null;
    const key = ref.trim().toLowerCase().replace(/\s+/g, " ")
      .replace(/ (?:stage )?(?:viii|vii|iii|vi|iv|ix|ii|v|i|x)$/, "")
      .replace(/ realm$/, "");
    if (key === "mortal") return mortal;
    if (key === "refinement" || key === "qi refinement") return refinement;
    if (key === "foundation" || key === "foundation establishment") return foundation;
    if (key === "core" || key === "core formation") return core;
    if (key === "nascent" || key === "nascent soul") return nascent;
    return null;
  }
  function get(ref) { return resolve(ref) || mortal; }

  // Call once for an event, using the engine's actual from/to. The result
  // cannot signal the next realm on a failure or a same-realm minor advance.
  function transition(from, to, kind, success = true) {
    const source = get(from);
    const target = kind === "major" && success === true ? (resolve(to) || source) : source;
    return Object.freeze({source, target});
  }
  globalThis.BreakthroughPalettes = Object.freeze({palettes, get, transition});
})();
