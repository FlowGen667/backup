import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:4323';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

const requests = [];
page.on('request', (req) => requests.push({ url: req.url(), type: req.resourceType() }));

const responses = [];
page.on('response', async (res) => {
  try {
    const headers = await res.allHeaders();
    responses.push({
      url: res.url(),
      status: res.status(),
      type: res.request().resourceType(),
      contentType: headers['content-type'] || '',
    });
  } catch {}
});

const start = Date.now();
await page.goto(url, { waitUntil: 'load' });
const loadTime = Date.now() - start;

// Wait for full LCP
await page.waitForLoadState('networkidle');

// Measure performance metrics
const metrics = await page.evaluate(() => {
  return new Promise((resolve) => {
    let lcp = 0;
    new PerformanceObserver((entryList) => {
      const entries = entryList.getEntries();
      const lastEntry = entries[entries.length - 1];
      lcp = lastEntry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });

    // FCP
    let fcp = 0;
    new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        if (entry.name === 'first-contentful-paint') fcp = entry.startTime;
      }
    }).observe({ type: 'paint', buffered: true });

    // CLS
    let cls = 0;
    new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        if (!entry.hadRecentInput) cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });

    setTimeout(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      resolve({
        lcp: Math.round(lcp),
        fcp: Math.round(fcp),
        cls: cls.toFixed(4),
        domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
        loadEvent: Math.round(nav.loadEventEnd),
        transferSize: nav.transferSize,
        encodedBodySize: nav.encodedBodySize,
        decodedBodySize: nav.decodedBodySize,
      });
    }, 1500);
  });
});

// Check SEO basics
const seo = await page.evaluate(() => {
  return {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    og: !!document.querySelector('meta[property="og:title"]'),
    twitter: !!document.querySelector('meta[name="twitter:card"]'),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    lang: document.documentElement.lang,
    viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content'),
    h1Count: document.querySelectorAll('h1').length,
    h1Text: document.querySelector('h1')?.textContent?.trim().slice(0, 80),
    h2Count: document.querySelectorAll('h2').length,
    images: Array.from(document.images).map(img => ({ src: img.src, alt: img.alt, width: img.width, height: img.height, loading: img.loading })),
    schemaScripts: document.querySelectorAll('script[type="application/ld+json"]').length,
    robotsMeta: document.querySelector('meta[name="robots"]')?.getAttribute('content'),
  };
});

// Check a11y basics
const a11y = await page.evaluate(() => {
  const issues = [];
  // images without alt
  document.querySelectorAll('img:not([alt])').forEach((img) => issues.push(`img without alt: ${img.src}`));
  // form labels
  document.querySelectorAll('input,select,textarea').forEach((el) => {
    const id = el.id;
    const hasLabel = id && document.querySelector(`label[for="${id}"]`);
    const ariaLabel = el.getAttribute('aria-label');
    if (!hasLabel && !ariaLabel) issues.push(`input without label: ${el.name || el.id}`);
  });
  // buttons without text
  document.querySelectorAll('button').forEach((b) => {
    if (!b.textContent.trim() && !b.getAttribute('aria-label')) issues.push('button without text');
  });
  return issues;
});

const totalBytes = responses.reduce((sum, r) => sum + 0, 0);
const jsFiles = responses.filter(r => r.contentType.includes('javascript')).length;
const cssFiles = responses.filter(r => r.contentType.includes('css')).length;
const imgFiles = responses.filter(r => r.contentType.startsWith('image/')).length;
const fonts = responses.filter(r => r.contentType.includes('font') || r.url.match(/\.(woff2?|ttf|otf)/)).length;

console.log('\n===== PERFORMANCE =====');
console.log(`Total load time:      ${loadTime}ms`);
console.log(`First Contentful:     ${metrics.fcp}ms`);
console.log(`Largest Contentful:   ${metrics.lcp}ms`);
console.log(`Cumulative Layout Shift: ${metrics.cls}`);
console.log(`DOM Content Loaded:   ${metrics.domContentLoaded}ms`);
console.log(`Load Event:           ${metrics.loadEvent}ms`);
console.log(`Transfer size:        ${(metrics.transferSize / 1024).toFixed(1)} KB`);
console.log(`Encoded body size:    ${(metrics.encodedBodySize / 1024).toFixed(1)} KB`);

console.log('\n===== NETWORK =====');
console.log(`Total requests:       ${responses.length}`);
console.log(`  JS files:           ${jsFiles}`);
console.log(`  CSS files:          ${cssFiles}`);
console.log(`  Images:             ${imgFiles}`);
console.log(`  Fonts:              ${fonts}`);

console.log('\n===== SEO =====');
console.log(`Title:                ${seo.title}`);
console.log(`Description:          ${seo.description?.slice(0, 80)}...`);
console.log(`Canonical:            ${seo.canonical}`);
console.log(`Lang:                 ${seo.lang}`);
console.log(`Viewport:             ${seo.viewport}`);
console.log(`Robots:               ${seo.robotsMeta}`);
console.log(`H1 count:             ${seo.h1Count} (text: "${seo.h1Text}")`);
console.log(`H2 count:             ${seo.h2Count}`);
console.log(`Images:               ${seo.images.length}`);
console.log(`  With alt:           ${seo.images.filter(i => i.alt !== undefined).length}`);
console.log(`  With size:          ${seo.images.filter(i => i.width && i.height).length}`);
console.log(`OG tags:              ${seo.og ? '✓' : '✗'}`);
console.log(`Twitter tags:         ${seo.twitter ? '✓' : '✗'}`);
console.log(`Schema.org:           ${seo.schemaScripts} script(s)`);

console.log('\n===== A11Y =====');
if (a11y.length === 0) console.log('No issues found ✓');
else a11y.forEach(i => console.log(`  ⚠  ${i}`));

await browser.close();
