import { test, expect } from '@playwright/test';
import { exportProject } from './project.mjs';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const { getUniformLocation, uniformMatrix4fv } = proto;
    const view = new WeakSet();
    proto.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'viewMatrix') view.add(location);
      return location;
    };
    proto.uniformMatrix4fv = function (location, transpose, data, ...rest) {
      if (view.has(location)) window.lastView = Array.from(data).map(n => Math.round(n * 1000) + 0);
      return uniformMatrix4fv.call(this, location, transpose, data, ...rest);
    };
    window.pad = {
      index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { writable: true, value: () => [window.pad] });
  });
  await page.goto('/');
  await page.locator('[data-scene="jardin-des-orbes"] .open-card').click();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await expect.poll(() => view(page)).toHaveLength(16);
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

const view = page => page.evaluate(() => window.lastView);
const axes = (page, ...values) => page.evaluate(next => { window.pad.axes = next; }, values);
const button = (page, index, value) => page.evaluate(([i, n]) => {
  window.pad.buttons[i] = { pressed: n > 0, value: n };
}, [index, value]);
const frames = (page, count = 4) => page.evaluate(async n => {
  for (let i = 0; i < n; i++) await new Promise(resolve => requestAnimationFrame(resolve));
}, count);
/** Wait for the damped orbit to come to rest. */
async function settled(page) {
  let last;
  await expect.poll(async () => {
    const previous = last;
    await frames(page);
    last = await view(page);
    return JSON.stringify(last) === JSON.stringify(previous);
  }).toBe(true);
  return last;
}

test('in the editor the gamepad moves the camera and no button edits the scene', async ({ page }) => {
  const original = await exportProject(page);
  await frames(page);
  let last = await settled(page);
  await page.mouse.move(720, 430); // A visible brush must not become a gamepad cursor.
  for (const index of [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15]) {
    await button(page, index, 1);
    await frames(page, 2);
    await button(page, index, 0);
    await frames(page, 2);
  }
  await expect(page.locator('#editor-mode-nav')).toBeVisible();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await settled(page)).toEqual(last);

  const move = async (start, stop) => {
    await start();
    await expect.poll(() => view(page)).not.toEqual(last);
    await stop();
    last = await settled(page);
  };
  const rest = () => axes(page, 0, 0, 0, 0);
  await move(() => axes(page, 0, 0, 1, 0), rest);
  await move(() => axes(page, -1, 0, 0, 0), rest);
  await move(() => button(page, 7, 1), () => button(page, 7, 0));
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(original);
});

test('leaving the game with the stick held restores the editing view without drifting', async ({ page }) => {
  await frames(page);
  const editor = await settled(page);
  await page.locator('#possess-play-btn').click();
  await axes(page, 0, -1, 0, 0);
  await expect.poll(() => view(page)).not.toEqual(editor);
  await button(page, 1, 1);
  await expect(page.locator('#editor-mode-nav')).toBeVisible();
  await button(page, 1, 0);
  await frames(page, 10);
  expect(await view(page)).toEqual(editor);
  await axes(page, 0, 0, 0, 0);
  await frames(page);
  await axes(page, 0, -1, 0, 0);
  await expect.poll(() => view(page)).not.toEqual(editor);
});

test('opening the gallery suspends the sticks even though the render loop stops', async ({ page }) => {
  const before = await settled(page);
  await page.locator('#project-btn').click();
  await page.locator('#files-btn').click();
  await expect(page.locator('#files-dialog')).toBeVisible();
  await axes(page, 1, 0, 1, 0);
  await page.locator('#close-files').click();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await frames(page, 10);
  expect(await view(page)).toEqual(before);
  await axes(page, 0, 0, 0, 0);
  await frames(page);
  await axes(page, 1, 0, 1, 0);
  await expect.poll(() => view(page)).not.toEqual(before);
});

test('a stroke in progress holds the camera still', async ({ page }) => {
  await page.keyboard.press('2');
  await frames(page);
  const before = await settled(page);
  await page.mouse.move(640, 430);
  await page.mouse.down();
  await page.mouse.move(700, 440, { steps: 4 });
  await axes(page, 1, 0, 1, 0);
  await frames(page, 10);
  expect(await view(page)).toEqual(before);
  await page.mouse.up();
  await axes(page, 0, 0, 0, 0);
  await expect(page.locator('#undo-btn')).toBeEnabled();
});

test('a stick held while entering the game does not shift the view restored afterwards', async ({ page }) => {
  await frames(page);
  await settled(page);
  await axes(page, 0, 0, 1, 0);
  await frames(page, 6);
  const before = await page.locator('#possess-play-btn').evaluate(el => {
    // Capture the last rendered editing frame, before the game takes over.
    const view = window.lastView;
    el.click();
    return view;
  });
  await axes(page, 0, 0, 0, 0);
  await expect.poll(() => view(page)).not.toEqual(before);
  await page.locator('#unpossess-btn').click();
  await expect.poll(() => view(page)).toEqual(before);
  await frames(page, 30);
  expect(await view(page)).toEqual(before);
});

