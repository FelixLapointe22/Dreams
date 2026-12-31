import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { exportProject } from './project.mjs';

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e => e.message)).toEqual([]));

const tap = (page, selector) => page.locator(selector).tap();
const gallery = page => page.locator('#files-dialog');
const demo = (page, id = 'jardin-des-orbes') => page.locator('[data-scene="' + id + '"] .open-card');
async function folder(page) {
  await tap(page, '#project-btn');
  await tap(page, '#files-btn');
  await expect(gallery(page)).toBeVisible();
}
async function save(page, name, author = '') {
  await tap(page, '#gallery-save');
  await page.locator('#project-name').fill(name);
  await page.locator('#project-author').fill(author);
  await tap(page, '#save-scene');
  await expect(page.locator('#file-status')).toHaveText('Création enregistrée.');
  await expect(page.locator('#file-state')).toBeHidden();
  await tap(page, '#hide-tools');
}
async function openProject(page, button) {
  await button.tap();
  await expect(gallery(page)).toBeHidden();
  await expect(page.locator('#project-btn')).toBeEnabled();
}

test('launch shows the seven bundled covers and a fresh studio without drawing a hidden WebGL scene', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.draws = 0;
    const proto = WebGL2RenderingContext.prototype, draw = proto.drawElementsInstanced;
    proto.drawElementsInstanced = function (...args) { window.draws++; return draw.apply(this, args); };
  });
  await page.goto('/');
  await expect(gallery(page)).toHaveAccessibleName('Galerie');
  await expect(page.locator('#gallery-empty')).toBeVisible();
  await expect(page.locator('#gallery-empty')).toHaveText('Aucun projet enregistré');
  await expect(page.locator('.creation-gallery > p:visible')).toHaveCount(0);
  await expect(page.locator('#file-status')).toBeHidden();
  await expect(page.locator('#close-files')).toBeHidden();
  await expect(page.locator('#project-name')).toBeHidden();
  await expect(page.locator('#gallery-query')).not.toBeFocused();
  const covers = page.locator('#demo-list img');
  await expect(covers).toHaveCount(7);
  await expect.poll(() => covers.evaluateAll(images => images.every(image =>
    image.naturalWidth === 640 && image.naturalHeight === 400 && new URL(image.src).origin === location.origin))).toBe(true);
  expect(await covers.evaluateAll(images => new Set(images.map(img => img.src)).size)).toBe(7);
  await page.screenshot({ path: info.outputPath('galerie-accueil.png') });
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toBeVisible();
  expect(await page.evaluate(() => window.draws)).toBe(0);
  await openProject(page, page.locator('#gallery-new'));
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Atelier vide/);
  await expect.poll(() => page.evaluate(() => window.draws)).toBeGreaterThan(1);
  await folder(page);
  const before = await page.evaluate(() => window.draws);
  await page.locator('#gallery-query').fill('ARCHIPEL celeste');
  await expect(page.locator('#demo-list .open-card:visible')).toHaveCount(1);
  expect(await page.evaluate(() => window.draws)).toBe(before);
  await openProject(page, demo(page, 'archipel-celeste'));
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Archipel céleste/);
  await expect.poll(() => page.evaluate(() => window.draws)).toBeGreaterThan(before);
});

test('the cloud port loads four files on demand, plays and reopens its own million imported points', async ({ page }, info) => {
  test.setTimeout(100_000);
  const files = [];
  page.on('request', req => {
    const ext = /\.(ply|splat|obj|stl)$/i.exec(new URL(req.url()).pathname);
    if (ext) files.push(ext[1]);
  });
  await page.goto('/');
  await expect(demo(page, 'port-des-nuages')).toBeAttached();
  expect(files).toEqual([]);
  await demo(page, 'port-des-nuages').tap();
  await expect(gallery(page)).toBeHidden({ timeout: 30_000 });
  expect(files.slice().sort()).toEqual(['obj', 'ply', 'splat', 'stl']);
  const count = page.locator('#stat-splats');
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expect(page.locator('#stat-edits')).toHaveText(/^1\s000\s000 pour les objets$/);
  await expect(page.locator('#stat-splat-split')).toHaveText('0 de sculpture · 0 de peinture');
  await expect(page.locator('#density-alert')).toBeVisible();
  await expect(page.locator('#live-values')).toBeVisible();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/port des nuages/i);
  await page.screenshot({ path: info.outputPath('port.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#unpossess-btn')).toBeVisible();
  await expect(page.locator('#density-alert')).toBeHidden();
  await page.screenshot({ path: info.outputPath('port-jeu.png') });
  await tap(page, '#unpossess-btn');
  await folder(page);
  await save(page, 'Port mixte');
  await page.reload();
  await page.locator('.creation-row .open-card').tap();
  await expect(gallery(page)).toBeHidden({ timeout: 30_000 });
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expect(page.locator('#density-alert')).toBeVisible();
  await expect(page.locator('#live-values')).toBeHidden();
  await tap(page, '#mode-assembly-btn');
  for (const model of ['phare', 'dirigeable', 'cumuli', 'biplan']) {
    await expect(page.locator('#bp-scan-port-' + model + '-btn')).toBeAttached();
  }
  // Project data are self contained, including the four source clouds.
  expect(files.length).toBe(4);
});

