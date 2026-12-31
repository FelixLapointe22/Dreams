import { expect, test } from '@playwright/test';
import { exportProject, openFiles, loadSculptedStudio } from './project.mjs';

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
const tap = (page, selector) => page.locator(selector).tap();
const tool = level => '#palette [data-rail=detail] [data-density="' + level + '"]';
const count = async page => Number((await page.locator('#stat-splats').textContent()).replace(/\D/g, ''));

test('local density edits survive JSON, undo and reset with an unchanged volume', async ({ page }, info) => {
  await page.goto('/?scene=scene-vierge');
  await loadSculptedStudio(page);
  // The empty project's 2,048-point floor can still be on screen while
  // the imported sculpture is being projected. Wait for sculpted points.
  await expect(page.locator('#stat-splat-split')).toHaveText(/^[1-9][\d\s]* de sculpture/);
  const initial = await count(page);
  const original = await exportProject(page);
  await tap(page, '#detail-brush');
  await expect(page.locator(tool(1))).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pressure-control')).toBeHidden();
  await expect(page.locator('#color-btn')).toBeHidden();
  await page.mouse.click(306, 217);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.mouse.move(590, 413);
  await page.screenshot({ path: info.outputPath('detail-local.png') });
  await page.mouse.click(590, 413);
  await expect.poll(() => count(page)).toBeGreaterThan(initial);
  const fine = await count(page);
  const result = await exportProject(page);
  expect(result.detailStrokes).toHaveLength(1);
  expect(result.detailStrokes[0].level).toBe(1);
  expect(result.sculptEdits).toEqual(original.sculptEdits);
  await tap(page, '#undo-btn');
  await expect.poll(() => count(page)).toBe(initial);
  await tap(page, '#redo-btn');
  await expect.poll(() => count(page)).toBe(fine);
  await tap(page, tool(-1));
  await page.mouse.click(590, 413);
  await expect.poll(() => count(page)).toBeLessThan(initial);
  await tap(page, tool(0));
  await page.mouse.click(590, 413);
  await expect.poll(() => count(page)).toBe(initial);
  await tap(page, '#action-cancel');
  await expect(page.locator('#op-add-btn')).toBeVisible();
  await page.reload();
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({ name: 'detail.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(result)) });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect.poll(() => count(page)).toBe(fine);
  expect(await exportProject(page)).toEqual(result);
});

test('the Modeler sheet exposes local detail even on a short screen and preserves the active stamp', async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 650 });
  await page.goto('/?scene=scene-vierge');
  await loadSculptedStudio(page);
  await tap(page, '#application-btn');
  await tap(page, '#mode-sculpt-btn');
  await tap(page, '#local-detail-btn');
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await expect(page.locator(tool(1))).toBeVisible();
  await page.mouse.move(476, 326);
  await page.mouse.down();
  await page.mouse.move(534, 331, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('#undo-btn')).toBeEnabled();
  const saved = await exportProject(page);
  expect(saved.detailStrokes).toHaveLength(1);
  expect(saved.detailStrokes[0].samples.length).toBeGreaterThan(2);
  await tap(page, '#mode-sculpt-btn');
  await expect(page.locator('#shape-select')).toBeHidden();
  await expect(page.locator('#slider-radius')).toBeVisible();
  await tap(page, '#close-sheet');
  await tap(page, tool('off'));
  await expect(page.locator('#application-btn')).toContainText('Tampon');
});
