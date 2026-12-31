// Refresh the bundled covers from the real renderer whenever the demos change.
// No browser automation or additional rendering is required in the app.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const output = new URL('../src/assets/gallery/', import.meta.url);
const server = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL, args: ['--enable-webgl'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  // Mount one controller on the editor markup, without the regular bootstrap.
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const images = await page.evaluate(async id => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { SCENE_PRESETS } = await import('/src/editor/presets.ts');
    const { BLANK_STUDIO } = await import('/src/catalog/scenes/blankStudio.ts');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'));
    const images = [];
    try {
      editor.guides.pauseEffects = true;
      for (const scene of SCENE_PRESETS) {
        if (scene === BLANK_STUDIO || (id && id !== scene.id)) continue;
        editor.loadPreset(scene);
        await editor.whenSurfaceReady();
        // The indirect field is computed in a worker once editing has
        // settled. A thumbnail borrows the field, it never computes one.
        const deadline = performance.now() + 10_000;
        do {
          await new Promise(resolve => requestAnimationFrame(resolve));
          if (performance.now() > deadline) throw Error(scene.id + ' · ' + editor.bounce.status);
        } while (scene.visuals?.bounce?.strength && editor.bounce.status);
        if (!editor.bounce.forThumbnail(scene.visuals?.bounce)) throw Error(scene.id + ' · Rebond indisponible');
        const image = await editor.captureThumbnail();
        if (image.type !== 'image/webp') throw new Error('WebP indisponible');
        images.push([scene.id, await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(image);
        })]);
      }
      return images;
    } finally { editor.dispose(); }
  }, process.argv[2]);
  if (!images.length) throw new Error('Démo inconnue — ' + process.argv[2]);
  await mkdir(output, { recursive: true });
  for (const [id, encoded] of images) {
    await writeFile(new URL(id + '.webp', output), Buffer.from(encoded, 'base64'));
    console.log(id + '.webp');
  }
} finally {
  await browser?.close();
  await server.close();
}
