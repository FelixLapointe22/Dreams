import { useTablet, openSettings } from './project.mjs';
import { test, expect } from '@playwright/test';
import { observeView, view, viewReady } from './view.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await observeView(page);
  await page.goto('/?scene=scene-vierge');
  await useTablet(page);
  await expect(page.locator('#fold-palette')).toBeVisible();
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

function control(page, name) {
  const block = page.locator('#' + name + '-control');
  return {
    block, input: block.getByRole('slider'), button: block.getByRole('button'),
    icon: block.locator('button img'), grip: block.locator('.rail-grip'),
    bubble: block.locator('.rail-bubble'), well: block.locator('.rail-well'),
  };
}

async function hold(page, grip) {
  const b = await grip.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
}

test('brush rails keep separate targets, stable icons and the exact keyboard and sheet values', async ({ page }) => {
  const palette = await page.locator('#palette').boundingBox();
  expect(palette).toMatchObject({ width: 54, height: 556 });
  for (const [key, label, lowest, highest, reset] of [
    ['radius', 'Rayon du pinceau', '0,01', '2,20', '0,46'],
    ['pressure', 'Pression de sculpture', '10 %', '100 %', '100 %'],
  ]) {
    const { block, input, button, icon, grip, well, bubble } = control(page, key);
    const box = await block.boundingBox();
    expect(box).toMatchObject({ width: 54, height: 122 });
    expect(await well.boundingBox()).toEqual({ x: box.x + 9, y: box.y + 5, width: 36, height: 92 });
    expect(await grip.boundingBox()).toMatchObject({ x: box.x + 14, width: 26, height: 6 });
    const marker = await icon.boundingBox();
    expect(marker).toMatchObject({ width: 14, height: 14 });
    expect(await icon.evaluate(el => el.naturalWidth)).toBe(14);
    await expect(input).toHaveAccessibleName(label);
    await expect(input).toHaveAttribute('aria-orientation', 'vertical');
    await expect(bubble).toBeHidden();
    const track = await input.boundingBox();
    const target = await button.boundingBox();
    for (const b of [track, target]) {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
    expect(track.y + track.height).toBeLessThanOrEqual(target.y);
    for (const [command, value] of [['Home', lowest], ['ArrowUp', key === 'radius' ? '0,02' : '11 %'], ['End', highest]]) {
      await input.press(command);
      await expect(input).toHaveAttribute('aria-valuetext', value);
      await expect(button).toHaveText(value);
      await expect(button).toHaveAccessibleName(new RegExp(value));
      expect(await icon.boundingBox()).toEqual(marker);
    }
    // The button starts exactly at the end of the native rail. A fingertip
    // just below the thumb can still snap to it in Chromium. Check the exact
    // boundary with hit testing and tap either side with a finger.
    await page.touchscreen.tap(box.x + 27, track.y + track.height - 2);
    await expect(button).toHaveText(lowest);
    await expect(page.locator('#studio-sidebar')).toBeHidden();
    const boundary = await page.evaluate(({ x, y }) =>
      [-1, 1].map(dy => document.elementFromPoint(x, y + dy)?.closest('input, button')?.id),
      { x: box.x + 27, y: target.y });
    expect(boundary).toEqual(['rail-' + key, key + '-btn']);
    await page.touchscreen.tap(box.x + 27, target.y + 6);
    await expect(page.locator('#slider-' + key)).toBeVisible();
    await expect(page.locator('#slider-' + key)).toHaveAttribute('aria-valuetext', lowest);
    await page.locator('#' + key + '-reset').tap();
    await expect(button).toHaveText(reset);
    await page.locator('#close-sheet').tap();
  }
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
});

test('brush rails follow the grip in both layouts and never move the camera or sculpt', async ({ page }, info) => {
  const initial = await viewReady(page);
  const radius = control(page, 'radius');
  const pressure = control(page, 'pressure');
  for (const right of [false, true]) {
    if (right) {
      await openSettings(page);
      await page.locator('[data-side=right]').tap();
      await page.locator('#close-sheet').tap();
      await page.setViewportSize({ width: 834, height: 1194 });
    }
    for (const [rail, other, height, tip, color] of [
      [radius, pressure, 106, 53, 'rgb(255, 188, 126)'],
      [pressure, radius, 60, 18, 'rgb(157, 231, 220)'],
    ]) {
      const { input, block, grip, bubble, button } = rail;
      const before = await other.input.inputValue();
      const track = await input.boundingBox();
      const box = await block.boundingBox();
      await hold(page, grip);
      await expect(bubble).toBeVisible();
      await expect(grip).toHaveCSS('background-color', color);
      await expect(other.bubble).toBeHidden();
      if (!right) await page.screenshot({ path: info.outputPath(rail === radius ? 'rayon.png' : 'pression.png'), animations: 'disabled' });
      let last = -1;
      for (const y of [track.height - 1, 55, 40, 2]) {
        await page.mouse.move(track.x + track.width / 2, track.y + y, { steps: 3 });
        const value = Number(await input.inputValue());
        expect(value).toBeGreaterThan(last);
        last = value;
        const b = await bubble.boundingBox();
        expect(b).toMatchObject({ width: 142, height });
        expect(b.y + tip).toBeCloseTo((await grip.boundingBox()).y + 3, 1);
        expect(right ? b.x + b.width : b.x).toBe(right ? box.x - 12 : box.x + box.width + 12);
        await expect(bubble.locator('strong')).toHaveText((await button.textContent()).trim());
        await expect(other.input).toHaveValue(before);
      }
      await page.mouse.move(389, 430);
      await page.mouse.up();
      await expect(bubble).toBeHidden();
    }
  }
  expect(await view(page)).toEqual(initial);
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('brush rails show the selected pigment, fine radius, exact gauge and short-window fallbacks', async ({ page }) => {
  const radius = control(page, 'radius');
  const pressure = control(page, 'pressure');
  await page.locator('#color-btn').tap();
  await page.locator('#swatch-btn-5').tap();
  await page.locator('#close-sheet').tap();
  const sphere = radius.bubble.locator('canvas');
  expect(await sphere.evaluate(c => c.width >= 60 * devicePixelRatio)).toBe(true);
  await expect(sphere).toHaveAttribute('data-preview', '#4a86b8');
  for (const [value, text] of [['25', '0,08'], ['50', '0,46']]) {
    await radius.input.fill(value);
    await expect(radius.button).toHaveText(text);
    await hold(page, radius.grip);
    await expect(radius.button).toHaveText(text);
    await expect(sphere).toBeVisible();
    expect((await sphere.boundingBox()).width).toBeCloseTo(value === '25' ? 30 : 52, 0);
    await page.mouse.up();
  }
  await pressure.input.fill('0.35');
  await hold(page, pressure.grip);
  await expect(pressure.bubble.locator('strong')).toHaveText('35 %');
  const gauge = pressure.bubble.locator('.rail-gauge i');
  expect(await gauge.evaluateAll(items => items.map(i => getComputedStyle(i).getPropertyValue('--fill').trim())))
    .toEqual(['100%', '100%', '100%', '50%', '0%', '0%', '0%', '0%', '0%', '0%']);
  await page.mouse.up();
  // The iPad wrapper sends blur as soon as another app takes focus.
  await hold(page, pressure.grip);
  await expect(pressure.bubble).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(pressure.bubble).toBeHidden();
  await page.mouse.up();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.locator('#mode-paint-btn').tap();
  await expect(pressure.block).toBeHidden();
  await expect(radius.button).toHaveText('0,46');
  await page.locator('#mode-sculpt-btn').tap();
  await page.setViewportSize({ width: 900, height: 600 });
  await expect(pressure.input).toBeHidden();
  await pressure.button.tap();
  await expect(page.locator('#slider-pressure')).toHaveValue('0.35');
  await page.locator('#close-sheet').tap();
  await page.locator('#fold-palette').tap();
  await expect(radius.block).toBeHidden();
  await page.locator('#fold-palette').tap();
  await expect(radius.input).toBeVisible();
  await page.setViewportSize({ width: 800, height: 480 });
  await expect(page.locator('#compact-tool')).toBeVisible();
});

test('brush rails dismiss the bubble on touch interruption', { tag: '@cdp' }, async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const { input, bubble } = control(page, 'radius');
  const box = await input.boundingBox();
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', { x: box.x + box.width / 2, y: box.y + 51 });
  await expect(bubble).toBeVisible();
  await touch('touchMove', { x: box.x + box.width / 2, y: box.y + 21 });
  await expect(input).toHaveAttribute('aria-valuetext', '2,20');
  await touch('touchCancel');
  await expect(bubble).toBeHidden();
  await touch('touchStart', { x: box.x + box.width / 2, y: box.y + 52 });
  await expect(bubble).toBeVisible();
  await touch('touchEnd');
  await expect(bubble).toBeHidden();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('a pen can leave the thin grip and keep adjusting without drawing', { tag: '@cdp' }, async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const initial = await viewReady(page);
  const pen = (type, x, y) => cdp.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, x, y, pointerType: 'pen', button: 'left',
    buttons: type === 'Released' ? 0 : 1, force: type === 'Released' ? 0 : .55,
  });
  for (const [name, value] of [['radius', '25'], ['pressure', '0.55']]) {
    const { input, grip, bubble } = control(page, name);
    await input.fill(value);
    const { x, y } = await grip.boundingBox();
    await pen('Pressed', x + 13, y + 3);
    await expect(input).toHaveValue(value);
    await pen('Moved', x + 13, y - 5);
    const next = Number(await input.inputValue());
    expect(next).toBeGreaterThan(Number(value));
    await pen('Moved', x + 159, y - 18);
    expect(Number(await input.inputValue())).toBeGreaterThan(next);
    await expect(bubble).toBeVisible();
    await pen('Released', x + 159, y - 18);
    await expect(bubble).toBeHidden();
    await expect(page.locator('#studio-sidebar')).toBeHidden();
  }
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await view(page)).toEqual(initial);
});
