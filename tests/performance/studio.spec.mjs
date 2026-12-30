import { test, expect } from '@playwright/test';
import { ORB_GARDEN } from '../../src/catalog/scenes/orbGarden.ts';
import { SceneProject } from '../../src/editor/sceneProject.ts';
import { serializeScene } from '../../src/io/sceneFile.ts';
import { AVATAR_SPLATS, SCENE_SPLATS } from '../../src/types.ts';

// Use real editable objects and fill the remaining slots with a short stroke.
// Loading the document through Files exercises the unmodified production build.
function garden(count) {
  const project = new SceneProject();
  project.load(ORB_GARDEN);
  const { assembly, sdf, paintStrokes } = project;
  let left = count - assembly.totalSplatCost();
  for (const brick of sdf.getBrickChunks()) left -= brick.count;
  for (const stroke of paintStrokes) left -= stroke.samples.length;
  const pad = assembly.getClones().find(c => c.blueprintId === 'floating-pad');
  const cost = assembly.splatCost(pad.blueprintId, pad.decorated);
  expect(cost).toBeGreaterThan(0);
  const copies = Math.floor(left / cost);
  assembly.addClones(Array.from({ length: copies }, (_, i) => ({
    ...pad, id: 'tile-' + i, scale: 0.25, rotationY: 0.36 * (i % 5),
    position: [(i % 20 - 9.5) * 0.41, Math.sin(i * 0.3) * 0.12, 3.2 - Math.floor(i / 20) * 0.39],
  })));
  left -= copies * cost;
  const source = paintStrokes[0];
  if (left) paintStrokes.push({
    ...source, id: 'fill',
    samples: Array.from({ length: left }, (_, i) => ({
      ...source.samples[0], position: [(i % 40) * 0.04, 0.56, Math.floor(i / 40) * 0.04], radius: 0.018,
    })),
  });
  const doc = project.document({ graph: ORB_GARDEN.logic, selectedId: null });
  return { name: 'garden.json', mimeType: 'application/json', buffer: Buffer.from(serializeScene(doc)) };
}

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => {
    // Match the actual instanced draw of the splat quads. A skipped render
    // cannot be counted by a separate animation loop or the on-screen HUD.
    const meter = window.meter = { frames: [], down: 0, size: '', preview: 0, moves: 0, lastMove: 0 };
    let frame = 0;
    requestAnimationFrame(function tick(t) {
      frame = t;
      requestAnimationFrame(tick);
    });
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElementsInstanced;
    gl.drawElementsInstanced = function(mode, count, type, offset, instances) {
      draw.call(this, mode, count, type, offset, instances);
      if (count !== 6 || instances < 10_000) {
        if (meter.down && !meter.preview && count !== 6 && instances) meter.preview = performance.now();
        return;
      }
      meter.frames.push({ frame, end: performance.now(), instances });
      meter.size = this.drawingBufferWidth + '×' + this.drawingBufferHeight;
    };
    addEventListener('pointerdown', e => {
      meter.down = e.timeStamp;
      meter.preview = 0;
      meter.moves = 0;
      meter.lastMove = 0;
    }, true);
    addEventListener('pointermove', e => {
      if (!e.buttons) return;
      meter.moves++;
      meter.lastMove = performance.now();
    }, true);
  });
  await page.goto('/');
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function load(page, count) {
  const file = garden(count);
  await page.locator('#project-btn').click();
  await page.locator('#files-btn').click();
  await page.locator('#scene-file').setInputFiles(file);
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.waitForFunction(n => window.meter.frames.at(-1)?.instances >= n, count);
  const fmt = new Intl.NumberFormat('fr-FR').format;
  await expect(page.locator('#stat-splats')).toHaveText(fmt(count) + ' / ' + fmt(SCENE_SPLATS) + ' splats');
}

