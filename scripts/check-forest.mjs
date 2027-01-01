// Repeat the three viewpoints of the forest guide on a private page. These
// figures describe the host browser, not an iPad. The app imports no test code.
import assert from 'node:assert/strict';
import { chromium, webkit } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const channel = process.env.PLAYWRIGHT_CHANNEL;
  browser = channel ? await chromium.launch({ channel }) : await webkit.launch();
  const page = await browser.newPage({
    viewport: { width: 1180, height: 820 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /Rendu réduit|GL_INVALID/.test(m.text())) errors.push(m.text());
  });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const nineZones = process.argv.includes('--nine-zones');
  const summary = await page.evaluate(async nineZones => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { forestFixture } = await import('/tests/fixtures/forestGrid.mjs');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'), forestFixture(nineZones));
    const { renderer, splats, puppet, logic } = editor;
    const gl = renderer.getContext();
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const sample = () =>
      new Promise(resolve => {
        editor.afterRender = () => {
          editor.afterRender = undefined;
          resolve(performance.now());
        };
      });
    const wait = async n => {
      for (let i = 0; i < n; i++) await sample();
    };
    const stop = (x, z, yaw = 0, pitch = 0.04) => {
      puppet.position.set(x, 0.04, z);
      puppet.velocity.setScalar(0);
      puppet.camYaw = yaw;
      puppet.camPitch = pitch;
      puppet.reach = Infinity;
    };
    const percent = (vector, p) => {
      const sorted = vector.slice().sort((a, b) => a - b);
      return +sorted[Math.round((sorted.length - 1) * p)].toFixed(2);
    };
    const poses = [
      ['porche', 0, 5.94, -0.18, 0.015],
      ['rive', -8.25, -3.5, -1.95, 0.05],
      ['etang', 0, -7.84, 0, 0.12],
    ];
    await editor.whenSurfaceReady();
    await frame();
    logic.audio.muted = true;
    editor.togglePlayPossess(true);
    if (!puppet.isPossessed) throw Error('Play unavailable');
    await wait(60);
    stop(7, 3.5);
    await wait(10);
    const runs = [];
    for (let trial = 1; trial <= 3; trial++) {
      for (const [name, x, z, yaw, pitch] of poses) {
        stop(x, z, yaw, pitch);
        await wait(name === 'etang' ? 84 : 28);
        const intervals = [], sort = [], drawn = [];
        let previous = await sample();
        for (let i = 1; i <= 150; i++) {
          puppet.camYaw = yaw + 0.28 * Math.sin((i * 2 * Math.PI) / 150);
          const now = await sample();
          intervals.push(now - previous);
          sort.push(splats.lastSortMs);
          drawn.push(splats.mesh.geometry.instanceCount);
          previous = now;
        }
        const fps = (1000 * intervals.length) / intervals.reduce((sum, ms) => sum + ms);
        runs.push({
          name,
          trial,
          fps: +fps.toFixed(2),
          p95: percent(intervals, 0.95),
          sort: percent(sort, 0.5),
          p95Sort: percent(sort, 0.95),
          drawn: percent(drawn, 0.5),
          frameMax: Math.max(...intervals),
          buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          passes: editor.image.passes,
          caught: logic.engine.collected.size,
          glow: logic.engine.value('ambre-volante'),
          error: gl.getError(),
          lost: gl.isContextLost(),
          status: editor.imageStatus,
        });
      }
    }
    // Read depth only after the timing runs. Painted branches do not have
    // solid colliders, so a free camera boom alone cannot prove visibility.
    const { Vector2, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { image, camera, assembly } = editor;
    renderer.setAnimationLoop(null);
    renderer.setDrawingBufferSize(580, 400, 1);
    camera.aspect = 580 / 400;
    camera.fov = 46;
    camera.updateProjectionMatrix();
    const stations = {
      arche: [0, 10],
      porche: [0, 6],
      virage: [1.2, 0],
      clairiere: [-0.6, -6],
      belvedere: [0, -7.84],
      seuil: [5.8, 6.4],
      souche: [7, 3.5],
      sortie: [6.7, 0.45],
      relais: [-4.18, -7.8],
      pont: [-6, -7.3],
      rive: [-8.25, -3.5],
      joncs: [-8.25, 2.5],
      retour: [-6, 3],
    };
    const orbit = { views: 0, samples: 0, occluded: [] };
    const distance = (x, y, z) => assembly.contactDistance(x, y, z);
    const point = new Vector3(),
      uv = new Vector2();
    for (const [id, [x, z]] of Object.entries(stations)) {
      for (let i = 0; i < 32; i++) {
        stop(x, z, ((i - 16) * Math.PI) / 16, 0.05);
        for (let j = 0; j < 10; j++) puppet.update(1 / 60, distance, camera);
        camera.updateMatrixWorld();
        editor.syncPuppet();
        splats.update(camera, 0.65);
        editor.renderFrame();
        orbit.views++;
        for (const height of [0.82, 0.57, 0.27]) {
          point.copy(puppet.position);
          point.y += height;
          const depth = -point.applyMatrix4(camera.matrixWorldInverse).z;
          point.applyMatrix4(camera.projectionMatrix);
          // A wall can force a close-up with the feet outside the frame.
          if (Math.abs(point.y) > 1) continue;
          const nearest = image.depthAt(renderer, camera, splats, uv.set(0.5 + 0.5 * point.x, 0.5 + 0.5 * point.y));
          if (nearest === undefined) continue; // Gap between the legs.
          orbit.samples++;
          // The head, chest and limbs all fit within 22 cm of the axis.
          if (depth - nearest > 0.22) orbit.occluded.push({ id, i, height, depth, nearest });
        }
      }
      await frame();
    }
    if (gl.getError() || gl.isContextLost()) throw Error('WebGL error during camera sweep');
    const summary = {
      orbit,
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      points: splats.sceneCount,
      bounce: editor.bounce.bytes,
      runs,
    };
    editor.togglePlayPossess(false);
    editor.dispose();
    return summary;
  }, nineZones);
  console.log(JSON.stringify({ channel: channel ?? 'webkit', version: browser.version(), ...summary }, null, 2));
  assert.deepEqual(errors, []);
  assert.ok(summary.points > (nineZones ? 5_000_000 : 0) && summary.points <= 570000 * (nineZones ? 9 : 1) && summary.bounce > 0);
  assert.equal(summary.orbit.views, 416);
  assert.ok(summary.orbit.samples >= 2 * summary.orbit.views);
  assert.deepEqual(summary.orbit.occluded, []);
  assert.equal(summary.runs.length, 9);
  for (const result of summary.runs) {
    assert.ok(result.drawn > 0);
    assert.equal(result.error, 0);
    assert.equal(result.lost, false);
    if (result.name === 'etang') {
      assert.equal(result.caught, 3);
      assert.equal(result.glow, 1);
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
