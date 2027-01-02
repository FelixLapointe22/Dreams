import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { densityFixture } from '../performance/fixtures.mjs';
import { exportProject, openFixture, openSettings } from './project.mjs';

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e => e.message)).toEqual([]));

const tap = (page, selector) => page.locator(selector).tap();
const gallery = page => page.locator('#files-dialog');
const demo = page => page.locator('[data-scene="pyramide-du-soleil"] .open-card');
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

test('the sunset pyramid survives play, a new stroke, undo, redo and a gallery reload', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.locator('#gallery-query').fill('pyramide couchant');
  const card = page.locator('#demo-list .open-card:visible');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAccessibleName(/La pyramide au couchant/);
  await openProject(page, card);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/La pyramide au couchant/);
  const count = page.locator('#stat-splats');
  await expect(count).toHaveText(/^2\s5\d\d\s\d{3} splats$/, { timeout: 35_000 });
  const initial = await count.innerText();
  await page.screenshot({ path: info.outputPath('couchant.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText('En jeu');
  await expect(page.locator('#density-alert')).toBeHidden();
  await page.screenshot({ path: info.outputPath('couchant-jeu.png') });
  await tap(page, '#unpossess-btn');
  await expect(count).toHaveText(initial);
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);

  // The bundled scene has no loose strokes. A reduced preview should
  // produce one complete, reversible edit that survives local storage.
  await tap(page, '#mode-paint-btn');
  await page.mouse.move(525, 460);
  await page.mouse.down();
  await page.mouse.move(685, 475, { steps: 24 });
  await page.mouse.up();
  const total = Number(initial.replace(/\D/g, ''));
  // The HUD is throttled. Read the committed stroke before comparing
  // the final count, never a partial count reported during the gesture.
  const strokes = (await exportProject(page)).paintStrokes;
  const added = strokes.reduce((sum, stroke) => sum + stroke.samples.length, 0);
  expect(added).toBeGreaterThan(0);
  const painted = new Intl.NumberFormat('fr-FR').format(total + added) + ' splats';
  await expect(count).toHaveText(painted);
  await tap(page, '#undo-btn');
  await expect(count).toHaveText(initial);
  await tap(page, '#redo-btn');
  await expect(count).toHaveText(painted);
  await folder(page);
  await save(page, 'Couchant peint');
  await page.reload();
  await openProject(page, page.locator('.creation-row .open-card'));
  await expect(count).toHaveText(painted);
  const doc = await exportProject(page);
  expect(doc.paintStrokes).toEqual(strokes);
  expect(doc.visuals.plans).toHaveLength(8);
  expect(doc.clones).toHaveLength(1166);
});

for (const [name, query, score] of [['Le grand hublot', 'hublot', 'En jeu'], ['Le sommet framboise', 'sommet', 'Orbes 0 / 3']]) test(`${name} opens from the gallery and returns from play without changing the project`, async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.locator('#gallery-query').fill(query);
  const card = page.locator('#demo-list .open-card:visible');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAccessibleName(new RegExp(name));
  await openProject(page, card);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(new RegExp(name));
  const count = page.locator('#stat-splats');
  await expect(count).toHaveText(/^1\s[45]\d\d\s\d{3} splats$/, { timeout: 35_000 });
  const initial = await count.innerText();
  await page.screenshot({ path: info.outputPath(query + '.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText(score);
  await tap(page, '#unpossess-btn');
  await expect(count).toHaveText(initial);
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
});

test('launch shows all five bundled covers and a fresh studio without drawing a hidden WebGL scene', async ({ page }, info) => {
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
  await expect(covers).toHaveCount(5);
  await expect.poll(() => covers.evaluateAll(images => images.every(image =>
    image.naturalWidth === 640 && image.naturalHeight === 400 && new URL(image.src).origin === location.origin))).toBe(true);
  expect(await covers.evaluateAll(images => new Set(images.map(img => img.src)).size)).toBe(5);
  await page.screenshot({ path: info.outputPath('galerie-accueil.png') });
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toBeVisible();
  expect(await page.evaluate(() => window.draws)).toBe(0);
  await openProject(page, page.locator('#gallery-new'));
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/Atelier vide/);
  await expect.poll(() => page.evaluate(() => window.draws)).toBeGreaterThan(1);
  await folder(page);
  const before = await page.evaluate(() => window.draws);
  await page.locator('#gallery-query').fill('PYRAMIDE soleil');
  await expect(page.locator('#demo-list .open-card:visible')).toHaveCount(1);
  expect(await page.evaluate(() => window.draws)).toBe(before);
  await openProject(page, demo(page));
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/La pyramide du Soleil/);
  await expect.poll(() => page.evaluate(() => window.draws)).toBeGreaterThan(before);
});

