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
  const images = await page.evaluate(async () => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { GALLERY_PRESETS, preparePreset } = await import('/src/editor/presets.ts');
    const { BLANK_STUDIO } = await import('/src/catalog/scenes/blankStudio.ts');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'));
    const images = [];
    try {
      editor.guides.pauseEffects = true;
      // Center each subject in the 8:5 cover, without the extra space
      // the editor normally leaves at the bottom for its tool palette.
      const views = {
        'jardin-des-orbes': [349, 170, .72],
        'clairiere-hybride': [368, 188, .88],
        'archipel-celeste': [364, 154, .74],
        'sanctuaire-elementaire': [326, 152, .71],
        'sanctuaire-des-vents': [320, 189, .74],
      };
      for (const scene of GALLERY_PRESETS) {
        if (scene === BLANK_STUDIO) continue;
        editor.loadPreset(await preparePreset(scene));
        await editor.whenSurfaceReady();
        await new Promise(resolve => requestAnimationFrame(resolve));
        const [x, y, scale] = views[scene.id] ?? [320, 200, 1];
        editor.camera.setViewOffset(640, 400, x - 320 * scale, y - 200 * scale, 640 * scale, 400 * scale);
        const image = await editor.captureThumbnail();
        editor.camera.clearViewOffset();
        if (image.type !== 'image/webp') throw new Error('WebP indisponible');
        images.push([scene.id, await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(image);
        })]);
      }
      return images;
    } finally { editor.dispose(); }
  });
  await mkdir(output, { recursive: true });
  for (const [id, encoded] of images) {
    await writeFile(new URL(id + '.webp', output), Buffer.from(encoded, 'base64'));
    console.log(id + '.webp');
  }
} finally {
  await browser?.close();
  await server.close();
}