test('the million-point clock survives play, a saved gallery reload and a new stroke above one million', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype, draw = gl.drawElementsInstanced;
    window.largeFrames = [];
    gl.drawElementsInstanced = function (...args) {
      if (args[1] === 6 && args[4] >= 50_000 && this.getParameter(this.COLOR_WRITEMASK)[0]) window.largeFrames.push(args[4]);
      return draw.apply(this, args);
    };
  });
  await page.goto('/');
  await openProject(page, demo(page, 'horloge-des-marees'));
  const live = page.locator('#live-stats');
  const count = page.locator('#stat-splats');
  await expect(live).toBeVisible();
  await expect(page.locator('#density-alert')).toHaveText('Scène dense');
  await expect(page.locator('#live-values')).toHaveText(/^1\s000\s000 pts\s+·\s+\d+ i\/s$/);
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBe(1_000_012);
  await page.screenshot({ path: info.outputPath('horloge.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toContainText('0 / 3');
  // Play keeps the complete document but submits just the visible dabs.
  // Ignore the shadow passes and wait for the follow camera to settle.
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBeLessThan(900_000);
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBeGreaterThan(650_000);
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await page.waitForTimeout(1500);
  await expect(live).toBeVisible();
  await expect(page.locator('#density-alert')).toBeHidden();
  await page.screenshot({ path: info.outputPath('horloge-jeu.png') });
  await tap(page, '#unpossess-btn');
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBe(1_000_012);
  await folder(page);
  await save(page, 'Test million');
  await page.reload();
  await openProject(page, page.locator('.creation-row .open-card'));
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBe(1_000_012);
  await page.mouse.click(590, 411);
  await expect.poll(async () => Number((await count.textContent()).replace(/\D/g, ''))).toBeGreaterThan(1_000_000);
  await expect(page.locator('#density-alert')).toHaveText('Au-delà de 1 M');
  await tap(page, '#undo-btn');
  await expect(page.locator('#density-alert')).toHaveText('Scène dense');
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
});

test('search by name and author, order, rotate, then reopen a creation from its actual thumbnail', async ({ page }, info) => {
  await page.goto('/');
  await openProject(page, demo(page));
  await folder(page);
  await save(page, 'Été au jardin', 'Loïc');
  await openProject(page, demo(page, 'sanctuaire-elementaire'));
  await folder(page);
  await save(page, 'Nuit des planètes', 'Inès');
  await page.reload();
  const names = page.locator('.creation-row strong');
  await expect(names).toHaveText(['Nuit des planètes', 'Été au jardin']);
  await expect(page.locator('#demo-gallery')).toBeVisible();
  await expect(page.locator('.creation-gallery > p:visible')).toHaveCount(0);
  await page.locator('#gallery-order').selectOption('name');
  await expect(names).toHaveText(['Été au jardin', 'Nuit des planètes']);
  const query = page.locator('#gallery-query');
  await query.fill('loic ETE');
  await expect(page.locator('.creation-row:visible strong')).toHaveText(['Été au jardin']);
  await expect(page.locator('#demo-gallery')).toBeHidden();
  await query.fill('inexistant');
  await expect(page.locator('#gallery-no-results')).toBeVisible();
  await tap(page, '#gallery-reset');
  await expect(page.locator('#library-count')).toHaveText('2');
  for (const [width, height] of [[1194, 834], [820, 1180], [568, 320], [390, 740], [320, 700]]) {
    await page.setViewportSize({ width, height });
    for (const target of [gallery(page), page.locator('.creation-gallery'), page.locator('.gallery-header')]) {
      expect(await target.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    for (const selector of ['#gallery-new', '#gallery-import', '#gallery-query', '.more-card', '.open-card']) {
      const rect = await page.locator(selector).first().boundingBox();
      expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
    }
    if (width === 820) await page.screenshot({ path: info.outputPath('galerie-portrait.png') });
  }
  const thumb = page.locator('.creation-row img').first();
  await expect(thumb).toHaveJSProperty('naturalWidth', 640);
  await openProject(page, thumb);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Été au jardin/);
  const scene = await exportProject(page);
  expect(scene.genealogy.author).toBe('Loïc');
  expect(scene.logic.gadgets.length).toBeGreaterThan(0);
});

test('resume preserves the undo stack, a new project can be cancelled or saved, and the gallery exports the saved copy', async ({ page }) => {
  await page.goto('/');
  await openProject(page, demo(page));
  await folder(page);
  await save(page, 'Mon jardin');
  await tap(page, '#close-files');
  const original = await exportProject(page);
  await page.mouse.click(594, 410);
  const changed = await exportProject(page);
  expect(changed.sculptEdits.length).toBeGreaterThan(original.sculptEdits.length);
  await folder(page);
  await expect(page.locator('.creation-row .open-card')).toHaveAccessibleName('Reprendre Mon jardin');
  await tap(page, '.creation-row .more-card');
  const pending = page.waitForEvent('download');
  await tap(page, '#creation-export');
  const file = await pending;
  expect(file.suggestedFilename()).toBe('Mon jardin.json');
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(original);
  await openProject(page, page.locator('.creation-row .open-card'));
  await expect(page.locator('#undo-btn')).toBeEnabled();
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
  await tap(page, '#redo-btn');
  await folder(page);
  await tap(page, '#gallery-new');
  await tap(page, '#decision-dialog [value=cancel]');
  await expect(gallery(page)).toBeVisible();
  await tap(page, '#gallery-new');
  await tap(page, '#decision-dialog [value=accept]');
  await expect(gallery(page)).toBeHidden();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Atelier vide/);
  await folder(page);
  await openProject(page, page.locator('.creation-row .open-card'));
  expect(await exportProject(page)).toEqual(changed);
});

test('a missing legacy cover does not hide a project, and no scene blob is read while browsing', async ({ page }) => {
  await page.goto('/');
  await openProject(page, demo(page, 'clairiere-hybride'));
  await folder(page);
  await save(page, 'Première cascade');
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('splatshaper-creations');
    request.onsuccess = () => {
      const tx = request.result.transaction('entries', 'readwrite');
      const store = tx.objectStore('entries'), cursor = store.openCursor();
      cursor.onsuccess = () => {
        const entry = cursor.result.value;
        delete entry.thumbnail;
        delete entry.view;
        cursor.result.update(entry);
      };
      tx.oncomplete = () => { request.result.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.addInitScript(() => {
    window.reads = 0;
    for (const name of ['get', 'getAll', 'openCursor']) {
      const original = IDBObjectStore.prototype[name];
      IDBObjectStore.prototype[name] = function (...args) {
        if (this.name === 'scenes' && this.transaction.db.name === 'splatshaper-creations') window.reads++;
        return original.apply(this, args);
      };
    }
  });
  await page.reload();
  await expect(page.locator('.creation-row .cover')).toContainText('Aperçu indisponible');
  await expect(page.locator('.creation-row img')).toHaveCount(0);
  expect(await page.evaluate(() => window.reads)).toBe(0);
  await openProject(page, page.locator('.creation-row .open-card'));
  expect(await page.evaluate(() => window.reads)).toBe(1);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Première cascade/);
});

test('storage failure still allows demos and importing a JSON file at launch', async ({ page }) => {
  await page.goto('/');
  await openProject(page, demo(page, 'sanctuaire-des-vents'));
  const scene = await exportProject(page);
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {
    value: { open() { throw new DOMException('Stockage indisponible', 'SecurityError'); } },
  }));
  await page.reload();
  await expect(page.locator('#gallery-loading')).toHaveText('Stockage local indisponible.');
  await expect(demo(page)).toBeVisible();
  await tap(page, '#gallery-import');
  await expect(page.locator('#project-name')).toBeHidden();
  await expect(page.locator('#choose-file')).toBeVisible();
  await page.locator('#scene-file').setInputFiles({
    name: 'archive.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(scene)),
  });
  await expect(gallery(page)).toBeHidden();
  expect(await exportProject(page)).toEqual(scene);
});
