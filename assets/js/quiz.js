/* Interactive quizzes. Questions come from src/data/quizzes.json. */
(function (global) {
  "use strict";

  function shuffle(list, random) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor((random || Math.random)() * (i + 1));
      var swap = copy[i]; copy[i] = copy[j]; copy[j] = swap;
    }
    return copy;
  }

  function score(questions, answers) {
    return questions.reduce(function (total, q, i) {
      return total + (answers[i] === q.answer ? 1 : 0);
    }, 0);
  }

  function message(correct, total) {
    var share = correct / total;
    if (share === 1) return "Full marks. Try explaining one answer to someone else.";
    if (share >= 0.7) return "Good work. Review the questions you missed, then try again.";
    return "A good start. Read the related guide, then have another go.";
  }

  var api = { shuffle: shuffle, score: score, message: message };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }

  function el(tag, attributes, text) {
    var node = document.createElement(tag);
    Object.keys(attributes || {}).forEach(function (key) { node.setAttribute(key, attributes[key]); });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function best(id, value) {
    var key = "quiz-best:" + id;
    try {
      var old = Number(localStorage.getItem(key)) || 0;
      if (value !== undefined && value > old) localStorage.setItem(key, String(value));
      return value === undefined ? old : Math.max(old, value);
    } catch (e) {
      return value || 0;
    }
  }

  function start(section, quiz) {
    var body = section.querySelector(".quiz-body");
    var answers, index;

    function intro() {
      body.textContent = "";
      var panel = el("div", { "class": "panel" });
      var record = best(quiz.id);
      panel.appendChild(el("p", {}, quiz.questions.length + " questions with an explanation after each answer." +
        (record ? " Your best score in this browser: " + record + " of " + quiz.questions.length + "." : "")));
      var go = el("button", { type: "button", "class": "button" }, "Start quiz");
      go.appendChild(el("span", { "class": "sr-only" }, ": " + quiz.title));
      go.addEventListener("click", function () { answers = []; index = 0; ask(); });
      panel.appendChild(go);
      body.appendChild(panel);
    }

    function ask() {
      var q = quiz.questions[index];
      body.textContent = "";
      var panel = el("form", { "class": "panel" });
      var bar = el("div", { "class": "progress", "aria-hidden": "true" });
      var fill = el("span");
      fill.style.width = (index / quiz.questions.length) * 100 + "%";
      bar.appendChild(fill);
      var counter = el("p", { "class": "card-kicker", tabindex: "-1" },
        "Question " + (index + 1) + " of " + quiz.questions.length);
      var set = el("fieldset");
      set.appendChild(el("legend", {}, q.question));
      var order = shuffle(q.options.map(function (_, i) { return i; }));
      var labels = {};
      order.forEach(function (optionIndex) {
        var label = el("label", { "class": "choice" });
        var radio = el("input", { type: "radio", name: quiz.id + "-q", value: String(optionIndex) });
        label.append(radio, el("span", {}, q.options[optionIndex]));
        labels[optionIndex] = label;
        set.appendChild(label);
      });
      var feedback = el("div", { "class": "feedback", role: "status", "aria-live": "polite" });
      var submit = el("button", { type: "submit" }, "Check answer");
      submit.disabled = true;
      set.addEventListener("change", function () { submit.disabled = false; });
      var checked = false;
      panel.addEventListener("submit", function (event) {
        event.preventDefault();
        if (checked) {
          index++;
          if (index < quiz.questions.length) ask(); else finish();
          return;
        }
        var picked = panel.querySelector("input:checked");
        if (!picked) return;
        checked = true;
        var choice = Number(picked.value);
        answers[index] = choice;
        panel.querySelectorAll("input").forEach(function (i) { i.disabled = true; });
        labels[q.answer].classList.add("correct");
        labels[q.answer].appendChild(el("span", { "class": "verdict" }, "✓ Correct answer"));
        if (choice !== q.answer) {
          labels[choice].classList.add("wrong");
          labels[choice].appendChild(el("span", { "class": "verdict" }, "✗ Your answer"));
        }
        var box = el("div", { "class": "callout" });
        box.append(el("span", { "class": "label" }, choice === q.answer ? "Correct" : "Not quite"),
          el("p", {}, q.explain));
        feedback.appendChild(box);
        fill.style.width = ((index + 1) / quiz.questions.length) * 100 + "%";
        submit.textContent = index + 1 < quiz.questions.length ? "Next question" : "See my score";
        submit.focus();
      });
      panel.append(bar, counter, set, feedback, submit);
      body.appendChild(panel);
      if (index > 0) counter.focus();
    }

    function finish() {
      var correct = score(quiz.questions, answers);
      best(quiz.id, correct);
      body.textContent = "";
      var panel = el("div", { "class": "panel" });
      var title = el("h3", { tabindex: "-1" }, "You scored " + correct + " of " + quiz.questions.length);
      panel.append(title, el("p", {}, message(correct, quiz.questions.length)));
      var missed = quiz.questions.filter(function (q, i) { return answers[i] !== q.answer; });
      if (missed.length) {
        panel.appendChild(el("p", {}, "To review:"));
        var list = el("ul");
        missed.forEach(function (q) {
          list.appendChild(el("li", {}, q.question + " Answer: " + q.options[q.answer] + "."));
        });
        panel.appendChild(list);
      }
      var row = el("p", { "class": "actions" });
      var again = el("button", { type: "button", "class": "button" }, "Try again");
      again.addEventListener("click", function () { answers = []; index = 0; ask(); body.querySelector(".card-kicker").focus(); });
      row.appendChild(again);
      if (quiz.guide) {
        row.appendChild(el("a", { "class": "button secondary", href: document.body.getAttribute("data-root") + quiz.guide },
          "Read the related guide"));
      }
      panel.appendChild(row);
      body.appendChild(panel);
      title.focus();
    }

    intro();
  }

  (global.QUIZZES || []).forEach(function (quiz) {
    var section = document.querySelector('[data-quiz="' + quiz.id + '"]');
    if (section) start(section, quiz);
  });
})(typeof window !== "undefined" ? window : this);
