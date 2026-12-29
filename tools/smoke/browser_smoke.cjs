#!/usr/bin/env node
// Browser smoke test for dist/drive-america.html (three.js build).
// NOT part of `npm test`: needs a real Chromium. Usage:
//   CHROME_PATH=/path/to/chromium node tools/smoke/browser_smoke.cjs
// Optional: PUPPETEER_MODULE=/path/to/node_modules/puppeteer-core
// Checks: loads with no console/page errors; Enter starts driving; holding
// throttle raises the HUD speed (#speed-val); a screenshot is saved.
"use strict";
const path = require("path");
const fs = require("fs");

const ARTIFACT = path.resolve(__dirname, "..", "..", "dist", "drive-america.html");
const SHOT = process.env.SHOT_PATH || "/tmp/drive-america-smoke.png";
const CHROME = process.env.CHROME_PATH;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  if (!CHROME) { console.error("Set CHROME_PATH to a Chromium binary."); process.exit(2); }
  if (!fs.existsSync(ARTIFACT)) { console.error("Run npm run build first."); process.exit(2); }
  const puppeteer = require(process.env.PUPPETEER_MODULE || "puppeteer-core");
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ["--no-sandbox", "--no-zygote", "--disable-gpu-sandbox", "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-dev-shm-usage"],
    defaultViewport: { width: 1280, height: 800 },
  });
  const failures = [];
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => failures.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") failures.push("console: " + m.text()); });
    await page.goto("file://" + ARTIFACT, { waitUntil: "load" });
    await page.waitForFunction(() => { const b = document.getElementById("btn-enter"); return b && !b.disabled; },
      { timeout: 60000 }).catch(() => failures.push("Enter button never became enabled"));
    if (!failures.length) {
      await page.click("#btn-enter");
      await page.waitForSelector("#btn-drive", { visible: true, timeout: 15000 });
      await page.click("#btn-drive");
      await sleep(1500);
      const speed = () => page.evaluate(() => { const e = document.getElementById("speedNum"); return e ? parseFloat(e.textContent) : NaN; });
      await page.keyboard.down("KeyW");
      await sleep(6000);
      const s = await speed();
      await page.keyboard.up("KeyW");
      await page.screenshot({ path: SHOT });
      if (!(s > 15)) failures.push("speed did not rise after holding throttle (HUD=" + s + ")");
      else console.log("HUD speed after 6 s throttle: " + s);
    }
  } finally {
    await browser.close();
  }
  if (failures.length) { console.error("FAIL\n  " + failures.join("\n  ")); process.exit(1); }
  console.log("PASS browser smoke. Screenshot: " + SHOT);
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
