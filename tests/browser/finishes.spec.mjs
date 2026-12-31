import { test, expect } from '@playwright/test';
import { exportProject, openSettings } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
const tap = (page, selector) => page.locator(selector).tap();
const set = (page, field, value) => page.locator('#slider-' + field).fill(String(value));
const close = page => tap(page, '#close-sheet');

test.beforeEach(async ({ page }) => {
  page.on('console', msg => {
    if (/Shader Error|VALIDATE_STATUS|INVALID_OPERATION|WebGL: INVALID/.test(msg.text())) throw new Error(msg.text());
  });
  await page.goto('/?scene=scene-vierge');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(e => e.message)).toEqual([]);
});

// Measure actual sRGB pixels. Ignore antialiasing along the silhouette.
const pixels = page => page.locator('#finish-live').evaluate(canvas => {
  const { width: w, height: h } = canvas;
  const bytes = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let total = 0, peak = 0, min = 255, red = 0, blue = 0, n = 0, moment = 0;
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
    const p = (y * w + x) * 4;
    if (bytes[p + 3] !== 255 || Math.hypot(x - w / 2, y - h / 2) > w * .45) continue;
    const luma = bytes[p] * .21 + bytes[p + 1] * .72 + bytes[p + 2] * .07;
    peak = Math.max(peak, luma);
    min = Math.min(min, luma);
    total += luma;
    red += bytes[p];
    blue += bytes[p + 2];
    moment += luma * x;
    n++;
  }
  return { luminosity: total / n, contrast: peak - min, pigment: (red - blue) / n, center: moment / total };
});

test('the finish preview responds to pigment, lighting, roughness and orbit without editing the scene', async ({ page }, info) => {
  const original = await exportProject(page);
  await tap(page, '#color-btn');
  await tap(page, '#section-coat-material summary');
  const sphere = page.locator('#finish-live');
  await expect(sphere).toBeInViewport();
  await set(page, 'roughness', 1);
  await expect.poll(async () => (await pixels(page)).pigment).toBeGreaterThan(35);
  const clay = await pixels(page);
  await set(page, 'wax-metal', -1);
  await expect.poll(async () => (await pixels(page)).luminosity).toBeGreaterThan(clay.luminosity + 6);
  await set(page, 'wax-metal', 1);
  await set(page, 'roughness', 0);
  await expect(page.locator('#val-roughness')).toHaveText('0 %');
  await expect.poll(async () => (await pixels(page)).contrast).toBeGreaterThan(clay.contrast + 42);
  await tap(page, '#swatch-btn-5');
  await expect.poll(async () => (await pixels(page)).pigment).toBeLessThan(-20);
  await sphere.scrollIntoViewIfNeeded();
  const polished = await pixels(page);
  const box = await sphere.boundingBox();
  await page.mouse.move(box.x + box.width * .3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .76, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await pixels(page)).center - polished.center)).toBeGreaterThan(.8);
  await sphere.press('Home');
  await expect.poll(async () => (await pixels(page)).center).toBeCloseTo(polished.center, 1);
  await set(page, 'glow', .8);
  await expect.poll(async () => (await pixels(page)).luminosity).toBeGreaterThan(polished.luminosity + 12);
  await set(page, 'glow', 0);
  await close(page);
  await openSettings(page);
  await tap(page, '#toggle-atmo-btn');
  await tap(page, '#guide-lighting-btn');
  await close(page);
  await tap(page, '#mode-sculpt-btn');
  await sphere.scrollIntoViewIfNeeded();
  await expect.poll(async () => Math.abs((await pixels(page)).center - polished.center)).toBeGreaterThan(.8);
  const studio = await pixels(page);
  await set(page, 'roughness', 1);
  await expect.poll(async () => (await pixels(page)).contrast).toBeLessThan(studio.contrast - 42);
  await set(page, 'roughness', .04);
  await expect.poll(async () => (await pixels(page)).contrast).toBeGreaterThan(studio.contrast - 15);
  await page.locator('#section-coat-material').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('matiere.png') });
  await close(page);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
});

test('a finish can be painted, changed alone on a sculpture and undone', async ({ page }) => {
  await tap(page, '#mode-sculpt-btn');
  await tap(page, '#section-coat-material summary');
  await set(page, 'wax-metal', -1);
  await set(page, 'roughness', .8);
  await set(page, 'glow', .2);
  await close(page);
  await page.mouse.click(595, 415);
  const wax = await exportProject(page);
  expect(wax.sculptEdits.at(-1)).toMatchObject({ waxMetal: -1, roughness: .8, glow: .2 });
  await tap(page, '#mode-coat-btn');
  await tap(page, '#coat-ch-tint');
  await tap(page, '#mode-coat-btn');
  await expect(page.locator('#finish-live')).toBeVisible();
  await set(page, 'wax-metal', 1);
  await set(page, 'roughness', 0);
  await set(page, 'glow', 0);
  await close(page);
  await page.mouse.click(595, 415);
  const chrome = await exportProject(page);
  const finish = { waxMetal: 1, roughness: 0, glow: 0 };
  expect(chrome.sculptEdits.at(-1)).toEqual({ ...wax.sculptEdits.at(-1), ...finish });
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(wax);
  await tap(page, '#coat-ch-finish');
  await tap(page, '#mode-coat-btn');
  await expect(page.locator('#finish-live')).toBeHidden();
  await close(page);
  await tap(page, '#mode-paint-btn');
  await tap(page, '#color-btn');
  await expect(page.locator('#finish-live')).toBeVisible();
  await close(page);
  await page.mouse.click(595, 415);
  expect((await exportProject(page)).paintStrokes.at(-1)).toMatchObject(finish);
});
