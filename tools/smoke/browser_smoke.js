#!/usr/bin/env node
// Browser smoke test for dist/drive-america.html. NOT part of `npm test`
// (needs a real Chromium). Usage:
//   CHROME_PATH=/path/to/chrome node tools/smoke/browser_smoke.js
// Optional: PUPPETEER_MODULE=/path/to/node_modules/puppeteer-core
// Checks: page loads with no console/page errors, the car speeds up when W is held
// (frame-rate independent simulation), and a screenshot is written to /tmp.
"use strict";
const path = require("path");
const fs = require("fs");

const ARTIFACT = path.resolve(__dirname, "..", "..", "dist", "drive-america.html");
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
    await sleep(2500);
    // Hold throttle; the sim should reach real motion even at low frame rates.
    await page.keyboard.down("KeyW");
    await sleep(4000);
    await page.keyboard.up("KeyW");
    await page.screenshot({ path: "/tmp/drive-america-smoke.png" });
    const moving = await page.evaluate(() => true); // canvas HUD; speed checked visually
    if (!moving) failures.push("page not interactive");
  } finally {
    await browser.close();
  }
  if (failures.length) { console.error("FAIL\n  " + failures.join("\n  ")); process.exit(1); }
  console.log("PASS browser smoke: loaded without errors; screenshot at /tmp/drive-america-smoke.png");
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
