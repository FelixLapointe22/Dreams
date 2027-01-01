// Exercise a real brush stroke, cancellation, navigation and a switch to
// playback in a private WebGL context. No browser hooks are shipped in the app.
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
    viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|Rendu réduit/.test(m.text())) errors.push(m.text());
  });
  await page.route('**/src/main.ts*', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const result = await page.evaluate(async ({ nineZones, layers, dusk }) => {
    if ([nineZones, layers, dusk].filter(Boolean).length > 1) throw Error('Choose one scene');
    const { forestFixture } = await import('/tests/fixtures/forestGrid.mjs');
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const preset = dusk ? (await import('/src/catalog/scenes/duskPyramid.ts')).DUSK_PYRAMID :
      layers ? (await import('/tests/fixtures/directLayers.mjs')).directLayers() : forestFixture(nineZones);
    let projected, preparation;
    if (dusk) {
      const { prepareObjects } = await import('/src/editor/prepareObjects.ts');
      const { projectObject } = await import('/src/editor/objectGeometry.ts');
      const begin = performance.now();
      projected = await prepareObjects(preset.objects);
      const parallelMs = performance.now() - begin;
      const start = performance.now();
      let bytes = 0;
      for (const source of preset.objects) {
        if (!source.sculptEdits.length) continue;
        const expected = projectObject(source), actual = projected?.get(source);
        if (actual?.sculptCount !== expected.sculptCount ||
            actual.localSplats.length !== expected.localSplats.length) throw Error('Object projection missing ' + source.id);
        const a = new Uint32Array(actual.localSplats.buffer), b = new Uint32Array(expected.localSplats.buffer);
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) throw Error('Object changed ' + source.id + ' at ' + i);
        bytes += a.byteLength;
      }
      preparation = { models: projected.size, bytes, parallelMs, serialCheckMs: performance.now() - start };
    }
    const e = new DreamsEditorController(document.getElementById('viewport-container'), preset, projected);
    const { camera, controls, splats, renderer, project, logic } = e;
    const canvas = renderer.domElement, gl = renderer.getContext();
    const next = () => new Promise(done => {
      e.afterRender = () => { e.afterRender = undefined; done(performance.now()); };
    });
    const shown = () => splats.mesh.geometry.instanceCount;
    const amount = () => splats.mesh.material.uniforms.uEditPreview.value;
    // Finished strokes are immutable. Check identity and length, keeping
    // hundreds of thousands of old samples out of the test's JSON strings.
    const past = project.paintStrokes.map(s => ({ stroke: s, count: s.samples.length }));
    const original = () => {
      if (project.paintStrokes.length !== past.length ||
          past.some(({ stroke, count }, i) => stroke !== project.paintStrokes[i] || stroke.samples.length !== count)) {
        throw Error('Existing paint changed');
      }
      return JSON.stringify({ ...project.document(logic), paintStrokes: [] });
    };
    const settle = async () => {
      for (let i = 0; i < 60; ++i) {
        await next();
        if (amount() === 0) return;
      }
      throw Error('Preview did not settle');
    };
    // Synthetic events have no operating-system pointer capture.
    canvas.setPointerCapture = canvas.releasePointerCapture = () => {};
    try {
      logic.audio.muted = true;
      controls.enableDamping = false;
      await e.whenSurfaceReady();
      e.setMode('paint');
      if (preset.view) {
        camera.fov = preset.view.fov;
        camera.updateProjectionMatrix();
        camera.position.fromArray(preset.view.position);
        controls.target.fromArray(preset.view.target);
        controls.update();
      }
      e.guides.surfaceSnap = true;
      e.brush.radius = .11;
      e.brush.colorJitter = 0; // Compare the complete samples, including pigment.
      for (let i = 0; i < 35; i++) await next();
      const before = original(), points = splats.sceneCount, visible = shown();
      const existing = splats.getCounts().paint;
      const rect = canvas.getBoundingClientRect();
      const draw = (type, u) => {
        const t = u * Math.PI * 2, up = type === 'pointerup' || type === 'pointercancel';
        canvas.dispatchEvent(new PointerEvent(type, {
          pointerType: 'pen', pointerId: 64, button: 0, buttons: up ? 0 : 1,
          pressure: up ? 0 : .74 + .17 * Math.cos(t), isPrimary: true,
          bubbles: true, composed: true, cancelable: true,
          clientX: rect.left + rect.width * (.5 - .126 * Math.cos(t)),
          clientY: rect.top + rect.height * (.821 + .034 * Math.sin(2 * t)),
        }));
      };
      const runs = [];
      let reference;
      for (const quality of ['full', 'fast', 'auto']) {
        e.interaction.editQuality = quality;
        draw('pointerdown', 0);
        const start = await next();
        if (!e.drawing || !e.strokes.paintPreview) throw Error('No active brush');
        let min = Infinity, end, previous = start;
        const times = [];
        for (let i = 1; i <= 72; i++) {
          draw('pointermove', i / 72);
          end = await next();
          times.push(end - previous);
          previous = end;
          min = Math.min(min, shown() - (splats.getCounts().paint - existing));
        }
        draw('pointerup', 1);
        await settle();
        const records = JSON.stringify(project.paintStrokes.slice(past.length).map(s => s.samples));
        const samples = splats.getCounts().paint - existing;
        if (!samples || reference && records !== reference) throw Error('Paint samples differ');
        reference = records;
        if (shown() !== visible + samples || splats.sceneCount !== points + samples) throw Error('Missing marks after lift');
        if (quality === 'full' ? min !== visible : (quality === 'fast' || nineZones || layers || dusk) && min >= visible) {
          throw Error('Unexpected detail ' + quality + ' ' + min + ' / ' + visible);
        }
        runs.push({ quality, samples, min, fps: 72_000 / (end - start), p95: times.sort((a,b) => a - b)[68] });
        e.undo();
        await e.whenSurfaceReady();
        await settle();
        if (e.dirty || original() !== before || shown() !== visible) throw Error('Undo failed');
      }
      e.interaction.editQuality = 'fast';
      draw('pointerdown', 0);
      for (let i = 1; i <= 10; i++) { draw('pointermove', i / 72); await next(); }
      if (amount() !== 1) throw Error('No active paint preview');
      draw('pointercancel', 10 / 72);
      await settle();
      if (e.dirty || e.canUndo() || original() !== before || shown() !== visible) throw Error('Cancellation failed');
      // Enter play before the editor has had time to fade back to full detail.
      for (let i = 0; i < 12; i++) {
        camera.position.x += .04;
        controls.update();
        await next();
      }
      if (amount() !== 1) throw Error('No navigation preview');
      e.togglePlayPossess(true);
      await next();
      if (!e.puppet.isPossessed || amount() !== 0) throw Error('Edit preview leaked into play');
      e.togglePlayPossess(false);
      await settle();
      if (gl.getError() || gl.isContextLost() || e.image.failed || e.dirty ||
          original() !== before || splats.sceneCount !== points) throw Error('Bad restoration');
      return { points, visible, preparation, runs };
    } finally {
      delete canvas.setPointerCapture;
      delete canvas.releasePointerCapture;
      e.dispose();
    }
  }, { nineZones: process.argv.includes('--nine-zones'), layers: process.argv.includes('--layers'), dusk: process.argv.includes('--dusk') });
  console.log(JSON.stringify({ channel: channel ?? 'webkit', version: browser.version(), ...result }, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
