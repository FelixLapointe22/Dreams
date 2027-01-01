import { test, expect } from '@playwright/test';
const REFERENCE = 500_000;
import { download, openFixture, openGallery, openSettings } from '../browser/project.mjs';
import { createGadget } from '../../src/logic/logicTypes.ts';
import { densityFixture } from './fixtures.mjs';
import { puppetModel } from '../../src/editor/viewport/puppetModel.ts';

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
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function load(page, count, file = densityFixture(count)) {
  await page.locator('#project-btn').click();
  await page.locator('#files-btn').click();
  await page.locator('#scene-file').setInputFiles(file);
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.waitForFunction(n => window.meter.frames.at(-1)?.instances >= n, count);
  const fmt = new Intl.NumberFormat('fr-FR').format;
  await expect(page.locator('#stat-splats')).toHaveText(fmt(count) + ' splats');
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
  expect(values.every(n => Number.isSafeInteger(n) && n > 0)).toBe(true);
  const intervals = frames.slice(1).map((f, i) => f.frame - frames[i].frame);
  const elapsed = frames.at(-1).frame - frames[0].frame;
  const fps = intervals.length * 1000 / elapsed;
  const missed = intervals.filter(ms => ms > 24).length;
  const gaps = frames.slice(1).map((f, i) => f.end - frames[i].end);
  const sorted = intervals.slice().sort((a, b) => a - b);
  const ms = p => sorted[Math.ceil(sorted.length * p) - 1].toFixed(1);
  console.log(label, size, Math.min(...values), 'instances,', fps.toFixed(2), 'fps,',
    missed + '/' + intervals.length, 'late, max draw gap', Math.max(...gaps).toFixed(1), 'ms,',
    'median', ms(.5), 'ms, p95', ms(.95), 'ms');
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

// Longer repeatable load matrix. Run separately to keep the ordinary
// desktop gate short. This is a browser reference, not an iPad benchmark.
async function tabletRun(page, count, label) {
  if (count) await load(page, count);
  await openSettings(page);
  await page.locator('[data-workspace=tablet]').click();
  await page.locator('#close-sheet').click();
  const floor = count ? count - 1000 : 10_000;
  await page.mouse.move(690, 547);
  await measure(page, label + 'First', () => stroke(page, 12), floor, true);
  await page.locator('#undo-btn').click();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.locator('#mode-paint-btn').click();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(400);
  const paint = await measure(page, label + 'Paint', async () => {
    await page.mouse.down();
    const start = performance.now();
    let elapsed = 0;
    do {
      const angle = elapsed / 850;
      await page.mouse.move(690 + 210 * Math.sin(angle), 547 + 38 * Math.sin(2 * angle));
      elapsed = performance.now() - start;
    } while (elapsed < 10_000);
    await page.mouse.up();
  }, floor);
  expect(Math.max(...paint)).toBeGreaterThan(paint[0]);
  await page.locator('#undo-btn').click();
  await page.mouse.move(690, 547);
  // Only the two largest fixtures have an indexed layer. The 144°
  // orbit crops the last row of pads, and the wheel's effective zoom
  // depends on the device scale. Check both visible and authored totals.
  const retina = await page.evaluate(() => devicePixelRatio === 2);
  const wide = count === 495_000 ? 493_000 : count || 10_000;
  const zoom = count === 495_000 ? (retina ? 469_000 : 424_000)
    : count === 250_000 && !retina ? 232_000 : wide;
  for (const close of [false, true]) {
    if (close) await page.mouse.wheel(0, -1050);
    await page.waitForTimeout(400);
    await measure(page, label + (close ? 'Close' : 'Orbit'), async () => {
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(close ? 690 : 1050, close ? 547 : 490, { steps: 100 });
      await page.mouse.up({ button: 'right' });
    }, close ? zoom : wide);
    if (count) await expect(page.locator('#stat-splats')).toHaveText(new Intl.NumberFormat('fr-FR').format(count) + ' splats');
  }
  await expect(page.locator('#undo-btn')).toBeDisabled();
}

if (process.env.IPAD_BENCH === '1') {
  for (const count of [0, 100_000, 250_000, 495_000]) {
    test('tablet controls at ' + (count || 'workbench') + ' @charges', async ({ page }, info) => {
      const label = [info.project.name, count || 'workbench', info.repeatEachIndex + 1].join('/') + ' ';
      await tabletRun(page, count, label);
    });
  }
}

// Keep a real WebGL viewport rendering for fifteen minutes in a single
// document. Headless Chrome keeps focus even when frozen, so simulate blur
// explicitly. Sleep, heat and memory pressure require the physical iPad.
if (process.env.IPAD_SOAK === '1') {
  test('reopen, play and draw again after fifteen minutes @tenue', async ({ page }) => {
    test.setTimeout(18 * 60_000);
    const errors = [];
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) errors.push('reload'); });
    page.on('console', msg => { if (msg.text() === 'lost-webgl-context') errors.push(msg.text()); });
    await page.evaluate(() => {
      document.addEventListener('webglcontextlost', () => console.error('lost-webgl-context'), true);
    });
    const count = 495_000;
    await tabletRun(page, count, 'Initial ');
    const start = performance.now();
    const source = densityFixture(count);
    const input = JSON.parse(source.buffer);
    for (let cycle = 1; cycle <= 5; cycle++) {
      await openGallery(page);
      await page.locator('#scene-file').setInputFiles(source);
      await expect(page.locator('#files-dialog')).toBeHidden();
      await page.locator('#settings-btn').click();
      await page.locator('#quick-reset').click();
      await page.locator('#possess-play-btn').click();
      await expect(page.locator('#play-stick')).toBeVisible();
      if (cycle === 3) {
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        await page.waitForTimeout(1000);
        await expect(page.locator('#play-resume')).toBeVisible();
        await page.locator('#play-resume').click();
      }
      await page.evaluate(() => { window.meter.frames = []; });
      await page.keyboard.down('w');
      await page.waitForTimeout(1500);
      await page.keyboard.up('w');
      await page.locator('#play-reset').click();
      await page.waitForTimeout(Math.max(0, cycle * 180_000 - (performance.now() - start)));
      const draws = await page.evaluate(() => window.meter.frames.length);
      console.log('Cycle', cycle, 'frames', draws, 'elapsed', Math.round((performance.now() - start) / 1000), 's');
      expect(draws).toBeGreaterThan(9000);
      await page.keyboard.press('Tab');
      await expect(page.locator('#play-hud-banner')).toBeHidden();
      await openGallery(page);
      expect(JSON.parse(await download(page, 'json'))).toEqual(input);
      expect((await download(page, 'splat')).byteLength).toBe(count * 32);
      await page.locator('#close-files').click();
      expect(errors).toEqual([]);
    }
    await page.locator('#mode-sculpt-btn').click();
    await page.evaluate(() => { window.meter.frames = []; });
    await tabletRun(page, count, 'After 15 min ');
    expect(errors).toEqual([]);
  });
}

