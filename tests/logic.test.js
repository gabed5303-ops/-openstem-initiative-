const assert = require("assert");
const L = require("../assets/js/logic-gate-simulator.js");
const R = require("../assets/js/resistor-decoder.js");
const P = require("../assets/js/pc-compatibility-checker.js");
const E = require("../assets/js/print-cost-estimator.js");
const T = require("../assets/js/progress-tracker.js");
let n = 0; const t = (name, f) => { f(); n++; };

// --- logic gates
t("gates", () => {
  const exp = { AND: [0,0,0,1], OR: [0,1,1,1], NAND: [1,1,1,0], NOR: [1,0,0,0], XOR: [0,1,1,0] };
  for (const g in exp) L.truthTable(g).forEach((r, i) => assert.strictEqual(r.out, exp[g][i], g + " row " + i));
  assert.deepStrictEqual(L.truthTable("NOT").map(r => r.out), [1, 0]);
  assert.deepStrictEqual(L.halfAdder(1, 1), { sum: 0, carry: 1 });
  assert.deepStrictEqual(L.halfAdder(1, 0), { sum: 1, carry: 0 });
  assert.throws(() => L.evaluate("FOO", 0, 0));
});

// --- resistor
t("decode known values", () => {
  const d = (b) => R.decode(b);
  assert.strictEqual(d(["yellow","violet","red","gold"]).text, "4.7 kΩ");
  assert.strictEqual(d(["brown","black","red","gold"]).text, "1 kΩ");
  assert.strictEqual(d(["red","red","brown","gold"]).text, "220 Ω");
  assert.strictEqual(d(["brown","black","black","gold"]).text, "10 Ω");
  assert.strictEqual(d(["yellow","violet","gold","gold"]).text, "4.7 Ω");
  assert.strictEqual(d(["green","blue","silver","silver"]).text, "0.56 Ω");
  assert.strictEqual(d(["brown","black","green","gold"]).text, "1 MΩ");
  assert.strictEqual(d(["brown","black","black","black","brown"]).text, "100 Ω");
  assert.strictEqual(d(["yellow","violet","black","brown","brown"]).text, "4.7 kΩ");
  assert.strictEqual(d(["brown","black","black","silver","brown"]).text, "1 Ω");
  assert.strictEqual(d(["red","red","black","orange","brown"]).text, "220 kΩ");
  assert.strictEqual(d(["brown","black","red","gold"]).tolerance, 5);
  const r = d(["brown","black","red","gold"]); assert.strictEqual(r.minText, "950 Ω"); assert.strictEqual(r.maxText, "1.05 kΩ");
  assert.ok(d(["gold","black","red","gold"]).error);
  assert.ok(d(["brown","black","red","orange"]).error);
  assert.ok(d(["brown","black"]).error);
});
t("encode known values", () => {
  const e = (v, n, tol) => R.encode(v, n, tol || "gold");
  assert.deepStrictEqual(e(4700, 4).bands, ["yellow","violet","red","gold"]);
  assert.deepStrictEqual(e(220, 4).bands, ["red","red","brown","gold"]);
  assert.deepStrictEqual(e(10, 4).bands, ["brown","black","black","gold"]);
  assert.deepStrictEqual(e(1, 4).bands, ["brown","black","gold","gold"]);
  assert.deepStrictEqual(e(4.7, 4).bands, ["yellow","violet","gold","gold"]);
  assert.deepStrictEqual(e(0.47, 4).bands, ["yellow","violet","silver","gold"]);
  assert.deepStrictEqual(e(1e6, 4).bands, ["brown","black","green","gold"]);
  assert.deepStrictEqual(e(100, 5, "brown").bands, ["brown","black","black","black","brown"]);
  assert.deepStrictEqual(e(4700, 5, "brown").bands, ["yellow","violet","black","brown","brown"]);
  assert.deepStrictEqual(e(1.5e3, 4).bands, ["brown","green","red","gold"]);
  assert.deepStrictEqual(e(47e9, 4).bands, ["yellow","violet","white","gold"]);
  assert.ok(e(4750, 4).error);
  assert.ok(!e(4750, 5).error);
  assert.deepStrictEqual(e(4750, 5, "brown").bands, ["yellow","violet","green","brown","brown"]);
  assert.ok(e(0.001, 4).error); assert.ok(e(-5, 4).error); assert.ok(e(NaN, 4).error);
  assert.ok(e(1e12, 4).error);
  assert.ok(e(10, 3).error);
  assert.strictEqual(e(0, 4).bands[0], "black");
});
t("round trip", () => {
  const vals = [0.1, 0.22, 1, 2.2, 10, 47, 100, 330, 1000, 2200, 4700, 10000, 47000, 100000, 1e6, 2.2e6, 10e6, 1e9];
  for (const v of vals) for (const n of [4, 5]) {
    if (n === 5 && v < 1) { assert.ok(R.encode(v, 5, "gold").error); continue; }
    const enc = R.encode(v, n, "gold"); assert.ok(!enc.error, v + " " + enc.error);
    const dec = R.decode(enc.bands); assert.ok(Math.abs(dec.ohms - v) < 1e-9 * Math.max(1, v), v + " -> " + dec.ohms);
  }
  assert.strictEqual(R.parseValue("4,7", "k"), 4700);
  assert.ok(isNaN(R.parseValue("abc", "k")));
});

