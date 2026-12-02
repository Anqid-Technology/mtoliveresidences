// Lighthouse (mobile) against the built site, with the handoff's pass/fail thresholds.
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from './serve.mjs';

const ROUTES = process.argv.slice(2).filter((a) => a.startsWith('/')).length ? process.argv.slice(2).filter((a) => a.startsWith('/')) : ['/', '/residences', '/residences/one-bedroom', '/penthouses', '/building', '/neighborhood', '/gallery', '/tour', '/contact'];
const HARD = { performance: 90, accessibility: 95, 'best-practices': 95, seo: 95 };
const TARGET = { performance: 95, accessibility: 100, 'best-practices': 100, seo: 100 };

const { server, url } = await serve('dist', 4398);
const chromePath = chromium.executablePath();
const port = 9333;
const chrome = spawn(chromePath, [`--remote-debugging-port=${port}`, '--headless=new', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + (process.env.TEMP || '/tmp') + '/lh-profile-' + Date.now(), 'about:blank'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
await mkdir('reports', { recursive: true });

let failed = false;
const rows = [];
for (const route of ROUTES) {
  const result = await lighthouse(url + route, { port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] });
  const lhr = result.lhr;
  const scores = Object.fromEntries(Object.entries(lhr.categories).map(([k, c]) => [k, Math.round((c.score ?? 0) * 100)]));
  const a = lhr.audits;
  const metrics = { lcp: a['largest-contentful-paint'].numericValue, cls: a['cumulative-layout-shift'].numericValue, tbt: a['total-blocking-time'].numericValue, bytes: a['total-byte-weight'].numericValue };
  const below = Object.entries(HARD).filter(([k, min]) => scores[k] < min).map(([k]) => k);
  if (below.length || metrics.lcp > 2500 || metrics.cls > 0.1) failed = true;
  rows.push({ route, ...scores, ...metrics });
  console.log(`${below.length ? 'FAIL' : 'OK  '} ${route.padEnd(28)} perf ${scores.performance}  a11y ${scores.accessibility}  bp ${scores['best-practices']}  seo ${scores.seo}  LCP ${(metrics.lcp / 1000).toFixed(2)}s  CLS ${metrics.cls.toFixed(3)}  TBT ${Math.round(metrics.tbt)}ms  ${Math.round(metrics.bytes / 1024)}KB`);
  if (below.length) {
    for (const cat of below) {
      const failing = lhr.categories[cat].auditRefs.map((r) => lhr.audits[r.id]).filter((au) => au.score !== null && au.score < 0.9 && au.scoreDisplayMode !== 'informative');
      for (const au of failing.slice(0, 8)) console.log(`    ${cat}: ${au.id} (${Math.round((au.score ?? 0) * 100)}) ${au.title}`);
    }
  }
  await writeFile(`reports/lh-${route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^a-z0-9-]+/gi, '_')}.json`, JSON.stringify(lhr, null, 1));
}
chrome.kill();
server.close();
console.log(`\nTargets: perf ${TARGET.performance}+, others ${TARGET.accessibility}. Hard limits: perf ${HARD.performance}, others ${HARD.seo}.`);
process.exit(failed ? 1 : 0);