test('first Modeler gesture from a cold start', async ({ page }) => {
  await page.mouse.move(690, 547);
  await measure(page, 'Cold start', () => stroke(page, 12), 10_000, true);
});

test('continuous sculpt and paint with space left for new splats', async ({ page }) => {
  const count = REFERENCE - 5000;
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
  await load(page, REFERENCE);
  await page.locator('#mode-assembly-btn').click();
  await page.locator('#asm-tool-multi').click();
  await page.locator('#multi-actions [data-clones=all]').click();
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
    }, REFERENCE);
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

test('duplicate, undo, turn and scale a large group across the former limit', async ({ page }) => {
  await load(page, REFERENCE);
  await page.locator('#mode-assembly-btn').click();
  await page.locator('#asm-tool-multi').click();
  await page.locator('#multi-actions [data-clones=all]').click();
  await page.locator('#duplicate-selection-btn').click();
  await page.waitForFunction(n => window.meter.frames.at(-1)?.instances > n, REFERENCE + 120);
  await page.locator('#undo-btn').click();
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
    }, REFERENCE);
    await expect(marks).not.toHaveAttribute('d', before);
    await page.locator('#undo-btn').click();
    await expect(marks).toHaveAttribute('d', before);
  }
});

test('start placement and free flight keep a full scene intact', async ({ page }) => {
  await load(page, REFERENCE);
  // The articulated puppet is now an indexed mesh. Check the actual body
  // draw as well as the marker so a missing preview cannot pass this test.
  const model = puppetModel();
  await page.evaluate(indices => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElements;
    window.puppetDraws = 0;
    gl.drawElements = function(mode, count, type, offset) {
      if (mode === this.TRIANGLES && count === indices) window.puppetDraws++;
      return draw.call(this, mode, count, type, offset);
    };
  }, model.index.count);
  model.dispose();
  await page.keyboard.press('p');
  await expect(page.locator('#spawn-panel')).toBeVisible();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.puppetDraws = 0; });
  const draws = await measure(page, 'Place puppet', () => stroke(page), REFERENCE + 12);
  expect(await page.evaluate(() => window.puppetDraws)).toBeGreaterThanOrEqual(draws.length);
  await page.keyboard.press('Escape');
  await page.keyboard.press('f');
  await expect(page.locator('#flight-panel')).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.down('w');
  // The turn briefly faces away from the workbench, then comes back.
  // The same 100-step path at 55–61 Hz leaves ~55k instances at its
  // narrowest view. Forward travel varies slightly with input timing.
  const flight = await measure(page, 'Free flight', () => stroke(page), 50_000);
  await page.keyboard.up('w');
  expect(flight[0]).toBeGreaterThanOrEqual(REFERENCE);
  expect(Math.min(...flight)).toBeLessThan(80_000);
  expect(flight.at(-1)).toBeGreaterThan(300_000);
  await page.keyboard.press('f');
  await expect(page.locator('#stat-splats')).toHaveText(new Intl.NumberFormat('fr-FR').format(REFERENCE) + ' splats');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await openSettings(page);
  await page.locator('#camera-settings summary').click();
  await page.locator('#reset-view-btn').click();
  await page.waitForFunction(n => window.meter.frames.at(-1)?.instances >= n, REFERENCE);
});

