import { floorSplats } from '../../src/catalog/studioFloor.ts';
import { SPLAT_STRIDE } from '../../src/splats/layout.ts';
import { animatedFixture } from '../fixtures/animated.mjs';
import { importedFixture } from '../fixtures/imports.mjs';
import { SceneProject } from '../../src/editor/sceneProject.ts';
import { serializeScene } from '../../src/io/sceneFile.ts';
import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

for (const [scene, movers, idleMin, wideMin] of [
  ['imports', 2, 350_000, 930_000],
  ['native', 18, 500_000, 900_000],
]) test(`the ${scene} fixture animates ${movers} objects without streaming their splats @motion`, async ({ page }, info) => {
  test.skip(!process.env.IPAD_MOTION, 'IPAD_MOTION=1');
  await page.addInitScript(movers => {
    const gl = WebGL2RenderingContext.prototype;
    const meter = window.traffic = { frames: [], bytes: 0, poses: [], eyeX: 0, feetY: 0 };
    const { drawElementsInstanced, texSubImage2D, getUniformLocation, uniformMatrix4fv, uniform3f, uniform4f } = gl;
    const motion = new WeakSet(), player = new WeakSet(), camera = new WeakSet();
    gl.getUniformLocation = function(program, name) {
      const id = getUniformLocation.call(this, program, name);
      if (id && name === 'uMotion[0]') motion.add(id);
      if (id && name === 'uPlayer') player.add(id);
      if (id && name === 'uCameraPos') camera.add(id);
      return id;
    };
    gl.uniform3f = function(id, x) {
      if (camera.has(id)) meter.eyeX = x;
      return uniform3f.apply(this, arguments);
    };
    gl.uniform4f = function(id, x, y, z, w) {
      if (w && player.has(id)) meter.feetY = y;
      return uniform4f.apply(this, arguments);
    };
    gl.uniformMatrix4fv = function(id, transpose, data) {
      if (motion.has(id)) {
        // Track the translation vector of every animated slot, including 16–18.
        meter.poses.push(Array.from({ length: movers }, (_, i) => {
          const p = 16 * i + 12;
          return [data[p], data[p + 1], data[p + 2]].join(',');
        }));
      }
      return uniformMatrix4fv.apply(this, arguments);
    };
    gl.texSubImage2D = function(...args) {
      if (args[7] === this.FLOAT) meter.bytes += args[4] * args[5] * 16;
      return texSubImage2D.apply(this, args);
    };
    gl.drawElementsInstanced = function(mode, count, type, offset, instances) {
      drawElementsInstanced.apply(this, arguments);
      // A depth-only shadow map deliberately includes off-camera casters.
      if (count !== 6 || instances < 50_000 || !this.getParameter(this.COLOR_WRITEMASK)[0]) return;
      meter.frames.push({ instances, eyeX: meter.eyeX, feetY: meter.feetY, bytes: meter.bytes, end: performance.now(),
        size: [this.drawingBufferWidth, this.drawingBufferHeight] });
      meter.bytes = 0;
    };
  }, movers);
  const project = new SceneProject();
  const fixture = scene === 'native' ? animatedFixture() : await importedFixture();
  project.load(fixture);
  const file = info.outputPath('test.json');
  await writeFile(file, serializeScene(project.document({ graph: fixture.logic, selectedId: null })));
  await page.goto('/');
  await page.locator('#gallery-import').click();
  await page.locator('#scene-file').setInputFiles(file);
  await expect(page.locator('#files-dialog')).toBeHidden({ timeout: 45_000 });
  const counter = page.locator('#stat-splats');
  const million = new Intl.NumberFormat('fr-FR').format(1_000_000);
  await expect(counter).toHaveText(million + ' splats', { timeout: 45_000 });
  await page.locator('#possess-play-btn').click();
  await expect(page.locator('#unpossess-btn')).toBeVisible();
  await page.waitForFunction(() => window.traffic.poses.length >= 8);
  // Use the public controls throughout. The WebGL probes let us verify
  // that the inputs changed the view as well as all the animation matrices.
  const measure = async (phase, act) => {
    await page.evaluate(() => {
      const m = window.traffic;
      m.frames = [];
      m.poses = [];
    });
    if (act) await act();
    await page.waitForFunction(() => window.traffic.frames.length >= 55);
    const { frames, poses } = await page.evaluate(() => window.traffic);
    const elapsed = frames.at(-1).end - frames[0].end;
    const peak = Math.max(...frames.map(f => f.bytes));
    const count = frames.map(f => f.instances);
    const intervals = frames.slice(1).map((f, i) => f.end - frames[i].end).sort((a, b) => a - b);
    console.log(scene, phase, {
      fps: Math.round(1000 * intervals.length / elapsed), p95: +intervals[Math.floor(intervals.length * .95)].toFixed(1),
      size: frames[0].size, visible: [Math.min(...count), Math.max(...count)], peakAtlasUpload: peak,
    });
    for (let i = 0; i < movers; ++i) {
      expect(new Set(poses.map(frame => frame[i])).size, 'slot ' + (i + 1)).toBeGreaterThan(5);
    }
    // Leave headroom for transient avatar particles. The old transfer was 35 MB.
    expect(peak).toBeLessThan(128 * 1024);
    return frames;
  };

  const idle = await measure('stationary');
  expect(Math.min(...idle.map(f => f.instances))).toBeGreaterThan(idleMin);
  expect(Math.max(...idle.map(f => f.instances))).toBeLessThan(1_000_000);
  const spawnY = idle.at(-1).feetY;
  const pan = await measure('pan', async () => {
    // A full turn at the default 0.0055 radians per CSS pixel.
    await page.mouse.move(1290, 405);
    await page.mouse.down();
    await page.mouse.move(148, 405, { steps: 150 });
    await page.mouse.up();
  });
  const eyeX = pan.map(f => f.eyeX);
  expect(Math.max(...eyeX) - Math.min(...eyeX)).toBeGreaterThan(6);
  const jump = await measure('jump', async () => {
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Space');
      await page.waitForFunction(y => window.traffic.feetY > y + .7, spawnY);
      await page.waitForFunction(y => window.traffic.feetY < y + .03, spawnY);
    }
  });
  expect(Math.max(...jump.map(f => f.feetY))).toBeGreaterThan(spawnY + .7);

  await page.mouse.move(710, 400);
  for (let i = 0; i < 11; i++) await page.mouse.wheel(0, 100);
  await page.mouse.down();
  await page.mouse.move(728, 433, { steps: 8 });
  await page.mouse.up();
  // Zooming out must bring the edges of the grid back into frame.
  await page.waitForFunction(n => window.traffic.frames.at(-1).instances > n + 20_000, wideMin);
  const wide = await measure('overview');
  expect(Math.min(...wide.map(f => f.instances))).toBeGreaterThan(wideMin);
  expect(await page.evaluate(() => document.querySelector('#viewport-container canvas').getContext('webgl2').getError())).toBe(0);
  await page.locator('#unpossess-btn').click();
  await expect(counter).toHaveText(million + ' splats');
  // The opaque floor has its own draw call.
  const expected = 1_000_000 - (scene === 'native' ? floorSplats().length / SPLAT_STRIDE : 0);
  await page.waitForFunction(n => window.traffic.frames.at(-1).instances >= n, expected);
  expect(await page.pageErrors()).toEqual([]);
});
