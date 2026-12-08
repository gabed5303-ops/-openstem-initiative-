/* OpenSTEM PC build compatibility checker. Rule-based, no product database. No dependencies. */
(function (root) {
  "use strict";

  // Socket facts. memory = RAM generations the platform's memory controller supports.
  var SOCKETS = {
    "AM4":     { label: "AMD AM4",     memory: ["DDR4"] },
    "AM5":     { label: "AMD AM5",     memory: ["DDR5"] },
    "LGA1151": { label: "Intel LGA1151", memory: ["DDR4"], note: "LGA1151 was used by two generations that are NOT interchangeable: 6th/7th-gen CPUs need 100/200-series boards and 8th/9th-gen CPUs need 300-series boards." },
    "LGA1200": { label: "Intel LGA1200", memory: ["DDR4"] },
    "LGA1700": { label: "Intel LGA1700", memory: ["DDR4", "DDR5"], note: "LGA1700 boards are built for either DDR4 or DDR5, never both. Check which your board uses." },
    "LGA1851": { label: "Intel LGA1851", memory: ["DDR5"] }
  };
  // Larger number = physically larger board.
  var BOARD_SIZE = { "Mini-ITX": 1, "Micro-ATX": 2, "ATX": 3, "E-ATX": 4 };

  var ALLOWANCE = { board: 40, ramStick: 5, ssd: 5, hdd: 10, fan: 3 };
  var HEADROOM = 1.3;

  function num(v) {
    if (v === "" || v === null || v === undefined) return null;
    var n = Number(v);
    return isFinite(n) && n >= 0 ? n : null;
  }
  function roundUp(n, step) { return Math.ceil(n / step) * step; }

  function estimatePower(i) {
    var cpu = num(i.cpuW), gpu = num(i.gpuW);
    if (cpu === null) return null;
    var sticks = num(i.ramSticks) || 0, ssd = num(i.ssds) || 0, hdd = num(i.hdds) || 0, fans = num(i.fans) || 0;
    var rest = ALLOWANCE.board + sticks * ALLOWANCE.ramStick + ssd * ALLOWANCE.ssd + hdd * ALLOWANCE.hdd + fans * ALLOWANCE.fan;
    var total = cpu + (gpu || 0) + rest;
    return { cpu: cpu, gpu: gpu || 0, rest: rest, total: total, withHeadroom: total * HEADROOM, suggested: roundUp(total * HEADROOM, 50) };
  }

  /* i: { cpuSocket, boardSocket, boardMem, ramType, boardSize, caseSize, cpuW, gpuW, ramSticks, ssds, hdds, fans,
          psuW, gpuLen, caseGpuMax, coolerH, caseCoolerMax } */
  function check(i) {
    var out = [];
    function add(id, title, status, detail) { out.push({ id: id, title: title, status: status, detail: detail }); }

    // 1. Socket
    if (!i.cpuSocket || !i.boardSocket || i.cpuSocket === "other" || i.boardSocket === "other") {
      add("socket", "CPU socket and motherboard socket", "skip", "Pick both sockets to check. For a socket not in the list, compare the sockets printed on the CPU and board product pages yourself.");
    } else if (i.cpuSocket !== i.boardSocket) {
      add("socket", "CPU socket and motherboard socket", "fail", "The CPU uses " + SOCKETS[i.cpuSocket].label + " but the board uses " + SOCKETS[i.boardSocket].label + ". They are physically and electrically different, so this pair cannot work.");
    } else {
      var d = "Both use " + SOCKETS[i.cpuSocket].label + ". The same socket does not guarantee support: check the board maker's CPU support list, and whether the board needs a BIOS update for your CPU.";
      if (SOCKETS[i.cpuSocket].note) d += " " + SOCKETS[i.cpuSocket].note;
      add("socket", "CPU socket and motherboard socket", "pass", d);
    }

    // 2. Memory
    if (!i.boardMem || !i.ramType) {
      add("ram", "RAM type", "skip", "Pick the board's memory type and the RAM kit's type to check.");
    } else if (i.boardMem !== i.ramType) {
      add("ram", "RAM type", "fail", "The board takes " + i.boardMem + " but the RAM kit is " + i.ramType + ". DDR generations have different notches and electrical specs and will not fit or work in each other's slots.");
    } else {
      var pass = true, dd = "Board and RAM are both " + i.ramType + ".";
      var s = SOCKETS[i.boardSocket];
      if (s && s.memory.indexOf(i.boardMem) < 0) {
        pass = false;
        dd = "Board and RAM both say " + i.ramType + ", but boards with the " + s.label + " socket are made for " + s.memory.join(" or ") + ". One of your entries is probably wrong. Re-check the board's product page.";
      }
      dd += pass ? " Also check the board's list of supported RAM speeds and capacity." : "";
      add("ram", "RAM type", pass ? "pass" : "warn", dd);
    }

    // 3. Form factor
    if (!i.boardSize || !i.caseSize) {
      add("form", "Motherboard fits case", "skip", "Pick the board size and the largest board size your case supports.");
    } else if (BOARD_SIZE[i.boardSize] > BOARD_SIZE[i.caseSize]) {
      add("form", "Motherboard fits case", "fail", "A " + i.boardSize + " board is larger than the largest size this case supports (" + i.caseSize + ").");
    } else {
      add("form", "Motherboard fits case", "pass", "A " + i.boardSize + " board should fit a case that supports up to " + i.caseSize + ". Smaller boards fit larger cases, but check the case's manual because some cases support fewer sizes than the largest you chose.");
    }

    // 4. GPU length
    var gl = num(i.gpuLen), cg = num(i.caseGpuMax);
    if (gl === null || cg === null) {
      add("gpu", "Graphics card length", "skip", "Enter the card length and the case's maximum GPU length (in mm) to check.");
    } else if (gl > cg) {
      add("gpu", "Graphics card length", "fail", "The card is " + gl + " mm long but the case allows " + cg + " mm.");
    } else if (cg - gl < 20) {
      add("gpu", "Graphics card length", "warn", "It fits on paper with only " + (cg - gl) + " mm to spare. Front fans, radiators or cables can eat that space, so check the case manual.");
    } else {
      add("gpu", "Graphics card length", "pass", "The card is " + gl + " mm and the case allows " + cg + " mm (" + (cg - gl) + " mm spare).");
    }

    // 5. Cooler height
    var ch = num(i.coolerH), cc = num(i.caseCoolerMax);
    if (ch === null || cc === null) {
      add("cooler", "CPU cooler height", "skip", "Enter the air cooler height and the case's maximum cooler height (in mm) to check. Skip this if you use a liquid cooler.");
    } else if (ch > cc) {
      add("cooler", "CPU cooler height", "fail", "The cooler is " + ch + " mm tall but the case allows " + cc + " mm. The side panel will not close.");
    } else {
      add("cooler", "CPU cooler height", "pass", "The cooler is " + ch + " mm and the case allows " + cc + " mm. Also confirm the cooler lists your CPU socket in its mounting kit.");
    }

    // 6. Power supply
    var p = estimatePower(i), psu = num(i.psuW);
    if (!p) {
      add("psu", "Power supply size", "skip", "Enter your CPU's power in watts (its maximum power or TDP from the maker's spec page) to get an estimate.");
    } else {
      var base = "Rough estimate: CPU " + p.cpu + " W + graphics " + p.gpu + " W + other parts " + p.rest + " W = about " + Math.round(p.total) + " W at full load. With about 30% headroom that is about " + Math.round(p.withHeadroom) + " W, so look at power supplies of " + p.suggested + " W or more. If the graphics card maker lists a recommended PSU size, use that instead.";
      if (psu === null) add("psu", "Power supply size", "skip", base + " Enter your power supply's wattage to compare.");
      else if (psu < p.total) add("psu", "Power supply size", "fail", "A " + psu + " W supply is below the estimated full-load draw. " + base);
      else if (psu < p.withHeadroom) add("psu", "Power supply size", "warn", "A " + psu + " W supply covers the estimate but leaves little headroom. " + base);
      else add("psu", "Power supply size", "pass", "A " + psu + " W supply is above the estimate with headroom. " + base);
    }
    return out;
  }

  function summarize(results) {
    var c = { pass: 0, warn: 0, fail: 0, skip: 0 };
    results.forEach(function (r) { c[r.status]++; });
    return c;
  }

  var api = { SOCKETS: SOCKETS, BOARD_SIZE: BOARD_SIZE, check: check, estimatePower: estimatePower, summarize: summarize };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") return;

  /* ---------- Browser UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var LABELS = { pass: "Looks OK", warn: "Check", fail: "Problem", skip: "Not checked" };
  var IDS = ["cpuSocket", "boardSocket", "boardMem", "ramType", "boardSize", "caseSize", "cpuW", "gpuW", "ramSticks", "ssds", "hdds", "fans", "psuW", "gpuLen", "caseGpuMax", "coolerH", "caseCoolerMax"];

  function read() {
    var o = {};
    IDS.forEach(function (id) { var e = $(id); o[id] = e ? e.value : ""; });
    return o;
  }
  function render() {
    var results = check(read()), sum = summarize(results);
    var list = $("results"); list.textContent = "";
    results.forEach(function (r) {
      var li = document.createElement("li"); li.className = r.status;
      var b = document.createElement("span"); b.className = "badge"; b.textContent = LABELS[r.status];
      var t = document.createElement("strong"); t.textContent = r.title;
      var d = document.createElement("span"); d.className = "detail"; d.textContent = r.detail;
      li.appendChild(b); li.appendChild(t); li.appendChild(d); list.appendChild(li);
    });
    var s = sum.fail + " problem" + (sum.fail === 1 ? "" : "s") + ", " + sum.warn + " to double-check, " + sum.pass + " looking OK, " + sum.skip + " not checked.";
    $("summary").textContent = s;
  }
  function init() {
    var sockets = ["cpuSocket", "boardSocket"];
    sockets.forEach(function (id) {
      var sel = $(id);
      Object.keys(SOCKETS).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = SOCKETS[k].label; sel.appendChild(o); });
      var o = document.createElement("option"); o.value = "other"; o.textContent = "Other / not listed"; sel.appendChild(o);
    });
    $("pc-form").addEventListener("input", render);
    $("pc-form").addEventListener("change", render);
    $("pc-form").addEventListener("submit", function (e) { e.preventDefault(); render(); });
    $("pc-form").addEventListener("reset", function () { setTimeout(render, 0); });
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
