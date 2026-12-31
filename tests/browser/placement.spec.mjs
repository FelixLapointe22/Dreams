import { test, expect } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { bridgeScene, onRamp } from '../bridges.mjs';
import { SceneProject } from '../../src/editor/sceneProject.ts';
import { serializeScene } from '../../src/io/sceneFile.ts';
import { download, exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
async function shot(page, info, name) {
  // WebKit can paint the new button state before compositing the WebGL
  // surface. Capture the model and its guides together with the controls.
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
  await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });
}
const pos = c => new Vector3(...c.position);

function screen(point) {
  const camera = new PerspectiveCamera(46, 1194 / 834, .08, 160);
  camera.position.set(7.2, 3.96, 7.96);
  camera.lookAt(0, 0, .46);
  camera.updateMatrixWorld();
  const p = point.clone().project(camera);
  return [(1 + p.x) * 597, (1 - p.y) * 417];
}

async function openBridges(page) {
  const project = new SceneProject(), fixture = bridgeScene();
  project.load(fixture);
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'ponts.json', mimeType: 'application/json',
    buffer: Buffer.from(serializeScene(project.document({ graph: fixture.logic }))),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/passerelles/);
  await page.locator('#mode-assembly-btn').tap();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?scene=jardin-des-orbes');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e => e.message)).toEqual([]));

