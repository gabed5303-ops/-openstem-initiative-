/* OpenSTEM resistor color-code decoder (4 and 5 band, both directions). No dependencies. */
(function (root) {
  "use strict";

  var COLORS = {
    black:  { hex: "#111111", digit: 0, mult: 1,    tol: null },
    brown:  { hex: "#8B4513", digit: 1, mult: 10,   tol: 1 },
    red:    { hex: "#D32F2F", digit: 2, mult: 100,  tol: 2 },
    orange: { hex: "#F57C00", digit: 3, mult: 1e3,  tol: null },
    yellow: { hex: "#FBC02D", digit: 4, mult: 1e4,  tol: null },
    green:  { hex: "#388E3C", digit: 5, mult: 1e5,  tol: 0.5 },
    blue:   { hex: "#1976D2", digit: 6, mult: 1e6,  tol: 0.25 },
    violet: { hex: "#7B1FA2", digit: 7, mult: 1e7,  tol: 0.1 },
    grey:   { hex: "#808080", digit: 8, mult: 1e8,  tol: 0.05 },
    white:  { hex: "#FFFFFF", digit: 9, mult: 1e9,  tol: null },
    gold:   { hex: "#D4AF37", digit: null, mult: 0.1,  tol: 5 },
    silver: { hex: "#C0C0C0", digit: null, mult: 0.01, tol: 10 }
  };
  var DIGIT_COLORS = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "grey", "white"];
  var MULT_COLORS = DIGIT_COLORS.concat(["gold", "silver"]);
  var TOL_COLORS = ["brown", "red", "green", "blue", "violet", "grey", "gold", "silver"];
  var E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
  var E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

  function formatValue(ohms) {
    var abs = Math.abs(ohms), v, unit;
    if (abs >= 1e9) { v = ohms / 1e9; unit = "GΩ"; }
    else if (abs >= 1e6) { v = ohms / 1e6; unit = "MΩ"; }
    else if (abs >= 1e3) { v = ohms / 1e3; unit = "kΩ"; }
    else { v = ohms; unit = "Ω"; }
    return String(parseFloat(v.toPrecision(4))) + " " + unit;
  }

  /* bands: array of color names. 4 bands: d1 d2 mult tol. 5 bands: d1 d2 d3 mult tol. */
  function decode(bands) {
    var n = bands.length;
    if (n !== 4 && n !== 5) return { error: "Choose 4 or 5 bands." };
    for (var i = 0; i < n; i++) if (!COLORS[bands[i]]) return { error: "Unknown color: " + bands[i] };
    var nd = n - 2, num = 0;
    for (var d = 0; d < nd; d++) {
      var dg = COLORS[bands[d]].digit;
      if (dg === null) return { error: "Gold and silver cannot be digit bands. Check the reading direction." };
      num = num * 10 + dg;
    }
    var mult = COLORS[bands[nd]].mult;
    var tolColor = bands[nd + 1];
    var tol = COLORS[tolColor].tol;
    if (tol === null) return { error: capitalize(tolColor) + " is not a tolerance color. The tolerance band is usually gold, silver, brown or red. Check the reading direction." };
    // Use integer arithmetic scaled by 100 to avoid float noise (x0.1, x0.01).
    var ohms = Math.round(num * mult * 100) / 100;
    var lo = ohms * (1 - tol / 100), hi = ohms * (1 + tol / 100);
    var sig = significantTwoDigit(ohms);
    return {
      ohms: ohms, text: formatValue(ohms), tolerance: tol,
      min: lo, max: hi, minText: formatValue(lo), maxText: formatValue(hi),
      series: seriesNote(ohms, tol, n)
    };
  }
  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function significantTwoDigit(ohms) {
    if (ohms <= 0) return null;
    var e = Math.floor(Math.log10(ohms) + 1e-9);
    var m = Math.round(ohms / Math.pow(10, e - 1));
    if (Math.abs(m * Math.pow(10, e - 1) - ohms) > ohms * 1e-9) return null;
    if (m === 100) { m = 10; }
    return m;
  }
  function seriesNote(ohms, tol, n) {
    var m = significantTwoDigit(ohms);
    if (ohms === 0) return "";
    if (m !== null && E12.indexOf(m) >= 0) return "This value is in the E12 series, a common set of standard values.";
    if (m !== null && E24.indexOf(m) >= 0) return "This value is in the E24 series, a common set of standard values.";
    return "This value is not in the E12 or E24 series. That is normal for 1% (and tighter) resistors, but double-check the colors.";
  }

  /* value in ohms -> bands. nBands 4 or 5. */
  function encode(ohms, nBands, tolColor) {
    if (nBands !== 4 && nBands !== 5) return { error: "Choose 4 or 5 bands." };
    if (!isFinite(ohms) || ohms < 0) return { error: "Enter a value of 0 or more." };
    if (TOL_COLORS.indexOf(tolColor) < 0) return { error: "Choose a tolerance." };
    var nd = nBands - 2;
    if (ohms === 0) {
      var z = []; for (var i = 0; i < nd; i++) z.push("black"); z.push("black", tolColor);
      return { bands: z, note: "A 0 Ω resistor (a wire link) is often marked with a single black band instead." };
    }
    if (ohms > 99.9e9) return { error: "Too large to show with color bands." };
    var n = Math.round(ohms * 100);
    if (Math.abs(ohms * 100 - n) > 1e-6 * Math.max(1, n)) return { error: "That value has too many decimal places for color bands." };
    if (n < 1) return { error: "Too small: the smallest value is 0.01 Ω." };
    var str = String(n), len = str.length;
    var m = len - nd - 2;
    var digits;
    if (len >= nd) {
      if (/[1-9]/.test(str.slice(nd))) {
        return { error: nBands === 4 ? "A 4-band resistor only has 2 digits. This value needs 3 significant digits, so try the 5-band option." : "A 5-band resistor only has 3 digits. This value needs more significant digits than the bands can show." };
      }
      digits = str.slice(0, nd);
    } else {
      digits = str; while (digits.length < nd) digits += "0";
    }
    if (m < -2) return { error: nBands === 5 ? "Too small for 5 bands (the smallest is 1 Ω). Try the 4-band option." : "Too small for color bands." };
    if (m > 9) return { error: "That value is outside the range of the multiplier band." };
    var multColor = MULT_COLORS[m >= 0 ? m : (m === -1 ? 10 : 11)];
    var bands = [];
    for (var k = 0; k < nd; k++) bands.push(DIGIT_COLORS[Number(digits.charAt(k))]);
    bands.push(multColor, tolColor);
    return { bands: bands, note: "" };
  }

  function parseValue(text, unit) {
    var t = String(text).trim().replace(",", ".");
    if (t === "" || isNaN(Number(t))) return NaN;
    var mult = { "ohm": 1, "k": 1e3, "M": 1e6 }[unit];
    return Number(t) * mult;
  }

  var api = { COLORS: COLORS, DIGIT_COLORS: DIGIT_COLORS, MULT_COLORS: MULT_COLORS, TOL_COLORS: TOL_COLORS,
              decode: decode, encode: encode, formatValue: formatValue, parseValue: parseValue };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") return;

  /* ---------- Browser UI ---------- */
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };

  function bandSvg(svg, bands) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    function mk(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; }
    mk("line", { x1: 5, y1: 40, x2: 40, y2: 40, stroke: "#75879A", "stroke-width": 5, "stroke-linecap": "round" });
    mk("line", { x1: 260, y1: 40, x2: 295, y2: 40, stroke: "#75879A", "stroke-width": 5, "stroke-linecap": "round" });
    mk("rect", { x: 40, y: 12, width: 220, height: 56, rx: 18, fill: "#E8D9B5", stroke: "#0B2545", "stroke-width": 2 });
    var n = bands.length;
    var xs = n === 4 ? [66, 98, 130, 214] : [62, 90, 118, 146, 218];
    bands.forEach(function (b, i) {
      if (!b || !COLORS[b]) return;
      mk("rect", { x: xs[i], y: 12, width: 14, height: 56, fill: COLORS[b].hex, stroke: b === "white" ? "#0B2545" : "none", "stroke-width": 1 });
    });
    svg.setAttribute("aria-label", "Resistor with bands: " + bands.join(", "));
  }

  function fillSelect(sel, list, withMult, sel0) {
    list.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c;
      var info = COLORS[c], txt = capitalize(c);
      if (withMult === "digit") txt += " (" + info.digit + ")";
      else if (withMult === "mult") txt += " (×" + multLabel(info.mult) + ")";
      else if (withMult === "tol") txt += " (±" + info.tol + "%)";
      o.textContent = txt; sel.appendChild(o);
    });
    if (sel0) sel.value = sel0;
  }
  function multLabel(m) {
    if (m >= 1e9) return "1G"; if (m >= 1e6) return (m / 1e6) + "M"; if (m >= 1e3) return (m / 1e3) + "k"; return String(m);
  }

  function initDecode() {
    var nSel = $("d-count");
    var sels = ["d-b1", "d-b2", "d-b3", "d-bm", "d-bt"].map($);
    fillSelect(sels[0], DIGIT_COLORS, "digit", "brown");
    fillSelect(sels[1], DIGIT_COLORS, "digit", "black");
    fillSelect(sels[2], DIGIT_COLORS, "digit", "black");
    fillSelect(sels[3], MULT_COLORS, "mult", "red");
    fillSelect(sels[4], TOL_COLORS, "tol", "gold");
    function run() {
      var five = nSel.value === "5";
      $("d-b3-field").hidden = !five;
      $("d-b1-l").textContent = "Band 1 (1st digit)";
      $("d-b2-l").textContent = "Band 2 (2nd digit)";
      $("d-bm-l").textContent = "Band " + (five ? 4 : 3) + " (multiplier)";
      $("d-bt-l").textContent = "Band " + (five ? 5 : 4) + " (tolerance)";
      var bands = five ? [sels[0].value, sels[1].value, sels[2].value, sels[3].value, sels[4].value]
                       : [sels[0].value, sels[1].value, sels[3].value, sels[4].value];
      bandSvg($("d-svg"), bands);
      var r = decode(bands), out = $("d-out");
      if (r.error) { out.innerHTML = ""; var e = document.createElement("span"); e.className = "error"; e.textContent = r.error; out.appendChild(e); return; }
      out.textContent = "";
      var main = document.createElement("span"); main.textContent = r.text + " ±" + r.tolerance + "%"; out.appendChild(main);
      var s1 = document.createElement("span"); s1.className = "sub"; s1.textContent = "Actual value should be between " + r.minText + " and " + r.maxText + "."; out.appendChild(s1);
      if (r.series) { var s2 = document.createElement("span"); s2.className = "sub"; s2.textContent = r.series; out.appendChild(s2); }
    }
    document.querySelectorAll("#d-form select").forEach(function (s) { s.addEventListener("change", run); });
    run();
  }

  function initEncode() {
    var form = $("e-form");
    fillSelect($("e-tol"), TOL_COLORS, "tol", "gold");
    function run() {
      var out = $("e-out");
      out.textContent = "";
      var v = parseValue($("e-val").value, $("e-unit").value);
      if (isNaN(v)) { var m = document.createElement("span"); m.className = "sub"; m.textContent = "Enter a value to see the color bands."; out.appendChild(m); bandSvg($("e-svg"), []); return; }
      var r = encode(v, Number($("e-count").value), $("e-tol").value);
      if (r.error) { var e = document.createElement("span"); e.className = "error"; e.textContent = r.error; out.appendChild(e); bandSvg($("e-svg"), []); return; }
      bandSvg($("e-svg"), r.bands);
      var names = r.bands.map(capitalize);
      var main = document.createElement("span"); main.textContent = names.join(" – "); out.appendChild(main);
      var s = document.createElement("span"); s.className = "sub";
      s.textContent = "For " + formatValue(v) + " ±" + COLORS[r.bands[r.bands.length - 1]].tol + "%" + (r.note ? ". " + r.note : "."); out.appendChild(s);
    }
    form.addEventListener("input", run); form.addEventListener("change", run);
    form.addEventListener("submit", function (ev) { ev.preventDefault(); run(); });
    run();
  }
  function init() { initDecode(); initEncode(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