async function measure(page, label, action, minimum, cold = false) {
  if (!cold) await page.evaluate(() => {
    window.meter.frames = [];
    window.meter.moves = 0;
  });
  await action();
  const { frames: captured, size, down, preview, moves, lastMove } = await page.evaluate(() => window.meter);
  // Include the interval straddling the first press but separate initial
  // page construction from the latency of a cold interaction.
  const firstDraw = captured.findIndex(f => f.end >= down);
  const frames = cold ? captured.slice(Math.max(0, firstDraw - 1)) : captured;
  expect(frames.length).toBeGreaterThan(cold ? 5 : 40);
  const values = frames.map(f => f.instances);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(minimum);
  expect(Math.max(...values)).toBeLessThanOrEqual(SCENE_SPLATS + AVATAR_SPLATS);
  const intervals = frames.slice(1).map((f, i) => f.frame - frames[i].frame);
  const elapsed = frames.at(-1).frame - frames[0].frame;
  const fps = intervals.length * 1000 / elapsed;
  const missed = intervals.filter(ms => ms > 24).length;
  const gaps = frames.slice(1).map((f, i) => f.end - frames[i].end);
  console.log(label, size, Math.min(...values), 'instances,', fps.toFixed(2), 'fps,',
    missed + '/' + intervals.length, 'late, max draw gap', Math.max(...gaps).toFixed(1), 'ms');
  // Chrome can keep submitting WebGL frames but delay delivery of brush
  // events. Check the cadence of the real drag independently of the FPS.
  if (moves) {
    const rate = 1000 * moves / (lastMove - down);
    console.log(label, moves, 'moves at', rate.toFixed(1), 'per second');
    expect.soft(rate, label).toBeGreaterThanOrEqual(55);
  }
  if (cold) {
    expect(moves).toBe(24);
    // A very fast worker may finish before a preview is needed. Count the
    // first visible edit, either the pending mesh or the changed surface.
    const surface = frames.find(f => f.end >= down && f.instances !== frames[0].instances);
    const first = Math.min(preview || Infinity, surface?.end ?? Infinity) - down;
    const gap = Math.max(...gaps);
    expect(surface).toBeDefined();
    console.log('First draw', first.toFixed(1), 'ms, surface', (surface.end - down).toFixed(1), 'ms');
    expect(first).toBeLessThan(34);
    expect(gap).toBeLessThan(34);
  } else {
    expect.soft(fps, label).toBeGreaterThanOrEqual(59);
    expect.soft(Math.max(...intervals), label).toBeLessThan(40);
  }
  return values;
}

async function stroke(page, steps = 50) {
  await page.mouse.down();
  await page.mouse.move(930, 543, { steps });
  await page.mouse.move(650, 588, { steps });
  await page.mouse.up();
}

test('first Modeler gesture from a cold start', async ({ page }) => {
  await page.mouse.move(690, 547);
  await measure(page, 'Cold start', () => stroke(page, 12), 10_000, true);
});

test('continuous sculpt and paint with space left for new splats', async ({ page }) => {
  const count = SCENE_SPLATS - 5000;
  await load(page, count);
  await page.mouse.move(690, 547);
  await page.waitForTimeout(400);
  const draws = await measure(page, 'Modeler', () => stroke(page), count - 1000);
  expect(Math.max(...draws)).toBeGreaterThan(draws[0]);
  await page.locator('#mode-paint-btn').click();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(300);
  const ribbon = await measure(page, 'Paint', () => stroke(page), count - 1000);
  expect(Math.max(...ribbon)).toBeGreaterThan(ribbon[0]);
});

