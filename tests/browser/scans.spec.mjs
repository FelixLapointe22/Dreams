import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { exportProject, openFiles } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

const square = ['ply', 'format ascii 1.0', 'element vertex 4',
  'property float x', 'property float y', 'property float z',
  'property uchar red', 'property uchar green', 'property uchar blue',
  'element face 1', 'property list uchar int vertex_indices', 'end_header',
  '-1 -1 0 225 52 18', '1 -1 0 225 52 18', '1 1 0 225 52 18', '-1 1 0 225 52 18', '4 0 1 2 3'].join('\n');
const ply = (source = square, name = 'Carré rouge.ply') =>
  ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(source) });

test.beforeEach(async ({ page }) => {
  await page.goto('/?scene=jardin-des-orbes');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await page.locator('#project-btn').tap();
  await page.locator('#preset-select').selectOption('scene-vierge');
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(e => e.message)).toEqual([]);
});

// Inspect the composited preview, including back faces after a half turn.
// A grid of dots at the original four vertices must fail this check.
async function coverage(page) {
  const png = await page.locator('#scan-preview').screenshot();
  return page.evaluate(async url => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(img.width / 2 - 45, img.height / 2 - 45, 90, 90).data;
    let red = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > pixels[i + 2] * 1.5) red++;
    return red / (pixels.length / 4);
  }, 'data:image/png;base64,' + png.toString('base64'));
}

for (const [name, format] of [['Dirigeable.obj', 'OBJ'], ['Cumuli.stl', 'STL']]) {
  test(format + ' from disk supports preview, a chosen resolution and undo', async ({ page }) => {
    await openFiles(page);
    await page.locator('#scene-file').setInputFiles(fileURLToPath(new URL('../../src/assets/airfield/' + name, import.meta.url)));
    await expect(page.locator('#scan-source')).toContainText('Maillage ' + format);
    await page.locator('#scan-samples').fill('8391');
    await expect(page.locator('#scan-import')).toBeEnabled();
    await expect(page.locator('#scan-progress')).toBeHidden();
    await page.locator('#scan-import').tap();
    await expect(page.locator('#selected-clone-label')).toContainText(name);
    const scene = await exportProject(page);
    expect(scene.scans).toHaveLength(1);
    expect(scene.scans[0].sourceFaces).toBeGreaterThan(1000);
    expect(Buffer.from(scene.scans[0].data, 'base64').byteLength).toBe(8391 * 22 * 4);
    await page.locator('#undo-btn').tap();
    expect((await exportProject(page)).scans ?? []).toEqual([]);
  });
}

