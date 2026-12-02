// axe-core accessibility audit of every page in dist, plus screenshots for review.
// Usage: node scripts/axe.mjs [--shots]
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const ROUTES = ['/', '/residences', '/residences/one-bedroom', '/residences/two-bedroom', '/residences/efficiency', '/residences/penthouse-one-bedroom', '/residences/penthouse-two-bedroom', '/penthouses', '/building', '/neighborhood', '/gallery', '/tour', '/contact', '/thank-you?type=tour&slot_1=2027-01-15T10:00', '/fair-housing', '/accessibility', '/privacy', '/404'];
const shots = process.argv.includes('--shots');

const { server, url } = await serve('dist', 4399);
const browser = await chromium.launch();
let total = 0;
await mkdir('reports/shots', { recursive: true });

for (const viewport of [{ name: 'mobile', width: 390, height: 844, mobile: true }, { name: 'desktop', width: 1440, height: 900, mobile: false }]) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.mobile, hasTouch: viewport.mobile, reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const route of ROUTES) {
    await page.goto(url + route, { waitUntil: 'networkidle' });
    // Scroll through so lazy images and content-visibility sections render before analysis and screenshots.
    await page.evaluate(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y <= h; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    const v = results.violations;
    total += v.length;
    console.log(`${v.length === 0 ? 'OK ' : 'FAIL'} ${viewport.name.padEnd(7)} ${route}${v.length ? ` (${v.length})` : ''}`);
    for (const violation of v) {
      console.log(`    [${violation.impact}] ${violation.id}: ${violation.help}`);
      for (const node of violation.nodes.slice(0, 3)) console.log(`      ${node.target.join(' ')}`);
    }
    if (shots) {
      await page.addStyleTag({ content: '.cv-auto{content-visibility:visible!important}' });
      await page.waitForTimeout(300);
      const name = (route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^a-z0-9-]+/gi, '_')).slice(0, 40);
      await page.screenshot({ path: `reports/shots/${viewport.name}-${name}.png`, fullPage: true });
    }
  }
  await context.close();
}
await browser.close();
server.close();
console.log(total === 0 ? '\naxe: 0 violations' : `\naxe: ${total} violations`);
process.exit(total === 0 ? 0 : 1);
