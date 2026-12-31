import { ribbon } from '../fixtures/workbench.mjs';
import { test, expect } from '@playwright/test';
import { exportProject, openFiles, openFixture, openSettings, selectObject, useTablet } from './project.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

const capture = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });

async function draw(page, x, y, endX) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(endX, y);
  await page.mouse.up();
}

async function create(page, name) {
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#new-object-btn').tap();
  await expect(page.locator('#finish-object-btn')).toBeDisabled();
  await expect(page.locator('#mode-logic-btn')).toBeDisabled();
  await page.locator('#object-name').fill(name);
  await draw(page, 557, 412, 645);
  await expect(page.locator('#finish-object-btn')).toBeEnabled();
}

async function finish(page) {
  await page.locator('#finish-object-btn').tap();
  await expect(page.locator('#edit-object-btn')).toBeVisible();
}

async function blank(page, discard = false) {
  await page.locator('#project-btn').tap();
  await page.locator('#project-new').click();
  if (discard) await page.locator('#decision-dialog').getByText('Continuer sans enregistrer').tap();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/vide/);
}

test('the workshop isolates its history and applies edits to one or all linked instances', async ({ page }, info) => {
  const world = await exportProject(page);
  await create(page, 'Galet de lune');
  await page.locator('#undo-btn').tap();
  await expect(page.locator('#finish-object-btn')).toBeDisabled();
  await page.locator('#redo-btn').tap();
  await page.locator('#mode-paint-btn').tap();
  await page.mouse.click(592, 410);
  await capture(page, info, 'atelier-objet');
  await finish(page);
  const first = await exportProject(page);
  expect(first.sculptEdits).toEqual(world.sculptEdits);
  expect(first.paintStrokes).toEqual(world.paintStrokes);
  expect(first.objects).toHaveLength(1);
  expect(first.objects[0].name).toBe('Galet de lune');
  expect(first.objects[0].sculptEdits.length).toBeGreaterThan(0);
  expect(first.objects[0].paintStrokes).toHaveLength(1);
  expect(first.clones.at(-1).blueprintId).toBe(first.objects[0].id);
  await page.locator('#duplicate-object-btn').tap();
  await page.locator('#scale-handle').tap();
  await page.locator('#clone-scale-z-value').fill('1,65');
  await page.locator('#clone-scale-z-value').press('Enter');
  await page.locator('#close-sheet').tap();
  const pair = await exportProject(page);
  expect(pair.clones.at(-1).scaleZ).toBe(1.65);
  expect(pair.clones.at(-2)).toEqual(first.clones.at(-1));
  expect(pair.clones.at(-1).blueprintId).toBe(first.objects[0].id);
  expect(pair.clones.at(-1).position).not.toEqual(first.clones.at(-1).position);
  await capture(page, info, 'objets-lies');
  const dialog = page.locator('#decision-dialog');
  await page.locator('#edit-object-btn').tap();
  await dialog.getByText('Les 2 exemplaires', { exact: true }).tap();
  await page.locator('#object-name').fill('Double galet');
  await page.mouse.click(598, 410);
  await finish(page);
  const linked = await exportProject(page);
  expect(linked.objects).toHaveLength(1);
  expect(linked.objects[0].name).toBe('Double galet');
  expect(linked.objects[0].sculptEdits.length).toBeGreaterThan(first.objects[0].sculptEdits.length);
  expect(linked.clones.slice(-2)).toEqual(pair.clones.slice(-2).map(c => ({ ...c, blueprintId: linked.objects[0].id })));
  expect(linked.logic).toEqual(world.logic);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(pair);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(linked);
  await page.locator('#edit-object-btn').tap();
  await dialog.getByText('Cet objet seulement').tap();
  await page.locator('#object-name').fill('Galet rose');
  await finish(page);
  const single = await exportProject(page);
  expect(single.objects.map(o => o.name)).toEqual(['Double galet', 'Galet rose']);
  expect(single.clones.at(-2)).toEqual(linked.clones.at(-2));
  expect(single.clones.at(-1)).toEqual({ ...linked.clones.at(-1), blueprintId: single.objects[1].id });
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.locator('.object-entry')).toHaveCount(2);
  await expect(page.locator('.object-entry img')).toHaveCount(2);
  await capture(page, info, 'mes-objets');
});

