/* Used on every page: mobile menu, copy buttons, printing and saved checklists. */
(function () {
  "use strict";

  // Mobile menu
  var button = document.querySelector(".menu-button");
  var menu = document.getElementById("site-menu");
  if (button && menu) {
    var setOpen = function (open) {
      menu.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
      button.textContent = open ? "Close" : "Menu";
    };
    button.addEventListener("click", function () {
      setOpen(!menu.classList.contains("open"));
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.classList.contains("open")) {
        setOpen(false);
        button.focus();
      }
    });
  }

  // Collapse the contents list on small screens
  var toc = document.querySelector(".toc details");
  if (toc && window.matchMedia("(max-width: 61.99rem)").matches) toc.open = false;

  // Copy buttons for code samples
  document.querySelectorAll("main pre").forEach(function (pre) {
    if (!navigator.clipboard) return;
    var holder = document.createElement("div");
    holder.className = "code-block";
    pre.parentNode.insertBefore(holder, pre);
    holder.appendChild(pre);
    pre.tabIndex = 0;
    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.textContent = "Copy";
    copy.addEventListener("click", function () {
      navigator.clipboard.writeText(pre.textContent).then(
        function () { copy.textContent = "Copied"; },
        function () { copy.textContent = "Select and copy"; }
      ).then(function () {
        setTimeout(function () { copy.textContent = "Copy"; }, 2000);
      });
    });
    copy.setAttribute("aria-live", "polite");
    holder.appendChild(copy);
  });

  document.querySelectorAll("[data-print]").forEach(function (el) {
    el.addEventListener("click", function () { window.print(); });
  });

  // Checklists marked data-checklist="name" are remembered in this browser only.
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  }
  document.querySelectorAll("[data-checklist]").forEach(function (list) {
    var key = "checklist:" + document.body.getAttribute("data-root") + list.getAttribute("data-checklist");
    var boxes = Array.prototype.slice.call(list.querySelectorAll('input[type="checkbox"]'));
    var ticked = read(key);
    var status = document.createElement("p");
    status.className = "checklist-status";
    status.setAttribute("role", "status");
    var reset = document.createElement("button");
    reset.type = "button";
    reset.className = "button secondary no-print";
    reset.textContent = "Clear checklist";
    var update = function () {
      var done = boxes.map(function (b) { return b.checked; });
      status.textContent = done.filter(Boolean).length + " of " + boxes.length + " done";
      save(key, done);
    };
    boxes.forEach(function (box, i) {
      box.checked = Boolean(ticked[i]);
      box.addEventListener("change", update);
    });
    reset.addEventListener("click", function () {
      boxes.forEach(function (b) { b.checked = false; });
      update();
    });
    list.after(status, reset);
    update();
  });
})();
