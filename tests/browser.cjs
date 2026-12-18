// Optional integration check. Requires Playwright and Chrome. No hosted service.
const { chromium } = require("playwright");
const { createServer } = require("node:http");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

const root = process.argv[2] ? resolve(process.argv[2]) : join(__dirname, "../site");
const types = new Map(Object.entries({
  "index.html": "text/html", "mark.svg": "image/svg+xml", "style.css": "text/css",
  "data.js": "text/javascript", "verify.js": "text/javascript", "app.js": "text/javascript"
}));
const server = createServer((req, res) => {
  const name = req.url === "/demo/" ? "index.html" : req.url.slice("/demo/".length);
  if (!req.url.startsWith("/demo/") || !types.has(name)) return res.writeHead(404).end();
  res.writeHead(200, {"Content-Type": types.get(name) + "; charset=utf-8"});
  res.end(readFileSync(join(root, name)));
});

async function exercise(browser, url, width) {
  const context = await browser.newContext({viewport: {width, height: 850}});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", r => { if (!r.ok()) errors.push(r.url()); });
  await context.route(/^https?:/, route => {
    if (route.request().url().startsWith("http://127.0.0.1:")) return route.continue();
    errors.push("Unexpected external request");
    return route.abort();
  });
  const text = id => page.locator("#"+id).innerText();
  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth), "horizontal overflow at " + width);
  const submit = () => page.click(".primary");
  await page.goto(url);
  assert.equal(await text("reference"), "31.9708%");
  assert.equal(await text("equation"), "133,050 ÷ 416,161 × 100 ≈ 31.9708%");
  await page.selectOption("#metric", "grossMargin");
  await submit();
  assert.match(await text("equation"), /^\(416,161 − 220,960\) ÷ 416,161 × 100 ≈ 46\.9/);
  assert.equal(await text("status"), "Doesn’t match");
  await page.click('[data-id="0"]');
  assert.equal(await text("status"), "Matches after rounding");
  assert.match(await text("rows"), /133,050/);
  assert.match(await page.getAttribute("#table", "href"), /320193\/000032019325000079\/R3\.htm$/);
  await fits();
  await page.click("#info");
  assert.ok(await page.isVisible("dialog"));
  assert.equal(await page.locator("#links a").count(), 9);
  await page.keyboard.press("Escape");
  assert.ok(!await page.isVisible("dialog"));
  await page.click('[data-id="1"]');
  assert.match(await text("reason"), /matches in billions/);
  assert.equal(await text("reference"), "281,724 M");
  await page.selectOption("#unit", "B");
  assert.ok(!await page.isVisible("#detail"));
  assert.ok(!await page.isVisible("#copy"));
  await submit();
  assert.equal(await text("status"), "Exact match");
  assert.equal(await text("equation"), "281,724 ÷ 1,000 = 281.724 B");
  assert.match(await page.getAttribute("#source", "href"), /msft-20250630/);
  await page.click('[data-id="2"]');
  assert.match(await text("reason"), /FY2024 instead of FY2025/);
  await page.selectOption("#year", "2024");
  await submit();
  assert.equal(await text("status"), "Exact match");
  assert.match(await text("location"), /2024-09-28/);
  await page.click('[data-id="3"]');
  assert.equal(await text("reference"), "15.090081%");
  assert.equal(await text("equation"), "(402,836 − 350,018) ÷ 350,018 × 100 ≈ 15.090081%");
  assert.match(await text("location"), /2025-12-31 and 2024-12-31/);
  assert.match(await page.getAttribute("#table", "href"), /goog|R5.htm/);
  await fits();
  // Stub clipboard so a test never replaces the user's own clipboard contents.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true, value: {writeText: async s => { window.testCopy = s; }}
  }));
  await page.click("#copy");
  const copy = await page.evaluate(() => window.testCopy);
  assert.match(copy, /Alphabet FY2025/);
  assert.match(copy, /350,018/);
  assert.ok(copy.includes(await text("equation")));
  assert.match(copy, /goog-20251231.htm/);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copy");
  assert.equal(await page.inputValue("#receipt"), copy);
  await page.selectOption("#year", "2023");
  await submit();
  assert.equal(await text("status"), "Insufficient data");
  assert.ok(!await page.isVisible("#receipt"));
  assert.ok(!await page.isVisible("#source"));
  await page.selectOption("#metric", "pretax");
  assert.ok(await page.isEnabled("#unit"));
  await page.fill("#value", "1,2,3");
  await submit();
  assert.equal(await page.getAttribute("#value", "aria-invalid"), "true");
  await page.fill("#value", "85,717");
  await page.press("#value", "Enter");
  assert.equal(await text("status"), "Exact match");
  await fits();
  await page.selectOption("#metric", "other");
  await page.selectOption("#ticker", "AAPL");
  await page.fill("#value", "-565");
  await submit();
  assert.equal(await text("reference"), "-565 M");
  assert.equal(await text("equation"), "Other income/(expense), net = -565 M");
  await page.selectOption("#metric", "netMargin");
  assert.ok(await page.isDisabled("#unit"));
  await page.fill("#value", "2".repeat(32));
  await submit();
  await fits();
  await page.click('[data-id="0"]');
  assert.equal(await text("claimed"), "31.97%");
  assert.deepEqual(errors, []);
  await context.close();
  console.log("PASS " + new URL(url).protocol + " " + width + "px");
}

async function main() {
  const browser = await chromium.launch({channel: "chrome", headless: true});
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    console.log("Chrome " + browser.version());
    await exercise(browser, pathToFileURL(join(root,"index.html")).href, 1280);
    if (process.argv[3]) await exercise(browser, pathToFileURL(resolve(process.argv[3])).href, 390);
    for (const width of [1280, 800, 390, 320])
      await exercise(browser, "http://127.0.0.1:" + server.address().port + "/demo/", width);
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
