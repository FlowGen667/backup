import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:4321';
const out = process.argv[3] || 'region.png';
const scrollY = Number(process.argv[4] || 0);
const height = Number(process.argv[5] || 900);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.evaluate((y) => window.scrollTo(0, y), scrollY);
await page.waitForTimeout(300);
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1920, height } });
await browser.close();
console.log(`Saved: ${out}`);
