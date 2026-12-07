/* Calculators and flashcards. The maths is separate from the page code so it can be tested. */
(function () {
  "use strict";

  function isNumber(v) { return typeof v === "number" && isFinite(v); }

  /* Ohm's law: give any two of volts, amps, ohms. */
  function ohm(volts, amps, ohms) {
    var given = [volts, amps, ohms].filter(isNumber).length;
    if (given !== 2) return { error: "Enter exactly two of the three values." };
    if ([amps, ohms].some(function (v) { return isNumber(v) && v < 0; })) return { error: "Current and resistance cannot be negative here." };
    if (!isNumber(volts)) volts = amps * ohms;
    else if (!isNumber(amps)) { if (ohms === 0) return { error: "Resistance must be more than zero." }; amps = volts / ohms; }
    else { if (amps === 0) return { error: "Current must be more than zero." }; ohms = volts / amps; }
    if (ohms < 0 || amps < 0) return { error: "Check the signs: use positive values." };
    return { volts: volts, amps: amps, ohms: ohms, watts: volts * amps };
  }

  var E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

  /* Smallest standard (E12) resistor that is not below the requested value. */
  function nextStandard(ohms) {
    if (!(ohms > 0)) return NaN;
    var decade = Math.pow(10, Math.floor(Math.log10(ohms)) - 1);
    for (var scale = decade; ; scale *= 10) {
      for (var i = 0; i < E12.length; i++) {
        var value = Number((E12[i] * scale).toPrecision(2));
        if (value >= ohms - 1e-9) return value;
      }
    }
  }

  function ledResistor(supply, forward, milliamps) {
    if (!(supply > 0) || !(forward > 0) || !(milliamps > 0)) return { error: "All three values must be more than zero." };
    if (supply <= forward) return { error: "The supply voltage must be higher than the LED forward voltage." };
    var amps = milliamps / 1000;
    var exact = (supply - forward) / amps;
    var standard = nextStandard(exact);
    var actual = (supply - forward) / standard;
    return { exact: exact, standard: standard, milliamps: actual * 1000, watts: actual * actual * standard };
  }

  var COLORS = [
    ["black", "#111111", 0, 0, null], ["brown", "#7a4a1d", 1, 1, 1], ["red", "#c62828", 2, 2, 2],
    ["orange", "#ef6c00", 3, 3, null], ["yellow", "#f9d71c", 4, 4, null], ["green", "#2e7d32", 5, 5, 0.5],
    ["blue", "#1565c0", 6, 6, 0.25], ["violet", "#6a1b9a", 7, 7, 0.1], ["grey", "#8a8f94", 8, 8, null],
    ["white", "#fafafa", 9, 9, null], ["gold", "#c9a227", null, -1, 5], ["silver", "#c0c4c8", null, -2, 10]
  ].map(function (c) { return { name: c[0], hex: c[1], digit: c[2], power: c[3], tolerance: c[4] }; });

  function color(name) { return COLORS.filter(function (c) { return c.name === name; })[0]; }

  /* Four-band resistor: two digits, multiplier, tolerance. */
  function resistorValue(first, second, multiplier, tolerance) {
    var a = color(first), b = color(second), m = color(multiplier), t = color(tolerance);
    if (!a || !b || !m || !t || a.digit === null || b.digit === null || t.tolerance === null) return null;
    var ohms = Number(((a.digit * 10 + b.digit) * Math.pow(10, m.power)).toPrecision(3));
    return { ohms: ohms, tolerance: t.tolerance };
  }

  function si(value, unit) {
    if (value === 0) return "0 " + unit;
    var steps = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"]];
    var step = steps.filter(function (s) { return Math.abs(value) >= s[0] * 0.9999999; })[0] || steps[steps.length - 1];
    return Number((value / step[0]).toPrecision(4)) + " " + step[1] + unit;
  }

  function divider(vin, r1, r2) {
    if (!(vin >= 0) || !(r1 >= 0) || !(r2 >= 0) || r1 + r2 === 0) return { error: "Enter a voltage and two resistances (not both zero)." };
    return { vout: vin * r2 / (r1 + r2), amps: vin / (r1 + r2) };
  }

  function convertBase(text, base) {
    var digits = { 2: /^[01]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/i };
    var cleaned = String(text).replace(/[\s_]/g, "").replace(base === 16 ? /^0x/i : /^0b/i, "");
    if (!digits[base] || !digits[base].test(cleaned)) return null;
    var value = parseInt(cleaned, base);
    if (!Number.isSafeInteger(value)) return null;
    return { 2: value.toString(2), 10: value.toString(10), 16: value.toString(16).toUpperCase() };
  }

  /* bits: nine booleans in the order owner r,w,x, group r,w,x, others r,w,x */
  function chmod(bits) {
    var octal = "", symbolic = "";
    for (var who = 0; who < 3; who++) {
      var digit = 0;
      [4, 2, 1].forEach(function (weight, i) {
        var on = Boolean(bits[who * 3 + i]);
        if (on) digit += weight;
        symbolic += on ? "rwx".charAt(i) : "-";
      });
      octal += digit;
    }
    return { octal: octal, symbolic: symbolic };
  }

  /* Filament length from mass. Density in g/cm³, diameter in mm. */
  function filament(grams, density, diameter, pricePerKg) {
    if (!(grams > 0) || !(density > 0) || !(diameter > 0)) return { error: "Enter a mass, density and diameter above zero." };
    var volume = grams / density; // cm³
    var area = Math.PI * Math.pow(diameter / 20, 2); // cm²
    return { metres: volume / area / 100, cost: pricePerKg >= 0 ? grams / 1000 * pricePerKg : NaN };
  }

  function powerCost(watts, hoursPerDay, pricePerKwh) {
    if (!(watts >= 0) || !(hoursPerDay >= 0 && hoursPerDay <= 24) || !(pricePerKwh >= 0)) {
      return { error: "Enter watts, 0–24 hours per day and a price per kWh." };
    }
    var yearly = watts * hoursPerDay * 365 / 1000;
    return { kwhPerYear: yearly, costPerYear: yearly * pricePerKwh, costPerMonth: yearly * pricePerKwh / 12 };
  }

  var api = { ohm: ohm, nextStandard: nextStandard, ledResistor: ledResistor, resistorValue: resistorValue, si: si,
    divider: divider, convertBase: convertBase, chmod: chmod, filament: filament, powerCost: powerCost, COLORS: COLORS };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }

  /* ---------- page wiring ---------- */
  function number(form, name) {
    var raw = form.elements[name].value.trim();
    return raw === "" ? NaN : Number(raw);
  }

  function bind(id, update) {
    var form = document.getElementById(id);
    if (!form) return;
    var output = form.querySelector("output.result");
    var run = function () { var text = update(form); if (text !== undefined) output.textContent = text; };
    form.addEventListener("input", run);
    form.addEventListener("change", run);
    form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
    form.addEventListener("reset", function () { setTimeout(run, 0); });
    run();
  }

  bind("tool-ohm", function (f) {
    var values = ["volts", "amps", "ohms"].map(function (n) { return number(f, n); });
    if (values.filter(isNumber).length < 2) return "Enter any two values.";
    var r = ohm(values[0], values[1], values[2]);
    return r.error || si(r.volts, "V") + " · " + si(r.amps, "A") + " · " + si(r.ohms, "Ω") + " · power " + si(r.watts, "W");
  });

  bind("tool-led", function (f) {
    var r = ledResistor(number(f, "supply"), number(f, "forward"), number(f, "current"));
    return r.error || "Calculated " + si(r.exact, "Ω") + ". Use " + si(r.standard, "Ω") + " (next standard value), giving about " +
      r.milliamps.toFixed(1) + " mA and " + si(r.watts, "W") + " in the resistor.";
  });

  var resistorForm = document.getElementById("tool-resistor");
  if (resistorForm) {
    ["band1", "band2", "band3", "band4"].forEach(function (name, i) {
      var select = resistorForm.elements[name];
      select.textContent = "";
      COLORS.forEach(function (c) {
        if ((i < 2 && c.digit === null) || (i === 3 && c.tolerance === null)) return;
        select.add(new Option(c.name, c.name));
      });
      select.value = ["brown", "black", "red", "gold"][i];
    });
  }
  bind("tool-resistor", function (f) {
    var names = [1, 2, 3, 4].map(function (i) { return f.elements["band" + i].value; });
    names.forEach(function (n, i) {
      var band = f.querySelector('[data-band="' + (i + 1) + '"]');
      if (band) band.setAttribute("fill", color(n).hex);
    });
    var r = resistorValue(names[0], names[1], names[2], names[3]);
    return r ? si(r.ohms, "Ω") + " ± " + r.tolerance + "%" : "Choose four bands.";
  });

  bind("tool-divider", function (f) {
    var r = divider(number(f, "vin"), number(f, "r1"), number(f, "r2"));
    if (r.error) return r.error;
    var text = "Output " + si(r.vout, "V") + " with " + si(r.amps, "A") + " flowing (no load connected).";
    return r.vout > 3.3 ? text + " Warning: above 3.3 V, too high for an ESP32 input." : text;
  });

  var baseForm = document.getElementById("tool-base");
  if (baseForm) {
    var out = baseForm.querySelector("output.result");
    var fields = { 10: "decimal", 2: "binary", 16: "hex" };
    baseForm.addEventListener("input", function (event) {
      var base = Number(event.target.getAttribute("data-base"));
      var r = event.target.value.trim() ? convertBase(event.target.value, base) : null;
      Object.keys(fields).forEach(function (b) {
        if (Number(b) !== base) baseForm.elements[fields[b]].value = r ? r[b] : "";
      });
      out.textContent = r ? "Decimal " + r[10] + " = binary " + r[2] + " = hexadecimal " + r[16]
        : event.target.value.trim() ? "That is not a valid whole number in this base." : "Type in any box.";
    });
    baseForm.addEventListener("submit", function (e) { e.preventDefault(); });
    baseForm.addEventListener("reset", function () { out.textContent = "Type in any box."; });
  }

  bind("tool-chmod", function (f) {
    var bits = Array.prototype.map.call(f.querySelectorAll('input[type="checkbox"]'), function (b) { return b.checked; });
    var r = chmod(bits);
    return "chmod " + r.octal + " file   (" + r.symbolic + ")";
  });

  bind("tool-filament", function (f) {
    var parts = f.elements.material.value.split("|");
    var price = number(f, "price");
    var r = filament(number(f, "grams"), Number(parts[1]), number(f, "diameter"), price);
    if (r.error) return r.error;
    return "About " + r.metres.toFixed(1) + " m of " + parts[0] +
      (isNumber(r.cost) ? ", costing about " + r.cost.toFixed(2) + " in your currency." : ".");
  });

  bind("tool-power", function (f) {
    var r = powerCost(number(f, "watts"), number(f, "hours"), number(f, "price"));
    return r.error || Math.round(r.kwhPerYear) + " kWh per year, about " + r.costPerYear.toFixed(2) +
      " per year (" + r.costPerMonth.toFixed(2) + " per month) in your currency.";
  });

  /* Flashcards are built from an ordinary definition list on the page. */
  document.querySelectorAll("[data-flashcards]").forEach(function (list) {
    var cards = Array.prototype.map.call(list.querySelectorAll("dt"), function (term) {
      return { front: term.textContent, back: term.nextElementSibling.textContent };
    });
    var order = cards.map(function (_, i) { return i; });
    var position = 0, flipped = false;
    var holder = document.createElement("div");
    holder.className = "flashcards";
    holder.innerHTML = '<p class="card-kicker" role="status"></p><button type="button" class="flashcard" aria-live="polite"></button>' +
      '<p class="actions"><button type="button" class="button secondary" data-do="previous">Previous</button>' +
      '<button type="button" class="button" data-do="next">Next card</button>' +
      '<button type="button" class="button secondary" data-do="shuffle">Shuffle</button></p>';
    var count = holder.querySelector(".card-kicker");
    var card = holder.querySelector(".flashcard");
    var show = function () {
      var data = cards[order[position]];
      card.textContent = flipped ? data.back : data.front;
      card.setAttribute("data-side", flipped ? "back" : "front");
      count.textContent = "Card " + (position + 1) + " of " + cards.length + (flipped ? " · answer" : " · select the card to see the answer");
    };
    card.addEventListener("click", function () { flipped = !flipped; show(); });
    holder.addEventListener("click", function (event) {
      var action = event.target.getAttribute("data-do");
      if (!action) return;
      if (action === "next") position = (position + 1) % cards.length;
      if (action === "previous") position = (position - 1 + cards.length) % cards.length;
      if (action === "shuffle") {
        for (var i = order.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var swap = order[i]; order[i] = order[j]; order[j] = swap;
        }
        position = 0;
      }
      flipped = false;
      show();
    });
    list.hidden = true;
    list.after(holder);
    show();
  });
})();
