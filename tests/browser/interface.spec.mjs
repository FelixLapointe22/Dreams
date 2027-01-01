import { test, expect } from '@playwright/test';
import { exportProject, openFixture, openSettings, useTablet } from './project.mjs';
import { observeView, view, viewReady } from './view.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(error => error.message)).toEqual([]));
const tap = (page, selector) => page.locator(selector).tap();
const restore = page => page.getByRole('button', { name: 'Afficher l’interface' });
const canvas = page => page.locator('#viewport-container canvas');
const capture = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });

test('quick settings clear the scene, preserve the view and leave a single accessible edge tab', async ({ page }, info) => {
  await observeView(page);
  await page.goto('/?scene=pyramide-du-soleil');
  await useTablet(page);
  await tap(page, '#mode-assembly-btn');
  const initial = await viewReady(page);
  await tap(page, '#settings-btn');
  await expect(page.locator('[data-pages=quickSettings] button')).toHaveText([
    'Recentrer la vue', 'Masquer l’interfaceH', 'Vol libreF', 'Point de départP', 'Tous les réglages',
  ]);
  await capture(page, info, 'masquer-interface');
  await tap(page, '#quick-hide');
  await expect(page.getByRole('button')).toHaveCount(1);
  await expect(restore(page)).toBeVisible();
  await expect(canvas(page)).toBeVisible();
  await expect(page.locator('#studio-sidebar')).toHaveJSProperty('hidden', true);
  await capture(page, info, 'afficher-interface');
  expect(await view(page)).toEqual(initial);
  for (const [width, height] of [[1194, 834], [834, 1194], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const tab = await restore(page).boundingBox();
    expect(tab).toMatchObject({ x: width - 44, width: 44, height: 44 });
    expect(tab.y).toBeLessThan(32);
  }
  await restore(page).tap({ position: { x: 3, y: 20 } });
  await expect(page.locator('#settings-btn')).toBeFocused();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await expect(page.locator('#mode-assembly-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-finger=view]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(page.locator('#unpossess-btn')).toBeHidden();
  await expect.poll(() => view(page)).toEqual(initial);
});

test('H ignores repeats, fields and modifiers and preserves history, guides and the folded palette', async ({ page }) => {
  await openFixture(page);
  await useTablet(page);
  await openSettings(page);
  await tap(page, '#thermometer-hud summary');
  await page.locator('#show-stats').check();
  await tap(page, '#close-sheet');
  await expect(page.locator('#live-stats')).toBeVisible();
  await tap(page, '#fold-palette');
  await page.mouse.click(589, 424);
  await tap(page, '#undo-btn');
  for (const key of ['g', 'm']) await page.keyboard.press(key);
  const guides = page.locator('#guide-grid-btn, #guide-mirror-btn');
  const readGuides = () => guides.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-pressed')));
  const before = await readGuides();
  await page.keyboard.press('Shift+h');
  await expect(restore(page)).toBeHidden();
  await page.keyboard.down('h');
  await page.keyboard.down('h');
  await page.keyboard.up('h');
  await expect(restore(page)).toBeFocused();
  await expect(page.locator('#live-stats')).toBeHidden();
  await canvas(page).focus();
  for (const key of ['Tab', 'g', 'm', '2', 'f', 'p', 'Control+o', 'Control+y']) await page.keyboard.press(key);
  await expect(restore(page)).toBeVisible();
  await restore(page).press('Space');
  await expect(canvas(page)).toBeFocused();
  await expect(page.locator('#live-stats')).toBeVisible();
  await expect(page.locator('#mode-sculpt-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rail-actions')).toBeHidden();
  expect(await readGuides()).toEqual(before);
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
  await expect(page.locator('#redo-btn')).toBeEnabled();
  await tap(page, '#redo-btn');
  await expect(page.locator('#project-btn')).toHaveClass(/dirty/);
  await tap(page, '#project-btn');
  await tap(page, '#project-save');
  await page.locator('#project-name').fill('');
  await page.locator('#project-name').pressSequentially('Horus');
  await expect(page.locator('#project-name')).toHaveValue('Horus');
  await tap(page, '#close-files');
  await expect(restore(page)).toBeHidden();
  for (const key of ['f', 'p']) {
    await page.keyboard.press(key);
    await page.keyboard.press('h');
    await expect(restore(page)).toBeHidden();
    await page.keyboard.press('Escape');
  }
  await tap(page, '#possess-play-btn');
  await page.keyboard.press('h');
  await expect(page.locator('#unpossess-btn')).toBeVisible();
});

test('observation routes one or two fingers to the camera, ignores Pencil edits and cancels an outside release', { tag: '@cdp' }, async ({ page }) => {
  await observeView(page);
  await openFixture(page);
  await tap(page, '[data-finger=draw]');
  const initial = await viewReady(page);
  const original = await exportProject(page);
  const device = await page.context().newCDPSession(page);
  const pen = (type, x, y) => device.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, pointerType: 'pen', x, y, button: 'left',
    buttons: type === 'Released' ? 0 : 1, force: type === 'Released' ? 0 : .5,
  });
  const touch = (type, ...points) => device.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
  });
  await page.keyboard.press('h');
  await pen('Pressed', 535, 424);
  await pen('Moved', 651, 424);
  await pen('Released', 651, 424);
  await page.touchscreen.tap(589, 424);
  expect(await view(page)).toEqual(initial);
  await touch('Start', [1180, 31]);
  await touch('Move', [940, 260]);
  await touch('End');
  await expect(restore(page)).toBeVisible();
  await touch('Start', [1010, 58]);
  await touch('Move', [1180, 31]);
  await touch('End');
  await expect(restore(page)).toBeVisible();
  await expect.poll(() => view(page)).not.toEqual(initial);
  await touch('Start', [500, 418], [720, 414]);
  const orbit = await view(page);
  await touch('Move', [468, 452], [794, 441]);
  await expect.poll(() => view(page)).not.toEqual(orbit);
  await page.setViewportSize({ width: 1180, height: 820 });
  await touch('End');
  await expect(restore(page)).toBeVisible();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const moved = await view(page);
  await pen('Pressed', 1160, 34);
  await pen('Released', 1160, 34);
  await expect(restore(page)).toBeHidden();
  await expect(page.locator('[data-finger=draw]')).toHaveAttribute('aria-pressed', 'true');
  expect(await view(page)).toEqual(moved);
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#settings-btn').tap();
  await page.locator('#quick-reset').tap();
  await pen('Pressed', 590, 424);
  await page.keyboard.press('h');
  await pen('Released', 600, 424);
  await expect(page.locator('#undo-btn')).toBeEnabled();
  await expect(restore(page)).toBeHidden();
});

