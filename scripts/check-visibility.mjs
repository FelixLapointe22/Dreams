// Offline pixel comparison. Use a private browser context and the real
// editor. Neither the checks nor the GPU readback ship in the iPad app.
import assert from 'node:assert/strict';
import { chromium, webkit } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const channel = process.env.PLAYWRIGHT_CHANNEL;
  browser = channel ? await chromium.launch({ channel }) : await webkit.launch();
  const nineZones = process.argv.includes('--nine-zones');
  const editing = process.argv.includes('--editor');
  const layers = process.argv.includes('--layers');
  const dusk = process.argv.includes('--dusk');
  if (dusk && (layers || nineZones)) throw Error('Choose one scene');
  if (layers && (!editing || nineZones)) throw Error('Use --layers with --editor only');
  // The gallery save/reload test uses a different aspect ratio.
  const viewport = layers ? { width: 1180, height: 820 } : { width: 1408, height: 970 };
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const measurements = await page.evaluate(async ({ nineZones, editing, layers, dusk }) => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { PYRAMID } = await import('/src/catalog/scenes/pyramid.ts');
    const { forestFixture } = await import('/tests/fixtures/forestGrid.mjs');
    const FOREST = forestFixture(nineZones);
    const { BLANK_STUDIO } = await import('/src/catalog/scenes/blankStudio.ts');
    const { workbench } = await import('/tests/fixtures/workbench.mjs');
    const { animatedFixture } = await import('/tests/fixtures/animated.mjs');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'));
    const { camera, renderer, splats, scene } = editor;
    const gl = renderer.getContext(), measurements = [];
    renderer.setAnimationLoop(null);
    editor.timer.getDelta = () => 1 / 60;
    // With many translucent layers, regrouping the primitives on a tile GPU
    // can change the final rounding even on repeated draws of the same view. In
    // that case also prove that the original order is a subsequence and
    // none of the skipped marks passes the depth test, even in isolation.
    async function verifyRejected(kept, total, frame) {
      const { mesh } = splats, { geometry } = mesh;
      const index = geometry.getAttribute('aIndex');
      const order = index.array.slice(0, total);
      let used = 0, removed = 0;
      for (const id of order) {
        if (id === kept[used]) used++;
        else index.array[removed++] = id;
      }
      if (used !== kept.length) throw Error('Reordered marks at frame ' + frame);
      if (!removed) return;
      const query = gl.createQuery();
      const { onBeforeRender, onAfterRender } = mesh;
      try {
        mesh.onBeforeRender = () => gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
        mesh.onAfterRender = () => gl.endQuery(gl.ANY_SAMPLES_PASSED);
        geometry.instanceCount = removed;
        index.needsUpdate = true;
        renderer.render(scene, camera);
        gl.flush();
        const start = performance.now();
        while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
          if (performance.now() - start > 5000) throw Error('GPU query timed out');
          await new Promise(resolve => setTimeout(resolve, 4));
        }
        if (gl.getQueryParameter(query, gl.QUERY_RESULT) || gl.getError() || gl.isContextLost()) {
          throw Error('Visible marks rejected at frame ' + frame);
        }
      } finally {
        gl.deleteQuery(query);
        mesh.onBeforeRender = onBeforeRender;
        mesh.onAfterRender = onAfterRender;
        index.array.set(order);
        geometry.instanceCount = total;
        index.needsUpdate = true;
      }
    }

    // Moving tiles change depth extrema above a stationary floor. With the camera
    // at rest no pixel in the bottom quarter should flicker during playback.
    async function checkStability(pixels, reference, w, h) {
      const { PREVIEW_FLAG } = await import('/src/splats/layout.ts');
      const { puppet, logic, viewport } = editor;
      const sample = () => {
        // Simulate all 60 ticks/s, rendering every 15th tick for readback.
        for (let i = 1; i < 15; i++) {
          editor.effectClock += 1 / 60;
          logic.update(1 / 60, viewport.cursor.position, editor.effectClock, false);
        }
        editor.animate(performance.now());
      };
      for (let i = 0; i < 12; i++) sample();
      const eye = camera.position.clone(), rotation = camera.quaternion.clone();
      const poses = splats.ranges.matrices.slice(0, 18).map(m => m.clone());
      const moved = poses.map(() => false);
      const fixed = new Uint32Array(splats.sceneCount);
      const start = new Uint32Array(reference.buffer), current = new Uint32Array(pixels.buffer);
      const bottom = w * Math.floor(h / 4);
      let fixedCount = 0, changes = 0;
      for (let frame = 0; frame <= 48; frame++) {
        if (frame) sample();
        if (!puppet.isPossessed || !puppet.isGrounded || eye.distanceToSquared(camera.position) > 1e-14 ||
            rotation.angleTo(camera.quaternion) > 1e-6) throw Error('Motion test camera moved');
        if (w !== gl.drawingBufferWidth || h !== gl.drawingBufferHeight) throw Error('Motion test resized');
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, frame ? pixels : reference);
        if (gl.getError() || gl.isContextLost()) throw Error('Motion test WebGL');
        const geometry = splats.mesh.geometry, order = geometry.attributes.aIndex.array;
        let n = 0;
        for (let i = 0; i < geometry.instanceCount; i++) {
          if (order[i] & PREVIEW_FLAG) continue; // Any pose slot
          if (!frame) fixed[n] = order[i];
          if (order[i] !== fixed[n++]) throw Error('Motion test scenery reordered, frame ' + frame);
        }
        if (!frame) fixedCount = n;
        if (n !== fixedCount || n < 500_000) throw Error('Motion test scenery changed at frame ' + frame + ', fixed ' + fixedCount + ', now ' + n);
        if (!frame) continue;
        for (let i = 0; i < poses.length; i++) moved[i] ||= !poses[i].equals(splats.ranges.matrices[i]);
        for (let i = 0; i < bottom; i++) if (start[i] !== current[i]) changes++;
        if (frame % 8 === 0) await new Promise(resolve => requestAnimationFrame(resolve));
      }
      if (!moved.every(Boolean) || splats.sceneCount !== 1_000_000) throw Error('Motion test animation missing');
      if (changes) throw Error('Motion test platform flicker: ' + changes + ' changed pixels');
      return { frames: 48, fixedCount, rimPixels: bottom, changes };
    }
    try {
      const cases = layers || dusk ? [] : nineZones || editing ? [FOREST] : [animatedFixture(), PYRAMID, FOREST, workbench];
      if (dusk) cases.push((await import('/src/catalog/scenes/duskPyramid.ts')).DUSK_PYRAMID);
      if (layers) {
        const { densityScene } = await import('/tests/performance/fixtures.mjs');
        const { directLayers } = await import('/tests/fixtures/directLayers.mjs');
        cases.push({ ...densityScene(1_000_000), id: 'atelier-million' }, directLayers());
      }
      for (const preset of cases) {
        const { id } = preset;
        const disc = preset === workbench;
        const floor = { ...BLANK_STUDIO.clones[0], id: 'test-disc', position: [0, .6, 0], scale: .25 };
        editor.loadPreset(disc ? { ...preset, clones: [...preset.clones, floor] } : preset);
        await editor.whenSurfaceReady();
        if (!editing) editor.togglePlayPossess(true);
        if (editor.puppet.isPossessed === editing) throw Error('Unexpected mode for ' + id);
        for (let i = 0; i < 8; i++) editor.animate(performance.now());
        const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
        const pixels = new Uint8Array(w * h * 4), reference = pixels.slice();
        const result = { id, editing, points: splats.sceneCount, width: w, height: h, views: 0, skipped: 0, changedPixels: 0 };
        if (disc) result.hiddenByDisc = 0;
        const audit = editing || preset === FOREST || dusk;
        if (audit) result.maxChannelDelta = 0;
        if (id === 'density') result.playback = await checkStability(pixels, reference, w, h);
        const ranges = splats.display ?? splats.ranges.posed;
        const draw = buffer => {
          renderer.render(scene, camera);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
          if (gl.getError() || gl.isContextLost()) throw Error('WebGL ' + id);
          return splats.mesh.geometry.instanceCount;
        };
        const direction = camera.position.clone();
        const fov = camera.fov;
        const output = new Uint32Array(pixels.buffer), expected = new Uint32Array(reference.buffer);
        for (let i = 0; i < (nineZones ? 72 : 36); i++) {
          const a = i * .31, d = i < 14 ? 4.6 : i < 24 ? 1.65 : 9;
          if (dusk && i < preset.visuals.plans.length) {
            const plan = preset.visuals.plans[i];
            camera.position.set(...plan.position);
            camera.lookAt(...plan.target);
          } else if (dusk) {
            // Walk from the pools between the sphinxes into the sanctuary.
            const z = 46 - (i - preset.visuals.plans.length) * 1.95;
            camera.position.set(1.2 * Math.sin(a), 1.8, z);
            camera.lookAt(0, 1.9 + Math.max(z, 0) * .08, z - 6);
          } else if (preset === PYRAMID && i < 12) {
            camera.position.set(Math.sin(a) * 32, 5 + 4 * Math.cos(a), Math.cos(a) * 32);
            camera.lookAt(0, 4.6, 0);
          } else if (preset === PYRAMID) {
            const z = 22 - (i - 12) * 1.1;
            camera.position.set(Math.sin(a), 1.6, z);
            camera.lookAt(0, 2, z - 4);
          } else if (nineZones && i >= 36) {
            // Cross the edges of nearby trunks, then turn back toward
            // scenery that was entirely outside the previous camera view.
            const t = (i - 36) * Math.PI / 18;
            const x = 2.8 * Math.sin(t), yaw = 1.1 * Math.cos(t);
            camera.position.set(x, 1.35, 8);
            camera.lookAt(x + Math.sin(yaw), 1.4, 8 - Math.cos(yaw));
          } else if (preset === FOREST && i < preset.visuals.plans.length) {
            const plan = preset.visuals.plans[i];
            camera.position.set(...plan.position);
            camera.lookAt(...plan.target);
          } else if (preset === FOREST) {
            const side = i % 2 ? 1 : -1, z = 12 - i * .51;
            camera.position.set(side * (4 + 3.1 * Math.cos(a)), 1.24, z);
            camera.lookAt(side, 1.6, z - 3);
          } else if (!editing || i > 0) {
            // Retain the gallery's opening pose for the first editor frame.
            camera.position.set(Math.sin(a) * d, .9 + 3.4 * Math.sin(2 * a), Math.cos(a) * d + 1);
            camera.lookAt(0, .9, 1);
          }
          if (preset === FOREST || dusk) {
            camera.fov = preset.visuals.plans[i]?.fov ?? fov;
            camera.updateProjectionMatrix();
          }
          camera.updateMatrixWorld();
          splats.update(camera, i / 60);
          const visible = draw(pixels);
          if (editing && !i) result.opening = visible;
          const kept = audit && splats.mesh.geometry.attributes.aIndex.array.slice(0, visible);
          camera.getWorldDirection(direction);
          if (disc) {
            const withoutDisc = splats.visible.collect(camera, ranges);
            splats.atlas.update(direction, withoutDisc, camera.position);
            result.hiddenByDisc += splats.mesh.geometry.instanceCount - visible;
          }
          // Reuse this exact pose, time, material and shadow pass, submitting
          // every span without camera, back-face or floor filtering.
          splats.atlas.update(direction, ranges);
          const all = draw(reference);
          if (!all || all < visible) throw Error('Invalid draw counts ' + id);
          result.skipped += all - visible;
          result.views++;
          for (let j = 0; j < output.length; j++) {
            if (output[j] === expected[j]) continue;
            result.changedPixels++;
            if (kept) for (let k = j * 4; k < j * 4 + 4; k++) {
              result.maxChannelDelta = Math.max(result.maxChannelDelta, Math.abs(pixels[k] - reference[k]));
            }
          }
          if (kept) await verifyRejected(kept, all, i);
        }
        measurements.push(result);
        editor.togglePlayPossess(false);
      }
      return measurements;
    } finally { editor.dispose(); }
  }, { nineZones, editing, layers, dusk });
  for (const result of measurements) console.log(channel ?? 'webkit', result);
  for (const result of measurements) {
    if (nineZones) assert.ok(result.points > 5_000_000 && result.views === 72);
    if (dusk) assert.ok(result.points > 2_400_000 && result.views === 36);
    assert.ok(result.skipped > 0, result.id);
    if ('hiddenByDisc' in result) assert.ok(result.hiddenByDisc > 0, result.id);
    if ('maxChannelDelta' in result) {
      // Only after independently testing every rejected mark on the GPU.
      assert.ok(result.maxChannelDelta <= 2 && result.changedPixels <= result.views * 4, result.id);
    } else assert.equal(result.changedPixels, 0, result.id);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
