import { selectObject } from './project.mjs';
import { test, expect } from '@playwright/test';
import { openFixture, exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await page.locator('#mode-assembly-btn').tap();
  await expect(page.locator('#asm-tool-multi')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#object-handles')).toBeHidden();
});
test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

async function selectLight(page) {
  await selectObject(page, 'light', 'tree');
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#rotate-handle')).toBeVisible();
}

async function center(page, kind) {
  const handle = page.locator('#' + kind + '-handle');
  await expect(handle).toBeVisible();
  const box = await handle.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  return [box.x + box.width / 2, box.y + box.height / 2];
}

const capture = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });
const light = scene => scene.clones.find(clone => clone.id === 'light');

test('handles adjust just the selected copy with a single undo per drag, and cancel restores redo', async ({ page }, info) => {
  await page.locator('#catalog-btn').tap();
  await page.locator('#new-object-btn').tap();
  await page.mouse.move(567, 413);
  await page.mouse.down();
  await page.mouse.move(638, 415, { steps: 5 });
  await page.mouse.up();
  await page.locator('#finish-object-btn').tap();
  await page.locator('#duplicate-object-btn').tap();
  const pair = await exportProject(page);
  const [rx, ry] = await center(page, 'rotate');
  await capture(page, info, 'poignees');
  await page.mouse.move(rx, ry);
  await page.mouse.down();
  await page.mouse.move(rx - 65, ry - 25, { steps: 9 });
  await expect(page.locator('#handle-value')).toHaveText(/°/);
  await capture(page, info, 'rotation');
  await page.mouse.up();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  const rotated = await exportProject(page);
  const { rotationX, rotationY, rotationZ } = rotated.clones.at(-1);
  for (const value of [rotationX, rotationY, rotationZ]) expect(Math.abs(value)).toBeGreaterThan(.001);
  const expected = structuredClone(pair);
  Object.assign(expected.clones.at(-1), { rotationX, rotationY, rotationZ });
  expect(rotated).toEqual(expected);
  const [sx, sy] = await center(page, 'scale');
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 70, sy - 48, { steps: 8 });
  await expect(page.locator('#handle-value')).toContainText('×');
  await page.mouse.up();
  const scaled = await exportProject(page);
  expect(scaled.clones.at(-1).scale).toBeGreaterThan(1);
  expected.clones.at(-1).scale = scaled.clones.at(-1).scale;
  expect(scaled).toEqual(expected);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(rotated);
  await page.mouse.move(...await center(page, 'scale'));
  await page.mouse.down();
  await page.mouse.move(sx - 40, sy + 40);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('#handle-value')).toBeHidden();
  expect(await exportProject(page)).toEqual(rotated);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(scaled);
  await page.locator('#undo-btn').tap();
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(pair);
});

test('tap or keyboard opens precise transforms, with localized values and an undoable reset', async ({ page }, info) => {
  await selectLight(page);
  const before = await exportProject(page);
  const scale = page.locator('#clone-scale-value');
  const angle = page.locator('#clone-rot-value');
  await page.locator('#scale-handle').tap();
  await expect(page.locator('#studio-sidebar[data-page=transform]')).toBeVisible();
  await expect(scale).toBeFocused();
  await expect(page.locator('#delete-clone-btn')).toBeHidden();
  await expect(page.locator('#object-handles')).toBeHidden();
  await scale.fill('9');
  await scale.press('Enter');
  await expect(scale).toHaveValue('0,92');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await scale.fill('1,43');
  await scale.press('Enter');
  await expect(page.locator('#slider-clone-scale')).toHaveValue('1.43');
  await angle.fill('79');
  await angle.press('Escape');
  await expect(angle).toHaveValue('0');
  await page.locator('#close-sheet').tap();
  await page.locator('#rotate-handle').press('Enter');
  await expect(angle).toBeFocused();
  await angle.fill('-23,6');
  await angle.press('Enter');
  await expect(angle).toHaveValue('336,4');
  for (const [axis, value] of [['X', '90'], ['Z', '12,5']]) {
    const field = page.getByRole('textbox', { name: 'Angle ' + axis + ' en degrés' });
    await field.fill(value);
    await field.press('Enter');
  }
  const x = page.locator('[data-axis=X]');
  await x.fill('1.85');
  await x.blur();
  await capture(page, info, 'transformer');
  await page.locator('#close-sheet').tap();
  const precise = await exportProject(page);
  const target = light(precise);
  expect(target.scale).toBe(1.43);
  expect(target.rotationY).toBeCloseTo(336.4 * Math.PI / 180);
  expect(target.rotationX).toBeCloseTo(Math.PI / 2);
  expect(target.rotationZ).toBeCloseTo(12.5 * Math.PI / 180);
  expect(target.position).toEqual([1.85, ...light(before).position.slice(1)]);
  await page.locator('#rotate-handle').tap();
  await page.locator('#reset-transform-btn').tap();
  await page.locator('#close-sheet').tap();
  const reset = await exportProject(page);
  expect(light(reset)).toEqual({ ...target, scale: 1, rotationX: 0, rotationY: 0, rotationZ: 0 });
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(precise);
});

