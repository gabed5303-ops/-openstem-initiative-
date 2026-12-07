/* Site search and library filtering. Runs entirely in the browser. */
(function (global) {
  "use strict";

  function normalize(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  var STOP = { a: 1, an: 1, and: 1, the: 1, to: 1, of: 1, in: 1, on: 1, for: 1, is: 1, how: 1, do: 1, i: 1, my: 1 };

  function tokenize(query) {
    var words = normalize(query).split(/[^a-z0-9+#]+/).filter(Boolean);
    var useful = words.filter(function (w) { return !STOP[w]; });
    return (useful.length ? useful : words).map(function (w) {
      // "batteries" should find "battery"; "drives" should find "drive".
      if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3);
      if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
      return w;
    });
  }

  // True when `word` starts a word somewhere in `text`.
  function hasWord(text, word) {
    var at = text.indexOf(word);
    while (at !== -1) {
      if (at === 0 || !/[a-z0-9]/.test(text.charAt(at - 1))) return true;
      at = text.indexOf(word, at + 1);
    }
    return false;
  }

  function score(entry, words) {
    var fields = [
      [normalize(entry.t), 20],
      [normalize((entry.h || []).join(" ")), 7],
      [normalize(entry.d + " " + entry.s), 6],
      [normalize(entry.x), 1]
    ];
    var total = 0;
    for (var i = 0; i < words.length; i++) {
      var best = 0;
      for (var f = 0; f < fields.length; f++) {
        if (hasWord(fields[f][0], words[i])) best += fields[f][1];
      }
      if (!best) return 0; // every word must appear somewhere
      total += best;
    }
    // Pages on this site rank slightly above outside links.
    return entry.e ? total : total + 2;
  }

  function search(index, query) {
    var words = tokenize(query);
    if (!words.length) return [];
    return index
      .map(function (entry) { return { entry: entry, score: score(entry, words) }; })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score || a.entry.t.localeCompare(b.entry.t); })
      .map(function (r) { return r.entry; });
  }

  function snippet(entry, words) {
    var text = entry.x || "";
    var lower = normalize(text);
    var at = -1;
    words.some(function (w) { at = lower.indexOf(w); return at !== -1; });
    if (at < 0 || entry.e) return entry.d || "";
    var start = Math.max(0, at - 70);
    return (start ? "…" : "") + text.slice(start, at + 120).trim() + "…";
  }

  function matchesFilters(item, filters) {
    var words = tokenize(filters.q);
    if (filters.topic && item.topic !== filters.topic) return false;
    if (filters.level && item.level !== filters.level) return false;
    if (filters.type && item.type !== filters.type) return false;
    var text = normalize(item.search);
    return words.every(function (w) { return hasWord(text, w); });
  }

  var api = { tokenize: tokenize, search: search, snippet: snippet, matchesFilters: matchesFilters };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }
  global.SiteSearch = api;

  /* ---------- search.html ---------- */
  function highlight(target, text, words) {
    if (!words.length) { target.textContent = text; return; }
    var pattern = new RegExp("(" + words.map(function (w) {
      return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("|") + ")", "gi");
    String(text).split(pattern).forEach(function (part, i) {
      if (!part) return;
      if (i % 2) {
        var mark = document.createElement("mark");
        mark.textContent = part;
        target.appendChild(mark);
      } else {
        target.appendChild(document.createTextNode(part));
      }
    });
  }

  var form = document.getElementById("search-form");
  if (form && global.SEARCH_INDEX) {
    var input = document.getElementById("search-q");
    var list = document.getElementById("search-results");
    var count = document.getElementById("search-count");
    var root = document.body.getAttribute("data-root") || "";

    var run = function () {
      var query = input.value.trim();
      var words = tokenize(query);
      var results = search(global.SEARCH_INDEX, query);
      list.textContent = "";
      if (!query) { count.textContent = "Type a word or two to search every page, worksheet and linked resource."; return; }
      count.textContent = results.length
        ? results.length + (results.length === 1 ? " result" : " results") + " for “" + query + "”"
        : "No results for “" + query + "”. Check the spelling or try a broader word.";
      results.slice(0, 40).forEach(function (entry) {
        var li = document.createElement("li");
        var kicker = document.createElement("p");
        kicker.className = "card-kicker";
        kicker.textContent = [entry.k, entry.s].filter(Boolean).join(" · ");
        var heading = document.createElement("h2");
        var link = document.createElement("a");
        link.href = entry.e ? entry.u : root + entry.u;
        if (entry.e) link.rel = "noopener";
        highlight(link, entry.t, words);
        if (entry.e) link.appendChild(document.createTextNode(" ↗"));
        heading.appendChild(link);
        var text = document.createElement("p");
        highlight(text, snippet(entry, words), words);
        li.append(kicker, heading, text);
        list.appendChild(li);
      });
    };

    input.value = new URLSearchParams(location.search).get("q") || "";
    input.addEventListener("input", function () {
      run();
      var url = input.value ? "?q=" + encodeURIComponent(input.value) : location.pathname;
      history.replaceState(null, "", url);
    });
    form.addEventListener("submit", function (event) { event.preventDefault(); run(); });
    run();
  }

  /* ---------- library.html ---------- */
  var filterForm = document.getElementById("library-filters");
  if (filterForm) {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#library-list > li"));
    var status = document.getElementById("library-count");
    var empty = document.getElementById("library-empty");
    var controls = ["q", "topic", "level", "type"];

    var apply = function () {
      var filters = {};
      var params = new URLSearchParams();
      controls.forEach(function (name) {
        filters[name] = filterForm.elements[name].value;
        if (filters[name]) params.set(name, filters[name]);
      });
      var shown = 0;
      cards.forEach(function (card) {
        var visible = matchesFilters({
          topic: card.dataset.topic, level: card.dataset.level,
          type: card.dataset.type, search: card.dataset.search
        }, filters);
        card.hidden = !visible;
        if (visible) shown++;
      });
      status.textContent = "Showing " + shown + " of " + cards.length + " resources";
      empty.hidden = shown !== 0;
      var text = params.toString();
      history.replaceState(null, "", text ? "?" + text : location.pathname);
    };

    var initial = new URLSearchParams(location.search);
    controls.forEach(function (name) {
      var control = filterForm.elements[name];
      var value = initial.get(name);
      if (value) control.value = value;
      if (control.tagName === "SELECT" && control.selectedIndex < 0) control.value = "";
    });
    filterForm.addEventListener("input", apply);
    filterForm.addEventListener("change", apply);
    filterForm.addEventListener("submit", function (event) { event.preventDefault(); });
    filterForm.addEventListener("reset", function () { setTimeout(apply, 0); });
    apply();
  }
})(typeof window !== "undefined" ? window : this);
