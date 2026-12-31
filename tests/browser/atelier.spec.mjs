import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { download, exportProject, loadSculptedStudio, openFiles, openFixture, openSettings, selectObject, useTablet } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});
test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

const mode = (page, name) => page.locator('#mode-' + name + '-btn');
const closeSheet = page => page.locator('#close-sheet').tap();
const clayPoint = [589, 424];
const rangeAt = async (slider, fraction) => {
  const bounds = await slider.boundingBox();
  await slider.click({ position: { x: bounds.width * fraction, y: bounds.height / 2 } });
};

test('iPad shell matches the planche and reflows without clipping or collisions', async ({ page }, info) => {
  const dock = page.locator('#editor-mode-nav');
  const rail = page.locator('#palette');
  const targets = [
    ['#project-btn', 32, 27, 200, 44], ['#history', 232, 27, 88, 44],
    ['#settings-btn', 998, 27, 44, 44], ['#possess-play-btn', 1058, 27, 104, 44],
    ['#editor-mode-nav', 341, 729, 512, 68], ['#palette', 34, 136, 54, 512],
    ['#detail-brush', 34, 312, 54, 44], ['#rail-radius', 34, 360, 54, 78], ['#rail-pressure', 34, 482, 54, 78],
  ];
  for (const [id, x, y, width, height] of targets) {
    const box = await page.locator(id).boundingBox();
    expect(Math.round(box.x), id).toBe(x);
    expect(Math.round(box.y), id).toBe(y);
    expect(box.width, id).toBe(width);
    expect(box.height, id).toBe(height);
  }
  await page.mouse.move(721, 416);
  await page.screenshot({ path: info.outputPath('atelier-paysage.png'), animations: 'disabled' });
  await openSettings(page);
  await page.locator('[data-side=right]').tap();
  await expect(rail).toBeHidden();
  await closeSheet(page);
  await expect(rail).toHaveCSS('right', '34px');
  for (const [width, height] of [[1024,768],[834,1194],[768,1024],[600,800],[480,744],[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({ width, height });
    const panel = page.locator('#studio-sidebar');
    expect(await dock.locator('button:visible').count()).toBe(6);
    const dockBox = await dock.boundingBox();
    const railBox = await rail.boundingBox();
    expect(railBox.x).toBeGreaterThan(width / 2);
    expect(railBox.y).toBeGreaterThan(48);
    expect(railBox.y + railBox.height).toBeLessThan(dockBox.y);
    expect(dockBox.y + dockBox.height).toBeLessThan(height);
    for (const tab of await dock.getByRole('button').all()) {
      const box = await tab.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await mode(page, 'sculpt').tap();
    const sheet = await panel.boundingBox();
    expect(sheet.x).toBeGreaterThanOrEqual(0);
    expect(sheet.x + sheet.width).toBeLessThan(railBox.x);
    expect(sheet.y + sheet.height).toBeLessThan(dockBox.y);
    expect(await page.locator('#sheet-body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (width === 834) await page.screenshot({ path: info.outputPath('atelier-portrait.png'), animations: 'disabled' });
    await closeSheet(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('six modes, quick pickers, long press, precise size, escape and a single sheet', async ({ page }) => {
  const sheet = page.locator('#studio-sidebar');
  const radius = page.locator('#radius-btn');
  await radius.tap();
  const input = page.locator('#radius-input');
  for (const [value, text] of [['0,71', '0,71'], ['0.46', '0,46'], ['7', '2,20'], ['0,02', '0,02'], ['0', '0,01']]) {
    await input.fill(value);
    await input.press('Enter');
    await expect(radius).toHaveText(text);
  }
  await page.locator('#radius-reset').tap();
  await page.keyboard.press('Escape');
  await expect(radius).toBeFocused();
  const rail = page.locator('#rail-radius');
  for (const [key, expected] of [['ArrowUp','0,47'],['End','2,20'],['ArrowDown','2,19'],['Home','0,01']]) {
    await rail.press(key);
    await expect(rail).toHaveAttribute('aria-valuetext', expected);
    await expect(radius).toHaveText(expected);
  }
  await radius.tap();
  await page.locator('#radius-reset').tap();
  await closeSheet(page);
  await page.locator('#shape-btn').tap();
  await expect(page.locator('#primitive-grid .prim-btn:visible')).toHaveCount(7);
  await page.locator('#prim-box-btn').tap();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#shape-btn')).toHaveAccessibleName('Forme · Cube');
  await page.locator('#color-btn').tap();
  await page.locator('#swatch-btn-5').tap();
  await page.touchscreen.tap(...clayPoint);
  await expect(sheet).toBeHidden();
  await expect(page.locator('#color-btn')).toHaveAccessibleName('Couleur · Azur céleste');
  for (const [id, label] of Object.entries({
    paint: 'Peindre', coat: 'Teinter', effects: 'Animer', assembly: 'Objets', logic: 'Logique', sculpt: 'Modeler',
  })) {
    await mode(page, id).tap();
    if (id === 'assembly') {
      await expect(page.locator('#palette')).toBeHidden();
      await expect(page.locator('#object-dock')).toBeVisible();
    } else {
      await expect(page.locator('#palette')).toHaveAccessibleName('Palette · ' + label);
      await expect(page.locator('[data-rail]:visible')).toHaveCount(1);
    }
    await expect(sheet).toBeHidden();
    await mode(page, id).tap();
    await expect(page.locator('#sheet-title')).toHaveText(label);
    await expect(mode(page, id)).toHaveAttribute('aria-expanded', 'true');
    await mode(page, id).tap();
    await expect(sheet).toBeHidden();
  }
  await mode(page, 'paint').click({ delay: 490 });
  await expect(sheet).toBeVisible();
  await expect(page.locator('#sheet-title')).toHaveText('Peindre');
  await closeSheet(page);
  await page.locator('#profile-btn').tap();
  await page.locator('#profile-streaky-btn').tap();
  await expect(page.locator('#profile-btn')).toHaveAccessibleName('Texture · Brins');
  await expect(page.locator('#color-btn')).toHaveAccessibleName('Couleur · Azur céleste');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(radius).toHaveText('0,46');
});

test('the 1× workbench exports finer sculpture, with the old grid at 0.40× and headroom above 1×', async ({ page }) => {
  const count = async () => {
    await openFiles(page);
    const points = (await download(page, 'splat')).length / 32;
    await page.locator('#close-files').tap();
    return points;
  };
  const original = await exportProject(page);
  expect(original.sculptureDetail).toBe(1);
  const normal = await count();
  await mode(page, 'sculpt').tap();
  await page.locator('#detail-settings summary').tap();
  const slider = page.locator('#slider-detail');
  await expect(slider).toHaveAttribute('aria-valuetext', '1,00 ×');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '0,40 ×');
  await closeSheet(page);
  const coarse = await count();
  // The export also includes fixed-cost paint and objects.
  expect(normal).toBeGreaterThan(2.5 * coarse);
  await mode(page, 'sculpt').tap();
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', '1,55 ×');
  await closeSheet(page);
  expect(await count()).toBeGreaterThan(2 * normal);
  await page.locator('#undo-btn').tap();
  await page.locator('#undo-btn').tap();
  expect(await count()).toBe(normal);
  expect(await exportProject(page)).toEqual(original);
});

test('sky and precision are undoable. Guides, mixer, pigment and tool settings are not edits', async ({ page }) => {
  const original = await exportProject(page);
  await openSettings(page);
  await page.locator('#guide-menu summary').tap();
  await page.locator('#guide-mirror-btn').tap();
  await page.locator('#guide-kaleido-btn').tap();
  await page.locator('#kaleido-count-input').fill('12');
  await page.locator('#guide-grid-btn').tap();
  await page.locator('#guide-snap-btn').tap();
  await page.locator('#toggle-atmo-btn').tap();
  await page.locator('#guide-lighting-btn').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.locator('[data-theme=biolum]').tap();
  await rangeAt(page.locator('#slider-sun-intensity'), .25);
  await closeSheet(page);
  await mode(page, 'sculpt').tap();
  await page.locator('#detail-settings summary').tap();
  await rangeAt(page.locator('#slider-detail'), .15);
  await closeSheet(page);
  const edited = await exportProject(page);
  expect(edited.atmosphere.theme).toBe('biolum');
  expect(edited.atmosphere.sunIntensity).not.toBe(original.atmosphere.sunIntensity);
  expect(edited.sculptureDetail).not.toBe(original.sculptureDetail);
  for (let i = 0; i < 3; i++) await page.locator('#undo-btn').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
  await mode(page, 'paint').tap();
  await expect(page.locator('#palette [data-snap=air]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#color-btn').tap();
  await page.locator('#mixer summary').tap();
  for (let i = 0; i < 5; i++) await page.locator('#mixer-add-btn').tap();
  await expect(page.locator('#mixer-status')).toContainText('7 gouttes');
  await page.locator('#mixer-reset-btn').tap();
  await expect(page.locator('#mixer-status')).toHaveText('1 goutte');
  await closeSheet(page);
  await expect(page.locator('#redo-btn')).toBeEnabled();
  await expect(page.locator('#undo-btn')).toBeDisabled();
});
// Playwright's single tap cannot express simultaneous fingers. Send contacts
// through the test browser's input pipeline so actual pointer capture applies.
async function touches(page) {
  const session = await page.context().newCDPSession(page);
  return (type, ...points) => session.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1, radiusX: 3, radiusY: 3, force: .6 })),
  });
}

test('early and late pinches, lost gestures and orbit never replace the redo branch', { tag: '@cdp' }, async ({ page }) => {
  const touch = await touches(page);
  const one = [570, 419], two = [714, 437];
  await page.touchscreen.tap(...one);
  const first = await exportProject(page);
  await page.touchscreen.tap(...two);
  const second = await exportProject(page);
  expect(second.sculptEdits).toHaveLength(first.sculptEdits.length + 1);
  await page.locator('#undo-btn').tap();
  await expect(page.locator('#redo-btn')).toBeEnabled();
  for (let i = 0; i < 20; i++) {
    const delay = [0, 50, 120, 250][i % 4];
    const dx = i % 2 ? 9 : -9;
    await touch('Start', one);
    // These delays are the four gesture timings in docs/UI-v2/06-recette.md.
    if (delay) await page.waitForTimeout(delay);
    await touch('Start', one, two);
    await touch('Move', [one[0] - dx, one[1] + 1], [two[0] + dx, two[1] - 1]);
    await touch('End');
  }
  await touch('Start', one);
  await touch('Move', [620, 410]);
  await touch('Cancel');
  await expect(page.locator('#redo-btn')).toBeEnabled();
  await page.locator('#touch-mode [data-finger=view]').tap();
  await touch('Start', one);
  await touch('Move', two);
  await touch('End');
  expect(await exportProject(page)).toEqual(first);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(second);
});

test('a touch stamp can be resized, cancelled, re-aimed and committed once', { tag: '@cdp' }, async ({ page }) => {
  const original = await exportProject(page);
  await mode(page, 'sculpt').tap();
  await page.locator('#app-stamp-btn').tap();
  await closeSheet(page);
  await page.touchscreen.tap(...clayPoint);
  await expect(page.locator('#action-confirm')).toHaveText('Poser');
  await expect(page.locator('#possess-play-btn')).toBeDisabled();
  await page.locator('#radius-btn').tap();
  await page.locator('#radius-plus').tap();
  await closeSheet(page);
  await page.locator('#action-cancel').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
  await page.touchscreen.tap(...clayPoint);
  const touch = await touches(page);
  await touch('Start', [600, 410]);
  await touch('Start', [600, 410], [710, 445]);
  await touch('Move', [575, 410], [730, 445]);
  await touch('End');
  await expect(page.locator('#action-confirm')).toBeVisible();
  await page.touchscreen.tap(648, 431);
  await page.locator('#action-confirm').tap();
  const edited = await exportProject(page);
  expect(edited.sculptEdits).toHaveLength(original.sculptEdits.length + 1);
  expect(edited.sculptEdits.at(-1).scale).toEqual([.47, .47, .47]);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
});
test('place a two-point series, select by name and edit a single clone without touching its source', async ({ page }) => {
  const original = await exportProject(page);
  await mode(page, 'assembly').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#bp-crystal-lantern-btn').tap();
  await page.locator('#asm-settings').tap();
  await page.locator('#clone-scale-y-value').fill('1,35');
  await page.locator('#clone-scale-y-value').press('Enter');
  await page.locator('[data-series=points]').tap();
  await closeSheet(page);
  await page.touchscreen.tap(491, 431);
  await expect(page.locator('#action-title')).toHaveText('Touchez le second point');
  await page.touchscreen.tap(725, 430);
  await expect(page.locator('#action-confirm')).toHaveText('Poser 4');
  await page.locator('#action-confirm').tap();
  const placed = await exportProject(page);
  expect(placed.clones).toHaveLength(original.clones.length + 4);
  expect(placed.clones.slice(-4).every(c => c.blueprintId === 'crystal-lantern')).toBe(true);
  expect(placed.clones.slice(-4).every(c => c.scaleY === 1.35 && c.scaleX === undefined && c.scaleZ === undefined)).toBe(true);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').tap();
  await selectObject(page, placed.clones.at(-2).id);
  await page.locator('#clone-tag').fill('Lumière du soir');
  await page.locator('[data-axis=Y]').fill('2.35');
  await page.locator('[data-axis=Y]').blur();
  await rangeAt(page.locator('#slider-clone-scale'), .84);
  await closeSheet(page);
  const adjusted = await exportProject(page);
  expect(adjusted.clones.at(-2).tag).toBe('Lumière du soir');
  expect(adjusted.clones.at(-2).position[1]).toBe(2.35);
  expect(adjusted.clones.at(-2).scale).toBeGreaterThan(1.5);
  expect(adjusted.clones.at(-1)).toEqual(placed.clones.at(-1));
  for (let i = 0; i < 3; i++) await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(placed);
});

async function bridge(page, repeated = false) {
  await loadSculptedStudio(page);
  await mode(page, 'assembly').tap();
  if (repeated) {
    await page.locator('#catalog-btn').tap();
    await page.locator('#asm-tool-stamp').tap();
  }
  else {
    await page.locator('#catalog-btn').tap();
    await page.locator('#bp-floating-pad-btn').tap();
  }
  await page.locator('#asm-settings').tap();
  const copies = page.locator('#slider-multiclone-count');
  await copies.press('Home');
  for (let i = 1; i < 6; i++) await copies.press('ArrowRight');
  await page.locator('[data-series=points]').tap();
  await closeSheet(page);
  await page.touchscreen.tap(300, 435);
  await page.touchscreen.tap(890, 435);
  await expect(page.locator('#action-confirm')).toHaveText('Poser 6');
  await page.locator('#action-confirm').tap();
  if (repeated) {
    await expect(page.locator('#asm-tool-stamp')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#select-series-btn').tap();
  }
  await expect(page.locator('#object-title')).toHaveText('6 objets');
  await expect(page.locator('#asm-tool-multi')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#selection-marks .selection-ticks')).toHaveAttribute('d', /^(M[^M]+){6}$/);
  await expect(page.locator('#rotate-handle')).toBeVisible();
  await expect(page.locator('#scale-handle')).toBeVisible();
  await expect(page.locator('#duplicate-object-btn')).toBeHidden();
  return exportProject(page);
}

function translation(before, after, first = 0) {
  const delta = after.clones[first].position.map((v, i) => v - before.clones[first].position[i]);
  expect(Math.hypot(...delta)).toBeGreaterThan(.2);
  expect(after.clones).toHaveLength(before.clones.length);
  for (const [index, clone] of before.clones.entries()) {
    const moved = after.clones[index];
    expect({ ...moved, position: clone.position }).toEqual(clone);
    clone.position.forEach((v, i) => expect(moved.position[i]).toBeCloseTo(v + (index < first ? 0 : delta[i]), 6));
  }
  return delta;
}

test('move a bridge of six by touch, then five, preserving the curve and one undo per gesture', { tag: '@cdp' }, async ({ page }, info) => {
  const original = await bridge(page);
  expect(original.clones).toHaveLength(6);
  const count = page.locator('#object-title');
  const touch = await touches(page);
  const drag = async (preview = false) => {
    const marks = page.locator('.selection-dots');
    await touch('Start', [890, 405]);
    for (const point of [[855, 417], [837, 473]]) {
      const before = await marks.getAttribute('d');
      await touch('Move', point);
      await expect(marks).not.toHaveAttribute('d', before);
    }
    const during = await marks.getAttribute('d');
    if (preview) await page.screenshot({ path: info.outputPath('pont-apercu.png'), animations: 'disabled' });
    await touch('End');
    await expect(marks).toHaveAttribute('d', during);
  };
  await page.screenshot({ path: info.outputPath('pont-six.png'), animations: 'disabled' });
  await drag(true);
  const moved = await exportProject(page);
  const delta = translation(original, moved);
  expect(delta[1]).toBeCloseTo(0, 6);
  await expect(count).toHaveText('6 objets');
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(moved);
  await page.locator('#undo-btn').tap();
  await page.touchscreen.tap(300, 405);
  await expect(count).toHaveText('5 objets');
  await expect(page.locator('#selection-marks .selection-ticks')).toHaveAttribute('d', /^(M[^M]+){5}$/);
  await expect(page.locator('#redo-btn')).toBeEnabled();
  await page.keyboard.press('Delete');
  await expect(page.locator('#decision-title')).toContainText('5 objets');
  await page.locator('#decision-dialog [value=cancel]').tap();
  expect(await exportProject(page)).toEqual(original);
  await drag();
  const five = await exportProject(page);
  translation(original, five, 1);
  await page.screenshot({ path: info.outputPath('pont-cinq.png'), animations: 'disabled' });
  await page.locator('#undo-btn').tap();
  await expect(count).toHaveText('5 objets');
  expect(await exportProject(page)).toEqual(original);
  // The second contact cancels an already visible translation.
  await touch('Start', [890, 405]);
  await touch('Move', [830, 450]);
  await touch('Start', [830, 450], [510, 420]);
  await touch('End');
  await expect(count).toHaveText('5 objets');
  await expect(page.locator('#redo-btn')).toBeEnabled();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(five);
});

test('recover repeated placement, refine from the list and return to single-object editing', async ({ page }, info) => {
  const placed = await bridge(page, true);
  const count = page.locator('#object-title');
  await page.locator('#multi-actions [data-clones=none]').tap();
  await expect(count).toHaveText('0 objet');
  await page.locator('#multi-list-btn').tap();
  const checks = page.locator('#clone-list input');
  await expect(checks).toHaveCount(6);
  await page.locator('#multi-options [data-clones=all]').tap();
  await checks.nth(1).uncheck();
  await expect(page.locator('#multi-count')).toHaveText('5 sur 6');
  await expect(page.locator('#clone-list input:checked')).toHaveCount(5);
  await expect(page.locator('#transform-options')).toBeHidden();
  await expect(page.locator('#delete-clone-btn')).toBeHidden();
  await page.screenshot({ path: info.outputPath('pont-liste.png'), animations: 'disabled' });
  await closeSheet(page);
  await expect(count).toHaveText('5 objets');
  await page.locator('#multi-actions [data-clones=none]').tap();
  await page.touchscreen.tap(300, 405);
  await expect(count).toHaveText('1 objet');
  await page.locator('#leave-multi-btn').tap();
  await expect(page.locator('#rotate-handle')).toBeVisible();
  await expect(page.locator('#selection-marks')).toBeHidden();
  await expect(page.locator('#duplicate-object-btn')).toBeVisible();
  expect(await exportProject(page)).toEqual(placed);
  await page.locator('#undo-btn').tap();
  expect((await exportProject(page)).clones).toHaveLength(0);
});

test('Shift-click toggles without dragging, fast release moves the selection and Shift-drag keeps the view plane', { tag: '@cdp' }, async ({ page }) => {
  const placed = await bridge(page);
  await page.locator('#asm-tool-multi').click();
  await page.mouse.click(300, 405);
  await page.keyboard.down('Shift');
  await page.mouse.click(890, 405);
  await page.keyboard.up('Shift');
  await expect(page.locator('#object-title')).toHaveText('2 objets');
  await page.keyboard.press('Control+a');
  await expect(page.locator('#object-title')).toHaveText('6 objets');
  const device = await page.context().newCDPSession(page);
  await device.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 300, y: 405, button: 'left', buttons: 1 });
  await device.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 350, y: 445, button: 'left', buttons: 0 });
  const floor = translation(placed, await exportProject(page));
  expect(floor[1]).toBeCloseTo(0, 6);
  await page.locator('#undo-btn').click();
  await page.keyboard.down('Shift');
  await page.mouse.move(300, 405);
  await page.mouse.down();
  await page.mouse.move(350, 445, { steps: 7 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  const view = translation(placed, await exportProject(page));
  expect(Math.abs(view[1])).toBeGreaterThan(.1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#asm-tool-multi')).toHaveAttribute('aria-pressed', 'false');
});

test('multiple selection stays compact, excludes the scenery and disappears during play', async ({ page }, info) => {
  const initial = await exportProject(page);
  await mode(page, 'assembly').tap();
  await page.locator('#asm-tool-multi').tap();
  await page.locator('#multi-actions [data-clones=all]').tap();
  const count = page.locator('#object-title');
  await expect(count).toHaveText(initial.clones.length + ' objets');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(page.locator('#selection-marks')).toBeVisible();
  await openFiles(page);
  const selected = await download(page, 'splat');
  await page.locator('#close-files').tap();
  await page.locator('#multi-actions [data-clones=none]').tap();
  await openFiles(page);
  const unselected = await download(page, 'splat');
  await page.locator('#close-files').tap();
  expect(selected.equals(unselected)).toBe(true);
  await page.locator('#multi-actions [data-clones=all]').tap();
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#selection-marks')).toBeHidden();
  await expect(page.locator('#object-dock')).toBeHidden();
  await page.locator('#unpossess-btn').tap();
  await expect(count).toBeVisible();
  for (const [width, height] of [[1194,834], [834,1194], [1024,768], [390,844], [320,568], [320,520], [844,390]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#palette')).toBeHidden();
    const dock = await page.locator('#object-dock').boundingBox();
    expect(dock.x).toBeGreaterThanOrEqual(0);
    expect(dock.x + dock.width).toBeLessThanOrEqual(width);
    expect(dock.y + dock.height).toBeLessThanOrEqual((await page.locator('#editor-mode-nav').boundingBox()).y);
    await page.locator('#multi-list-btn').tap();
    await expect(page.locator('#clone-list input:checked')).toHaveCount(initial.clones.length);
    expect(await page.locator('#sheet-body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await closeSheet(page);
    if (width === 834 || height === 568) {
      await page.screenshot({ path: info.outputPath('selection-' + width + '.png'), animations: 'disabled' });
    }
  }
  expect(await exportProject(page)).toEqual(initial);
  await mode(page, 'sculpt').tap();
  await expect(page.locator('#selection-marks')).toBeHidden();
});

test('the gadget palette adds a timer, wires a destination, tests and records a sky keyframe', async ({ page }) => {
  const original = await exportProject(page);
  await mode(page, 'logic').tap();
  await page.locator('#gadget-btn').tap();
  await expect(page.locator('[data-gadget]:visible')).toHaveCount(8);
  await page.locator('[data-gadget=timer]').tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await page.touchscreen.tap(832, 404);
  const withClock = await exportProject(page);
  const timer = withClock.logic.gadgets.at(-1);
  expect(timer.kind).toBe('timer');
  expect(withClock.logic.gadgets).toHaveLength(original.logic.gadgets.length + 1);
  await page.locator('#logic-link').tap();
  await mode(page, 'logic').tap();
  const mover = original.logic.gadgets.find(g => g.kind === 'mover');
  await page.getByLabel('Relier à').selectOption(mover.id);
  await closeSheet(page);
  const linked = await exportProject(page);
  expect(linked.logic.wires.at(-1)).toMatchObject({ from: timer.id, to: mover.id });
  await page.locator('#logic-test-btn').tap();
  await page.touchscreen.tap(...clayPoint);
  await page.locator('#action-confirm').tap();
  await expect(page.locator('#action-confirm')).toHaveText('Reprendre');
  await page.locator('#action-cancel').tap();
  expect(await exportProject(page)).toEqual(linked);
  await mode(page, 'logic').tap();
  const keyframe = original.logic.gadgets.find(g => g.kind === 'keyframe');
  await page.locator('#logic-selection').selectOption(keyframe.id);
  await page.locator('#logic-record-btn').tap();
  await expect(page.locator('#project-btn')).toBeDisabled();
  await expect(mode(page, 'paint')).toBeDisabled();
  await openSettings(page);
  await page.locator('#toggle-atmo-btn').tap();
  await page.locator('[data-theme=dawn]').tap();
  await closeSheet(page);
  await page.locator('#action-confirm').tap();
  const recorded = await exportProject(page);
  expect(recorded.logic.gadgets.find(g => g.id === keyframe.id).sky.theme).toBe('dawn');
  expect(recorded.atmosphere).toEqual(original.atmosphere);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(linked);
});

test('play supports simultaneous joystick, camera and jump, pause, respawn and return', { tag: '@cdp' }, async ({ page }, info) => {
  const before = await exportProject(page);
  await useTablet(page);
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#editor-mode-nav')).toBeHidden();
  await expect(page.locator('#palette')).toBeHidden();
  const touch = await touches(page);
  const stick = await page.locator('#play-stick').boundingBox();
  const jump = await page.locator('#play-jump').boundingBox();
  await page.screenshot({ path: info.outputPath('atelier-jeu.png'), animations: 'disabled' });
  const a = [stick.x + stick.width / 2, stick.y + 18];
  const b = [926, 389];
  const c = [jump.x + 25, jump.y + 26];
  await touch('Start', a);
  await touch('Start', a, b);
  await touch('Move', a, [929, 395]);
  await touch('Start', a, [929, 395], c);
  await expect(page.locator('#play-stick div')).not.toHaveCSS('transform', 'none');
  await touch('End');
  await expect(page.locator('#play-stick div')).toHaveCSS('transform', 'none');
  await page.locator('#play-run').tap();
  await expect(page.locator('#play-run')).toHaveAttribute('aria-pressed','true');
  await page.locator('#play-pause').tap();
  await expect(page.locator('#pause-menu')).toBeVisible();
  await page.locator('#play-swap').tap();
  await page.locator('#play-return').tap();
  expect((await page.locator('#play-stick').boundingBox()).x).toBeGreaterThan(600);
  await page.locator('#unpossess-btn').tap();
  await expect(page.locator('#palette')).toBeVisible();
  expect(await exportProject(page)).toEqual(before);
});
test('changing demos offers cancel, save and discard, with a recoverable local copy', async ({ page }) => {
  await page.touchscreen.tap(...clayPoint);
  const edited = await exportProject(page);
  const start = page.locator('#project-new');
  const decision = page.locator('#decision-dialog');
  await page.locator('#project-btn').tap();
  await start.tap();
  await decision.getByText('Annuler').tap();
  await expect(page.locator('#undo-btn')).toBeEnabled();
  await page.locator('#project-btn').tap();
  await start.tap();
  await decision.getByText('Enregistrer et continuer').tap();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
  await openFiles(page);
  const row = page.locator('.creation-row');
  await expect(row).toHaveCount(1);
  await row.locator('.open-card').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(edited);
  await page.touchscreen.tap(...clayPoint);
  await page.locator('#project-btn').tap();
  await start.tap();
  await decision.getByText('Continuer sans enregistrer').tap();
  await openFiles(page);
  await row.locator('.more-card').tap();
  await page.locator('#creation-remove').tap();
  await expect(decision).toContainText('Plateau de test');
  await page.keyboard.press('Escape');
  await expect(row).toHaveCount(1);
  await row.locator('.open-card').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(edited);
});
test('the Pencil owns its stroke while a palm and the size slider are active', { tag: '@cdp' }, async ({ page }) => {
  const touch = await touches(page);
  const device = await page.context().newCDPSession(page);
  const pen = (type, x, force = .5) => device.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, pointerType: 'pen', x, y: 424, button: 'left',
    buttons: type === 'Released' ? 0 : 1, force: type === 'Released' ? 0 : force,
  });
  const original = await exportProject(page);
  const palm = [841, 506];
  await touch('Start', palm);
  await page.waitForTimeout(125);
  await pen('Pressed', 537);
  await pen('Moved', 579);
  await touch('Move', [823, 518]);
  const rail = await page.locator('#rail-radius').boundingBox();
  const thumb = [rail.x + rail.width / 2, rail.y + rail.height / 2];
  await touch('Start', palm, thumb);
  await touch('Move', palm, [thumb[0], thumb[1] - 17]);
  await touch('End');
  await pen('Moved', 664);
  await pen('Released', 664);
  await expect(page.locator('#touch-mode')).toBeHidden();
  await page.locator('#settings-btn').tap();
  await expect(page.locator('#spawn-btn')).toBeEnabled();
  await expect(page.locator('#fly-btn')).toBeEnabled();
  await page.locator('#settings-btn').tap();
  const drawing = await exportProject(page);
  const dabs = drawing.sculptEdits.slice(original.sculptEdits.length);
  expect(dabs.length).toBeGreaterThanOrEqual(2);
  expect(dabs[0].scale[0]).toBeCloseTo(.46);
  expect(dabs[0].scale[1]).toBeCloseTo(.46 * .5);
  expect(dabs.at(-1).scale[0]).toBeGreaterThan(dabs[0].scale[0]);
  await page.locator('#undo-btn').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  // Once a stylus is recognised, one finger navigates in automatic mode.
  await touch('Start', palm);
  await touch('Move', [705, 425]);
  await touch('End');
  expect(await exportProject(page)).toEqual(original);
  await openSettings(page);
  await page.locator('#camera-settings summary').tap();
  await page.locator('[data-pen=fixed]').tap();
  await page.locator('#reset-view-btn').tap();
  await page.locator('#radius-btn').tap();
  await page.locator('#radius-reset').tap();
  await closeSheet(page);
  await pen('Pressed', 590, .12);
  await pen('Released', 590);
  expect((await exportProject(page)).sculptEdits.at(-1).scale).toEqual([.46,.46,.46]);
});

test('an orientation change drops a provisional stroke and keyboard navigation works inside a sheet', { tag: '@cdp' }, async ({ page }) => {
  const original = await exportProject(page);
  const touch = await touches(page);
  await touch('Start', clayPoint);
  await touch('Move', [722, 416]);
  await page.setViewportSize({ width: 834, height: 1194 });
  await touch('End');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
  await openSettings(page);
  await expect(page.locator('#close-sheet')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#toggle-sidebar-btn')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-side=left]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings-btn')).toBeFocused();
  await page.locator('#viewport-container canvas').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#unpossess-btn')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#possess-play-btn')).toBeVisible();
});

test('deleting a target or a wired gadget requires confirmation and undo restores the references', async ({ page }) => {
  const original = await exportProject(page);
  const mover = original.logic.gadgets.find(g => g.kind === 'mover');
  const modal = page.locator('#decision-dialog');
  await mode(page, 'assembly').tap();
  await selectObject(page, mover.cloneId);
  const deletion = page.locator('#delete-clone-btn');
  await deletion.tap();
  await expect(modal).toContainText(/gadget/);
  await page.keyboard.press('Escape');
  await expect(deletion).toBeVisible();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await deletion.tap();
  await modal.getByText('Supprimer et détacher').tap();
  await closeSheet(page);
  const without = await exportProject(page);
  expect(without.clones).toHaveLength(original.clones.length - 1);
  expect(without.logic.gadgets.find(g => g.id === mover.id).cloneId).toBe('');
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  await mode(page, 'logic').tap();
  await mode(page, 'logic').tap();
  await page.locator('#logic-selection').selectOption(mover.id);
  await page.getByText('Supprimer le gadget').tap();
  await modal.getByText('Supprimer avec les fils').tap();
  await closeSheet(page);
  const cut = await exportProject(page);
  expect(cut.logic.gadgets).toHaveLength(original.logic.gadgets.length - 1);
  expect(cut.logic.wires.length).toBeLessThan(original.logic.wires.length);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
});
test('every inspector and picker fits a narrow window without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.touchscreen.tap(168, 283);
  const overflow = [];
  const sheet = page.locator('#studio-sidebar');
  async function inspect(name) {
    await expect(sheet).toBeVisible();
    const extra = await page.locator('#sheet-body').evaluate(el => el.scrollWidth - el.clientWidth);
    if (extra > 1) overflow.push([name, extra]);
    await closeSheet(page);
  }
  for (const control of ['project', 'settings', 'radius', 'color']) {
    await page.locator('#' + control + '-btn').tap();
    if (control === 'settings') {
      await inspect('quickSettings');
      await openSettings(page);
      for (const id of ['camera-settings', 'guide-menu', 'controls-hint', 'thermometer-hud']) {
        await page.locator('#' + id + ' summary').tap();
      }
    }
    await inspect(control);
  }
  for (const [name, picker] of [['sculpt','shape'],['paint','profile'],['coat'],['effects','movement'],
    ['assembly','catalog'],['logic','gadget']]) {
    if (name !== 'sculpt') await mode(page, name).tap();
    await mode(page, name).tap();
    if (name === 'logic') await page.locator('#logic-selection').selectOption({ index: 1 });
    await inspect(name);
    if (name === 'assembly') {
      await page.locator('#multi-list-btn').tap();
      await inspect('tree');
    }
    if (picker) {
      await page.locator('#' + picker + '-btn').tap();
      await inspect(picker);
    }
  }
  await openFiles(page);
  const dialog = page.locator('#files-dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(overflow).toEqual([]);
});
test('a browser without WebGL can recover a saved project as JSON', async ({ page }) => {
  await page.touchscreen.tap(...clayPoint);
  const original = await exportProject(page);
  await openFiles(page);
  await page.locator('#save-scene').click();
  await expect(page.locator('.creation-row')).toHaveCount(1);
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...options);
    };
  });
  await page.reload();
  await expect(page.locator('#studio-start')).toContainText('WebGL 2');
  await expect(page.locator('#studio-retry')).toBeEnabled();
  await expect(page.locator('#editor-mode-nav')).toBeHidden();
  const pending = page.waitForEvent('download');
  await page.locator('#recovery-files button').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe(original.name + '.json');
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(original);
});

test('overlapping destinations are named and only the chosen gadget receives the wire', async ({ page }) => {
  const scene = await exportProject(page);
  const { gadgets } = scene.logic;
  const timer = gadgets.find(g => g.kind === 'timer');
  const mover = gadgets.find(g => g.kind === 'mover');
  const pose = gadgets.find(g => g.kind === 'keyframe');
  // The orbit target is the centre of the canvas.
  mover.position = pose.position = [0, 0, .46];
  scene.logic.wires = [];
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'overlap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(scene)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await mode(page, 'logic').tap();
  await page.locator('#logic-link').tap();
  await page.touchscreen.tap(911, 128);
  await expect(page.locator('#action-title')).toHaveText('Choisissez la destination');
  await page.touchscreen.tap(597, 417);
  const choices = page.getByLabel('Gadgets superposés');
  await expect(choices).toBeVisible();
  await expect(choices.locator('option')).toHaveCount(3);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await choices.selectOption(pose.id);
  await expect(choices).toBeHidden();
  const linked = await exportProject(page);
  expect(linked.logic.wires).toHaveLength(1);
  expect(linked.logic.wires[0]).toMatchObject({ from: timer.id, to: pose.id });
  await page.locator('#undo-btn').tap();
  expect((await exportProject(page)).logic.wires).toHaveLength(0);
});
test('the rail distinguishes air, surface and disabled retouch channels without empty edits', async ({ page }) => {
  const original = await exportProject(page);
  const empty = [222, 195];
  await page.locator('#op-sub-btn').tap();
  await page.touchscreen.tap(...empty);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await mode(page, 'coat').tap();
  await page.locator('#color-btn').tap();
  await page.locator('#coat-ch-tint').tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await expect(page.locator('#color-btn')).toBeHidden();
  await page.locator('#coat-ch-finish').tap();
  await page.touchscreen.tap(...clayPoint);
  await expect(page.locator('#studio-message')).toHaveText('Choisissez au moins une propriété.');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await mode(page, 'paint').tap();
  await page.touchscreen.tap(...empty);
  await expect(page.locator('#studio-message')).toContainText('Aucune surface');
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#palette [data-snap=air]').tap();
  await page.touchscreen.tap(...empty);
  const painted = await exportProject(page);
  expect(painted.paintStrokes).toHaveLength(original.paintStrokes.length + 1);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
});

test('a scan larger than 500k keeps every point by default and can be undone as one operation', async ({ page }) => {
  const original = await exportProject(page);
  await openFiles(page);
  const splat = await download(page, 'splat');
  const fixture = {
    name: 'Jardin dense.splat', mimeType: 'application/octet-stream',
    buffer: Buffer.concat(Array(Math.ceil(500_001 * 32 / splat.length)).fill(splat)),
  };
  const input = page.locator('#scene-file');
  const choose = () => input.setInputFiles(fixture);
  const dialog = page.locator('#scan-dialog');
  await choose();
  await expect(dialog).toContainText('Jardin dense.splat');
  const count = fixture.buffer.length / 32;
  await expect(page.locator('#scan-samples')).toHaveValue(String(count));
  await expect(page.locator('#scan-max')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#scan-budget')).toContainText(count.toLocaleString('fr-FR'));
  await dialog.getByText('Annuler').tap();
  await expect(page.locator('#files-dialog')).toBeVisible();
  await expect(page.locator('#file-status')).toContainText('Import annulé');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await choose();
  await page.locator('#scan-import').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect.poll(async () => Number((await page.locator('#stat-splats').textContent()).replace(/\D/g, ''))).toBeGreaterThan(count);
  await expect(mode(page, 'assembly')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#undo-btn').tap();
  await expect.poll(async () => Number((await page.locator('#stat-splats').textContent()).replace(/\D/g, ''))).toBeLessThan(count);
  expect(await exportProject(page)).toEqual(original);
});
test('pinching while placing a gadget rolls back the edit and keeps the same tool armed', { tag: '@cdp' }, async ({ page }) => {
  const before = await exportProject(page);
  const touch = await touches(page);
  await mode(page, 'logic').tap();
  await page.locator('#gadget-btn').tap();
  await page.locator('[data-gadget=sound]').tap();
  const one = [597, 407];
  await touch('Start', one);
  await page.waitForTimeout(160);
  await touch('Start', one, [721, 415]);
  await touch('Move', [574, 407], [749, 415]);
  await touch('End');
  await expect(page.locator('#logic-add')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(before);
  await page.touchscreen.tap(...one);
  const after = await exportProject(page);
  expect(after.logic.gadgets).toHaveLength(before.logic.gadgets.length + 1);
  expect(after.logic.gadgets.at(-1).kind).toBe('sound');
});

test('an imported copy cannot replace a local project silently, and deleted local work can be saved again', async ({ page }) => {
  await openFiles(page);
  const row = page.locator('.creation-row');
  const save = page.locator('#save-scene');
  await page.locator('#project-name').fill('Braisière étoilée 123');
  await save.click();
  await expect(row).toHaveCount(1);
  const buffer = await download(page, 'json');
  await page.locator('#scene-file').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.touchscreen.tap(...clayPoint);
  await openFiles(page);
  const modal = page.locator('#decision-dialog');
  await save.click();
  await expect(modal).toContainText('Une copie locale existe déjà');
  await modal.getByText('Créer un remix').click();
  await expect(row).toHaveCount(2);
  const remix = JSON.parse(await download(page, 'json'));
  expect(remix.id).not.toEqual(JSON.parse(buffer).id);
  await row.filter({ hasText: 'Remix' }).locator('.more-card').click();
  await page.locator('#creation-remove').click();
  await modal.getByRole('button', { name: 'Supprimer' }).click();
  await expect(row).toHaveCount(1);
  await expect(page.locator('#file-status')).toContainText('reste à enregistrer');
  await page.locator('#close-files').click();
  await page.locator('#project-btn').click();
  await page.locator('#project-new').click();
  await modal.getByText('Enregistrer et continuer').click();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
  await openFiles(page);
  await expect(row).toHaveCount(2);
  await row.filter({ hasText: 'Remix' }).locator('.open-card').click();
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(remix);
});

test('top menus switch in one tap, dismiss without painting, and restore keyboard focus', async ({ page }, info) => {
  const project = page.locator('#project-btn');
  const settings = page.locator('#settings-btn');
  const panel = page.locator('#studio-sidebar');
  await page.locator('[data-finger=draw]').tap();
  await project.press('Enter');
  await expect(page.locator('#project-new')).toBeFocused();
  await expect(panel.locator('.command-menu:visible button')).toHaveText([
    'Nouveau projet', 'Ouvrir la galerie', 'Enregistrer', 'Créer un remix', 'Importer', 'Exporter',
  ]);
  await page.keyboard.press('Tab');
  await expect(page.locator('#files-btn')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#project-new')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(project).toBeFocused();
  await project.tap();
  await expect(page.locator('#palette')).toBeHidden();
  await page.screenshot({ path: info.outputPath('menu-projet.png'), animations: 'disabled' });
  await settings.tap();
  await expect(project).toHaveAttribute('aria-expanded', 'false');
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await page.screenshot({ path: info.outputPath('reglages-rapides.png'), animations: 'disabled' });
  await page.touchscreen.tap(...clayPoint);
  await expect(panel).toBeHidden();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await settings.press('Enter');
  await expect(page.locator('#quick-reset')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await page.touchscreen.tap(...clayPoint);
  await expect(page.locator('#undo-btn')).toBeEnabled();
  await project.tap();
  await expect(page.locator('#project-state')).toHaveText('Modifications non enregistrées');
});

test('saving a remix from the project menu keeps the original intact and a long title accessible', async ({ page }) => {
  const title = 'La pyramide du Soleil sur les rives du Nil au lever du jour';
  const project = page.locator('#project-btn');
  await project.tap();
  await page.locator('#project-save').tap();
  await page.locator('#project-name').fill(title);
  await page.locator('#save-scene').tap();
  await expect(page.locator('#file-status')).toContainText('Création enregistrée');
  const original = JSON.parse(await download(page, 'json'));
  await page.locator('#close-files').tap();
  await project.tap();
  await page.locator('#project-remix').tap();
  await page.locator('#remix-scene').tap();
  await expect(page.locator('#file-status')).toContainText('Remix enregistré');
  await page.locator('#close-files').tap();
  await page.mouse.click(...clayPoint);
  await project.tap();
  await page.locator('#project-save').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(project).not.toHaveClass(/dirty/);
  await expect(project).toHaveAccessibleName('Projet · ' + title + ' · Remix');
  await project.tap();
  for (const [width, height] of [[834, 1194], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#sheet-title')).toBeVisible();
    await expect(page.locator('#sheet-title')).toHaveText(title + ' · Remix');
    const sheet = await page.locator('#studio-sidebar').boundingBox();
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(height);
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(width);
  }
  await page.locator('#files-btn').tap();
  await expect(page.locator('.creation-row strong')).toHaveCount(2);
  await page.locator('.creation-row').filter({ has: page.getByText(title, { exact: true }) }).locator('.open-card').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(original);
});