test('a second finger or system cancellation takes over a handle without committing the preview', { tag: '@cdp' }, async ({ page }) => {
  await selectLight(page);
  const before = await exportProject(page);
  const session = await page.context().newCDPSession(page);
  const touch = (type, ...points) => session.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1, force: .6 })),
  });
  const [x, y] = await center(page, 'scale');
  await touch('Start', [x, y]);
  await touch('Move', [x - 25, y + 22]);
  await expect(page.locator('#handle-value')).toBeVisible();
  await touch('Cancel');
  await expect(page.locator('#handle-value')).toBeHidden();
  await touch('Start', [x, y]);
  await touch('Move', [x - 24, y + 20]);
  await touch('Start', [x - 24, y + 20], [530, 358]);
  await expect(page.locator('#handle-value')).toBeHidden();
  await touch('Move', [x - 40, y + 50], [540, 385]);
  await touch('End');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(before);
  const [rx, ry] = await center(page, 'rotate');
  await touch('Start', [rx, ry]);
  await touch('Move', [rx - 54, ry - 25]);
  await touch('End');
  const after = await exportProject(page);
  expect(light(after).rotationY).not.toBe(0);
  expect(Math.abs(light(after).rotationX)).toBeGreaterThan(.001);
  expect(Math.abs(light(after).rotationZ)).toBeGreaterThan(.001);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
});

test('the green grip locks to one axis, keeps the other factors, and cancels a second contact', { tag: '@cdp' }, async ({ page }, info) => {
  await selectLight(page);
  const before = await exportProject(page);
  const handle = page.locator('#scale-handle');
  const lock = key => page.locator('[data-scale-field=' + key + ']');
  await handle.tap();
  await expect(lock('scale')).toHaveAttribute('aria-pressed', 'true');
  for (const [width, height] of [[1194, 834], [1180, 820], [1024, 768], [834, 1194]]) {
    await page.setViewportSize({ width, height });
    const sheet = page.locator('#sheet-body');
    await expect.poll(() => sheet.evaluate(s => Math.max(s.scrollWidth - s.clientWidth, s.scrollHeight - s.clientHeight))).toBe(0);
    for (const key of ['scale', 'scaleX', 'scaleY', 'scaleZ']) {
      const rect = await lock(key).boundingBox();
      expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
    }
  }
  await page.setViewportSize({ width: 1194, height: 834 });
  await lock('scaleX').tap();
  await page.locator('#close-sheet').tap();
  await expect(handle).toHaveAttribute('data-axis-lock', 'X');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...points) => client.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
  });
  const [x, y] = await center(page, 'scale');
  await touch('Start', [x, y]);
  await touch('Move', [x + 32, y - 31]);
  await expect(page.locator('#handle-value')).toHaveText(/^X .*×/);
  await capture(page, info, 'poignee-x');
  await touch('End');
  const stretched = await exportProject(page);
  expect(light(stretched).scaleX).toBeGreaterThan(1);
  expect(light(stretched)).toEqual({ ...light(before), scaleX: light(stretched).scaleX });
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await touch('Start', [x, y]);
  await touch('Move', [x + 32, y - 31]);
  await touch('Start', [x + 32, y - 31], [513, 413]);
  await touch('End');
  await expect(page.locator('#redo-btn')).toBeEnabled();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  await handle.tap();
  await expect(page.locator('#clone-scale-x-value')).toBeFocused();
  await lock('scale').tap();
  await page.locator('#close-sheet').tap();
  await expect(handle).toHaveAttribute('data-axis-lock', '');
  const [gx, gy] = await center(page, 'scale');
  await touch('Start', [gx, gy]);
  await touch('Move', [gx - 17, gy + 18]);
  await touch('End');
  const global = await exportProject(page);
  expect(light(global).scale).toBeLessThan(light(stretched).scale);
  expect(light(global)).toEqual({ ...light(stretched), scale: light(global).scale });
  await handle.tap();
  await page.locator('#reset-transform-btn').tap();
  await page.locator('#close-sheet').tap();
  expect(light(await exportProject(page))).toEqual({ ...light(before), scale: 1, scaleX: 1 });
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(global);
});

