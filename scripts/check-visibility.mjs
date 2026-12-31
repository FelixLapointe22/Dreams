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
  const page = await browser.newPage({ viewport: { width: 1408, height: 970 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const measurements = await page.evaluate(async () => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { GALLERY_PRESETS, BLANK_STUDIO, preparePreset } = await import('/src/editor/presets.ts');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'));
    const { camera, renderer, splats, scene } = editor;
    const gl = renderer.getContext(), measurements = [];
    renderer.setAnimationLoop(null);
    editor.timer.getDelta = () => 1 / 60;
    // The Port's airship and plane set a new depth extreme each frame.
    // Test real playback with the follow camera at rest. The bottom quarter
    // covers both the outer gold trim and the front of the compass ring.
    async function checkPort(pixels, reference, w, h) {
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
      const poses = splats.ranges.matrices.slice(0, 2).map(m => m.clone());
      const moved = [false, false];
      const fixed = new Uint32Array(splats.sceneCount);
      const start = new Uint32Array(reference.buffer), current = new Uint32Array(pixels.buffer);
      const bottom = w * Math.floor(h / 4);
      let fixedCount = 0, changes = 0;
      for (let frame = 0; frame <= 48; frame++) {
        if (frame) sample();
        if (!puppet.isPossessed || !puppet.isGrounded || eye.distanceToSquared(camera.position) > 1e-14 ||
            rotation.angleTo(camera.quaternion) > 1e-6) throw Error('Port camera moved');
        if (w !== gl.drawingBufferWidth || h !== gl.drawingBufferHeight) throw Error('Port resized');
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, frame ? pixels : reference);
        if (gl.getError() || gl.isContextLost()) throw Error('Port WebGL');
        const geometry = splats.mesh.geometry, order = geometry.attributes.aIndex.array;
        let n = 0;
        for (let i = 0; i < geometry.instanceCount; i++) {
          if (order[i] & PREVIEW_FLAG) continue; // Any pose slot
          if (!frame) fixed[n] = order[i];
          if (order[i] !== fixed[n++]) throw Error('Port scenery reordered, frame ' + frame);
        }
        if (!frame) fixedCount = n;
        if (n !== fixedCount || n < 500_000) throw Error('Port scenery changed');
        if (!frame) continue;
        for (let i = 0; i < 2; i++) moved[i] ||= !poses[i].equals(splats.ranges.matrices[i]);
        for (let i = 0; i < bottom; i++) if (start[i] !== current[i]) changes++;
        if (frame % 8 === 0) await new Promise(resolve => requestAnimationFrame(resolve));
      }
      if (!moved.every(Boolean) || splats.sceneCount !== 1_000_000) throw Error('Port animation missing');
      if (changes) throw Error('Port platform flicker: ' + changes + ' changed pixels');
      return { frames: 48, fixedCount, rimPixels: bottom, changes };
    }
    try {
      for (const id of ['horloge-des-marees', 'port-des-nuages', 'jardin-des-orbes']) {
        const preset = await preparePreset(GALLERY_PRESETS.find(p => p.id === id));
        // Insert the opaque disc in a transient copy, crossing the garden.
        const disc = id === 'jardin-des-orbes';
        const floor = { ...BLANK_STUDIO.clones[0], id: 'test-disc', position: [0, .6, 0], scale: .25 };
        editor.loadPreset(disc ? { ...preset, clones: [...preset.clones, floor] } : preset);
        await editor.whenSurfaceReady();
        editor.togglePlayPossess(true);
        if (!editor.puppet.isPossessed) throw Error(id + ' did not start');
        for (let i = 0; i < 8; i++) editor.animate(performance.now());
        const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
        const pixels = new Uint8Array(w * h * 4), reference = pixels.slice();
        const result = { id, width: w, height: h, views: 0, skipped: 0, changedPixels: 0 };
        if (disc) result.hiddenByDisc = 0;
        if (id === 'port-des-nuages') result.playback = await checkPort(pixels, reference, w, h);
        const ranges = splats.display ?? splats.ranges.posed;
        const draw = buffer => {
          renderer.render(scene, camera);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
          if (gl.getError() || gl.isContextLost()) throw Error('WebGL ' + id);
          return splats.mesh.geometry.instanceCount;
        };
        const direction = camera.position.clone();
        const output = new Uint32Array(pixels.buffer), expected = new Uint32Array(reference.buffer);
        for (let i = 0; i < 36; i++) {
          const a = i * .31, d = i < 14 ? 4.6 : i < 24 ? 1.65 : 9;
          camera.position.set(Math.sin(a) * d, .9 + 3.4 * Math.sin(2 * a), Math.cos(a) * d + 1);
          camera.lookAt(0, .9, 1);
          camera.updateMatrixWorld();
          splats.update(camera, i / 60);
          const visible = draw(pixels);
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
          for (let j = 0; j < output.length; j++) if (output[j] !== expected[j]) result.changedPixels++;
        }
        measurements.push(result);
        editor.togglePlayPossess(false);
      }
      return measurements;
    } finally { editor.dispose(); }
  });
  for (const result of measurements) {
    console.log(channel ?? 'webkit', result);
    assert.ok(result.skipped > 0, result.id);
    if ('hiddenByDisc' in result) assert.ok(result.hiddenByDisc > 0, result.id);
    assert.equal(result.changedPixels, 0, result.id);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