test('ending a free flight with the stick pushed does not slide the orbit', async ({ page }) => {
  await frames(page);
  await settled(page);
  await page.keyboard.press('f');
  await frames(page);
  await axes(page, 0, -1, 0, 0);
  await frames(page, 6);
  await page.keyboard.press('f');
  await frames(page);
  const landed = await view(page);
  await frames(page, 10);
  expect(await view(page)).toEqual(landed);
});

test('a page left for another window ignores the gamepad, and buttons held in a pause do nothing on return', async ({ page }) => {
  await frames(page);
  const start = await settled(page);
  const leave = away => page.evaluate(gone => {
    // App interruptions can leave WKWebView with document focus.
    document.hasFocus = () => true;
    window.dispatchEvent(new Event(gone ? 'blur' : 'focus'));
  }, away);
  await leave(true);
  await axes(page, 0, 0, 1, 0);
  await frames(page, 10);
  expect(await view(page)).toEqual(start);
  await axes(page, 0, 0, 0, 0);
  await leave(false);
  await page.locator('#possess-play-btn').click();
  await leave(true);
  await expect(page.locator('#pause-menu')).toBeVisible();
  await button(page, 9, 1);
  await frames(page);
  await expect(page.locator('#pause-menu')).toBeVisible();
  await button(page, 9, 0);
  await leave(false);
  await button(page, 1, 1);
  await frames(page);
  await button(page, 9, 1);
  await expect(page.locator('#pause-menu')).toBeHidden();
  await frames(page, 6);
  await expect(page.locator('#play-hud-banner')).toBeVisible();
  await button(page, 1, 0);
  await frames(page);
  await button(page, 1, 1);
  await expect(page.locator('#editor-mode-nav')).toBeVisible();
});

for (const profile of ['classic', 'tablet']) {
  test.describe('iPad, ' + profile + ' profile', () => {
    test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

    test('late detection, another slot after a reconnection and a pause in the background', async ({ page }) => {
      if (profile === 'tablet') await page.locator('#quick-pencil').tap();
      // Safari lists nothing until a button is pressed. An accessory comes first.
      await page.evaluate(() => {
        const remote = { index: 0, connected: true, mapping: '', axes: [1, 1], buttons: [] };
        window.slots = [];
        navigator.getGamepads = () => window.slots;
        window.attach = slot => {
          window.slots = [remote];
          window.slots[slot] = window.pad;
        };
      });
      await axes(page, 0, 0, 1, 0);
      const start = await settled(page);
      await axes(page, 0, 0, 0, 0);
      await page.evaluate(() => window.attach(1));
      await frames(page);
      await axes(page, 0, 0, 1, 0);
      await expect.poll(() => view(page)).not.toEqual(start);
      // Lost with the stick pushed, then back in another slot still pushed.
      await page.evaluate(() => { window.slots = [null, null]; });
      const lost = await settled(page);
      await page.evaluate(() => window.attach(2));
      await frames(page, 10);
      expect(await view(page)).toEqual(lost);
      await axes(page, 0, 0, 0, 0);

      // Forward in play follows the camera. The duration of the test runner's
      // orbit above varies, so restore the path through both orbs before play.
      await page.locator('#settings-btn').tap();
      if (!await page.locator('#camera-settings').evaluate(el => el.open)) {
        await page.locator('#camera-settings summary').tap();
      }
      await page.locator('#reset-view-btn').tap();
      await expect.poll(() => view(page)).toEqual(start);
      await page.locator('#possess-play-btn').tap();
      await axes(page, 0, -1, 0, 0);
      await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
      await axes(page, 0, 0, 0, 0);
      // An accessory left behind in the first slot is not a fresh exit.
      await page.evaluate(() => {
        const remote = window.slots[0];
        remote.buttons = [{ pressed: false }, { pressed: true }];
        window.slots = [remote];
      });
      await frames(page, 6);
      await expect(page.locator('#play-hud-banner')).toBeVisible();
      await page.evaluate(() => window.attach(1));
      await frames(page);
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await expect(page.locator('#pause-menu')).toBeVisible();
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await frames(page);
      for (const paused of [false, true, false]) {
        await button(page, 9, 1);
        await expect(page.locator('#pause-menu')).toBeVisible({ visible: paused });
        await button(page, 9, 0);
        await frames(page);
      }
      await button(page, 1, 1);
      await expect(page.locator('#editor-mode-nav')).toBeVisible();
      await expect.poll(() => view(page)).toEqual(start);
      await expect(page.locator('#undo-btn')).toBeDisabled();
    });
  });
}
