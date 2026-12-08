/* OpenSTEM logic gate simulator. No dependencies. Logic is exported for node tests. */
(function (root) {
  "use strict";

  var GATES = {
    AND:  { inputs: 2, fn: function (a, b) { return a & b; },       text: "Output is 1 only when both inputs are 1." },
    OR:   { inputs: 2, fn: function (a, b) { return a | b; },       text: "Output is 1 when at least one input is 1." },
    NOT:  { inputs: 1, fn: function (a) { return a ? 0 : 1; },      text: "Output is the opposite of the input." },
    NAND: { inputs: 2, fn: function (a, b) { return (a & b) ? 0 : 1; }, text: "NOT AND: output is 0 only when both inputs are 1." },
    NOR:  { inputs: 2, fn: function (a, b) { return (a | b) ? 0 : 1; }, text: "NOT OR: output is 1 only when both inputs are 0." },
    XOR:  { inputs: 2, fn: function (a, b) { return a ^ b; },       text: "Output is 1 when the inputs are different." }
  };
  var ORDER = ["AND", "OR", "NOT", "NAND", "NOR", "XOR"];

  function evaluate(name, a, b) {
    var g = GATES[name];
    if (!g) throw new Error("Unknown gate: " + name);
    return g.inputs === 1 ? g.fn(a ? 1 : 0) : g.fn(a ? 1 : 0, b ? 1 : 0);
  }
  function truthTable(name) {
    var rows = [], g = GATES[name];
    if (g.inputs === 1) { for (var a = 0; a < 2; a++) rows.push({ a: a, b: null, out: evaluate(name, a) }); }
    else { for (var i = 0; i < 4; i++) { var x = i >> 1, y = i & 1; rows.push({ a: x, b: y, out: evaluate(name, x, y) }); } }
    return rows;
  }
  function halfAdder(a, b) { return { sum: evaluate("XOR", a, b), carry: evaluate("AND", a, b) }; }

  var api = { GATES: GATES, ORDER: ORDER, evaluate: evaluate, truthTable: truthTable, halfAdder: halfAdder };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") return;

  /* ---------- Browser UI ---------- */
  var NS = "http://www.w3.org/2000/svg";
  var state = { gate: "AND", a: 0, b: 0, ha: 0, hb: 0 };
  var $ = function (id) { return document.getElementById(id); };

  // Body shapes inside a 240 x 100 viewBox. Inputs at y=35 / y=65 (NOT: y=50). Output pin after the body.
  var SHAPES = {
    AND:  { body: "M70 20 H110 A30 30 0 0 1 110 80 H70 Z", tip: 140, bubble: false },
    NAND: { body: "M70 20 H110 A30 30 0 0 1 110 80 H70 Z", tip: 140, bubble: true },
    OR:   { body: "M68 20 Q108 20 140 50 Q108 80 68 80 Q88 50 68 20 Z", tip: 140, bubble: false },
    NOR:  { body: "M68 20 Q108 20 140 50 Q108 80 68 80 Q88 50 68 20 Z", tip: 140, bubble: true },
    XOR:  { body: "M76 20 Q112 20 144 50 Q112 80 76 80 Q96 50 76 20 Z", tip: 144, bubble: false, extra: "M64 20 Q84 50 64 80" },
    NOT:  { body: "M70 20 L70 80 L130 50 Z", tip: 130, bubble: true }
  };

  function el(name, attrs, text) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function wire(svg, x1, y1, x2, y2, on) {
    svg.appendChild(el("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: on ? "#1A66A8" : "#75879A", "stroke-width": on ? 5 : 3, "stroke-linecap": "round", "stroke-dasharray": on ? "none" : "1 6" }));
  }
  function label(svg, x, y, t, anchor) {
    svg.appendChild(el("text", { x: x, y: y, "text-anchor": anchor || "middle", "font-size": 15, "font-weight": 700, fill: "#0B2545", "font-family": "system-ui, sans-serif" }, t));
  }

  function drawGate(svg, name, a, b, out) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var s = SHAPES[name], single = GATES[name].inputs === 1;
    var ya = single ? 50 : 35, yb = 65;
    wire(svg, 24, ya, 72, ya, a);
    label(svg, 12, ya + 5, String(a));
    if (!single) { wire(svg, 24, yb, 72, yb, b); label(svg, 12, yb + 5, String(b)); }
    var outStart = s.tip + (s.bubble ? 10 : 0);
    wire(svg, outStart, 50, 214, 50, out);
    label(svg, 228, 55, String(out));
    svg.appendChild(el("path", { d: s.body, fill: "#EFF6FC", stroke: "#0B2545", "stroke-width": 3, "stroke-linejoin": "round" }));
    if (s.extra) svg.appendChild(el("path", { d: s.extra, fill: "none", stroke: "#0B2545", "stroke-width": 3 }));
    if (s.bubble) svg.appendChild(el("circle", { cx: s.tip + 5, cy: 50, r: 5, fill: "#fff", stroke: "#0B2545", "stroke-width": 3 }));
  }

  function setPressed(btn, v, name) {
    btn.setAttribute("aria-pressed", v ? "true" : "false");
    btn.textContent = name + " = " + v;
    btn.style.background = v ? "var(--accent)" : "#fff";
    btn.style.color = v ? "#fff" : "var(--accent)";
  }

  function renderMain() {
    var name = state.gate, g = GATES[name], single = g.inputs === 1;
    var a = state.a, b = single ? null : state.b;
    var out = single ? evaluate(name, a) : evaluate(name, a, b);
    drawGate($("gate-svg"), name, a, single ? 0 : b, out);
    setPressed($("btn-a"), a, "A");
    setPressed($("btn-b"), state.b, "B");
    $("btn-b").hidden = single;
    $("gate-title").textContent = name + " gate";
    $("gate-rule").textContent = g.text;
    $("gate-live").textContent = "With " + (single ? "A = " + a : "A = " + a + " and B = " + b) + ", the " + name + " gate outputs " + out + ".";
    $("gate-out").textContent = out ? "Output = 1 (HIGH)" : "Output = 0 (LOW)";
    $("gate-svg").setAttribute("aria-label", name + " gate diagram. " + (single ? "Input A is " + a : "Input A is " + a + ", input B is " + b) + ". Output is " + out + ".");
    // truth table
    var tb = $("tt-body"); tb.textContent = "";
    $("tt-b").hidden = single;
    truthTable(name).forEach(function (r) {
      var tr = document.createElement("tr");
      var cur = r.a === a && (single || r.b === b);
      if (cur) { tr.className = "current"; tr.setAttribute("aria-current", "true"); }
      [r.a, r.b, r.out].forEach(function (v, i) {
        if (v === null) return;
        var td = document.createElement("td"); td.textContent = String(v); td.className = "num"; tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    // all gates at a glance
    var ab = $("all-body"); ab.textContent = "";
    ORDER.forEach(function (n) {
      var tr = document.createElement("tr");
      var single2 = GATES[n].inputs === 1;
      var o = single2 ? evaluate(n, a) : evaluate(n, a, state.b);
      var c1 = document.createElement("td"); c1.textContent = n; if (n === name) c1.style.fontWeight = "800";
      var c2 = document.createElement("td"); c2.textContent = String(o); c2.className = "num";
      tr.appendChild(c1); tr.appendChild(c2); ab.appendChild(tr);
    });
    $("all-note").textContent = "Using A = " + a + " and B = " + state.b + " (NOT only looks at A).";
    document.querySelectorAll("#gate-tabs button").forEach(function (t) {
      var on = t.getAttribute("data-gate") === name;
      t.setAttribute("aria-pressed", on ? "true" : "false");
      t.className = on ? "" : "secondary";
    });
  }

  function renderAdder() {
    var r = halfAdder(state.ha, state.hb);
    setPressed($("ha-a"), state.ha, "A");
    setPressed($("ha-b"), state.hb, "B");
    $("ha-out").textContent = "Sum = " + r.sum + ", Carry = " + r.carry;
    $("ha-sub").textContent = state.ha + " + " + state.hb + " = " + (state.ha + state.hb) + " in decimal, which is " + r.carry + r.sum + " in binary.";
  }

  function init() {
    var tabs = $("gate-tabs");
    ORDER.forEach(function (n) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button"; b.textContent = n; b.setAttribute("data-gate", n);
      b.addEventListener("click", function () { state.gate = n; renderMain(); });
      li.appendChild(b); tabs.appendChild(li);
    });
    $("btn-a").addEventListener("click", function () { state.a ^= 1; renderMain(); });
    $("btn-b").addEventListener("click", function () { state.b ^= 1; renderMain(); });
    $("ha-a").addEventListener("click", function () { state.ha ^= 1; renderAdder(); });
    $("ha-b").addEventListener("click", function () { state.hb ^= 1; renderAdder(); });
    renderMain(); renderAdder();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
