import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:4321';
const viewport = process.argv[3] || 'desktop';
const out = process.argv[4] || `chrome-${viewport}.png`;
const fullPage = process.argv[5] !== 'no';

const sizes = {
  desktop: { width: 1920, height: 1080 },
  laptop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

const { width, height } = sizes[viewport] || sizes.desktop;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: out, fullPage });
await browser.close();

console.log(`Screenshot saved: ${out}`);
