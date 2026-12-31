import { test, expect } from '@playwright/test';
import { openFixture, exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

const point = page => page.locator('#spawn-position input').evaluateAll(inputs =>
  inputs.map(input => Number(input.value.replace(',', '.'))));
const capture = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.png') });

test('place on the surface, move freely, cancel or commit in one edit, and restore after a checkpoint', async ({ page, browserName }, info) => {
  const original = await exportProject(page);
  await page.keyboard.press('s'); // Surface placement is independent of brush snap.
  await capture(page, info, 'studio');
  await page.locator('#settings-btn').click();
  await page.locator('#spawn-btn').click();
  await expect(page.locator('#spawn-panel')).toBeVisible();
  expect(await point(page)).toEqual(original.spawnPoint);
  await capture(page, info, 'depart');
  await page.mouse.click(565, 432);
  const picked = await point(page);
  expect(picked).not.toEqual(original.spawnPoint);
  expect(picked[1]).toBeCloseTo(.53, 1);
  await page.mouse.click(1050, 120);
  expect(await point(page)).toEqual(picked);
  await expect(page.locator('#spawn-hint')).toContainText('Aucune surface');
  await page.locator('#spawn-free').click();
  await expect(page.locator('#spawn-hint')).toContainText('Glissez');
  await page.mouse.click(660, 206);
  expect((await point(page))[1]).toBeGreaterThan(picked[1] + 1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);

  await page.keyboard.press('p');
  await page.keyboard.press('Tab');
  // WebKit's default tab order skips buttons. The placement panel owns
  // focus in either engine and Tab must not transfer control to the game.
  await expect(page.locator(browserName === 'webkit' ? '#spawn-x' : '#spawn-center')).toBeFocused();
  await expect(page.locator('#play-hud-banner')).toBeHidden();
  await page.locator('#spawn-x').fill('1e999');
  await expect(page.locator('#spawn-apply')).toBeDisabled();
  await page.locator('#spawn-x').fill('-0,22');
  await page.locator('#spawn-y').fill('0.54');
  await page.locator('#spawn-z').fill('0,20');
  await page.locator('#spawn-center').click();
  await capture(page, info, 'personnage');
  await page.locator('#spawn-apply').click();
  const changed = { ...original, spawnPoint: [-.22, .54, .2] };
  expect(await exportProject(page)).toEqual(changed);
  await page.locator('#possess-play-btn').click();
  await expect(page.locator('#settings-btn')).toBeHidden();
  await expect(page.locator('#play-checkpoint')).toBeVisible();
  await page.keyboard.press('r');
  await page.locator('#unpossess-btn').click();
  expect(await exportProject(page)).toEqual(changed);
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(original);
  await page.keyboard.press('p');
  await page.locator('#spawn-cancel').click();
  await page.locator('#redo-btn').click();
  expect(await exportProject(page)).toEqual(changed);
});

test('a pinch rolls back a touch aim and the committed position reloads from JSON', { tag: '@cdp' }, async ({ page }) => {
  const original = await exportProject(page);
  await page.locator('#settings-btn').tap();
  await page.locator('#spawn-btn').tap();
  await page.touchscreen.tap(578, 433);
  const first = await point(page);
  expect(first).not.toEqual(original.spawnPoint);
  const session = await page.context().newCDPSession(page);
  const touch = (type, ...points) => session.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y })),
  });
  await touch('Start', [675, 429]);
  await expect.poll(() => point(page)).not.toEqual(first);
  await touch('Start', [675, 429], [796, 470]);
  await touch('Move', [642, 429], [836, 470]);
  await touch('End');
  expect(await point(page)).toEqual(first);
  const before = await page.locator('#spawn-marker').boundingBox();
  await page.locator('#spawn-view').tap();
  await touch('Start', [514, 324]);
  await touch('Move', [575, 324]);
  await touch('End');
  await expect.poll(async () => Math.abs((await page.locator('#spawn-marker').boundingBox()).x - before.x))
    .toBeGreaterThan(2);
  expect(await point(page)).toEqual(first);
  await page.locator('#spawn-apply').tap();
  const updated = await exportProject(page);
  updated.spawnPoint.forEach((n, i) => expect(n).toBeCloseTo(first[i], 3));
  expect(updated.sculptEdits).toEqual(original.sculptEdits);
  await page.locator('#undo-btn').click();
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'start.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(updated)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.keyboard.press('p');
  expect(await point(page)).toEqual(first);
  await page.keyboard.press('Enter');
  await expect(page.locator('#spawn-panel')).toBeHidden();
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('flight changes the viewpoint without drawing, keeps the view and returns to normal shortcuts', async ({ page }, info) => {
  const original = await exportProject(page);
  const marker = page.locator('#spawn-marker');
  await page.keyboard.press('p');
  const before = await marker.boundingBox();
  await page.keyboard.press('Escape');
  await page.keyboard.press('f');
  await expect(page.locator('#flight-panel')).toBeVisible();
  await expect(page.locator('#palette')).toBeHidden();
  await capture(page, info, 'vol');
  await page.mouse.move(590, 439);
  await page.mouse.down();
  await page.mouse.move(635, 454, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.down('s');
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(150);
  await page.keyboard.up('s');
  await page.keyboard.press('f');
  await page.keyboard.press('p');
  const after = await marker.boundingBox();
  expect(Math.abs(before.x - after.x)).toBeGreaterThan(50);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(page.locator('#play-hud-banner')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('p');
  expect((await marker.boundingBox()).x).toBeCloseTo(after.x, 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('2');
  await expect(page.locator('#palette [data-snap=surface]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
});

test('small screens expose both tools and allow flying, turning and ascending together', { tag: '@cdp' }, async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#settings-btn').tap();
  await page.locator('#spawn-btn').tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await capture(page, info, 'depart-mobile');
  for (const width of [320, 480, 768, 850, 834]) {
    await page.setViewportSize({ width, height: 800 });
    const form = page.locator('#spawn-form');
    expect(await form.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.locator('#spawn-cancel').tap();
  await page.locator('#settings-btn').tap();
  await page.locator('#fly-btn').tap();
  const stick = await page.locator('#flight-stick').boundingBox();
  const up = await page.locator('#flight-up').boundingBox();
  const session = await page.context().newCDPSession(page);
  const a = { x: stick.x + stick.width / 2, y: stick.y + 12, id: 1 };
  const b = { x: 460, y: 325, id: 2 };
  const c = { x: up.x + 25, y: up.y + 25, id: 3 };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, b, c] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [a, { ...b, x: 499 }, c] });
  await expect(page.locator('#flight-stick div')).not.toHaveCSS('transform', 'none');
  await capture(page, info, 'vol-tactile');
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#flight-stick div')).toHaveCSS('transform', 'none');
  await page.locator('#flight-finish').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(page.locator('#palette')).toBeVisible();
});

test.describe('mouse and keyboard', () => {
  test.use({ hasTouch: false });

  test('flight can end during a drag, restore the original framing and go straight into play', async ({ page }, info) => {
    await page.keyboard.press('p');
    const marker = page.locator('#spawn-marker');
    const start = await marker.boundingBox();
    await page.keyboard.press('Escape');
    await page.keyboard.press('2');
    await page.locator('#settings-btn').click();
    await page.locator('#fly-btn').click();
    await expect(page.locator('#flight-keys')).toBeVisible();
    await capture(page, info, 'vol-clavier');
    await page.mouse.move(580, 430);
    await page.mouse.down();
    await page.keyboard.press('Escape');
    await page.mouse.move(625, 450);
    await page.mouse.up();
    await page.keyboard.press('p');
    expect((await marker.boundingBox()).x).toBeCloseTo(start.x, 1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('f');
    await page.mouse.wheel(0, -400);
    await page.locator('#flight-reset').click();
    await page.mouse.click(610, 430);
    await page.keyboard.press('Tab');
    await expect(page.locator('#flight-panel')).toBeHidden();
    await expect(page.locator('#play-hud-banner')).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('p');
    expect((await marker.boundingBox()).x).toBeCloseTo(start.x, 1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#undo-btn')).toBeDisabled();
  });
});
