import { test, expect } from '@playwright/test';
import { BLANK_STUDIO } from '../../src/catalog/scenes/blankStudio.ts';
import { scenePrimitive } from '../../src/catalog/primitives.ts';
import { exportProject, openFixture, selectObject } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
const ground = BLANK_STUDIO.clones[0];
const scene = {
  ...BLANK_STUDIO, version: 4, name: 'Reflets',
  view: { position: [0, 3.4, 7.8], target: [0, .15, 0], far: 160 },
  sculptEdits: [-1.25, 1.25].map((x, i) => scenePrimitive('sphere-' + i, 'sphere', 'add',
    [x, .8, 0], [.68, .68, .68], [.95, .012, .016], { glow: .4, ruffle: 0 })),
};
const tile = {
  id: 'object-tile', name: 'Dalle lisse', sculptureDetail: 1, paintStrokes: [],
  sculptEdits: [scenePrimitive('tile', 'box', 'add', [0, 0, 0], [1.4, .14, 1],
    [.25, .25, .25], { ruffle: 0, roughness: .3 })],
};
const tiles = ['left', 'right'].map((id, i) => ({
  ...ground, id, blueprintId: tile.id, scaleZ: 3.3, position: [i ? 1.25 : -1.25, -.115, .5],
}));

test.beforeEach(({ page }) => {
  page.on('console', msg => {
    if (/Shader Error|VALIDATE_STATUS|INVALID_OPERATION|INVALID_FRAMEBUFFER|WebGL: INVALID/.test(msg.text())) {
      throw new Error(msg.text());
    }
  });
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function clearSelection(page) {
  await page.locator('#close-sheet').tap();
  await page.locator('#leave-multi-btn').tap();
}

// Measure red in the two patches below the spheres, away from the objects
// themselves. This also catches changes to the other instance's finish.
async function reflectedRed(page) {
  // A slider input queues the preview for the next frame. Let WebKit
  // present that frame before reading the composited canvas.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const png = await page.screenshot({ scale: 'css' });
  return page.evaluate(async source => {
    const img = new Image();
    img.src = source;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return [460, 734].map(x => {
      const { data } = ctx.getImageData(x - 18, 487, 36, 30);
      let red = 0;
      for (let i = 0; i < data.length; i += 4) red += data[i] - data[i + 1];
      return red / (36 * 30);
    });
  }, 'data:image/png;base64,' + png.toString('base64'));
}

test('Réflexions affects only the checked copy and follows undo, redo and JSON reload', async ({ page }, info) => {
  await openFixture(page, { ...scene, clones: tiles, objects: [tile], spawnPoint: [0, 0, 9] });
  await page.locator('#mode-assembly-btn').tap();
  const check = page.getByRole('checkbox', { name: 'Réflexions' });
  await selectObject(page, 'left');
  await expect(check).not.toBeChecked();
  await check.check();
  await page.screenshot({ path: info.outputPath('case.png'), animations: 'disabled' });
  await page.locator('#close-sheet').tap();
  await selectObject(page, 'right');
  await expect(check).not.toBeChecked();
  await clearSelection(page);
  await page.screenshot({ path: info.outputPath('reflet.png'), animations: 'disabled' });
  const [left, right] = await reflectedRed(page);
  expect(left).toBeGreaterThan(right + 45);
  await page.locator('#undo-btn').tap();
  expect((await reflectedRed(page))[0]).toBeLessThan(left - 45);
  await page.locator('#redo-btn').tap();
  expect((await reflectedRed(page))[0]).toBeGreaterThan(right + 45);
  const saved = await exportProject(page);
  expect(saved.clones.filter(c => c.reflections).map(c => c.id)).toEqual(['left']);
  await openFixture(page, saved);
  expect((await reflectedRed(page))[0]).toBeGreaterThan(right + 45);
  await page.locator('#mode-assembly-btn').tap();
  await selectObject(page, 'left');
  await expect(check).toBeChecked();
  await check.uncheck();
  await clearSelection(page);
  for (const red of await reflectedRed(page)) expect(red).toBeLessThan(left - 45);
  expect((await exportProject(page)).clones).toEqual(tiles);
});

test('reflections stay on their own tile with contacts, grading and bloom', async ({ page }) => {
  const visuals = {
    contact: { strength: .35, radius: .25 },
    grade: { exposure: .1, contrast: 1, temperature: 0, saturation: 1, highlights: .1 },
    bloom: { threshold: 1.1, intensity: .2, extent: .02 },
  };
  await openFixture(page, { ...scene, version: 5, requiredCapabilities: ['image'], visuals,
    clones: [{ ...tiles[0], reflections: true }, tiles[1]], objects: [tile], spawnPoint: [0, 0, 9] });
  const [left, right] = await reflectedRed(page);
  expect(left).toBeGreaterThan(right + 20);
  expect(await page.locator('#viewport-container canvas').evaluate(canvas => canvas.getContext('webgl2').getError())).toBe(0);
  const saved = await exportProject(page);
  expect(saved.clones.filter(c => c.reflections).map(c => c.id)).toEqual(['left']);
  expect(saved.visuals).toMatchObject(visuals);
});

test('intensity previews on one linked copy, commits one edit and survives reload', async ({ page }) => {
  const clones = tiles.map(c => ({ ...c, reflections: true }));
  await openFixture(page, { ...scene, clones, objects: [tile], spawnPoint: [0, 0, 9] });
  await page.locator('#mode-assembly-btn').tap();
  const slider = page.getByRole('slider', { name: /Intensité des réflexions/ });
  await selectObject(page, 'left');
  await expect(slider).toHaveAttribute('aria-valuetext', '100 %');
  const [full, other] = await reflectedRed(page);
  const preview = value => slider.evaluate((input, v) => {
    input.valueAsNumber = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await preview(0);
  const [off, unchanged] = await reflectedRed(page);
  expect(full - off).toBeGreaterThan(45);
  expect(Math.abs(other - unchanged)).toBeLessThan(3);
  await preview(.5);
  await expect(slider).toHaveAttribute('aria-valuetext', '50 %');
  const [half, stillFull] = await reflectedRed(page);
  expect(Math.abs(half - (off + full) / 2)).toBeLessThan(4);
  expect(Math.abs(other - stillFull)).toBeLessThan(3);
  await slider.dispatchEvent('change');
  await page.locator('#close-sheet').tap();
  await selectObject(page, 'right');
  await expect(slider).toHaveAttribute('aria-valuetext', '100 %');
  await clearSelection(page);
  await page.locator('#undo-btn').tap();
  expect((await reflectedRed(page))[0]).toBeGreaterThan(half + 15);
  await page.locator('#redo-btn').tap();
  const saved = await exportProject(page);
  expect(saved.clones).toEqual([{ ...clones[0], reflectionIntensity: .5 }, clones[1]]);
  await openFixture(page, saved);
  const [left, right] = await reflectedRed(page);
  expect(Math.abs(left - half)).toBeLessThan(6);
  expect(Math.abs(right - other)).toBeLessThan(3);
});

test('the studio floor reflects the visible sculpture in edit mode and survives play and resize', async ({ page }, info) => {
  await openFixture(page, { ...scene, clones: [{ ...ground, reflections: true }] });
  await page.screenshot({ path: info.outputPath('sol.png') });
  const full = await reflectedRed(page);
  for (const red of full) expect(red).toBeGreaterThan(40);
  await page.locator('#mode-assembly-btn').tap();
  await selectObject(page, ground.id);
  const slider = page.locator('#slider-clone-reflection-intensity');
  await slider.fill('0');
  const off = await reflectedRed(page);
  await slider.fill('0.5');
  const half = await reflectedRed(page);
  for (let i = 0; i < 2; i++) {
    expect(full[i] - off[i]).toBeGreaterThan(40);
    expect(Math.abs(half[i] - (full[i] + off[i]) / 2)).toBeLessThan(5);
  }
  await slider.fill('1');
  await page.locator('#close-sheet').tap();
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#unpossess-btn')).toBeVisible();
  await page.setViewportSize({ width: 834, height: 1194 });
  await page.screenshot({ path: info.outputPath('jeu.png') });
  await page.locator('#unpossess-btn').tap();
  await page.setViewportSize({ width: 1194, height: 834 });
  for (const red of await reflectedRed(page)) expect(red).toBeGreaterThan(40);
});

test('two reflective floors share one frame copy, released when the last box is cleared', async ({ page }, info) => {
  await page.setViewportSize({ width: 1560, height: 900 });
  const clones = [-1.55, 1.55].flatMap((x, i) => [
    { ...ground, id: 'floor-' + i, tag: i ? 'Droite' : 'Gauche', position: [x, 0, .6],
      scale: .25, scaleX: .37, tintAmount: 1, tintHex: '#455773' },
    { ...ground, id: 'arch-' + i, blueprintId: 'ancient-arch', decorated: true, position: [x, 0, -.8] },
    { ...ground, id: 'crystal-' + i, blueprintId: 'crystal-lantern', decorated: true, position: [x, 0, -.25] },
  ]);
  await openFixture(page, { ...scene, spawnPoint: [0, 0, 9], sculptEdits: [], clones,
    atmosphere: { ...scene.atmosphere, theme: 'dusk', sunShadows: true } });
  const copies = () => page.locator('#viewport-container canvas').evaluate(async canvas => {
    const gl = canvas.getContext('webgl2');
    const copy = gl.copyTexSubImage2D;
    let count = 0;
    await new Promise(requestAnimationFrame);
    gl.copyTexSubImage2D = function (...args) {
      count++;
      return copy.apply(this, args);
    };
    try {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return count;
    } finally {
      gl.copyTexSubImage2D = copy;
    }
  });
  expect(await copies()).toBe(0);
  await page.locator('#mode-assembly-btn').tap();
  const check = page.locator('#clone-reflections');
  const slider = page.locator('#slider-clone-reflection-intensity');
  await selectObject(page, 'floor-1');
  await expect(slider).toBeHidden();
  await check.check();
  await expect(slider).toBeInViewport({ ratio: .95 });
  await slider.fill('0.75');
  expect(await copies()).toBe(3);
  await page.screenshot({ path: info.outputPath('disques.png'), animations: 'disabled' });
  await page.locator('#close-sheet').tap();
  await selectObject(page, 'floor-0');
  await check.check();
  expect(await copies()).toBe(3);
  await check.uncheck();
  await page.locator('#close-sheet').tap();
  await selectObject(page, 'floor-1');
  await check.uncheck();
  await expect(slider).toBeHidden();
  expect(await copies()).toBe(0);
  await check.check();
  await expect(slider).toHaveValue('0.75');
  await slider.fill('0');
  await expect(check).toBeChecked();
  expect(await copies()).toBe(0);
  await slider.fill('1');
  expect(await copies()).toBe(3);
});
