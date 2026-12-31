import { test, expect } from '@playwright/test';
import { openFixture, download, exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await page.locator('#project-btn').tap();
  await page.locator('#project-new').click();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('the fine end of the rail, sheet and shortcuts reach the same radius and step back out', async ({ page }) => {
  const label = page.locator('#radius-btn');
  const rail = page.locator('#rail-radius');
  const box = await rail.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 2);
  await expect(label).toHaveText('0,01');
  await label.tap();
  await expect(page.locator('#radius-minus')).toBeDisabled();
  await page.locator('#radius-plus').tap();
  await expect(label).toHaveText('0,02');
  await expect(page.locator('#slider-radius')).toHaveValue('0.02');
  await page.locator('#radius-input').fill('0,03');
  await page.locator('#radius-input').press('Enter');
  await expect(label).toHaveText('0,03');
  await page.locator('#close-sheet').tap();
  for (const [key, value] of [['[', '0,02'], ['[', '0,01'], [']', '0,02']]) {
    await page.keyboard.press(key);
    await expect(label).toHaveText(value);
  }
  await page.mouse.move(597, 420);
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 80);
  await expect(label).toHaveText('0,01');
  await page.mouse.wheel(0, -80);
  await page.keyboard.up('Shift');
  await expect(label).toHaveText('0,02');
  await label.tap();
  await page.locator('#radius-reset').tap();
  await expect(label).toHaveText('0,46');
  await expect(rail).toHaveValue('50');
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('a fast 0.01 line survives projection and undo. Air painting also keeps its fine samples', { tag: '@cdp' }, async ({ page }) => {
  const before = await exportProject(page);
  await page.locator('#rail-radius').press('Home');
  await expect(page.locator('#radius-btn')).toHaveText('0,01');
  const device = await page.context().newCDPSession(page);
  const draw = async y => {
    for (const [type, x, buttons] of [['mousePressed', 535, 1], ['mouseReleased', 650, 0]]) {
      await device.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons });
    }
  };
  await draw(149);
  const after = await exportProject(page);
  const marks = after.sculptEdits.slice(before.sculptEdits.length);
  expect(marks.length).toBeGreaterThan(80);
  expect(marks.every(p => p.scale.every(v => v === .01))).toBe(true);
  expect(distance(marks[0].position, marks.at(-1).position)).toBeGreaterThan(1);
  for (let i = 1; i < marks.length; i++) {
    expect(distance(marks[i - 1].position, marks[i].position)).toBeLessThan(.016);
  }
  await openFiles(page);
  const splats = await download(page, 'splat');
  await page.locator('#close-files').tap();
  for (const p of [marks[0], marks[Math.floor(marks.length / 2)], marks.at(-1)]) {
    let count = 0;
    for (let i = 0; i < splats.length; i += 32) {
      const point = [splats.readFloatLE(i), splats.readFloatLE(i + 4), splats.readFloatLE(i + 8)];
      if (distance(point, p.position) < .016) count++;
    }
    expect(count).toBeGreaterThan(8);
  }
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(after);
  await page.locator('#mode-paint-btn').tap();
  await page.locator('#palette [data-snap=air]').tap();
  await draw(250);
  const samples = (await exportProject(page)).paintStrokes.at(-1).samples;
  expect(samples.length).toBeGreaterThan(200);
  expect(samples.every(s => Math.abs(s.radius - .0034) < 1e-7)).toBe(true);
  for (let i = 1; i < samples.length; i++) {
    expect(distance(samples[i - 1].position, samples[i].position)).toBeLessThan(.006);
  }
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(after);
});

test('a touch in the object workshop adds a hairline detail that can also be carved', async ({ page }, info) => {
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#new-object-btn').tap();
  await page.locator('#object-name').fill('Médaillon');
  await page.touchscreen.tap(597, 417);
  await page.mouse.move(597, 417);
  await page.mouse.wheel(0, -260);
  await page.locator('#rail-radius').press('Home');
  await expect(page.locator('#radius-btn')).toHaveText('0,01');
  const draw = async y => {
    await page.mouse.move(555, y);
    await page.mouse.down();
    await page.mouse.move(639, y, { steps: 5 });
    await page.mouse.up();
  };
  await draw(393);
  await page.locator('#op-sub-btn').tap();
  await draw(441);
  await page.mouse.move(890, 441);
  await page.screenshot({ path: info.outputPath('medaillon.png'), animations: 'disabled' });
  await page.locator('#finish-object-btn').tap();
  await expect(page.locator('#edit-object-btn')).toBeVisible();
  const doc = await exportProject(page);
  const marks = doc.objects[0].sculptEdits;
  expect(marks[0].scale[0]).toBe(.46);
  expect(marks.slice(1).every(m => m.scale[0] === .01 && m.blend < .01)).toBe(true);
  for (const op of ['add', 'sub']) expect(marks.filter(m => m.op === op).length).toBeGreaterThan(10);
  await page.locator('#edit-object-btn').tap();
  await expect(page.locator('#finish-object-btn')).toBeVisible();
  await page.locator('#cancel-object-btn').tap();
  await expect(page.locator('#edit-object-btn')).toBeVisible();
  expect(await exportProject(page)).toEqual(doc);
});
