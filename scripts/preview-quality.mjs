// Produce the editable example and the actual frames of its two cameras.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, webkit } from '@playwright/test';
import { createServer } from 'vite';

const directory = resolve(process.argv[2] ?? 'dist/quality');
await mkdir(resolve(directory, 'temoins'), { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const channel = process.env.PLAYWRIGHT_CHANNEL;
  browser = channel ? await chromium.launch({ channel }) : await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route('**/src/main.ts*', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(server.resolvedUrls.local[0]);
  const result = await page.evaluate(async () => {
    const { DreamsEditorController } = await import('/src/editor/editorController.ts');
    const { parseScene } = await import('/src/io/sceneFile.ts');
    const { oasis } = await import('/tests/fixtures/oasis.mjs');
    const editor = new DreamsEditorController(document.getElementById('viewport-container'));
    const { renderer, viewport, camera, splats } = editor;
    renderer.setAnimationLoop(null);
    editor.loadPreset(oasis());
    await editor.whenSurfaceReady();
    const project = editor.exportSceneJson();
    editor.loadPreset(parseScene(project));
    await editor.whenSurfaceReady();
    editor.setInterfaceHidden(true);
    editor.syncAllStaticSplats(false);
    renderer.setDrawingBufferSize(1440,900,1);
    const frames = {};
    for (const plan of editor.visuals.plans) {
      viewport.recall(plan,false);
      splats.update(camera,0);
      splats.updateLights(renderer,editor.assembly,editor.logic,false,true);
      // Only change compositing or shadow settings between the two
      // images. The authoring data, camera, poses and clock stay fixed.
      const capture = (effect) => {
        const variants = { ...editor.visuals };
        if (effect) delete variants[effect];
        editor.visualPreview = effect === 'all' ? {} : variants;
        viewport.focus = effect === 'all' || effect === 'focus' ? undefined : plan.focus;
        splats.finishLighting.uSunSoftness.value =
          effect === 'all' || effect === 'shadow' ? 0 : editor.atmosphere.shadowSoftness;
        editor.renderFrame();
        if (editor.image.warning) throw Error(editor.image.warning);
        return renderer.domElement.toDataURL('image/png').split(',')[1];
      };
      frames[plan.id] = capture();
      for (const effect of ['all', 'shadow', 'contact', 'grade', 'bloom', 'fog', 'focus']) {
        if (effect === 'focus' && !plan.focus) continue;
        frames['temoins/' + plan.id + '-' + effect] = capture(effect);
      }
    }
    const points = splats.sceneCount;
    editor.dispose();
    return { frames, project, points };
  });
  await writeFile(resolve(directory,'oasis.json'), result.project);
  for (const [key, pixels] of Object.entries(result.frames)) {
    await writeFile(resolve(directory,key+'.png'), Buffer.from(pixels,'base64'));
  }
  await copyFile(new URL('./compare-quality.html', import.meta.url), resolve(directory, 'comparaison.html'));
  console.log(result.points, 'points', directory);
} finally {
  await browser?.close();
  await server.close();
}