test('move all placed objects without re-uploading their splats on every pointer event', async ({ page }) => {
  await load(page, SCENE_SPLATS);
  await page.locator('#mode-assembly-btn').click();
  await page.locator('#asm-tool-multi').click();
  await page.locator('#object-dock [data-clones=all]').click();
  const marks = page.locator('.selection-dots');
  for (const snap of [false, true]) {
    if (snap) {
      await page.keyboard.press('g');
      await page.keyboard.press('a');
    }
    await page.mouse.move(1096, 233); // Lantern above the right island
    await page.waitForTimeout(400);
    const before = await marks.getAttribute('d');
    await measure(page, snap ? 'Move all on grid' : 'Move all', async () => {
      await page.mouse.down();
      await page.mouse.move(1200, 270, { steps: 55 });
      await page.mouse.move(1065, 263, { steps: 55 });
      await page.mouse.up();
    }, SCENE_SPLATS);
    await expect(page.locator('#undo-btn')).toBeEnabled();
    await expect(marks).not.toHaveAttribute('d', before);
    await page.locator('#undo-btn').click();
    await expect(marks).toHaveAttribute('d', before);
    if (snap) {
      await expect(page.locator('#assembly-grid-btn')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#assembly-magnet-btn')).toHaveAttribute('aria-pressed', 'true');
    }
  }
});

test('turn and scale a full group, rejecting an over-budget copy atomically', async ({ page }) => {
  await load(page, SCENE_SPLATS);
  await page.locator('#mode-assembly-btn').click();
  await page.locator('#asm-tool-multi').click();
  await page.locator('#object-dock [data-clones=all]').click();
  await page.locator('#duplicate-selection-btn').click();
  await expect(page.locator('#studio-message')).toContainText('Aucun objet ajouté');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.locator('#group-selection-btn').click();
  const marks = page.locator('.selection-dots');
  const before = await marks.getAttribute('d');
  for (const kind of ['rotate', 'scale']) {
    const handle = page.locator('#' + kind + '-handle');
    await expect(handle).toBeVisible();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.waitForTimeout(400);
    await measure(page, kind + ' group', async () => {
      await page.mouse.down();
      await page.mouse.move(x - 64, y + 21, { steps: 55 });
      await page.mouse.move(x - 114, y + 47, { steps: 55 });
      await page.mouse.up();
    }, SCENE_SPLATS);
    await expect(marks).not.toHaveAttribute('d', before);
    await page.locator('#undo-btn').click();
    await expect(marks).toHaveAttribute('d', before);
  }
});

test('start placement and free flight keep a full scene intact', async ({ page }) => {
  await load(page, SCENE_SPLATS);
  await page.keyboard.press('p');
  await expect(page.locator('#spawn-panel')).toBeVisible();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(300);
  // The ring and the whole body fit in the reserved tail even at capacity.
  await measure(page, 'Place puppet', () => stroke(page), SCENE_SPLATS + 12 + 25);
  await page.keyboard.press('Escape');
  await page.keyboard.press('f');
  await expect(page.locator('#flight-panel')).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.down('w');
  await measure(page, 'Free flight', () => stroke(page), SCENE_SPLATS);
  await page.keyboard.up('w');
  await page.keyboard.press('f');
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('orbit, colour, effects, play and carving at the full budget', async ({ page }) => {
  await load(page, SCENE_SPLATS);
  for (const [tool, option] of [['coat', 'swatch-btn-5'], ['effects', 'effect-flow-btn']]) {
    await page.locator('#mode-' + tool + '-btn').click();
    await page.locator(tool === 'coat' ? '#color-btn' : '#movement-btn').click();
    await page.locator('#' + option).click();
    if (tool === 'coat') await page.locator('#close-sheet').click();
    await page.mouse.move(690, 547);
    await page.waitForTimeout(300);
    await measure(page, tool, () => stroke(page), SCENE_SPLATS);
  }
  await page.mouse.wheel(0, -1050);
  await page.waitForTimeout(400);
  await measure(page, 'Orbit', async () => {
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(1120, 485, { steps: 120 });
    await page.mouse.up({ button: 'right' });
  }, SCENE_SPLATS);
  await page.keyboard.press('Tab');
  await expect(page.locator('#play-hud-banner')).toBeVisible();
  await page.waitForTimeout(350);
  await measure(page, 'Play', () => page.waitForTimeout(2000), SCENE_SPLATS);
  await page.keyboard.press('Tab');
  await page.locator('#settings-btn').click();
  await page.locator('#camera-settings summary').click();
  await page.locator('#reset-view-btn').click();
  await page.locator('#mode-sculpt-btn').click();
  await page.locator('#op-sub-btn').click();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(300);
  const carving = await measure(page, 'Carve', () => stroke(page), SCENE_SPLATS - 5000);
  expect(Math.max(...carving)).toBeGreaterThanOrEqual(SCENE_SPLATS);
});