test('touch placement shows the exact snapped point before confirming, even without a visible lattice', async ({ page }, info) => {
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#asm-tool-stamp').tap();
  await page.locator('#asm-settings').tap();
  const settings = page.locator('#assembly-guides');
  await expect(settings.locator('[data-step="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#placement-surface').tap();
  await page.locator('#assembly-magnet-btn').tap();
  await page.locator('#assembly-grid-btn').tap();
  for (const step of ['1', '0.5', '0.1', '0.25']) {
    const button = settings.locator('[data-step="' + step + '"]');
    await button.tap();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await shot(page, info, 'pas');
  await page.locator('#close-sheet').tap();
  await page.locator('#settings-btn').tap();
  await page.locator('#guide-menu summary').tap();
  await expect(page.locator('#guide-grid-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#guide-magnet-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#guide-menu [data-step="0.25"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#guide-grid-btn').tap();
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  const [x, y] = screen(new Vector3(3.29, 0, 1.22));
  await page.touchscreen.tap(x, y + 28);
  const marker = page.locator('#grid-point');
  await expect(marker).toBeVisible();
  await expect(marker).toHaveText('0,25 m');
  const [u, v] = screen(new Vector3(3.25, 0, 1.25));
  const box = await marker.boundingBox();
  expect(box.x + box.width / 2).toBeCloseTo(u, 0);
  const centre = await marker.evaluate(node => {
    const ring = getComputedStyle(node, '::after');
    return parseFloat(ring.top) + parseFloat(ring.height) / 2;
  });
  expect(box.y + centre).toBeCloseTo(v, 0);
  await shot(page, info, 'pose');
  // The new step applies only when the user aims again.
  await page.locator('#asm-settings').tap();
  await settings.locator('[data-step="1"]').tap();
  await page.locator('#close-sheet').tap();
  await expect(marker).toHaveText('0,25 m');
  expect(await marker.boundingBox()).toEqual(box);
  await page.keyboard.press('a');
  await expect(marker).toBeHidden();
  await page.locator('#action-confirm').tap();
  expect((await exportProject(page)).clones.at(-1).position).toEqual([3.25, 0, 1.25]);
  await page.locator('#undo-btn').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('the slope joins two groups, the live preview survives magnet release, and framing and orbit are reversible', async ({ page }, info) => {
  await openBridges(page);
  const before = await exportProject(page);
  await page.locator('#asm-settings').tap();
  await page.locator('#clone-select').selectOption('group-1');
  await page.locator('[data-plane=surface]').tap();
  await page.locator('#assembly-magnet-btn').tap();
  await shot(page, info, 'reglages');
  await page.locator('#close-sheet').tap();
  const grab = screen(onRamp(2.25, .19, -1)), goal = screen(onRamp(1.25, .19, 0));
  const marker = page.locator('#grid-point');
  await page.mouse.move(...grab);
  await page.mouse.down();
  await page.mouse.move(...goal, { steps: 10 });
  await expect(marker).toBeVisible();
  const marks = page.locator('.selection-dots');
  // The grid is visible throughout the drag. Read its marks after the
  // renderer has processed the final move, not the preceding frame.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const preview = await marks.getAttribute('d');
  await shot(page, info, 'raccord');
  await page.keyboard.press('a');
  await expect(marker).toBeHidden();
  // Re-enabling the grid with the mouse stationary updates the preview
  // immediately and never waits until release to round the last point.
  await page.keyboard.press('a');
  await expect(marker).toBeVisible();
  await expect(marks).toHaveAttribute('d', preview);
  await page.keyboard.press('a');
  await expect(marker).toBeHidden();
  await page.mouse.up();
  await expect(marks).toHaveAttribute('d', preview);
  const after = await exportProject(page);
  expect(after.logic).toEqual(before.logic);
  expect(after.groups).toEqual(before.groups);
  expect(after.objects).toEqual(before.objects);
  const delta = onRamp(-1, 0, 1);
  for (let i = 0; i < 12; i++) {
    const expected = pos(before.clones[i]);
    if (i >= 6) expected.add(delta);
    expect(pos(after.clones[i]).distanceTo(expected), 'board ' + i).toBeLessThan(1e-6);
  }
  const frame = page.locator('#frame-quick');
  await expect(frame).toHaveAccessibleName('Cadrer la sélection');
  await frame.tap();
  await expect(frame).toHaveAccessibleName('Vue précédente');
  await expect(marks).not.toHaveAttribute('d', preview);
  await shot(page, info, 'cadrage');
  const framed = await marks.getAttribute('d');
  await page.mouse.move(490, 350);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(650, 455, { steps: 8 });
  await page.mouse.up({ button: 'right' });
  await expect(marks).not.toHaveAttribute('d', framed);
  await frame.tap();
  await expect(marks).toHaveAttribute('d', preview);
  await page.keyboard.press('c');
  await expect(marks).toHaveAttribute('d', framed);
  await page.keyboard.press('Shift+c');
  await expect(marks).toHaveAttribute('d', preview);
  expect(await exportProject(page)).toEqual(after);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(after);
  await openFiles(page);
  const ply = await download(page, 'ply'), splat = await download(page, 'splat');
  const count = Number(/element vertex (\d+)/.exec(ply.subarray(0, 1024).toString())[1]);
  expect(count).toBeGreaterThan(1000);
  expect(splat.length).toBe(count * 32);
});

test('changing selection offers framing again for groups and for ungrouped shapes', async ({ page }) => {
  await openBridges(page);
  const before = await exportProject(page);
  const quick = page.locator('#frame-quick');
  for (const id of ['group-0', 'group-1']) {
    await page.locator('#asm-settings').tap();
    await page.locator('#clone-select').selectOption(id);
    await page.locator('#close-sheet').tap();
    await expect(quick).toHaveAccessibleName('Cadrer la sélection');
    await quick.tap();
    await expect(quick).toHaveAccessibleName('Vue précédente');
  }
  await quick.tap();
  await quick.tap();
  await expect(quick).toHaveAccessibleName('Cadrer la sélection');
  await page.locator('#leave-multi-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  const parts = page.locator('#group-dock [data-frame=quick]');
  await expect(parts).toBeHidden();
  await page.locator('#group-list-btn').tap();
  await page.locator('#part-list input').first().check();
  await page.locator('#close-sheet').tap();
  await expect(parts).toHaveAccessibleName('Cadrer la sélection');
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(parts.locator('svg')).toBeVisible();
  expect((await parts.boundingBox()).width).toBeGreaterThanOrEqual(44);
  await parts.tap();
  await expect(parts).toHaveAccessibleName('Vue précédente');
  await expect(parts.locator('svg')).toBeVisible();
  await parts.tap();
  await page.setViewportSize({ width: 1194, height: 834 });
  await page.locator('#cancel-group-btn').tap();
  await page.locator('#asm-settings').tap();
  await page.locator('#clone-select').selectOption('group-0');
  await page.locator('#close-sheet').tap();
  await quick.tap();
  await expect(quick).toHaveAccessibleName('Vue précédente');
  expect(await exportProject(page)).toEqual(before);
  await openBridges(page);
  await page.locator('#settings-btn').tap();
  await expect(page.locator('#frame-actions [data-frame=previous]')).not.toBeVisible();
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('the three levels of workshop context are view-only and leave the orbit and the project intact', async ({ page }, info) => {
  const before = await exportProject(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#asm-settings').tap();
  await page.locator('#clone-select').selectOption('light');
  await page.locator('#close-sheet').tap();
  await page.locator('#frame-quick').tap();
  await page.locator('#edit-object-btn').tap();
  await expect(page.locator('#finish-object-btn')).toBeVisible();
  await page.locator('#settings-btn').tap();
  await expect(page.locator('[data-backdrop=dim]')).toHaveAttribute('aria-pressed', 'true');
  for (const level of ['visible', 'hidden', 'dim']) {
    await page.locator('[data-backdrop=' + level + ']').tap();
    await expect(page.locator('[data-backdrop=' + level + ']')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#undo-btn')).toBeDisabled();
    await shot(page, info, 'decor-' + level);
  }
  await page.locator('#close-sheet').tap();
  await page.locator('#cancel-object-btn').tap();
  await expect(page.locator('#frame-quick')).toHaveAccessibleName('Vue précédente');
  await page.locator('#settings-btn').tap();
  await expect(page.locator('#workshop-backdrop')).toBeHidden();
  await page.locator('#frame-actions [data-frame=previous]').tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(before);
});

test('a second finger cancels a snapped group drag, and a fast pen lift keeps the last Y tick', { tag: '@cdp' }, async ({ page }, info) => {
  await openBridges(page);
  const before = await exportProject(page);
  await page.locator('#asm-settings').tap();
  await page.locator('#clone-select').selectOption('group-1');
  await page.locator('#assembly-magnet-btn').tap();
  await page.locator('#close-sheet').tap();
  const device = await page.context().newCDPSession(page);
  const touch = (type, ...points) => device.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y, radiusX: 3, radiusY: 3 })),
  });
  const [x, y] = screen(onRamp(2.25, .19, -1));
  await touch('Start', [x, y]);
  await touch('Move', [x - 120, y + 40]);
  await expect(page.locator('#grid-point')).toBeVisible();
  await touch('Start', [x - 120, y + 40], [x + 60, y - 30]);
  await touch('End');
  await expect(page.locator('#grid-point')).toBeHidden();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#asm-settings').tap();
  await page.locator('[data-plane=height]').tap();
  await page.locator('#close-sheet').tap();
  const pen = (type, height) => device.send('Input.dispatchMouseEvent', {
    type, x, y: height, pointerType: 'pen', force: .65, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1,
  });
  await pen('mousePressed', y);
  await pen('mouseReleased', y - 108);
  const raised = await exportProject(page);
  const dy = raised.clones[6].position[1] - before.clones[6].position[1];
  expect(dy).toBeGreaterThan(.5);
  const average = raised.clones.slice(6).reduce((sum, c) => sum + c.position[1], 0) / 6;
  expect(average * 2).toBeCloseTo(Math.round(average * 2), 7);
  raised.clones.slice(6).forEach((c, i) => {
    const original = pos(before.clones[i + 6]);
    expect(pos(c).sub(original).distanceTo(new Vector3(0, dy, 0))).toBeLessThan(1e-7);
  });
  await page.locator('#undo-btn').tap();
  await page.setViewportSize({ width: 834, height: 1194 });
  await page.locator('#frame-quick').tap();
  await expect(page.locator('#rotate-handle')).toBeVisible();
  await shot(page, info, 'portrait');
  await page.locator('#frame-quick').tap();
  expect(await exportProject(page)).toEqual(before);
});

test('a two-point series snaps only the endpoints, and Modeler stamps use the same grid', async ({ page }) => {
  const before = await exportProject(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#asm-tool-stamp').tap();
  await page.locator('#asm-settings').tap();
  await page.locator('#assembly-magnet-btn').tap();
  await page.locator('#placement-surface').tap();
  await page.locator('[data-series=points]').tap();
  await page.locator('#close-sheet').tap();
  for (const u of [2.52, 3.58]) {
    const [x, y] = screen(new Vector3(u, 0, 1.03));
    await page.touchscreen.tap(x, y + 28);
    await expect(page.locator('#grid-point')).toBeVisible();
  }
  await expect(page.locator('#action-confirm')).toHaveText('Poser 4');
  await page.locator('#action-confirm').tap();
  const added = (await exportProject(page)).clones.slice(before.clones.length);
  expect(added).toHaveLength(4);
  for (const [i, c] of added.entries()) {
    expect(c.position[0]).toBeCloseTo(2.5 + i / 3, 7);
    expect(c.position[2]).toBe(1);
    expect(c.position[1]).toBeCloseTo(Math.sin(i * Math.PI / 3) * .45, 7);
  }
  await page.locator('#undo-btn').tap();
  await page.locator('#mode-sculpt-btn').tap();
  await page.locator('#mode-sculpt-btn').tap();
  await page.locator('#app-stamp-btn').tap();
  await page.locator('#close-sheet').tap();
  const [x, y] = screen(new Vector3(3.57, 0, 2.1));
  await page.touchscreen.tap(x, y + 28);
  await expect(page.locator('#grid-point')).toBeVisible();
  await page.locator('#action-confirm').tap();
  expect((await exportProject(page)).sculptEdits.at(-1).position).toEqual([3.5, 0, 2]);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
});