test('a long ribbon and its painted edges become one editable model by touch', async ({ page }, info) => {
  await openFixture(page, ribbon);
  await useTablet(page);
  const before = await exportProject(page);
  const belongs = item => item.strokeId === 'ruban-du-vent';
  const dabs = before.sculptEdits.filter(belongs);
  const borders = before.paintStrokes.filter(belongs);
  expect(dabs.length).toBeGreaterThan(80);
  expect(borders).toHaveLength(2);
  await page.locator('#studio-message').waitFor({ state: 'hidden' });
  await capture(page, info, 'ruban');
  await page.locator('[data-finger=draw]').tap();
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  await page.touchscreen.tap(597, 417);
  await expect(page.locator('#confirm-group-btn')).toContainText('(1)');
  await page.locator('#confirm-group-btn').tap();
  await page.locator('#object-name').fill('Ruban des vents');
  await finish(page);
  const grouped = await exportProject(page);
  expect(grouped.objects).toHaveLength(1);
  const [object] = grouped.objects;
  expect(object.sculptEdits.map(p => p.id)).toEqual(dabs.map(p => p.id));
  expect(object.paintStrokes.map(p => p.id)).toEqual(borders.map(p => p.id));
  expect(grouped.sculptEdits.some(belongs) || grouped.paintStrokes.some(belongs)).toBe(false);
  expect(grouped.clones[0].blueprintId).toBe(object.id);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(grouped);
});

