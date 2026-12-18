// Run against the published static site with a fresh browser context per device.
const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const url = process.argv[2];
if (!url || !url.startsWith("https://")) throw Error("Supply the HTTPS demo URL");
(async () => {
  const browser = await chromium.launch({channel:"chrome", headless:true});
  try {
    for (const name of ["Desktop Chrome","Pixel 7"]) {
      const context = await browser.newContext({...devices[name], locale:"en-US"});
      assert.equal((await context.cookies()).length, 0);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const response = await page.goto(url, {waitUntil:"load", timeout:30000});
      assert.equal(response.status(), 200);
      assert.equal(new URL(page.url()).origin, new URL(url).origin);
      const text = id => page.locator("#" + id).innerText({timeout:6000});
      assert.equal(await text("status"), "Matches after rounding");
      assert.equal(await text("reference"), "31.9708%");
      assert.equal(await text("equation"), "133,050 ÷ 416,161 × 100 ≈ 31.9708%");
      assert.match(await text("methodLabel"), /calculation/i);
      const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await fits();
      const click = async selector => name === "Pixel 7" ? page.tap(selector) : page.click(selector);
      await page.fill("#value","32.00");
      await click(".primary");
      assert.equal(await text("status"),"Doesn’t match");
      await click('[data-id="1"]');
      assert.match(await text("reason"),/billions/);
      await page.selectOption("#unit","B");
      await click(".primary");
      assert.equal(await text("status"),"Exact match");
      await click('[data-id="2"]');
      assert.match(await text("reason"),/FY2024 instead of FY2025/);
      await click('[data-id="3"]');
      assert.equal(await text("reference"),"15.090081%");
      await fits();
      await page.selectOption("#year","2023");
      await click(".primary");
      assert.equal(await text("status"),"Insufficient data");
      await click("#info");
      assert.match(await text("method"),/No AI model/);
      await click("#dismiss");
      await fits();
      assert.deepEqual(errors, []);
      console.log("PASS", name, page.viewportSize(), "signed-out HTTP 200, examples, unit correction, precision, unavailable year, method and layout");
      await context.close();
    }
    const request = await browser.newContext();
    for (const name of ["app.js","verify.js","data.js","style.css","mark.svg","index.html"]) {
      const response = await request.request.get(new URL(name === "index.html" ? "/" : name, url).href);
      assert.equal(response.status(),200);
      const local = readFileSync(join(__dirname,"../site",name),"utf8").replaceAll("\r\n","\n");
      const remote = (await response.text()).replaceAll("\r\n","\n");
      if (name==="index.html" && remote!==local) {
        // The public host may insert a Cloudflare browser challenge before </body>.
        const markup = remote.replace(/<script>[^<]*__CF\$cv\$params[^<]*\/cdn-cgi\/challenge-platform\/[^<]*<\/script>(?=<\/body>)/, "");
        assert.ok(markup===local,"Unexpected HTML difference outside the hosting script");
        console.log("HTML matches after separating the hosting provider's challenge script");
      } else assert.ok(remote===local,name+" differs from release");
    }
    console.log("PASS public asset checks");
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1;});
