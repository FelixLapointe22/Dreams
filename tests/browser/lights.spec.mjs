import { test, expect } from '@playwright/test';
import { exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
const tap = (page, selector) => page.locator(selector).tap();
const set = (page, id, value) => page.locator('#slider-' + id).fill(String(value));
const close = page => tap(page, '#close-sheet');
const sky = async page => {
  await tap(page, '#settings-btn');
  if (!await page.locator('#scene-lights').isVisible()) await tap(page, '#toggle-atmo-btn');
};

test.beforeEach(async ({ page }) => {
  page.on('console', msg => {
    if (/Shader Error|VALIDATE_STATUS|INVALID_OPERATION|INVALID_FRAMEBUFFER|WebGL: INVALID/.test(msg.text())) throw new Error(msg.text());
  });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElementsInstanced, mask = gl.colorMask;
    let depthOnly = false;
    window.cast = [];
    gl.colorMask = function (...flags) {
      depthOnly = !flags.some(Boolean);
      return mask.apply(this, flags);
    };
    gl.drawElementsInstanced = function (...args) {
      if (depthOnly) window.cast.push([performance.now(), args[4]]);
      return draw.apply(this, args);
    };
  });
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('a spot can be aimed, recoloured, rewired as a lamp, undone and reopened with the scene', async ({ page }, info) => {
  await page.goto('/?scene=scene-vierge');
  await sky(page);
  await set(page, 'ambient', .15);
  await set(page, 'sun-intensity', 0);
  await tap(page, '#scene-lights');
  await tap(page, '#add-spot');
  await expect(page.locator('#action-title')).toContainText('éclairer');
  await page.touchscreen.tap(610, 427);
  await expect(page.locator('#panel-lights')).toBeVisible();
  await expect(page.locator('#light-shadows')).toHaveAttribute('aria-pressed', 'true');
  await set(page, 'lamp-intensity', 4);
  await set(page, 'lamp-angle', 76);
  await page.locator('#light-pattern').selectOption('window');
  await page.screenshot({ path: info.outputPath('spot.png'), animations: 'disabled' });
  await tap(page, '#aim-spot');
  await page.touchscreen.tap(697, 415);
  await expect(page.locator('#panel-lights')).toBeVisible();
  await tap(page, '#light-colors [aria-label=Menthe]');
  await tap(page, '#light-shadows');
  await tap(page, '#add-point');
  await page.touchscreen.tap(480, 402);
  await expect(page.locator('#spot-options')).toBeHidden();
  await tap(page, '#light-pose summary');
  await page.locator('#light-pose input[type=number]').nth(1).fill('1.8');
  await page.locator('#light-pose input[type=number]').nth(1).blur();
  await close(page);
  await expect(page.locator('#action-confirm')).toHaveText('Régler');
  await tap(page, '#action-confirm');
  await tap(page, '#light-on');
  await close(page);
  await tap(page, '#undo-btn');
  const saved = await exportProject(page);
  expect(saved.atmosphere).toMatchObject({ ambient: .15, sunIntensity: 0 });
  const [spot, lamp] = saved.logic.gadgets;
  expect(spot).toMatchObject({ kind: 'light', type: 'spot', color: '#60ffcc', intensity: 4, angle: 76, pattern: 'window', shadows: false });
  expect(spot.pitch).toBeGreaterThan(-90);
  expect(lamp).toMatchObject({ type: 'point', enabled: true, shadows: true });
  expect(lamp.position[1]).toBe(1.8);
  await page.reload();
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'lampes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(saved);
  await sky(page);
  await tap(page, '#scene-lights');
  await page.locator('#light-select').selectOption(spot.id);
  await expect(page.locator('#light-pattern')).toHaveValue('window');
  await tap(page, '#remove-light');
  await expect(page.locator('#light-select option')).toHaveCount(1);
});

test('a sun reuses its depth map on camera motion and postpones projection until after the last stroke', async ({ page }) => {
  await page.goto('/?scene=scene-vierge');
  await sky(page);
  await tap(page, '#sun-shadows');
  await close(page);
  const passes = () => page.evaluate(() => window.cast);
  await expect.poll(passes).toHaveLength(1);
  await page.mouse.move(630, 407);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(674, 404, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await page.locator('#viewport-container canvas').dispatchEvent('wheel', { deltaY: -100 });
  expect(await passes()).toHaveLength(1);
  for (let i = 0; i < 2; i++) {
    await page.mouse.move(561, 415 + 20 * i);
    await page.mouse.down();
    await page.mouse.move(668, 416 + 20 * i, { steps: 12 });
    await page.waitForTimeout(240);
    expect(await passes()).toHaveLength(1);
    await page.mouse.up();
  }
  const released = await page.evaluate(() => performance.now());
  await expect.poll(passes).toHaveLength(2);
  const [first, last] = await passes();
  expect(last[0] - released).toBeGreaterThanOrEqual(160);
  expect(last[1]).toBeGreaterThan(first[1]);
});

test('a single placed object opts out of the shadow pass and still belongs to the scene', async ({ page }) => {
  await page.goto('/?scene=jardin-des-orbes');
  await sky(page);
  await tap(page, '#sun-shadows');
  await close(page);
  await tap(page, '#mode-assembly-btn');
  await tap(page, '#asm-settings');
  await page.locator('#clone-select').selectOption('light');
  const casters = () => page.evaluate(() => window.cast.at(-1)?.[1] ?? 0);
  await expect.poll(casters).toBeGreaterThan(100);
  const full = await casters();
  await tap(page, '#clone-cast-shadow');
  await expect.poll(casters).toBeLessThan(full);
  await close(page);
  const saved = await exportProject(page);
  expect(saved.clones.filter(c => c.castShadow === false).map(c => c.id)).toEqual(['light']);
  await tap(page, '#undo-btn');
  await expect.poll(casters).toBe(full);
  await tap(page, '#mode-logic-btn');
  await tap(page, '#gadget-btn');
  await tap(page, '[data-gadget=light]');
  await page.mouse.click(632, 444);
  await expect(page.locator('#panel-lights')).toBeVisible();
});
