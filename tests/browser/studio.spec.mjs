import { test, expect } from '@playwright/test';
import { openFixture, download, exportProject, openFiles } from './project.mjs';

// Exercise the production bundle through its public controls, including workers and IndexedDB.
test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

test('sculpt and paint gestures each undo in a single step', async ({ page }) => {
  const original = await exportProject(page);
  await page.locator('#mode-sculpt-btn').click();
  await page.locator('#app-stamp-btn').click();
  await page.locator('#close-sheet').click();
  await page.mouse.click(735, 506);
  await page.locator('#mode-paint-btn').click();
  await page.mouse.move(730, 512);
  await page.mouse.down();
  await page.mouse.move(824, 528, { steps: 6 });
  await page.mouse.up();
  const edited = await exportProject(page);
  expect(edited.sculptEdits.length).toBe(original.sculptEdits.length + 1);
  expect(edited.paintStrokes.length).toBe(original.paintStrokes.length + 1);
  expect(edited.paintStrokes.at(-1).samples.length).toBeGreaterThan(1);
  await page.locator('#undo-btn').click();
  await page.keyboard.press('Control+z');
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').click();
  await page.keyboard.press('Control+Shift+z');
  expect(await exportProject(page)).toEqual(edited);
});

test('a mouse stroke between two frames reaches the release point and survives projection', { tag: '@cdp' }, async ({ page }) => {
  const before = await exportProject(page);
  // No intermediate pointermove. Use the browser input pipeline so that
  // pointer capture, button state and the actual final coordinates apply.
  const device = await page.context().newCDPSession(page);
  await device.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x: 190, y: 115, button: 'left', buttons: 1,
  });
  await device.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x: 480, y: 115, button: 'left', buttons: 0,
  });
  const after = await exportProject(page);
  const marks = after.sculptEdits.slice(before.sculptEdits.length);
  const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  expect(marks.length).toBeGreaterThan(5);
  expect(distance(marks[0].position, marks.at(-1).position)).toBeGreaterThan(2.6);
  for (let i = 1; i < marks.length; i++) {
    expect(distance(marks[i - 1].position, marks[i].position)).toBeLessThan(marks[i].scale[0]);
  }
  // The binary export waits for the projection worker. Both ends of this
  // isolated stroke must still have a surface once its preview is gone.
  await openFiles(page);
  const splats = await download(page, 'splat');
  await page.locator('#close-files').click();
  for (const mark of [marks[0], marks.at(-1)]) {
    let near = 0;
    for (let i = 0; i < splats.length; i += 32) {
      const point = [splats.readFloatLE(i), splats.readFloatLE(i + 4), splats.readFloatLE(i + 8)];
      if (distance(point, mark.position) < mark.scale[0] * 1.5) near++;
    }
    expect(near).toBeGreaterThan(10);
  }
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').click();
  expect(await exportProject(page)).toEqual(after);
});

test('a burst of mouse positions preserves the bend in a painted ribbon', { tag: '@cdp' }, async ({ page }) => {
  const before = await exportProject(page);
  await page.locator('#mode-paint-btn').click();
  await page.locator('#palette [data-snap=air]').click();
  const device = await page.context().newCDPSession(page);
  await device.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x: 180, y: 115, button: 'left', buttons: 1,
  });
  // Deliver one arc without waiting a frame between samples. The browser
  // can group any number of these moves into a single pointermove.
  await Promise.all(Array.from({ length: 40 }, (_, i) => {
    const t = (i + 1) / 40;
    return device.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: 180 + 320 * t, y: 115 + 145 * Math.sin(t * Math.PI),
      button: 'left', buttons: 1,
    });
  }));
  await device.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x: 500, y: 115, button: 'left', buttons: 0,
  });
  const scene = await exportProject(page);
  expect(scene.paintStrokes.length).toBe(before.paintStrokes.length + 1);
  const { samples } = scene.paintStrokes.at(-1);
  const heights = samples.map(s => s.position[1]);
  expect(Math.min(...heights)).toBeLessThan(heights[0] - 1);
  // The brush skips a final dab less than half a paint radius from the last.
  expect(Math.abs(heights.at(-1) - heights[0])).toBeLessThan(samples.at(-1).radius / 2);
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(before);
});

