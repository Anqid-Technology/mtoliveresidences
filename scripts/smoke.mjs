// Interactive smoke test: keyboard, menu, finder, building index, lightbox, forms, reduced motion.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const { server, url } = await serve('dist', 4396);
const browser = await chromium.launch();
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); if (!ok) failures++; };

// Desktop, motion allowed
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(url + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  check('hero frame drawn after image decode', await page.evaluate(() => document.querySelector('.hero__frame')?.classList.contains('is-drawn')));
  check('hero headline visible', await page.evaluate(() => { const el = document.querySelector('.hero .lines .line > span'); const m = new DOMMatrix(getComputedStyle(el).transform); return Math.abs(m.m42) < 1; }));
  await page.keyboard.press('Tab');
  check('skip link receives focus first', await page.evaluate(() => document.activeElement?.classList.contains('skip-link')));
  await page.keyboard.press('Tab');
  check('focus ring is the orange outline', await page.evaluate(() => getComputedStyle(document.activeElement).outlineColor.replace(/\s/g, '') === 'rgb(242,106,27)'), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60)));

  // Scroll to building index and use it
  await page.locator('#floors').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /Floor 3/ }).click();
  await page.waitForTimeout(300);
  const units = await page.locator('.bindex__units li').count();
  check('building index lists floor 3 units', units === 7, `${units} rows`);
  check('floor 3 windows lit', await page.evaluate(() => document.querySelectorAll('.bindex__floor.is-lit .bindex__unit.is-lit').length) === 7);
  await page.keyboard.press('ArrowDown');
  check('arrow keys move between floor buttons', await page.evaluate(() => document.activeElement?.getAttribute('data-floor')) === '2');

  // Statement image revealed by window panes
  await page.locator('.statement-media').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  check('window-pane reveal completed', await page.evaluate(() => document.querySelector('.statement-media .panes')?.classList.contains('is-revealed')));
  check('statement image has height', await page.evaluate(() => document.querySelector('.statement-img').getBoundingClientRect().height > 200));

  // Finder
  await page.goto(url + '/residences', { waitUntil: 'networkidle' });
  await page.selectOption('#f-type', 'two-bedroom');
  await page.waitForTimeout(200);
  const twoBed = await page.locator('.ucard').count();
  check('finder filters by type', twoBed === 10, `${twoBed} cards`);
  check('finder writes URL state', page.url().includes('type=two-bedroom'));
  await page.getByRole('button', { name: /Floor 4/ }).click();
  await page.waitForTimeout(200);
  check('building index filters floor in finder', (await page.locator('.ucard').count()) === 2 && page.url().includes('floor=4'));
  await page.selectOption('#f-beds', '0');
  await page.waitForTimeout(200);
  check('empty state shows waitlist form', await page.locator('form[name="waitlist"]').isVisible());
  await page.goto(url + '/residences?beds=1&floor=5', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  check('finder reads filters from URL', (await page.locator('.ucard').count()) === 2);

  // Unit page: preselected unit row and plan zoom
  await page.goto(url + '/residences/one-bedroom?unit=302', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  check('unit row preselected from ?unit=', await page.evaluate(() => document.querySelector('tr[data-unit="302"]')?.classList.contains('is-selected')));
  await page.getByRole('button', { name: 'Zoom in' }).click();
  check('floor plan zooms', await page.evaluate(() => /scale\(1\.4\)/.test(document.querySelector('[data-plan-canvas]').style.transform)));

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

  // Neighborhood: map facade (auto-loads on desktop; phones get an explicit button)
  await page.goto(url + '/neighborhood', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Parks' }).click();
  check('place filter hides other categories', (await page.locator('.nb-place:visible').count()) === 4);

  // Mobile menu
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '/building', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.waitForTimeout(200);
  check('mobile menu opens and focuses first link', await page.evaluate(() => !document.querySelector('[data-menu]').hidden && document.activeElement?.closest('[data-menu]') !== null));
  await page.keyboard.press('Escape');
  check('escape closes mobile menu', await page.evaluate(() => document.querySelector('[data-menu]').hidden && document.activeElement?.hasAttribute('data-menu-toggle')));
  check('header tour button hidden on mobile', !(await page.locator('.site-header__tour').isVisible()));
  check('sticky tour pill visible on mobile', await page.locator('.tour-pill').isVisible());
  await page.goto(url + '/neighborhood', { waitUntil: 'networkidle' });
  check('mobile map has an explicit load button', await page.locator('[data-map-load]').isVisible());

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

// Reduced motion: everything visible immediately, nothing animates
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(url + '/', { waitUntil: 'domcontentloaded' });
  const state = await page.evaluate(() => {
    const rise = document.querySelector('.statement-copy .rise');
    const pane = document.querySelector('.pane');
    const bar = document.querySelector('.hero__frame .frame__bar--top');
    return { riseOpacity: getComputedStyle(rise).opacity, paneScale: getComputedStyle(pane).transform, barScale: getComputedStyle(bar).transform, lineAnim: getComputedStyle(document.querySelector('.hero .line > span')).animationName };
  });
  check('reduced motion: text visible immediately', state.riseOpacity === '1');
  check('reduced motion: panes open, frame drawn', /matrix\(1, 0, 0, 0,/.test(state.paneScale) && (state.barScale === 'none' || /matrix\(1, 0, 0, 1,/.test(state.barScale)), `${state.paneScale} / ${state.barScale}`);
  check('reduced motion: hero headline not animated', state.lineAnim === 'none');
  await ctx.close();
}

// No-JS: content visible without scripts
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(url + '/', { waitUntil: 'load' });
  const vis = await page.evaluate(() => ({ rise: getComputedStyle(document.querySelector('.statement-copy .rise')).opacity, img: document.querySelector('.statement-img').getBoundingClientRect().height, pane: getComputedStyle(document.querySelector('.pane')).transform }));
  check('no-JS: copy and images visible', vis.rise === '1' && vis.img > 100 && /matrix\(1, 0, 0, 0,/.test(vis.pane), JSON.stringify(vis));
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} smoke check(s) failed` : '\nAll smoke checks passed');
process.exit(failures ? 1 : 0);