test('axis factors and signed angles carry from touch placement to play, JSON and the selected copy', async ({ page }) => {
  await page.locator('#catalog-btn').tap();
  await page.locator('#bp-crystal-lantern-btn').tap();
  await page.locator('#asm-settings').tap();
  const angles = { X: '-37,5', Y: '128', Z: '-125,3' };
  const proportions = { X: '1,75', Y: '0,41', Z: '2,50' };
  const field = axis => page.getByRole('textbox', { name: 'Angle ' + axis + ' en degrés' });
  const factor = axis => page.getByRole('textbox', { name: 'Taille ' + axis + ' exacte' });
  for (const [axis, text] of Object.entries(proportions)) {
    await factor(axis).fill(text);
    await factor(axis).press('Enter');
  }
  for (const [axis, text] of Object.entries(angles)) {
    await field(axis).fill(text);
    await field(axis).press('Enter');
  }
  await page.locator('#close-sheet').tap();
  await page.touchscreen.tap(563, 416);
  await page.locator('#action-confirm').tap();
  const created = await exportProject(page);
  const clone = created.clones.at(-1);
  expect(clone.blueprintId).toBe('crystal-lantern');
  for (const [axis, text] of Object.entries(proportions)) {
    expect(clone['scale' + axis]).toBe(Number(text.replace(',', '.')));
  }
  for (const [axis, text] of Object.entries(angles)) {
    expect(clone['rotation' + axis]).toBeCloseTo(Number(text.replace(',', '.')) * Math.PI / 180, 8);
  }
  await page.locator('#possess-play-btn').tap();
  await page.locator('#unpossess-btn').tap();
  expect(await exportProject(page)).toEqual(created);
  await page.reload();
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'angles.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(created)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.locator('#mode-assembly-btn').tap();
  await selectObject(page, clone.id, 'tree');
  await page.locator('#close-sheet').tap();
  await page.locator('#rotate-handle').tap();
  for (const [axis, text] of Object.entries(angles)) {
    await expect(field(axis)).toHaveValue(text);
    await expect(factor(axis)).toHaveValue(proportions[axis]);
    await expect(page.getByRole('slider', { name: 'Rotation ' + axis })).toHaveValue(text.replace(',', '.'));
  }
  await page.locator('#close-sheet').tap();
  expect(await exportProject(page)).toEqual(created);
});

test('the handles follow the viewport and disappear outside selection', async ({ page }) => {
  await selectLight(page);
  for (const [width, height] of [[1194, 834], [834, 1194], [768, 520], [390, 740]]) {
    await page.setViewportSize({ width, height });
    for (const kind of ['rotate', 'scale']) {
      await page.locator('#' + kind + '-handle').tap({ trial: true });
      const [x, y] = await center(page, kind);
      expect(x).toBeGreaterThan(22);
      expect(y).toBeGreaterThan(22);
      expect(x).toBeLessThan(width - 22);
      expect(y).toBeLessThan(height - 22);
    }
  }
  await page.setViewportSize({ width: 1194, height: 834 });
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.locator('#object-handles')).toBeHidden();
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#rotate-handle')).toBeVisible();
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#object-handles')).toBeHidden();
  await page.locator('#unpossess-btn').tap();
  await expect(page.locator('#scale-handle')).toBeVisible();
  await page.locator('#catalog-btn').tap();
  await page.locator('#asm-tool-stamp').tap();
  await expect(page.locator('#object-handles')).toBeHidden();
  await page.locator('#mode-sculpt-btn').tap();
  await expect(page.locator('#object-handles')).toBeHidden();
});
