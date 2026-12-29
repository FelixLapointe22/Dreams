import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Exercise the production bundle through its public controls, including workers and IndexedDB.
test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

async function download(page, format) {
  const pending = page.waitForEvent('download');
  await page.locator('#export-' + format + '-btn').click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(new RegExp('\\.' + format + '$'));
  return readFile(await file.path());
}

async function exportProject(page) {
  await page.locator('#files-btn').click();
  const scene = JSON.parse(await download(page, 'json'));
  await page.locator('#close-files').click();
  return scene;
}

test('sculpt and paint gestures each undo in a single step', async ({ page }) => {
  const original = await exportProject(page);
  await page.locator('#app-stamp-btn').click();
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
  await page.locator('#thermometer-hud summary').click();
  const count = page.locator('#stat-splats');
  await expect(count).toContainText(/500\s000/);
  const before = await count.textContent();
  for (const [mode, tool] of [['coat', '#swatch-btn-5'], ['effects', '#effect-flow-btn']]) {
    await page.locator('#mode-' + mode + '-btn').click();
    await page.locator(tool).click();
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
  await expect(panel.getByText('Son coupé')).toBeVisible();
});

test('play advances the level but preserves the authored logic and pose', async ({ page }) => {
  const original = await exportProject(page);
  await page.keyboard.press('6');
  await page.locator('#logic-test-btn').click();
  await expect(page.locator('#panel-logic meter').first()).toBeVisible();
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
  await expect(page.locator('#selected-clone-label')).toContainText('island.ply');
  await page.locator('#files-btn').click();
  const row = page.locator('.creation-row');
  await page.locator('#project-name').fill('Jardin');
  await page.locator('#save-scene').click();
  await expect(row).toHaveCount(1);
  await expect(row.locator('img')).toHaveJSProperty('naturalWidth', 384);
  const original = JSON.parse(await download(page, 'json'));
  expect(original.scans).toHaveLength(1);
  expect(original.scans[0].sourceCount).toBe(count);
  await page.locator('#remix-scene').click();
  await expect(row).toHaveCount(2);
  await page.reload();

  await page.setViewportSize({ width: 390, height: 740 });
  await page.locator('#files-btn').click();
  await expect(row).toHaveCount(2);
  await row.filter({ hasText: 'Remix' }).getByText('Ouvrir').click();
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
    // The editor prepares the worker during startup, before the first dab.
    await page.reload();
    await expect(page.locator('#viewport-container canvas')).toBeVisible();
    await expect.poll(() => requested).toBe(true);
    original = await exportProject(page);
    await page.locator('#files-btn').click();
    before = await download(page, 'splat');
    await page.locator('#close-files').click();
    await page.mouse.move(660, 547);
    await page.mouse.down();
    await page.mouse.move(950, 547, { steps: 26 });
    await page.mouse.up();
    await page.keyboard.press('2');
    await expect(page.locator('#mode-paint-btn')).toHaveAttribute('aria-pressed', 'true');
    const scene = await exportProject(page);
    expect(scene.sculptEdits.length).toBeGreaterThan(original.sculptEdits.length + 5);
    await page.locator('#files-btn').click();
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