test('logic selection, lights and connections survive observation', async ({ page }, info) => {
  await openFixture(page);
  await openSettings(page);
  if (!await page.locator('#scene-lights').isVisible()) await tap(page, '#toggle-atmo-btn');
  await tap(page, '#scene-lights');
  await tap(page, '#add-spot');
  await page.touchscreen.tap(610, 427);
  await tap(page, '#close-sheet');
  await tap(page, '#mode-logic-btn');
  if (!await page.locator('#logic-selection').isVisible()) await tap(page, '#mode-logic-btn');
  await page.locator('#logic-selection').selectOption('sensor');
  await tap(page, '#close-sheet');
  const before = await exportProject(page);
  await capture(page, info, 'logique-avant');
  await page.keyboard.press('h');
  await expect(restore(page)).toBeFocused();
  await capture(page, info, 'logique-sans-outils');
  await restore(page).press('Enter');
  await expect(page.locator('#logic-selection')).toHaveValue('sensor');
  await capture(page, info, 'logique-apres');
  expect(await exportProject(page)).toEqual(before);
});

test('editing detail is a local preference and does not modify the open scene', async ({ page }, info) => {
  await page.goto('/?scene=scene-vierge');
  const slider = page.locator('#slider-edit-quality');
  const open = async () => {
    await openSettings(page);
    if (!await page.locator('#thermometer-hud').evaluate(node => node.open)) await tap(page, '#thermometer-hud summary');
    await expect(slider).toBeVisible();
  };
  await open();
  await expect(slider).toHaveAttribute('aria-valuetext', 'Auto');
  await slider.focus();
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Fluide');
  await tap(page, '#close-sheet');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.reload();
  await open();
  await expect(slider).toHaveAttribute('aria-valuetext', 'Fluide');
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Intégral');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Auto');
  await slider.scrollIntoViewIfNeeded();
  await capture(page, info, 'detail-edition');
  await tap(page, '#close-sheet');
  await expect(page.locator('#undo-btn')).toBeDisabled();
});
