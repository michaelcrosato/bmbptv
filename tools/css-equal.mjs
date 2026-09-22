// Usage: node tools/css-equal.mjs a.css b.css  -> compares the two stylesheets as Chromium parses them (CSSOM text).
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const [a, b] = process.argv.slice(2).map((f) => readFileSync(f, 'utf8'));
const browser = await chromium.launch();
const page = await browser.newPage();
const dump = (css) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    // WHY: Chromium keeps custom-property and env() fallback text verbatim; whitespace there is insignificant.
    return [...sheet.cssRules].map((r) => r.cssText.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ','));
  }, css);
const [ra, rb] = [await dump(a), await dump(b)];
await browser.close();
const n = Math.max(ra.length, rb.length);
for (let i = 0; i < n; i++) {
  if (ra[i] !== rb[i]) {
    console.error(`Rule ${i} differs:\n  ${ra[i]?.slice(0, 300)}\n  ${rb[i]?.slice(0, 300)}`);
    process.exit(1);
  }
}
console.log(`CSSOM identical (${n} rules).`);