test('a surface preview fills both sides, keeps the latest resolution and round-trips as one editable object', async ({ page }) => {
  const original = await exportProject(page);
  await openFiles(page);
  const upload = page.locator('#scene-file');
  const field = page.locator('#scan-samples'), slider = page.locator('#scan-slider');
  const accept = page.locator('#scan-import');
  await upload.setInputFiles(ply());
  await expect(page.locator('#scan-source')).toContainText('Maillage PLY · 4 sommets · 1 face');
  await expect(page.locator('#scan-balanced')).toHaveAttribute('aria-pressed', 'true');
  await expect(field).toHaveValue('150000');
  await expect(accept).toBeEnabled();
  await expect(page.locator('#scan-progress')).toBeHidden();
  expect(await coverage(page)).toBeGreaterThan(.98);
  const box = await page.locator('#scan-preview').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 40 + box.height / 2, box.y + 100, { steps: 9 });
  await page.mouse.up();
  await page.locator('#scan-in').tap();
  expect(await coverage(page)).toBeGreaterThan(.98);
  await page.locator('#scan-reset').tap();
  await page.locator('#scan-light').tap();
  await expect(field).toHaveValue('50000');
  await slider.press('End');
  await expect(field).toHaveValue('1000000');
  await expect(page.locator('#scan-budget')).toContainText('88 Mo');
  await expect(page.locator('#scan-max')).toHaveAttribute('aria-pressed', 'true');
  await field.fill('1200000');
  await expect(field).toHaveAttribute('aria-invalid', 'false');
  await expect(slider).toHaveValue('1200000');
  for (const value of ['0', '1.5', '']) {
    await field.fill(value);
    await expect(accept).toBeDisabled();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
  }
  await field.fill('21507');
  await page.locator('#scan-max').tap();
  await field.fill('3781');
  await expect(slider).toHaveValue('3781');
  await expect(page.locator('#scan-dialog [aria-pressed=true]')).toHaveCount(0);
  await expect(page.locator('#scan-budget')).toContainText((3781).toLocaleString('fr-FR'));
  await accept.tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(page.locator('#selected-clone-label')).toContainText('Carré rouge.ply');
  const scene = await exportProject(page);
  expect(scene.scans).toHaveLength(1);
  expect(scene.scans[0]).toMatchObject({ sourceCount: 4, sourceFaces: 1 });
  expect(Buffer.from(scene.scans[0].data, 'base64').length).toBe(3781 * 22 * 4);
  expect(scene.clones).toHaveLength(original.clones.length + 1);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').tap();
  expect((await exportProject(page)).scans).toEqual(scene.scans);
  await page.reload();
  await openFiles(page);
  await upload.setInputFiles({ name: 'carré.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(scene)) });
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect((await exportProject(page)).scans).toEqual(scene.scans);
});

test('small touch screens, bad geometry and cancellation leave the previous project intact', async ({ page }) => {
  const initial = await exportProject(page);
  await openFiles(page);
  const upload = page.locator('#scene-file');
  const dialog = page.locator('#scan-dialog');
  await upload.setInputFiles(ply(square.replace('4 0 1 2 3', '4 0 1 2 99')));
  await expect(page.locator('#scan-progress')).toContainText('hors limites');
  await expect(page.locator('#scan-import')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#file-status')).toContainText('Import annulé');
  await upload.setInputFiles(ply(square, 'Une forme très détaillée '.repeat(8) + '.ply'));
  await expect(page.locator('#scan-import')).toBeEnabled();
  for (const [width, height] of [[834, 1194], [686, 464], [390, 740], [320, 568]]) {
    await page.setViewportSize({ width, height });
    expect(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth && d.querySelector('.scan-body').scrollWidth <= d.clientWidth)).toBe(true);
    const box = await page.locator('#scan-import').boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
  }
  await page.locator('#scan-max').tap();
  await page.locator('#scan-cancel').tap();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#file-status')).toContainText('Import annulé');
  await page.locator('#close-files').tap();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect(await exportProject(page)).toEqual(initial);
});

test('dropping a point-only PLY offers reduction, no upsampling, and a return to the file picker', async ({ page }) => {
  const points = square.replace('element face 1', 'element face 0').split('\n4 0 1 2 3')[0];
  const transfer = await page.evaluateHandle(source => {
    const data = new DataTransfer();
    data.items.add(new File([source], 'nuage.ply'));
    return data;
  }, points);
  await page.locator('#viewport-container canvas').dispatchEvent('drop', { dataTransfer: transfer, clientX: 570, clientY: 422 });
  await expect(page.locator('#scan-source')).toContainText('Nuage PLY · 4 points');
  await expect(page.locator('#scan-samples')).toHaveValue('4');
  await expect(page.locator('#scan-samples')).toHaveAttribute('max', '4');
  await page.locator('#scan-close').tap();
  await expect(page.locator('#file-status')).toContainText('Import annulé');
  await page.locator('#scene-file').setInputFiles(ply(points, 'nuage.ply'));
  await page.locator('#scan-balanced').tap();
  await expect(page.locator('#scan-import')).toHaveText('Importer la version réduite');
  await page.locator('#scan-import').tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  const { scans } = await exportProject(page);
  expect(scans[0].sourceCount).toBe(4);
  expect(scans[0].sourceFaces).toBeUndefined();
  expect(Buffer.from(scans[0].data, 'base64').length).toBe(2 * 22 * 4);
});
