import { test, expect } from '@playwright/test';
import { download, exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await page.goto('/?scene=jardin-des-orbes');
  await page.locator('#project-btn').tap();
  await page.locator('#preset-select').selectOption('scene-vierge');
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
const shot = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });
const close = page => page.locator('#close-sheet').tap();
async function form(page) {
  await page.locator('#shape-btn').tap();
  await page.locator('#shape-form-btn').tap();
}
async function adjust(page, key, value) {
  const input = page.locator('#form-' + key + '-value');
  await input.fill(value);
  await input.press('Enter');
}
async function drag(page, selector, dx, dy, cancel = false) {
  const el = page.locator(selector);
  await expect(el).toBeVisible();
  const b = await el.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  if (cancel) await page.keyboard.press('Escape');
  await page.mouse.up();
}

test('stamp handle rotation and per-axis stretch stay provisional until Poser, then undo and redo together', async ({ page }, info) => {
  const before = await exportProject(page);
  await page.locator('#application-btn').tap();
  await expect(page.locator('#application-btn')).toHaveText('Tampon');
  await page.locator('#shape-btn').tap();
  await shot(page, info, 'formes');
  await page.locator('#prim-pyramid-btn').tap();
  await page.touchscreen.tap(633, 447);
  await expect(page.locator('#scale-handle')).toHaveAccessibleName('Redimensionner la forme');
  await page.locator('#scale-handle').tap();
  await expect(page.locator('#sheet-title')).toHaveText('Régler la forme');
  await adjust(page, 'scale-x', '2,35');
  await adjust(page, 'scale-y', '0,75');
  await adjust(page, 'rot-z', '-25');
  await page.locator('[data-form-axis=scaleX]').tap();
  await shot(page, info, 'regler');
  await close(page);
  await expect(page.locator('#scale-handle')).toHaveAttribute('data-axis-lock', 'X');
  await drag(page, '#scale-handle', 45, -32, true);
  await page.locator('#scale-handle').tap();
  await expect(page.locator('#form-scale-x-value')).toHaveValue('2,35');
  await close(page);
  await drag(page, '#scale-handle', 20, -14);
  await drag(page, '#rotate-handle', 30, 28);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await shot(page, info, 'poignees');
  await page.locator('#action-confirm').tap();
  const after = await exportProject(page);
  const stamp = after.sculptEdits.at(-1);
  expect(stamp.type).toBe('pyramid');
  expect(stamp.scale[0]).toBeGreaterThan(.46 * 2.35);
  expect(stamp.scale[1]).toBeCloseTo(.46 * .75, 7);
  expect(stamp.scale[2]).toBe(.46);
  expect(Math.abs(stamp.quaternion[0]) + Math.abs(stamp.quaternion[1])).toBeGreaterThan(.01);
  expect(after.sculptEdits.length).toBe(before.sculptEdits.length + 1);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(after);
  await page.touchscreen.tap(700, 415);
  await page.locator('#action-cancel').tap();
  expect(await exportProject(page)).toEqual(after);
});

test('T preserves X and mirrored cones reopen as editable shapes and export to both geometric formats', async ({ page }) => {
  const before = await exportProject(page);
  await page.keyboard.press('t');
  await page.keyboard.press('x');
  await expect(page.locator('#op-sub-btn')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('x');
  await page.keyboard.press('m');
  await page.keyboard.press('k');
  await page.locator('#shape-btn').tap();
  await page.locator('#prim-cone-btn').tap();
  await form(page);
  await adjust(page, 'rot-y', '42');
  await adjust(page, 'scale-y', '1,8');
  await close(page);
  await page.mouse.click(710, 398);
  const after = await exportProject(page);
  const cones = after.sculptEdits.slice(before.sculptEdits.length);
  expect(cones).toHaveLength(10);
  for (const p of cones) {
    expect(p.type).toBe('cone');
    expect(p.scale).toEqual([.46, .46 * 1.8, .46]);
  }
  await openFiles(page);
  const splat = await download(page, 'splat');
  const ply = await download(page, 'ply');
  expect(splat.length % 32).toBe(0);
  expect(splat.length).toBeGreaterThan(32000);
  expect(ply.toString('ascii', 0, 320)).toContain('element vertex ' + splat.length / 32);
  await page.locator('#scene-file').setInputFiles({ name: 'cônes.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(after)) });
  await page.locator('#decision-dialog [value=alternate]').click();
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(after);
});

test('a fast twisted band is one shape, can turn manually and keeps both ends on screen', async ({ page }, info) => {
  const before = await exportProject(page);
  await form(page);
  const ribbon = page.locator('[data-form-preset=ribbon]');
  await ribbon.tap();
  await expect(ribbon).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#slider-twist').press('ArrowRight');
  await expect(ribbon).toHaveAttribute('aria-pressed', 'false');
  await ribbon.tap();
  await expect(page.locator('#val-twist')).toHaveText('90°/m');
  await close(page);
  await expect(page.locator('#twist-grip')).toBeVisible();
  const band = async turn => {
    await page.mouse.move(454, 462);
    await page.mouse.down();
    await page.mouse.move(590, 462);
    if (turn) {
      await page.keyboard.press('r');
      await page.keyboard.press('r');
    }
    await page.mouse.move(740, 462);
    await page.mouse.up();
    const result = await exportProject(page);
    return result.sculptEdits.slice(before.sculptEdits.length);
  };
  const auto = await band(false);
  expect(auto.length).toBeGreaterThan(20);
  expect(new Set(auto.map(p => p.strokeId)).size).toBe(1);
  expect(auto[0].type).toBe('box');
  await openFiles(page);
  await download(page, 'splat'); // wait for the final, sampled surface
  await page.locator('#close-files').tap();
  await shot(page, info, 'ruban');
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  const turned = await band(true);
  expect(turned.map(p => p.position)).toEqual(auto.map(p => p.position));
  const similarity = (a, b) => Math.abs(a.quaternion.reduce((sum, n, i) => sum + n * b.quaternion[i], 0));
  expect(similarity(turned[0], auto[0])).toBeCloseTo(1, 6);
  expect(similarity(turned.at(-1), auto.at(-1))).toBeCloseTo(Math.cos(Math.PI / 12), 6);
  await page.locator('#undo-btn').tap();
  await page.mouse.move(550, 438);
  await page.mouse.down();
  await page.mouse.move(715, 438);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('#redo-btn')).toBeEnabled();
  expect(await exportProject(page)).toEqual(before);
});