test('the pyramid opens, plays and exposes the nested mask without editing the project', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await openProject(page, demo(page));
  const count = page.locator('#stat-splats');
  await expect(count).toHaveText(/^[5-7]\d\d\s\d{3} splats$/);
  const total = await count.innerText();
  await expect(page.locator('#density-alert')).toBeHidden();
  await page.screenshot({ path: info.outputPath('pyramide.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText('En jeu');
  await expect(page.locator('#unpossess-btn')).toBeVisible();
  await page.screenshot({ path: info.outputPath('pyramide-jeu.png') });
  await tap(page, '#unpossess-btn');
  await tap(page, '#mode-assembly-btn');
  await expect(page.locator('#palette')).toBeHidden();
  await expect(page.locator('#multi-list-btn')).toHaveText('Liste');
  await tap(page, '#multi-list-btn');
  await expect(page.locator('#clone-list [data-subgroup]')).toHaveCount(5);
  await tap(page, '[data-subgroup=oasis]');
  await expect(page.locator('#sheet-title')).toHaveText('Objets');
  await expect(page.locator('#scope-row')).toBeHidden();
  await tap(page, '[data-subgroup=oasis]');
  for (const id of ['pyramide', 'salle']) await tap(page, '[data-subgroup=' + id + ']');
  await tap(page, '[data-unit=sarcophage]');
  await tap(page, '#enter-group-btn');
  await expect(page.locator('#sheet-title')).toHaveText('Sarcophage');
  await tap(page, '#mode-assembly-btn');
  await tap(page, '#scope-hide');
  await expect(page.locator('#scope-hide')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '[data-frame=selection]:visible');
  await expect(page.locator('[data-frame=quick]:visible')).toHaveText('Vue précédente');
  await tap(page, '#multi-list-btn');
  await page.touchscreen.tap(590, 280);
  await expect(page.locator('#studio-sidebar')).toBeVisible();
  await expect(page.locator('[data-unit=masque]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#selection-shape')).toHaveAttribute('d', /M/);
  await tap(page, '[data-subgroup=masque]');
  await expect(page.locator('[data-unit=cobra]')).toBeHidden();
  await expect(page.locator('#sheet-title')).toHaveText('Sarcophage');
  await page.keyboard.press('Escape');
  await expect(page.locator('#multi-list-btn')).toBeFocused();
  await tap(page, '#multi-list-btn');
  await expect(page.locator('[data-unit=cobra]')).toBeHidden();
  await tap(page, '[data-subgroup=masque]');
  await expect(page.locator('#object-title')).toHaveText('Masque funéraire');
  await expect(page.locator('#object-caption')).toHaveText('Groupe de 4 pièces');
  await expect(page.locator('[data-subgroup=masque]')).toHaveAttribute('aria-expanded', 'true');
  await page.screenshot({ animations: 'disabled', path: info.outputPath('sous-groupes.png') });
  await tap(page, '[data-unit=cobra]');
  await expect(page.locator('#sheet-title')).toHaveText('Masque funéraire');
  await expect(page.locator('#object-title')).toHaveText('Cobra royal');
  await tap(page, '#asm-tool-multi');
  await page.locator('#clone-list input[value=barbe]').check();
  await expect(page.locator('#multi-count')).toHaveText('2 sur 4');
  const outline = await page.locator('#selection-shape').getAttribute('d');
  await page.keyboard.press('h');
  await expect(page.locator('#restore-interface')).toBeVisible();
  await expect(page.locator('#selection-contour')).toBeHidden();
  await expect(page.locator('#object-handles')).toBeHidden();
  await page.touchscreen.tap(590, 280);
  await page.mouse.move(590, 410);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(640, 380, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('h');
  await expect(page.locator('#selection-shape')).not.toHaveAttribute('d', outline);
  await expect(page.locator('#object-handles')).toBeVisible();
  await expect(page.locator('#move-object-btn')).toBeVisible();
  await tap(page, '#multi-list-btn');
  await expect(page.locator('#sheet-title')).toHaveText('Masque funéraire');
  await expect(page.locator('#clone-list input:checked')).toHaveCount(2);
  for (const id of ['cobra', 'barbe']) await expect(page.locator('#clone-list input[value=' + id + ']')).toBeChecked();
  await tap(page, '#multi-options [data-clones=all]');
  await expect(page.locator('#multi-count')).toHaveText('4 sur 4');
  await expect(page.locator('#group-selection-btn')).toBeHidden();
  await tap(page, '#multi-options [data-clones=none]');
  await expect(page.locator('#multi-count')).toHaveText('0 sur 4');
  await tap(page, '#asm-tool-multi');
  await tap(page, '#scope-row');
  await expect(page.locator('#object-title')).toHaveText('Masque funéraire');
  await tap(page, '#enter-group-btn');
  await tap(page, '#close-sheet');
  await expect(page.locator('[data-frame=quick]:visible')).toHaveText('Cadrer');
  await tap(page, '[data-frame=quick]:visible');
  await openSettings(page);
  await expect(page.locator('[data-backdrop=hidden]')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '#close-sheet');
  await expect(page.locator('#scope-exit-btn')).toBeVisible();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.screenshot({ animations: 'disabled', path: info.outputPath('masque.png') });
  for (let i = 0; i < 4; i++) await tap(page, '#scope-exit-btn');
  await expect(page.locator('#scope-exit-btn')).toBeHidden();
  await expect(count).toHaveText(total);
  await folder(page);
  await save(page, 'Égypte');
  await page.reload();
  await openProject(page, page.locator('.creation-row .open-card'));
  await expect(count).toHaveText(total);
  const scene = await exportProject(page);
  expect(scene.groups.find(g => g.id === 'masque').members).toEqual(['nemes', 'visage', 'cobra', 'barbe']);
  expect(scene.view.position[2]).toBeGreaterThan(30);
  expect(scene.atmosphere.theme).toBe('desert');
  expect(scene.logic.gadgets.filter(g => g.kind === 'light')).toHaveLength(5);
});

test('a million-point document survives play, a saved gallery reload and a new stroke above one million', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype, draw = gl.drawElementsInstanced;
    window.largeFrames = [];
    gl.drawElementsInstanced = function (...args) {
      if (args[1] === 6 && args[4] >= 50_000 && this.getParameter(this.COLOR_WRITEMASK)[0]) window.largeFrames.push(args[4]);
      return draw.apply(this, args);
    };
  });
  await openFixture(page, JSON.parse(densityFixture(1_000_000).buffer));
  await openSettings(page);
  await tap(page, '#thermometer-hud summary');
  await page.locator('#show-stats').check();
  await tap(page, '#close-sheet');
  const live = page.locator('#live-stats');
  const count = page.locator('#stat-splats');
  await expect(live).toBeVisible();
  await expect(page.locator('#density-alert')).toHaveText('Scène dense');
  await expect(page.locator('#live-values')).toHaveText(/^1\s000\s000 pts\s+·\s+\d+ i\/s$/);
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  // This fixed opening view excludes 29,320 marks outside the frustum.
  // The twelve spawn ring marks remain separate from the authored total.
  const editorDraw = 1_000_012 - 29_320;
  const expectEditorDraw = () => expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBe(editorDraw);
  await expectEditorDraw();
  await page.screenshot({ path: info.outputPath('charge.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toContainText('0 / 2');
  // Play keeps the complete document but submits just the visible dabs.
  // Ignore the shadow passes and wait for the follow camera to settle.
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBeLessThan(1_000_000);
  await expect.poll(() => page.evaluate(() => window.largeFrames.at(-1))).toBeGreaterThan(300_000);
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await page.waitForTimeout(1500);
  await expect(live).toBeVisible();
  await expect(page.locator('#density-alert')).toBeHidden();
  await page.screenshot({ path: info.outputPath('charge-jeu.png') });
  await tap(page, '#unpossess-btn');
  await expectEditorDraw();
  await folder(page);
  await save(page, 'Test million');
  await page.goto('/');
  await openProject(page, page.locator('.creation-row .open-card'));
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expectEditorDraw();
  await page.mouse.click(590, 411);
  await expect.poll(async () => Number((await count.textContent()).replace(/\D/g, ''))).toBeGreaterThan(1_000_000);
  await expect(page.locator('#density-alert')).toHaveText('Au-delà de 1 M');
  await tap(page, '#undo-btn');
  await expect(page.locator('#density-alert')).toHaveText('Scène dense');
  await expect(count).toHaveText(/^1\s000\s000 splats$/);
  await expectEditorDraw();
});

test('search by name and author, order, rotate, then reopen a creation from its actual thumbnail', async ({ page }, info) => {
  await page.goto('/');
  await openProject(page, demo(page));
  await folder(page);
  await save(page, 'Été au jardin', 'Loïc');
  await openProject(page, page.locator('#gallery-new'));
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
  await openProject(page, page.locator('#gallery-new'));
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
  await openProject(page, demo(page));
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
  await openProject(page, page.locator('#gallery-new'));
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
