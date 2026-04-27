// Driver for the coffee-page example.
//
// What a driver does:
// 1. Open the app / page.
// 2. Drive it (clicks, typing, scrolls).
// 3. Print `[t=X.XXs] beat-name` lines to stderr at every visual checkpoint.
//
// The driver is launched by `screencast record`. The screen is being captured
// in parallel by ffmpeg; this script just makes the right things happen and
// reports timestamps.
import { chromium } from "playwright";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const t0 = Date.now();
const beat = (label) => console.error(`[t=${((Date.now() - t0) / 1000).toFixed(2)}s] ${label}`);

const browser = await chromium.launch({ headless: false, args: ["--window-size=600,720"] });
const ctx = await browser.newContext({ viewport: { width: 600, height: 720 } });
const page = await ctx.newPage();
const url = "file://" + resolve(__dirname, "index.html");
await page.goto(url);
await page.bringToFront();
await sleep(800);

beat("intro");
await sleep(2000);

beat("add-to-cart");
await page.locator("#add").click();
await sleep(1500);

beat("add-again");
await page.locator("#add").click();
await sleep(1500);

beat("address");
await page.locator("#addr").click();
await page.keyboard.type("742 Evergreen Terrace", { delay: 60 });
await sleep(800);

beat("pay");
await page.locator("#pay").click();
await sleep(2000);

beat("done");
await sleep(1000);

await browser.close();