test('grouping from the canvas or list replaces the selected gestures only, in one undo step', async ({ page }, info) => {
  await blank(page);
  await draw(page, 525, 420, 580);
  await page.mouse.click(708, 447);
  const before = await exportProject(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  await expect(page.locator('#confirm-group-btn')).toBeDisabled();
  await page.touchscreen.tap(525, 420);
  await expect(page.locator('#confirm-group-btn')).toContainText('(1)');
  await page.locator('#group-list-btn').tap();
  const checked = page.locator('#part-list input:checked');
  await expect(checked).toHaveCount(1);
  await page.locator('[data-parts=all]:visible').first().tap();
  const inputs = page.locator('#part-list input');
  await expect(checked).toHaveCount(await inputs.count());
  await page.locator('[data-parts=none]:visible').first().tap();
  await inputs.first().check();
  await inputs.nth(1).check();
  await capture(page, info, 'selection-formes');
  await page.locator('#confirm-group-btn').tap();
  await page.locator('#object-name').fill('Deux formes');
  await page.locator('#cancel-object-btn').tap();
  await page.locator('#decision-dialog').getByText('Quitter sans enregistrer', { exact: true }).tap();
  await expect(page.locator('#object-dock')).toBeVisible();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#catalog-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  await page.locator('#group-list-btn').tap();
  await inputs.first().check();
  await inputs.nth(1).check();
  await page.locator('#confirm-group-btn').tap();
  await page.locator('#object-name').fill('Deux formes');
  await finish(page);
  const grouped = await exportProject(page);
  expect(grouped.objects).toHaveLength(1);
  expect(grouped.objects[0].sculptEdits.length + grouped.sculptEdits.length).toBe(before.sculptEdits.length);
  expect(grouped.clones).toHaveLength(before.clones.length + 1);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(grouped);
});

test('Mes objets persists in this browser, and project files can restore a removed model', async ({ page }) => {
  await create(page, 'Petit nuage');
  await finish(page);
  const saved = await exportProject(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  const place = page.getByRole('button', { name: 'Placer Petit nuage' });
  await expect(place).toBeVisible();
  await page.reload();
  await blank(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await place.tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  expect((await exportProject(page)).objects).toBeUndefined();
  await page.mouse.click(588, 425);
  const placed = await exportProject(page);
  expect(placed.objects).toEqual(saved.objects);
  expect(placed.clones.at(-1).blueprintId).toEqual(saved.objects[0].id);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Retirer Petit nuage de Mes objets' }).tap();
  await page.locator('#decision-dialog').getByText('Retirer de la bibliothèque').tap();
  await expect(page.locator('#object-library-info')).toHaveText('Aucun modèle enregistré');
  await expect(page.locator('#object-library-list')).toContainText('Dans cette scène uniquement');
  await page.locator('#close-sheet').tap();
  expect(await exportProject(page)).toEqual(placed);
  await page.reload();
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'nuage.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  expect(await exportProject(page)).toEqual(saved);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Garder Petit nuage dans Mes objets' }).tap();
  await expect(page.locator('.object-entry img')).toHaveCount(1);
});

test('a touch placement stays provisional, and successive linked copies have distinct anchors', async ({ page }) => {
  await create(page, 'Pierre');
  await finish(page);
  const original = await exportProject(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Placer Pierre' }).tap();
  // The model loads from IndexedDB. A tap while the shelf is open only dismisses it.
  await expect(page.locator('#asm-tool-stamp')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await page.touchscreen.tap(705, 416);
  await page.keyboard.press('h');
  await expect(page.locator('#action-confirm')).toHaveText('Poser');
  await expect(page.locator('#action-confirm')).toBeVisible();
  await expect(page.locator('#object-dock')).toBeHidden();
  await page.locator('#action-cancel').tap();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Placer Pierre' }).tap();
  await page.touchscreen.tap(705, 416);
  await page.locator('#action-confirm').tap();
  const placed = await exportProject(page);
  expect(placed.clones.at(-1).blueprintId).toBe(original.objects[0].id);
  expect(placed.clones).toHaveLength(original.clones.length + 1);
  await selectObject(page, placed.clones.at(-1).id, 'tree');
  await page.locator('#close-sheet').tap();
  for (let i = 0; i < 4; i++) await page.locator('#duplicate-object-btn').tap();
  await expect(page.locator('#linked-count')).toHaveText('×6');
  const copies = (await exportProject(page)).clones.slice(-6);
  expect(new Set(copies.map(c => c.id)).size).toBe(6);
  expect(new Set(copies.map(c => c.blueprintId)).size).toBe(1);
  expect(new Set(copies.map(c => c.position.map(a => a.toFixed(2)).join(','))).size).toBe(6);
  await page.locator('#edit-object-btn').tap();
  await page.locator('#decision-dialog').getByText('Les 6 exemplaires', { exact: true }).tap();
  await page.touchscreen.tap(570, 420);
  await page.locator('#cancel-object-btn').tap();
  await page.locator('#decision-dialog').getByText('Quitter sans enregistrer', { exact: true }).tap();
  await expect(page.locator('#object-identity')).toBeHidden();
  expect((await exportProject(page)).clones.slice(-6)).toEqual(copies);
});

test('the workshop and object controls stay reachable in tablet, portrait and compact layouts', async ({ page }, info) => {
  const problems = [];
  async function check(layout, selectors) {
    for (const [width, height] of [[1194,834], [1024,768], [834,1194], [768,1024],
      [660,800], [560,748], [480,744], [414,896], [390,844], [320,568], [844,390]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const issues = await page.evaluate(selectors => {
        const errors = [];
        const boxes = [];
        for (const selector of selectors) {
          const node = document.querySelector(selector);
          const rect = node.getBoundingClientRect();
          if (!rect.width || rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1)
            errors.push([selector, 'outside', rect.x, rect.y, rect.width, rect.height]);
          if (node.scrollWidth - node.clientWidth > 1) errors.push([selector, 'overflow', node.scrollWidth - node.clientWidth]);
          for (const [name, box] of boxes) {
            if (Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 1 &&
                Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 1) errors.push([selector, 'overlaps', name]);
          }
          boxes.push([selector, rect]);
        }
        return errors;
      }, selectors);
      if (issues.length) problems.push([layout, width, issues]);
      if (width === 320 || width === 834 && layout === 'atelier') await capture(page, info, layout + '-' + width);
    }
    await page.setViewportSize({ width: 1194, height: 834 });
  }
  await create(page, 'Mon très grand modèle de champignon des champs');
  await check('atelier', ['#object-identity', '#history', '#touch-mode', '#settings-btn', '#cancel-object-btn', '#finish-object-btn']);
  await finish(page);
  await page.locator('#duplicate-object-btn').tap();
  await check('objets', ['#object-dock', '#editor-mode-nav', '#object-card']);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.locator('.object-entry img')).toBeVisible();
  await check('bibliotheque', ['#sheet-body', '#editor-mode-nav']);
  await page.locator('#close-sheet').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#asm-tool-stamp').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  await page.locator('#group-list-btn').tap();
  await page.locator('#part-list input').first().check();
  await check('groupement', ['#sheet-body', '#palette', '#group-dock', '#editor-mode-nav']);
  expect(problems).toEqual([]);
});

test('a native tree with paint can be grouped, duplicated and played without moving the terrain or the camera', async ({ page }, info) => {
  const scene = await exportProject(page);
  const volumes = ['test-trunk', 'test-canopy', 'test-leaves'];
  const details = ['boughs', 'foliage', 'blossoms', 'petals'];
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#group-shapes-btn').tap();
  await page.locator('#group-list-btn').tap();
  const inputs = page.locator('#part-list input');
  const shapes = scene.sculptEdits.slice().reverse();
  const paint = scene.paintStrokes.slice().reverse();
  for (const id of volumes) await inputs.nth(shapes.findIndex(s => s.id === id)).check();
  for (const id of details) await inputs.nth(shapes.length + paint.findIndex(s => s.id === id)).check();
  await expect(page.locator('#confirm-group-btn')).toContainText('(7)');
  await page.locator('#confirm-group-btn').tap();
  const name = page.locator('#object-name');
  await name.fill('Cerisier en fleurs');
  await name.press('Enter');
  await openSettings(page);
  await page.locator('#thermometer-hud summary').tap();
  await expect(page.locator('#stat-splat-split')).toContainText('par exemplaire × 1');
  await expect(page.locator('#stat-splat-split')).not.toHaveText(/^0 par/);
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#studio-message')).toBeHidden();
  await capture(page, info, 'atelier-cerisier');
  await finish(page);
  const planted = await exportProject(page);
  expect(planted.objects[0].sculptEdits.map(e => e.id)).toEqual(volumes);
  expect(planted.objects[0].paintStrokes.map(s => s.id)).toEqual(details);
  expect(planted.paintStrokes).toEqual(scene.paintStrokes.filter(s => !details.includes(s.id)));
  expect(planted.sculptEdits).toEqual(scene.sculptEdits.filter(e => !volumes.includes(e.id)));
  await page.locator('#duplicate-object-btn').tap();
  await page.locator('#mode-assembly-btn').tap();
  for (const [axis, value] of [['X','1.65'], ['Y','0.36'], ['Z','-0.58']]) {
    const field = page.locator('[data-axis=' + axis + ']');
    await field.fill(value);
    await field.press('Enter');
    await field.blur();
  }
  await page.locator('#slider-clone-scale').press('Home');
  await page.locator('#slider-clone-scale').press('PageUp');
  await page.locator('#close-sheet').tap();
  const pair = await exportProject(page);
  expect(pair.clones.at(-1).position).toEqual([1.65,.36,-.58]);
  expect(pair.logic).toEqual(scene.logic);
  await page.locator('#edit-object-btn').tap();
  await page.locator('#decision-dialog').getByText('Les 2 exemplaires', { exact: true }).tap();
  await finish(page);
  expect(await exportProject(page)).toEqual(pair);
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#object-dock')).toBeHidden();
  await page.locator('#unpossess-btn').tap();
  expect(await exportProject(page)).toEqual(pair);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.locator('.object-entry img')).toBeVisible();
  await capture(page, info, 'bibliotheque-cerisier');
  await page.locator('#close-sheet').tap();
  await page.locator('#edit-object-btn').tap();
  await capture(page, info, 'copies-cerisier');
  await page.keyboard.press('Escape');
  expect(await exportProject(page)).toEqual(pair);
});

test('finishing a quick stroke waits for projection and restores the scene worker', async ({ page }) => {
  const gate = Promise.withResolvers();
  let requested = false;
  await page.route('**/assets/projectionWorker-*.js', async route => {
    requested = true;
    await gate.promise;
    await route.continue();
  });
  try {
    // WebKit may defer "load" until the deliberately blocked worker starts.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(() => requested).toBe(true);
    await create(page, 'Trait rapide');
    await page.locator('#finish-object-btn').tap();
    await expect(page.locator('#finish-object-btn')).toBeDisabled();
    await expect(page.locator('#cancel-object-btn')).toBeDisabled();
    await page.mouse.click(472, 410);
  } finally { gate.resolve(); }
  await expect(page.locator('#edit-object-btn')).toBeVisible();
  const saved = await exportProject(page);
  const edits = saved.objects[0].sculptEdits;
  expect(edits.length).toBeGreaterThan(1);
  expect(new Set(edits.map(p => p.strokeId)).size).toBe(1);
  await page.locator('#mode-sculpt-btn').tap();
  await draw(page, 504, 428, 565);
  const extended = await exportProject(page);
  expect(extended.sculptEdits.length).toBeGreaterThan(saved.sculptEdits.length);
  expect(extended.objects).toEqual(saved.objects);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(saved);
});

test('when local storage is unavailable the project still owns its model and can place another copy', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {
    value: { open() { throw new DOMException('Stockage indisponible', 'SecurityError'); } },
  }));
  await page.reload();
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await create(page, 'Étoile');
  await finish(page);
  await expect(page.locator('#studio-message')).toContainText('Bibliothèque indisponible');
  const original = await exportProject(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.locator('#object-library-info')).toContainText('Stockage local indisponible');
  await expect(page.locator('#object-library-list')).toContainText('Dans cette scène uniquement');
  await page.getByRole('button', { name: 'Placer Étoile' }).tap();
  await page.mouse.click(705, 421);
  const withCopy = await exportProject(page);
  expect(withCopy.objects).toEqual(original.objects);
  expect(withCopy.clones.at(-1).blueprintId).toBe(original.objects[0].id);
  expect(withCopy.clones).toHaveLength(original.clones.length + 1);
});