// --- PC checker
const base = { cpuSocket: "AM5", boardSocket: "AM5", boardMem: "DDR5", ramType: "DDR5", boardSize: "ATX", caseSize: "ATX" };
const st = (res, id) => res.find(r => r.id === id).status;
t("pc socket/ram/form", () => {
  let r = P.check(base); assert.strictEqual(st(r, "socket"), "pass"); assert.strictEqual(st(r, "ram"), "pass"); assert.strictEqual(st(r, "form"), "pass");
  r = P.check({ ...base, cpuSocket: "AM4" }); assert.strictEqual(st(r, "socket"), "fail");
  r = P.check({ ...base, ramType: "DDR4" }); assert.strictEqual(st(r, "ram"), "fail");
  r = P.check({ ...base, boardMem: "DDR4", ramType: "DDR4" }); assert.strictEqual(st(r, "ram"), "warn", "AM5 with DDR4 is inconsistent");
  r = P.check({ ...base, cpuSocket: "LGA1700", boardSocket: "LGA1700", boardMem: "DDR4", ramType: "DDR4" }); assert.strictEqual(st(r, "ram"), "pass");
  r = P.check({ ...base, boardSize: "E-ATX" }); assert.strictEqual(st(r, "form"), "fail");
  r = P.check({ ...base, boardSize: "Mini-ITX", caseSize: "Micro-ATX" }); assert.strictEqual(st(r, "form"), "pass");
  r = P.check({ ...base, boardSize: "ATX", caseSize: "Micro-ATX" }); assert.strictEqual(st(r, "form"), "fail");
  r = P.check({}); r.forEach(x => assert.strictEqual(x.status, "skip"));
  r = P.check({ ...base, cpuSocket: "other" }); assert.strictEqual(st(r, "socket"), "skip");
});
t("pc clearances + power", () => {
  let r = P.check({ gpuLen: 320, caseGpuMax: 300 }); assert.strictEqual(st(r, "gpu"), "fail");
  r = P.check({ gpuLen: 290, caseGpuMax: 300 }); assert.strictEqual(st(r, "gpu"), "warn");
  r = P.check({ gpuLen: 250, caseGpuMax: 300 }); assert.strictEqual(st(r, "gpu"), "pass");
  r = P.check({ coolerH: 160, caseCoolerMax: 155 }); assert.strictEqual(st(r, "cooler"), "fail");
  r = P.check({ coolerH: 150, caseCoolerMax: 155 }); assert.strictEqual(st(r, "cooler"), "pass");
  const p = P.estimatePower({ cpuW: 100, gpuW: 200, ramSticks: 2, ssds: 1, hdds: 0, fans: 3 });
  assert.strictEqual(p.rest, 40 + 10 + 5 + 0 + 9); assert.strictEqual(p.total, 364); assert.strictEqual(p.suggested, 500);
  r = P.check({ cpuW: 100, gpuW: 200, ramSticks: 2, ssds: 1, hdds: 0, fans: 3, psuW: 750 }); assert.strictEqual(st(r, "psu"), "pass");
  r = P.check({ cpuW: 100, gpuW: 200, ramSticks: 2, ssds: 1, hdds: 0, fans: 3, psuW: 450 }); assert.strictEqual(st(r, "psu"), "warn");
  r = P.check({ cpuW: 100, gpuW: 200, ramSticks: 2, ssds: 1, hdds: 0, fans: 3, psuW: 350 }); assert.strictEqual(st(r, "psu"), "fail");
  r = P.check({ cpuW: 100 }); assert.strictEqual(st(r, "psu"), "skip");
  r = P.check({}); assert.strictEqual(st(r, "psu"), "skip");
  assert.deepStrictEqual(P.summarize(P.check({})), { pass: 0, warn: 0, fail: 0, skip: 6 });
});

