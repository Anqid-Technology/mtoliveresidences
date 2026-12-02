// Interactive smoke test: keyboard, menu, finder, building index, plan tabs, lightbox, forms, map facade, reduced motion, no-JS.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const { server, url } = await serve('dist', 4396);
const browser = await chromium.launch();
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); if (!ok) failures++; };

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(url + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  check('hero photo revealed after decode', await page.evaluate(() => document.querySelector('.hero__reveal')?.classList.contains('is-in')));
  check('hero headline visible', await page.evaluate(() => { const el = document.querySelector('.hero .lines .line > span'); const m = new DOMMatrix(getComputedStyle(el).transform); return Math.abs(m.m42) < 1; }));
  check('finder bar posts to the residences page', await page.evaluate(() => document.querySelector('form.qf')?.getAttribute('action') === '/residences'));
  await page.keyboard.press('Tab');
  check('skip link receives focus first', await page.evaluate(() => document.activeElement?.classList.contains('skip-link')));
  await page.keyboard.press('Tab');
  check('focus ring is the brand orange', await page.evaluate(() => getComputedStyle(document.activeElement).outlineColor.replace(/\s/g, '') === 'rgb(221,99,18)'), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60)));

  await page.locator('#floors').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /^03 Floor 3/ }).click();
  await page.waitForTimeout(300);
  const units = await page.locator('.bindex__units li').count();
  check('building index lists floor 3 units', units === 6, `${units} rows`);
  check('floor 3 windows lit', await page.evaluate(() => document.querySelectorAll('.bindex__floor.is-lit .bindex__unit.is-lit').length) === 6);
  check('garden level drawn below grade', await page.evaluate(() => !!document.querySelector('.bindex__garden')));
  await page.keyboard.press('ArrowDown');
  check('arrow keys move between floor buttons', await page.evaluate(() => document.activeElement?.getAttribute('data-floor')) === '2');

  await page.locator('.res-media').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  check('image reveal completed', await page.evaluate(() => document.querySelector('.res-media .reveal')?.classList.contains('is-in')));
  check('plan cards show plan drawings', (await page.locator('.plan-card img[src^="/plans/"]').count()) === 5);

  // Finder
  await page.goto(url + '/residences', { waitUntil: 'networkidle' });
  await page.selectOption('#f-type', 'two-bedroom');
  await page.waitForTimeout(200);
  const twoBed = await page.locator('.ucard').count();
  check('finder filters by type', twoBed === 10, `${twoBed} cards`);
  check('finder writes URL state', page.url().includes('type=two-bedroom'));
  await page.getByRole('button', { name: /^04 Floor 4/ }).click();
  await page.waitForTimeout(200);
  check('building index filters floor in finder', (await page.locator('.ucard').count()) === 2 && page.url().includes('floor=4'));
  await page.selectOption('#f-beds', '0');
  await page.waitForTimeout(200);
  check('empty state shows waitlist form', await page.locator('form[name="waitlist"]').isVisible());
  await page.goto(url + '/residences?beds=1&floor=5', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  check('finder reads filters from URL', (await page.locator('.ucard').count()) === 2);
  await page.goto(url + '/residences?floor=0', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  check('garden level filter works (floor 0)', (await page.locator('.ucard').count()) === 5);
  await page.goto(url + '/residences?features=accessible', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  check('accessible filter finds the five Type A homes', (await page.locator('.ucard').count()) === 5);

  // Unit type page: plan tabs and preselected unit
  await page.goto(url + '/residences/one-bedroom?unit=305', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  check('four one-bedroom layouts as tabs', (await page.locator('[data-plan-tab]').count()) === 4);
  check('?unit= opens its layout and highlights the row', await page.evaluate(() => { const row = document.querySelector('.plan__unit[data-unit="305"]'); return !!row && row.classList.contains('is-selected') && !row.closest('[data-plan-panel]').hidden; }));
  await page.locator('[data-plan-tab="A1"]').click();
  check('plan tab switches panel', await page.evaluate(() => !document.querySelector('[data-plan-panel="A1"]').hidden && document.querySelector('[data-plan-panel="A4"]').hidden));
  await page.locator('[data-plan-panel="A1"] [data-plan-viewer]').getByRole('button', { name: 'Zoom in' }).click();
  check('floor plan zooms', await page.evaluate(() => /scale\(1\.4\)/.test(document.querySelector('[data-plan-panel="A1"] [data-plan-canvas]').style.transform)));

  // Gallery lightbox
  await page.goto(url + '/gallery', { waitUntil: 'networkidle' });
  await page.locator('[data-lightbox-open="1"]').click();
  await page.waitForTimeout(200);
  check('lightbox opens as modal dialog', await page.evaluate(() => document.querySelector('[data-lightbox]').open));
  const before = await page.locator('[data-lightbox-count]').textContent();
  await page.keyboard.press('ArrowRight');
  const after = await page.locator('[data-lightbox-count]').textContent();
  check('arrow key advances lightbox', before !== after, `${before} -> ${after}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('escape closes lightbox and restores focus', await page.evaluate(() => !document.querySelector('[data-lightbox]').open && document.activeElement?.getAttribute('data-lightbox-open') === '1'));
  await page.getByRole('button', { name: 'Exterior' }).click();
  check('gallery filter chips work', (await page.locator('.gal-item:visible').count()) === 2);

  // Tour form validation
  await page.goto(url + '/tour?type=two-bedroom&unit=205', { waitUntil: 'networkidle' });
  check('tour form prefilled from URL', (await page.inputValue('#t-type')) === 'two-bedroom' && (await page.inputValue('#t-unit')) === '205');
  await page.getByRole('button', { name: /Confirm tour request/ }).click();
  await page.waitForTimeout(200);
  check('empty submit shows field errors', (await page.locator('#t-name-error').textContent()).includes('required') && (await page.evaluate(() => document.activeElement?.id)) === 't-slot1');
  await page.fill('#t-email', 'not-an-email');
  await page.locator('#t-email').blur();
  await page.waitForTimeout(100);
  check('email format error is specific', (await page.locator('#t-email-error').textContent()).includes('name@example.com'));

  // Neighborhood: map facade loads Google on request
  await page.goto(url + '/neighborhood', { waitUntil: 'networkidle' });
  check('map waits for an explicit load', await page.locator('[data-map-load]').isVisible());
  await page.locator('[data-map-load]').click();
  await page.waitForTimeout(300);
  check('map iframe inserted after click', await page.evaluate(() => /google\.com\/maps/.test(document.querySelector('[data-map] iframe')?.getAttribute('src') ?? '')));
  await page.getByRole('button', { name: 'Parks' }).click();
  check('place filter hides other categories', (await page.locator('.nb-place:visible').count()) === 4);

  // Mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '/building', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.waitForTimeout(200);
  check('mobile menu opens and focuses first link', await page.evaluate(() => !document.querySelector('[data-menu]').hidden && document.activeElement?.closest('[data-menu]') !== null));
  await page.keyboard.press('Escape');
  check('escape closes mobile menu', await page.evaluate(() => document.querySelector('[data-menu]').hidden && document.activeElement?.hasAttribute('data-menu-toggle')));
  check('header tour button hidden on mobile', !(await page.locator('.site-header__tour').isVisible()));
  check('sticky tour pill visible on mobile', await page.locator('.tour-pill').isVisible());

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(url + '/', { waitUntil: 'domcontentloaded' });
  const state = await page.evaluate(() => ({
    rise: getComputedStyle(document.querySelector('.res-copy .rise')).opacity,
    clip: getComputedStyle(document.querySelector('.res-media .reveal > *')).clipPath,
    lineAnim: getComputedStyle(document.querySelector('.hero .line > span')).animationName,
  }));
  check('reduced motion: text visible immediately', state.rise === '1');
  check('reduced motion: images not clipped', state.clip === 'none');
  check('reduced motion: hero headline not animated', state.lineAnim === 'none');
  await ctx.close();
}

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(url + '/', { waitUntil: 'load' });
  const vis = await page.evaluate(() => ({ rise: getComputedStyle(document.querySelector('.res-copy .rise')).opacity, img: document.querySelector('.res-img').getBoundingClientRect().height, clip: getComputedStyle(document.querySelector('.res-media .reveal > *')).clipPath }));
  check('no-JS: copy and images visible', vis.rise === '1' && vis.img > 100 && vis.clip === 'none', JSON.stringify(vis));
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} smoke check(s) failed` : '\nAll smoke checks passed');
process.exit(failures ? 1 : 0);
