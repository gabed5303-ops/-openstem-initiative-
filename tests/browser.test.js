// Headless-Chrome checks. Run: NODE_PATH=/path/to/node_modules node tests/browser.test.js
const puppeteer = require("puppeteer-core");
const http = require("http");
const path = require("path"), assert = require("assert"), fs = require("fs");
const root = path.resolve(__dirname, "..");
const pages = {
  "": "tools/index.html",
  "logic-gate-simulator": "tools/logic-gate-simulator.html",
  "resistor-decoder": "tools/resistor-decoder.html",
  "pc-compatibility-checker": "tools/pc-compatibility-checker.html",
  "print-cost-estimator": "tools/print-cost-estimator.html",
  "progress-tracker": "tools/progress-tracker.html"
};
const shots = process.env.SHOTS || "/tmp/openstem-shots"; fs.mkdirSync(shots, { recursive: true });
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split("?")[0]);
      if (rel.endsWith("/")) rel += "index.html";
      let file = path.normalize(path.join(root, rel));
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

(async () => {
  const server = await startServer();
  const origin = "http://127.0.0.1:" + server.address().port;
  const url = (d) => origin + "/" + pages[d];
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const problems = [];
  async function open(dir, width = 1100) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900 });
    page.on("pageerror", (e) => problems.push(dir + " pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") problems.push(dir + " console: " + m.text()); });
    page.on("request", (r) => {
      const u = r.url();
      if (u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:")) return;
      problems.push(dir + " external request: " + u);
    });
    await page.goto(url(dir), { waitUntil: "networkidle0" });
    return page;
  }
  const text = (p, sel) => p.$eval(sel, (e) => e.textContent.trim());
  const click = (p, sel) => p.click(sel);
  const set = async (p, sel, v) => { await p.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, v); };

  // ---- logic gates
  let p = await open("logic-gate-simulator");
  assert.strictEqual(await text(p, "#gate-title"), "AND gate");
  assert.match(await text(p, "#gate-out"), /Output = 0/);
  await click(p, "#btn-a"); await click(p, "#btn-b");
  assert.match(await text(p, "#gate-out"), /Output = 1/);
  assert.strictEqual(await p.$eval("#btn-a", (e) => e.getAttribute("aria-pressed")), "true");
  assert.strictEqual(await p.$$eval("#tt-body tr.current", (r) => r.length), 1);
  assert.strictEqual(await p.$$eval("#tt-body tr", (r) => r.length), 4);
  await p.$$eval("#gate-tabs button", (bs) => bs.find((b) => b.textContent === "NAND").click());
  assert.match(await text(p, "#gate-out"), /Output = 0/);
  await p.$$eval("#gate-tabs button", (bs) => bs.find((b) => b.textContent === "NOT").click());
  assert.strictEqual(await p.$eval("#btn-b", (e) => e.hidden), true);
  assert.strictEqual(await p.$$eval("#tt-body tr", (r) => r.length), 2);
  assert.match(await text(p, "#gate-out"), /Output = 0/); // A=1 -> 0
  await p.$$eval("#gate-tabs button", (bs) => bs.find((b) => b.textContent === "XOR").click());
  assert.match(await text(p, "#gate-out"), /Output = 0/);
  await click(p, "#btn-b"); assert.match(await text(p, "#gate-out"), /Output = 1/);
  await click(p, "#ha-a"); await click(p, "#ha-b");
  assert.match(await text(p, "#ha-out"), /Sum = 0, Carry = 1/);
  await p.screenshot({ path: shots + "/logic.png", fullPage: true });
  await p.close();

  // ---- resistor
  p = await open("resistor-decoder");
  assert.match(await text(p, "#d-out"), /1 kΩ ±5%/); // brown black red gold
  await set(p, "#d-count", "5");
  assert.strictEqual(await p.$eval("#d-b3-field", (e) => e.hidden), false);
  await set(p, "#d-b1", "yellow"); await set(p, "#d-b2", "violet"); await set(p, "#d-b3", "black"); await set(p, "#d-bm", "brown"); await set(p, "#d-bt", "brown");
  assert.match(await text(p, "#d-out"), /4\.7 kΩ ±1%/);
  assert.strictEqual(await p.$$eval("#d-svg rect", (r) => r.length), 1 + 5);
  assert.match(await text(p, "#e-out"), /Yellow – Violet – Red – Gold/); // 4.7k default
  await set(p, "#e-val", "4750");
  await set(p, "#e-unit", "ohm");
  assert.match(await text(p, "#e-out"), /5-band/);
  await set(p, "#e-count", "5");
  assert.match(await text(p, "#e-out"), /Yellow – Violet – Green – Brown – Gold/);
  await set(p, "#e-val", "");
  assert.match(await text(p, "#e-out"), /Enter a value/);
  await p.screenshot({ path: shots + "/resistor.png", fullPage: true });
  await p.close();

  // ---- pc checker
  p = await open("pc-compatibility-checker");
  assert.match(await text(p, "#summary"), /0 problems/);
  await set(p, "#cpuSocket", "AM4"); await set(p, "#boardSocket", "AM5");
  assert.match(await text(p, "#results li.fail"), /cannot work/);
  await set(p, "#cpuSocket", "AM5");
  await set(p, "#boardMem", "DDR5"); await set(p, "#ramType", "DDR4");
  assert.strictEqual(await p.$$eval("#results li.fail", (r) => r.length), 1);
  await set(p, "#cpuW", "105"); await set(p, "#gpuW", "250"); await set(p, "#psuW", "550");
  assert.match(await text(p, "#results li:nth-child(6)"), /Power supply size/);
  assert.match(await text(p, "#results li:nth-child(6) .badge"), /Check|Problem|Looks OK/);
  await p.click("button[type=reset]");
  await new Promise((r) => setTimeout(r, 100));
  assert.match(await text(p, "#summary"), /0 problems.*6 not checked|0 problems.*5 not checked/);
  await p.screenshot({ path: shots + "/pc.png", fullPage: true });
  await p.close();

  // ---- print estimator
  p = await open("print-cost-estimator");
  assert.match(await text(p, "#out"), /Estimated cost: \$0\.59/);
  await click(p, 'input[name=weightMode][value=volume]');
  assert.strictEqual(await p.$eval("#volume-fields", (e) => e.hidden), false);
  await click(p, 'input[name=timeMode][value=estimate]');
  assert.strictEqual(await p.$eval("#estimate-fields", (e) => e.hidden), false);
  await set(p, "#qty", "3");
  assert.match(await text(p, "#out"), /Total for 3 parts/);
  await set(p, "#spoolGrams", "0");
  assert.match(await text(p, "#out"), /spool weight/);
  await set(p, "#spoolGrams", "1000"); await set(p, "#currency", "€");
  assert.match(await text(p, "#out"), /€/);
  await p.screenshot({ path: shots + "/print.png", fullPage: true });
  await p.close();

  // ---- progress tracker
  p = await open("progress-tracker");
  assert.match(await text(p, "#overall-text"), /0 of 12/);
  const boxes = await p.$$("input[type=checkbox]"); assert.strictEqual(boxes.length, 12);
  await boxes[0].click(); await boxes[5].click();
  assert.match(await text(p, "#overall-text"), /2 of 12 .*17%/);
  const stored = await p.evaluate(() => localStorage.getItem("openstem:progress:v1"));
  assert.deepStrictEqual(JSON.parse(stored), ["hardware/how-computers-work", "electronics/esp32-projects"]);
  await p.reload();
  assert.match(await text(p, "#overall-text"), /2 of 12/);
  assert.strictEqual(await p.$$eval("input[type=checkbox]:checked", (r) => r.length), 2);
  await p.click("#export");
  const exported = await p.$eval("#io-text", (e) => e.value);
  assert.strictEqual(JSON.parse(exported).done.length, 2);
  p.once("dialog", (d) => d.accept());
  await p.click("#reset");
  assert.match(await text(p, "#overall-text"), /0 of 12/);
  await p.$eval("#io-text", (e, v) => { e.value = v; }, exported);
  await p.click("#import");
  assert.match(await text(p, "#overall-text"), /2 of 12/);
  await p.$eval("#io-text", (e) => { e.value = "garbage"; });
  await p.click("#import");
  assert.match(await text(p, "#io-status"), /not a valid/);
  assert.match(await text(p, "#overall-text"), /2 of 12/);
  await p.screenshot({ path: shots + "/progress.png", fullPage: true });
  await p.close();

  // ---- every page: mobile width, no horizontal overflow, keyboard-focusable controls have labels, index loads
  for (const d of ["", "logic-gate-simulator", "resistor-decoder", "pc-compatibility-checker", "print-cost-estimator", "progress-tracker"]) {
    const m = await open(d, 360);
    const over = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) problems.push((d || "index") + ": horizontal overflow of " + over + "px at 360px width");
    const unlabeled = await m.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter((e) => !e.labels.length && !e.getAttribute("aria-label")).map((e) => e.id || e.name));
    if (unlabeled.length) problems.push((d || "index") + ": unlabeled controls " + unlabeled.join(","));
    const dupIds = await m.evaluate(() => { const s = {}, d = []; document.querySelectorAll("[id]").forEach((e) => { if (s[e.id]) d.push(e.id); s[e.id] = 1; }); return d; });
    if (dupIds.length) problems.push((d || "index") + ": duplicate ids " + dupIds.join(","));
    await m.screenshot({ path: shots + "/mobile-" + (d || "index") + ".png", fullPage: true });
    await m.close();
  }
  await browser.close();
  server.close();
  if (problems.length) { console.log("PROBLEMS:\n" + problems.join("\n")); process.exit(1); }
  console.log("browser tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