// --- print estimator
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + " vs " + b);
const baseE = { weightMode: "grams", grams: 25, material: "PLA", extraPct: 0, spoolPrice: 20, spoolGrams: 1000, timeMode: "known", hours: 2, minutes: 30, watts: 100, kwhPrice: 0.15, qty: 1 };
t("print estimate known", () => {
  const r = E.estimate(baseE); assert.deepStrictEqual(r.errors, []);
  near(r.materialCost, 0.5); near(r.kwh, 0.25); near(r.powerCost, 0.0375); near(r.perPart, 0.5375); near(r.hours, 2.5);
  const r2 = E.estimate({ ...baseE, extraPct: 10, qty: 4 }); near(r2.gramsWithExtra, 27.5); near(r2.materialCost, 0.55); near(r2.total, (0.55 + 0.0375) * 4); near(r2.totalHours, 10);
});
t("print estimate from volume", () => {
  const r = E.estimate({ ...baseE, weightMode: "volume", volumeCm3: 30, fillPct: 50, grams: "" });
  near(r.grams, 30 * 0.5 * 1.24); near(r.volumePlasticCm3, 15);
  const e = E.estimate({ ...baseE, timeMode: "estimate", speed: 50, lineWidth: 0.4, layerHeight: 0.2, overhead: 1.5, warmupMin: 6 });
  // plastic volume = 25/1.24 cm3 = 20.1613 cm3 = 20161.3 mm3; flow = 4 mm3/s; secs = 5040.3*1.5
  near(e.flow, 4); near(e.hours, 20161.29032 / 4 * 1.5 / 3600 + 0.1, 1e-4);
  near(E.estimate({ ...baseE, material: "ABS", density: 2 }).density, 2);
});
t("print estimate errors", () => {
  assert.ok(E.estimate({ ...baseE, grams: "" }).errors.length);
  assert.ok(E.estimate({ ...baseE, spoolGrams: 0 }).errors.length);
  assert.ok(E.estimate({ ...baseE, hours: 0, minutes: 0 }).errors.length);
  assert.ok(E.estimate({ ...baseE, weightMode: "volume", volumeCm3: 10, fillPct: 150 }).errors.length);
  assert.ok(E.estimate({ ...baseE, timeMode: "estimate", speed: 0 }).errors.length);
  assert.ok(E.estimate({ ...baseE, kwhPrice: -1 }).errors.length);
  assert.strictEqual(E.formatDuration(2.5), "2 h 30 min"); assert.strictEqual(E.formatDuration(0.1), "0 h 06 min");
});

// --- progress
t("progress", () => {
  const ids = T.allIds(T.SUBJECTS); assert.strictEqual(ids.length, 12); assert.strictEqual(new Set(ids).size, 12);
  const p = T.progress(T.SUBJECTS, [ids[0], ids[1], "bogus/id"]);
  assert.strictEqual(p.done, 2); assert.strictEqual(p.percent, 17); assert.strictEqual(p.per.hardware.done, 2);
  assert.deepStrictEqual(T.sanitize(["a", "a", 5, "b"]), ["a", "b"]);
  assert.deepStrictEqual(T.sanitize(JSON.parse(T.serialize(["x/y"]))), ["x/y"]);
  assert.strictEqual(T.sanitize("nope"), null);
  assert.strictEqual(T.progress(T.SUBJECTS, ids).percent, 100);
});

const fs = require("fs");
const path = require("path");
t("progress guides match the site", () => {
  const seen = new Set();
  T.SUBJECTS.forEach((s) => s.guides.forEach((g) => {
    const id = s.id + "/" + g.id;
    assert.ok(!seen.has(id), "duplicate " + id);
    seen.add(id);
    assert.strictEqual(g.url, "/" + s.id + "/" + g.id);
    assert.ok(!g.url.includes("http"), g.url);
    const file = path.join(__dirname, "..", s.id, g.id + ".html");
    assert.ok(fs.existsSync(file), "missing guide " + file);
  }));
  assert.strictEqual(seen.size, 12);
});

console.log("all " + n + " test groups passed");