test('orbit, colour, effects, play and carving at 500k points', async ({ page }) => {
  await load(page, REFERENCE);
  for (const [tool, option] of [['coat', 'swatch-btn-5'], ['effects', 'effect-flow-btn']]) {
    await page.locator('#mode-' + tool + '-btn').click();
    await page.locator(tool === 'coat' ? '#color-btn' : '#movement-btn').click();
    await page.locator('#' + option).click();
    if (tool === 'coat') await page.locator('#close-sheet').click();
    await page.mouse.move(690, 547);
    await page.waitForTimeout(300);
    await measure(page, tool, () => stroke(page), REFERENCE);
  }
  await page.mouse.wheel(0, -1050);
  await page.waitForTimeout(400);
  const counter = page.locator('#stat-splats');
  const total = new Intl.NumberFormat('fr-FR').format(REFERENCE) + ' splats';
  await expect(counter).toHaveText(total);
  // The zoom takes some tiles outside the frustum. A 240° sweep of the
  // fixture in 1° steps gives minima of 380,904 and 460,780 visible splats.
  // Chrome delivers half the CSS wheel delta at 2x device scale.
  const orbitFloor = await page.evaluate(() => devicePixelRatio === 2 ? 460_000 : 380_000);
  const orbit = await measure(page, 'Orbit', async () => {
    await page.mouse.down({ button: 'right' });
    // Play inherits editor pitch and retracts the camera against nearby
    // walls. Starting at (650, 588), orbit through 2/3 of the 900 px
    // viewport height to frame the open side of the workbench at .34 rad.
    await page.mouse.move(1250, 588, { steps: 120 });
    await page.mouse.up({ button: 'right' });
  }, orbitFloor);
  expect(Math.min(...orbit)).toBeLessThan(REFERENCE);
  await expect(counter).toHaveText(total);
  await page.keyboard.press('Tab');
  await expect(page.locator('#play-hud-banner')).toBeVisible();
  await page.waitForTimeout(350);
  // This play view looks away from much of the workbench. The visible draw
  // must shrink without changing the scene total.
  await expect(counter).toHaveText(total);
  const visible = await measure(page, 'Play', () => page.waitForTimeout(2000), 130_000);
  expect(Math.max(...visible)).toBeLessThan(160_000);
  await page.keyboard.press('Tab');
  await page.waitForFunction(n => window.meter.frames.at(-1)?.instances >= n, orbitFloor);
  await expect(counter).toHaveText(total);
  await openSettings(page);
  await page.locator('#camera-settings summary').click();
  await page.locator('#reset-view-btn').click();
  await page.locator('#mode-sculpt-btn').click();
  await page.locator('#op-sub-btn').click();
  await page.mouse.move(690, 547);
  await page.waitForTimeout(300);
  const carving = await measure(page, 'Carve', () => stroke(page), REFERENCE - 5000);
  expect(Math.max(...carving)).toBeGreaterThanOrEqual(REFERENCE);
});

if (process.env.IPAD_LIGHTS) {
  for (const n of [0, 2, 6]) {
    test('orbit with a full scene and ' + n + ' custom lights @lights', async ({ page }) => {
      const file = densityFixture(REFERENCE);
      const doc = JSON.parse(file.buffer);
      doc.atmosphere.sunShadows = n > 0;
      for (let i = 0; i < n; i++) {
        const theta = i * Math.PI * 2 / n;
        const lamp = createGadget('light', [2 * Math.cos(theta), 3, 2 * Math.sin(theta)], '');
        lamp.type = i % 2 ? 'point' : 'spot';
        lamp.color = i % 2 ? '#7ed6ff' : '#ffb655';
        lamp.intensity = 1.4;
        doc.logic.gadgets.push(lamp);
      }
      file.buffer = Buffer.from(JSON.stringify(doc));
      await load(page, REFERENCE, file);
      await page.mouse.move(630, 458);
      await page.waitForTimeout(900);
      await measure(page, 'Orbit · ' + n + ' lamps', async () => {
        await page.mouse.down({ button: 'right' });
        await page.mouse.move(1120, 485, { steps: 150 });
        await page.mouse.up({ button: 'right' });
      }, REFERENCE);
    });
  }
}