test('temporary mouse capture loss over the dock keeps the stroke but Escape still discards it', async ({ page }) => {
  const before = await exportProject(page);
  const canvas = page.locator('#viewport-container canvas');
  const dock = await page.locator('#mode-paint-btn').boundingBox();
  for (const cancel of [true, false]) {
    await canvas.evaluate(node => {
      node.addEventListener('gotpointercapture', e => node.releasePointerCapture(e.pointerId), { once: true });
    });
    await page.mouse.move(200, 115);
    await page.mouse.down();
    await page.mouse.move(300, 115);
    await page.mouse.move(440, 115);
    if (cancel) await page.keyboard.press('Escape');
    await page.mouse.move(dock.x + 20, dock.y + 20);
    await page.mouse.up();
    await expect(page.locator('#mode-sculpt-btn')).toHaveAttribute('aria-pressed', 'true');
    const result = await exportProject(page);
    if (cancel) expect(result).toEqual(before);
    else expect(result.sculptEdits.length).toBeGreaterThan(before.sculptEdits.length + 5);
  }
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(before);
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('one pixel of window jitter does not roll back a mouse stroke', async ({ page }) => {
  const before = await exportProject(page);
  const { width, height } = page.viewportSize();
  await page.mouse.move(210, 115);
  await page.mouse.down();
  await page.mouse.move(345, 115, { steps: 4 });
  await page.setViewportSize({ width: width + 1, height });
  await page.mouse.move(480, 115, { steps: 4 });
  await page.mouse.up();
  const after = await exportProject(page);
  expect(after.sculptEdits.length).toBeGreaterThan(before.sculptEdits.length + 5);
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(before);
});

test('holding the brush with tiny pointer movements creates a single dab', async ({ page }) => {
  const original = await exportProject(page);
  for (const tool of ['#op-add-btn', '#op-sub-btn', '#mode-paint-btn']) {
    await page.locator(tool).click();
    await page.mouse.move(802, 547);
    await page.mouse.down();
    // Also move beyond the pixel tolerance to exercise picking on the original surface.
    for (const dx of [1, -1, 0, 3, -3, 0, 3, 0]) await page.mouse.move(802 + dx, 547);
    await page.mouse.up();
    const result = await exportProject(page);
    if (tool === '#mode-paint-btn') {
      expect(result.paintStrokes).toHaveLength(original.paintStrokes.length + 1);
      expect(result.paintStrokes.at(-1).samples).toHaveLength(1);
    } else {
      expect(result.sculptEdits).toHaveLength(original.sculptEdits.length + 1);
      expect(result.sculptEdits.at(-1).op).toBe(tool === '#op-add-btn' ? 'add' : 'sub');
    }
    await page.locator('#undo-btn').click();
  }
  expect(await exportProject(page)).toEqual(original);
});

test('tint and animation change the surface without consuming extra scene space', async ({ page }) => {
  const scene = await exportProject(page);
  await page.locator('#settings-btn').click();
  await page.locator('#thermometer-hud summary').click();
  const count = page.locator('#stat-splats');
  // Wait for the actual fixture. The previous empty studio also has a
  // valid point count while the first projection runs in the worker.
  await expect(page.locator('#stat-splat-split')).toHaveText(/^[1-9][\d\s]* de sculpture · [1-9][\d\s]* de peinture$/);
  await expect(count).toHaveText(/^[\d\s]+ splats$/);
  const before = await count.textContent();
  for (const [mode, tool] of [['coat', '#swatch-btn-5'], ['effects', '#effect-flow-btn']]) {
    await page.locator('#mode-' + mode + '-btn').click();
    await page.locator(mode === 'coat' ? '#color-btn' : '#movement-btn').click();
    await page.locator(tool).click();
    if (mode === 'coat') await page.locator('#close-sheet').click();
    await page.mouse.move(744, 546);
    await page.mouse.down();
    await page.mouse.move(943, 545, { steps: 20 });
    await page.mouse.up();
  }
  const painted = await exportProject(page);
  expect(painted.sculptEdits.some((p, i) => p.color[2] !== scene.sculptEdits[i].color[2])).toBe(true);
  expect(painted.sculptEdits.some(p => p.effect === 3)).toBe(true);
  await expect(count).toHaveText(before);
  await page.locator('#undo-btn').click();
  await page.locator('#undo-btn').click();
  expect(await exportProject(page)).toEqual(scene);
});

test('direct play works without wiring tools and leaving Logic during download keeps it closed', async ({ page }) => {
  const panel = page.locator('#panel-logic');
  const gate = Promise.withResolvers();
  const scripts = [];
  await page.route('**/assets/*.js', async route => {
    scripts.push(route.request().url());
    await gate.promise;
    await route.continue();
  });
  try {
    await page.locator('#viewport-container canvas').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#play-score')).toHaveText('Orbes 0 / 2');
    await page.locator('#play-mute-btn').click();
    await expect(page.locator('#play-mute-btn')).toHaveText('Activer le son');
    await page.keyboard.press('Tab');
    expect(scripts).toEqual([]);

    await page.keyboard.press('6');
    await expect.poll(() => scripts.length).toBeGreaterThan(0);
    await expect(panel).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('1');
  } finally {
    gate.resolve();
  }
  await expect(panel).not.toHaveAttribute('aria-busy', 'true');
  await expect(panel).toBeHidden();
  await page.keyboard.press('6');
  await expect(page.locator('#logic-test-btn')).toBeEnabled();
  await page.locator('#mode-logic-btn').click();
  await expect(panel.getByText('Son coupé')).toBeVisible();
});

test('play advances the level but preserves the authored logic and pose', async ({ page }) => {
  const original = await exportProject(page);
  await page.keyboard.press('6');
  await page.locator('#logic-test-btn').click();
  await page.locator('#mode-logic-btn').click();
  await expect(page.locator('#panel-logic meter').first()).toBeVisible();
  await page.locator('#viewport-container canvas').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#play-hud-banner')).toBeVisible();
  await page.keyboard.down('ArrowUp');
  try {
    await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
    await expect(page.locator('#play-checkpoint')).toBeVisible();
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await page.keyboard.press('Tab');
  expect(await exportProject(page)).toEqual(original);
});

test('3D export, scan import, thumbnail, remix and local reload', async ({ page }) => {
  await page.keyboard.press('Control+s');
  const ply = await download(page, 'ply');
  const splat = await download(page, 'splat');
  const header = ply.subarray(0, 1024).toString('ascii');
  const count = Number(header.match(/element vertex (\d+)/)?.[1]);
  expect(count).toBeGreaterThan(0);
  expect(splat.byteLength).toBe(count * 32);

  const picker = page.locator('#scene-file');
  const file = { name: 'island.ply', mimeType: 'application/octet-stream', buffer: ply };
  await picker.setInputFiles({ ...file, buffer: ply.subarray(0, 32) });
  await expect(page.locator('#file-status')).toHaveClass(/file-error/);
  await picker.setInputFiles(file);
  await expect(page.locator('#scan-source')).toContainText('gaussiennes');
  await expect(page.locator('#scan-samples')).toHaveValue(String(count));
  await page.locator('#scan-import').click();
  await expect(page.locator('#selected-clone-label')).toContainText('island.ply');
  await openFiles(page);
  const row = page.locator('.creation-row');
  await page.locator('#project-name').fill('Jardin');
  await page.locator('#save-scene').click();
  await expect(row).toHaveCount(1);
  await expect(row.locator('img')).toHaveJSProperty('naturalWidth', 640);
  const original = JSON.parse(await download(page, 'json'));
  expect(original.scans).toHaveLength(1);
  expect(original.scans[0].sourceCount).toBe(count);
  await page.locator('#remix-scene').click();
  await expect(row).toHaveCount(2);
  await page.goto('/');

  await page.setViewportSize({ width: 390, height: 740 });
  await expect(row).toHaveCount(2);
  await row.filter({ hasText: 'Remix' }).locator('.open-card').click();
  await expect(page.locator('#files-dialog')).not.toBeVisible();
  const remix = await exportProject(page);
  expect(remix.genealogy.id).not.toBe(original.genealogy.id);
  expect(remix.genealogy.ancestors).toContain(original.genealogy.id);
  expect(remix.scans[0].data === original.scans[0].data).toBe(true);
  expect(remix.logic).toEqual(original.logic);
});

test('a delayed sculpt projection leaves the editor responsive and exports the finished surface', async ({ page }) => {
  const gate = Promise.withResolvers();
  let requested = false;
  await page.route('**/assets/projectionWorker-*.js', async route => {
    requested = true;
    await gate.promise;
    await route.continue();
  });
  let original, before, result;
  try {
    // WebKit may defer "load" until the deliberately blocked worker starts.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#viewport-container canvas')).toBeVisible();
    await expect.poll(() => requested).toBe(true);
    original = await exportProject(page);
    await openFiles(page);
    before = await download(page, 'splat');
    await page.locator('#close-files').click();
    // Follow the grass across the middle of the island in the new opening view.
    await page.mouse.move(626, 441);
    await page.mouse.down();
    await page.mouse.move(916, 441, { steps: 26 });
    await page.mouse.up();
    await page.keyboard.press('2');
    await expect(page.locator('#mode-paint-btn')).toHaveAttribute('aria-pressed', 'true');
    const scene = await exportProject(page);
    expect(scene.sculptEdits.length).toBeGreaterThan(original.sculptEdits.length + 5);
    await openFiles(page);
    result = download(page, 'splat');
    await expect(page.locator('#files-dialog')).toHaveAttribute('aria-busy', 'true');
  } finally {
    gate.resolve();
  }
  expect((await result).length).toBeGreaterThan(before.length);
  await page.locator('#close-files').click();
  await page.keyboard.press('Control+z');
  expect(await exportProject(page)).toEqual(original);
});
