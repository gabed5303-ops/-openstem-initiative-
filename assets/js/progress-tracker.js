/* OpenSTEM progress tracker. Stores ticked guides in this browser's localStorage only. No dependencies. */
(function (root) {
  "use strict";

  var KEY = "openstem:progress:v1";
  // Edit this list when guides are added. `id` must stay stable because it is what is saved.
  var SUBJECTS = [
    { id: "hardware", title: "Computer Hardware", guides: [
      { id: "how-computers-work", title: "How a computer works", url: "/hardware/how-computers-work", level: "Beginner" },
      { id: "build-a-pc", title: "Build a PC, step by step", url: "/hardware/build-a-pc", level: "Intermediate" },
      { id: "troubleshooting", title: "Troubleshoot a computer methodically", url: "/hardware/troubleshooting", level: "Beginner" }
    ] },
    { id: "electronics", title: "Electronics and ESP32", guides: [
      { id: "fundamentals", title: "Electronics fundamentals", url: "/electronics/fundamentals", level: "Beginner" },
      { id: "esp32-getting-started", title: "Get started with the ESP32", url: "/electronics/esp32-getting-started", level: "Beginner" },
      { id: "esp32-projects", title: "Three ESP32 starter projects", url: "/electronics/esp32-projects", level: "Intermediate" }
    ] },
    { id: "linux", title: "Linux and Homelab", guides: [
      { id: "command-line", title: "The Linux command line", url: "/linux/command-line", level: "Beginner" },
      { id: "networking", title: "Home networking basics", url: "/linux/networking", level: "Beginner" },
      { id: "homelab", title: "Build your first homelab", url: "/linux/homelab", level: "Intermediate" }
    ] },
    { id: "engineering", title: "Engineering and 3D Printing", guides: [
      { id: "design-process", title: "The engineering design process", url: "/engineering/design-process", level: "Beginner" },
      { id: "3d-printing", title: "3D printing basics and safety", url: "/engineering/3d-printing", level: "Beginner" },
      { id: "design-for-printing", title: "Design for printing and fix failed prints", url: "/engineering/design-for-printing", level: "Intermediate" }
    ] }
  ];

  function allIds(subjects) {
    var ids = [];
    subjects.forEach(function (s) { s.guides.forEach(function (g) { ids.push(s.id + "/" + g.id); }); });
    return ids;
  }
  /* Count progress. `done` is an array of "subject/guide" ids. Unknown ids are ignored. */
  function progress(subjects, done) {
    var set = {}; (done || []).forEach(function (d) { set[d] = true; });
    var total = 0, count = 0, per = {};
    subjects.forEach(function (s) {
      var t = s.guides.length, c = 0;
      s.guides.forEach(function (g) { if (set[s.id + "/" + g.id]) c++; });
      per[s.id] = { done: c, total: t };
      total += t; count += c;
    });
    return { done: count, total: total, percent: total ? Math.round(count / total * 100) : 0, per: per };
  }
  /* Parse saved or imported JSON safely. Returns an array of strings. */
  function sanitize(value) {
    var arr = value;
    if (value && !Array.isArray(value) && Array.isArray(value.done)) arr = value.done;
    if (!Array.isArray(arr)) return null;
    var seen = {}, out = [];
    arr.forEach(function (x) { if (typeof x === "string" && x.length < 100 && !seen[x]) { seen[x] = true; out.push(x); } });
    return out;
  }
  function serialize(done) { return JSON.stringify({ app: "openstem-progress", version: 1, done: done }, null, 2); }

  var api = { KEY: KEY, SUBJECTS: SUBJECTS, allIds: allIds, progress: progress, sanitize: sanitize, serialize: serialize };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") return;

  /* ---------- Browser UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var done = [], storageOK = true;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return [];
      return sanitize(JSON.parse(raw)) || [];
    } catch (e) { storageOK = false; return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { storageOK = false; }
    $("storage-warning").hidden = storageOK;
  }
  function toggle(id, on) {
    var i = done.indexOf(id);
    if (on && i < 0) done.push(id);
    if (!on && i >= 0) done.splice(i, 1);
    save(); updateSummary();
  }
  function updateSummary() {
    var p = progress(SUBJECTS, done);
    var bar = $("overall-bar");
    bar.max = p.total; bar.value = p.done;
    $("overall-text").textContent = p.done + " of " + p.total + " guides finished (" + p.percent + "%)";
    SUBJECTS.forEach(function (s) {
      var q = p.per[s.id];
      $("sub-text-" + s.id).textContent = q.done + " of " + q.total + " finished";
      var b = $("sub-bar-" + s.id); b.max = q.total; b.value = q.done;
    });
    $("complete-msg").hidden = !(p.total > 0 && p.done === p.total);
  }
  function build() {
    var host = $("subjects"); host.textContent = "";
    SUBJECTS.forEach(function (s) {
      var sec = document.createElement("section"); sec.className = "panel";
      sec.setAttribute("aria-labelledby", "h-" + s.id);
      var h = document.createElement("h2"); h.id = "h-" + s.id; h.textContent = s.title; sec.appendChild(h);
      var meta = document.createElement("p"); meta.className = "hint"; meta.id = "sub-text-" + s.id; sec.appendChild(meta);
      var bar = document.createElement("progress"); bar.id = "sub-bar-" + s.id; bar.setAttribute("aria-labelledby", "h-" + s.id); bar.max = s.guides.length; bar.value = 0; sec.appendChild(bar);
      var ul = document.createElement("ul"); ul.className = "check-list";
      s.guides.forEach(function (g) {
        var id = s.id + "/" + g.id;
        var li = document.createElement("li");
        var label = document.createElement("label");
        var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = done.indexOf(id) >= 0; cb.setAttribute("data-id", id);
        cb.addEventListener("change", function () { toggle(id, cb.checked); });
        var span = document.createElement("span"); span.textContent = g.title;
        label.appendChild(cb); label.appendChild(span);
        li.appendChild(label);
        var a = document.createElement("a"); a.href = g.url; a.textContent = "Open guide"; a.className = "open-link";
        a.setAttribute("aria-label", "Open guide: " + g.title);
        li.appendChild(a);
        ul.appendChild(li);
      });
      sec.appendChild(ul);
      host.appendChild(sec);
    });
  }
  function setStatus(msg) { $("io-status").textContent = msg; }
  function init() {
    done = load();
    $("storage-warning").hidden = storageOK;
    build(); updateSummary();
    $("reset").addEventListener("click", function () {
      if (!window.confirm("Clear all ticks? This only affects this browser.")) return;
      done = []; save(); build(); updateSummary(); setStatus("Progress cleared.");
    });
    $("export").addEventListener("click", function () {
      var text = serialize(done);
      $("io-text").value = text;
      try {
        var blob = new Blob([text], { type: "application/json" });
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "openstem-progress.json";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        setStatus("Progress saved to a file and shown in the box below.");
      } catch (e) { setStatus("Copy the text in the box below to keep a backup."); }
    });
    $("import").addEventListener("click", function () {
      var parsed;
      try { parsed = sanitize(JSON.parse($("io-text").value)); } catch (e) { parsed = null; }
      if (!parsed) { setStatus("That text is not a valid progress backup."); return; }
      var valid = allIds(SUBJECTS);
      done = parsed.filter(function (x) { return valid.indexOf(x) >= 0; });
      save(); build(); updateSummary();
      setStatus("Imported " + done.length + " finished guide" + (done.length === 1 ? "" : "s") + ".");
    });
    window.addEventListener("storage", function (e) { if (e.key === KEY) { done = load(); build(); updateSummary(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
