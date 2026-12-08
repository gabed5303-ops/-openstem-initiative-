/* OpenSTEM 3D print cost and time estimator. Rough planning numbers only. No dependencies. */
(function (root) {
  "use strict";

  // Typical filament densities in g/cm3. They vary by brand and colour: check the spool's data sheet.
  var MATERIALS = {
    PLA:  { label: "PLA",  density: 1.24 },
    PETG: { label: "PETG", density: 1.27 },
    ABS:  { label: "ABS",  density: 1.04 },
    ASA:  { label: "ASA",  density: 1.07 },
    TPU:  { label: "TPU",  density: 1.2 }
  };

  function n(v, d) { var x = Number(v); return (v === "" || v === null || v === undefined || !isFinite(x)) ? d : x; }

  /* p fields:
     weightMode: "grams" | "volume"
       grams:  grams
       volume: volumeCm3 (model volume), fillPct (% of that volume that becomes plastic), material, density (optional override)
     extraPct: allowance for supports, brim, purge, failed bits (%)
     spoolPrice, spoolGrams
     timeMode: "known" | "estimate"
       known: hours, minutes
       estimate: speed (mm/s), lineWidth (mm), layerHeight (mm), overhead (multiplier), warmupMin
     watts, kwhPrice, qty */
  function estimate(p) {
    var errors = [];
    var qty = Math.max(1, Math.floor(n(p.qty, 1)));
    var spoolPrice = n(p.spoolPrice, NaN), spoolGrams = n(p.spoolGrams, NaN);
    if (!(spoolPrice >= 0)) errors.push("Enter the price of a spool (0 or more).");
    if (!(spoolGrams > 0)) errors.push("Enter the spool weight in grams (more than 0).");

    // 1. Material
    var grams = NaN, volumePlasticCm3 = NaN, density = NaN;
    if (p.weightMode === "volume") {
      var vol = n(p.volumeCm3, NaN), fill = n(p.fillPct, NaN);
      density = n(p.density, NaN);
      if (!(density > 0) && MATERIALS[p.material]) density = MATERIALS[p.material].density;
      if (!(vol > 0)) errors.push("Enter the model volume in cm³ (more than 0).");
      if (!(fill > 0 && fill <= 100)) errors.push("Enter the share of the volume that becomes plastic, from 1 to 100%.");
      if (!(density > 0)) errors.push("Choose a material or enter a density.");
      if (vol > 0 && fill > 0 && fill <= 100 && density > 0) { volumePlasticCm3 = vol * fill / 100; grams = volumePlasticCm3 * density; }
    } else {
      grams = n(p.grams, NaN);
      if (!(grams > 0)) errors.push("Enter the part weight in grams (more than 0).");
      density = n(p.density, NaN);
      if (!(density > 0) && MATERIALS[p.material]) density = MATERIALS[p.material].density;
      if (grams > 0 && density > 0) volumePlasticCm3 = grams / density;
    }
    var extra = n(p.extraPct, 0);
    if (extra < 0) errors.push("The extra allowance cannot be negative.");
    var gramsWithExtra = grams * (1 + Math.max(0, extra) / 100);

    // 2. Time
    var hours = NaN, flow = NaN, timeDetail = "";
    if (p.timeMode === "known") {
      var h = n(p.hours, 0), m = n(p.minutes, 0);
      if (h < 0 || m < 0) errors.push("Time cannot be negative.");
      hours = h + m / 60;
      if (!(hours > 0)) errors.push("Enter the print time from your slicer.");
    } else {
      var speed = n(p.speed, NaN), lw = n(p.lineWidth, NaN), lh = n(p.layerHeight, NaN);
      var overhead = n(p.overhead, 1.5), warm = n(p.warmupMin, 0);
      if (!(speed > 0)) errors.push("Enter a print speed in mm/s.");
      if (!(lw > 0)) errors.push("Enter the line width in mm.");
      if (!(lh > 0)) errors.push("Enter the layer height in mm.");
      if (!(overhead >= 1)) errors.push("The overhead factor should be 1 or more.");
      if (speed > 0 && lw > 0 && lh > 0 && overhead >= 1 && volumePlasticCm3 > 0) {
        flow = speed * lw * lh; // mm3 per second
        var seconds = (volumePlasticCm3 * 1000) / flow * overhead;
        hours = seconds / 3600 + Math.max(0, warm) / 60;
        timeDetail = "Flow rate = speed × line width × layer height = " + round(flow, 2) + " mm³/s.";
      }
    }

    // 3. Electricity
    var watts = n(p.watts, NaN), kwhPrice = n(p.kwhPrice, NaN);
    if (!(watts >= 0)) errors.push("Enter the printer's average power in watts (0 or more).");
    if (!(kwhPrice >= 0)) errors.push("Enter the electricity price per kWh (0 or more).");

    if (!errors.length && !(hours > 0)) errors.push("Could not work out the print time. Check the numbers above.");
    if (errors.length) return { errors: errors };

    var materialCost = gramsWithExtra / spoolGrams * spoolPrice;
    var kwh = watts * hours / 1000;
    var powerCost = kwh * kwhPrice;
    var perPart = materialCost + powerCost;
    return {
      errors: [], qty: qty,
      grams: grams, gramsWithExtra: gramsWithExtra, density: density, volumePlasticCm3: volumePlasticCm3,
      hours: hours, flow: flow, timeDetail: timeDetail,
      materialCost: materialCost, kwh: kwh, powerCost: powerCost,
      perPart: perPart, total: perPart * qty, totalHours: hours * qty, totalGrams: gramsWithExtra * qty,
      costPerGram: spoolPrice / spoolGrams
    };
  }
  function round(x, d) { var f = Math.pow(10, d); return Math.round(x * f) / f; }
  function formatDuration(hours) {
    var totalMin = Math.round(hours * 60), h = Math.floor(totalMin / 60), m = totalMin % 60;
    return h + " h " + (m < 10 ? "0" : "") + m + " min";
  }

  var api = { MATERIALS: MATERIALS, estimate: estimate, formatDuration: formatDuration };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") return;

  /* ---------- Browser UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var FIELDS = ["grams", "volumeCm3", "fillPct", "material", "density", "extraPct", "spoolPrice", "spoolGrams", "hours", "minutes", "speed", "lineWidth", "layerHeight", "overhead", "warmupMin", "watts", "kwhPrice", "qty"];

  function read() {
    var p = {};
    FIELDS.forEach(function (f) { p[f] = $(f).value; });
    p.weightMode = document.querySelector('input[name="weightMode"]:checked').value;
    p.timeMode = document.querySelector('input[name="timeMode"]:checked').value;
    return p;
  }
  function money(x) {
    var cur = $("currency").value.trim().slice(0, 4);
    return cur + x.toFixed(2);
  }
  function row(tb, a, b) {
    var tr = document.createElement("tr");
    var th = document.createElement("th"); th.scope = "row"; th.textContent = a;
    var td = document.createElement("td"); td.className = "num"; td.textContent = b;
    tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
  }
  function render() {
    var p = read();
    $("grams-fields").hidden = p.weightMode !== "grams";
    $("volume-fields").hidden = p.weightMode !== "volume";
    $("known-fields").hidden = p.timeMode !== "known";
    $("estimate-fields").hidden = p.timeMode !== "estimate";
    var r = estimate(p), out = $("out"), det = $("breakdown");
    out.textContent = ""; det.textContent = "";
    if (r.errors.length) {
      var ul = document.createElement("ul"); ul.className = "error";
      r.errors.forEach(function (e) { var li = document.createElement("li"); li.textContent = e; ul.appendChild(li); });
      out.appendChild(ul); $("breakdown-wrap").hidden = true; return;
    }
    $("breakdown-wrap").hidden = false;
    var main = document.createElement("span");
    main.textContent = (r.qty > 1 ? "Total for " + r.qty + " parts: " + money(r.total) : "Estimated cost: " + money(r.perPart));
    out.appendChild(main);
    var sub = document.createElement("span"); sub.className = "sub";
    sub.textContent = "About " + round(r.gramsWithExtra, 1) + " g of filament and " + formatDuration(r.hours) + " per part" + (r.qty > 1 ? " (" + money(r.perPart) + " each)" : "") + ".";
    out.appendChild(sub);
    row(det, "Plastic per part (before extra)", round(r.grams, 1) + " g");
    row(det, "Plastic per part (with extra allowance)", round(r.gramsWithExtra, 1) + " g");
    row(det, "Filament price per gram", $("currency").value.trim().slice(0, 4) + r.costPerGram.toFixed(4));
    row(det, "Filament cost per part", money(r.materialCost));
    row(det, "Print time per part", formatDuration(r.hours));
    row(det, "Electricity per part", round(r.kwh, 3) + " kWh");
    row(det, "Electricity cost per part", money(r.powerCost));
    row(det, "Cost per part", money(r.perPart));
    if (r.qty > 1) { row(det, "Parts", String(r.qty)); row(det, "Total cost", money(r.total)); row(det, "Total print time", formatDuration(r.totalHours)); row(det, "Total filament", round(r.totalGrams, 1) + " g"); }
    $("time-note").textContent = r.timeDetail;
  }
  function init() {
    var sel = $("material");
    Object.keys(MATERIALS).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = MATERIALS[k].label + " (about " + MATERIALS[k].density + " g/cm³)"; sel.appendChild(o); });
    $("est-form").addEventListener("input", render);
    $("est-form").addEventListener("change", render);
    $("est-form").addEventListener("submit", function (e) { e.preventDefault(); render(); });
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