test('edit a library model directly, without placing it or disturbing the current scene and its redo stack', async ({ page }, info) => {
  await create(page, 'Soleil');
  await finish(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await expect(page.getByRole('button', { name: 'Modifier Soleil' })).toBeVisible();
  await page.reload();
  await blank(page);
  await page.mouse.click(580, 410);
  const stroke = await exportProject(page);
  await page.locator('#undo-btn').tap();
  const before = await exportProject(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Modifier Soleil' }).tap();
  await expect(page.locator('#object-name')).toHaveValue('Soleil');
  await page.locator('#object-name').fill('Aurore');
  await page.mouse.click(596, 413);
  await page.locator('#finish-object-btn').tap();
  await expect(page.getByRole('button', { name: 'Modifier Aurore' })).toBeVisible();
  await expect(page.locator('.object-entry')).toHaveCount(1);
  await capture(page, info, 'modifier-dans-mes-objets');
  await page.locator('#close-sheet').tap();
  expect(await exportProject(page)).toEqual(before);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(stroke);
  await page.reload();
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Placer Aurore' }).tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  await page.mouse.click(588, 420);
  await expect(page.locator('#edit-object-btn')).toBeVisible();
  const placed = await exportProject(page);
  expect(placed.objects.map(s => s.name)).toEqual(['Aurore']);
  expect(new Set(placed.objects[0].sculptEdits.map(p => p.strokeId)).size).toBe(2);
});

test('editing in Mes objets offers linked updates or a detached library variant and leaves the original poses intact', async ({ page }) => {
  await create(page, 'Rosée');
  await finish(page);
  await page.locator('#duplicate-object-btn').tap();
  const pair = await exportProject(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Modifier Rosée' }).tap();
  await page.locator('#object-name').fill('Flocon');
  await page.locator('#finish-object-btn').tap();
  const choice = page.locator('#decision-dialog');
  await expect(choice).toContainText('les 2 exemplaires');
  await choice.getByText('Enregistrer une variante').tap();
  await expect(page.locator('.object-entry')).toHaveCount(2);
  await page.locator('#close-sheet').tap();
  expect(await exportProject(page)).toEqual(pair);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await page.getByRole('button', { name: 'Modifier Rosée' }).tap();
  await page.locator('#object-name').fill('Goutte');
  await page.locator('#finish-object-btn').tap();
  await choice.getByText('Mettre à jour le modèle et les 2 copies').tap();
  await expect(page.getByRole('button', { name: 'Modifier Goutte' })).toBeVisible();
  await expect(page.locator('.object-entry')).toHaveCount(2);
  await page.locator('#close-sheet').tap();
  const next = await exportProject(page);
  expect(next.objects.map(o => o.name)).toEqual(['Goutte']);
  expect(next.clones.slice(-2)).toEqual(pair.clones.slice(-2).map(c => ({ ...c, blueprintId: next.objects[0].id })));
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(pair);
});

test('failed library writes leave the model editable and keep the last stored version', async ({ page }) => {
  await create(page, 'Version intacte');
  await finish(page);
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  const edit = page.getByRole('button', { name: 'Modifier Version intacte' });
  await expect(edit).toBeVisible();
  await page.addInitScript(() => {
    IDBObjectStore.prototype.add = () => { throw new DOMException('Stockage plein', 'QuotaExceededError'); };
  });
  await page.reload();
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#catalog-btn').tap();
  await page.locator('#my-objects-btn').tap();
  await edit.tap();
  await page.locator('#object-name').fill('Modifications');
  await page.mouse.click(550, 392);
  await page.locator('#finish-object-btn').tap();
  await expect(page.locator('#studio-message')).toContainText('Le brouillon reste ouvert');
  await expect(page.locator('#object-name')).toHaveValue('Modifications');
  await expect(page.locator('#undo-btn')).toBeEnabled();
  await page.locator('#cancel-object-btn').tap();
  await page.locator('#decision-dialog').getByText('Quitter sans enregistrer', { exact: true }).tap();
  await expect(edit).toBeVisible();
  await expect(page.locator('.object-entry')).toHaveCount(1);
});
