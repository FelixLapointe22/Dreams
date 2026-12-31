import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { download, exportProject, openFixture, openGallery, openSettings, useTablet } from './project.mjs';
import { observeView, view, viewReady } from './view.mjs';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e => e.message)).toEqual([]));
const tap = (page, selector) => page.locator(selector).tap();
const closeSheet = page => tap(page, '#close-sheet');
const snapshot = (page, info, name) => page.screenshot({ animations: 'disabled', path: info.outputPath(name + '.png') });
async function tablet(page) {
  await openFixture(page);
  await useTablet(page);
  await expect(page.locator('[data-finger=view]')).toHaveAttribute('aria-pressed', 'true');
}
async function penPanel(page) {
  await openSettings(page);
  if (!await page.locator('#camera-settings').evaluate(el => el.open)) {
    await tap(page, '#camera-settings summary');
  }
}

test('local gallery restores the saved camera, while recenter returns to the default view', async ({ page }) => {
  await observeView(page);
  await tablet(page);
  const initial = await viewReady(page);
  await page.mouse.move(560, 350);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(740, 415, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => view(page)).not.toEqual(initial);
  await openGallery(page);
  await tap(page, '#gallery-save');
  await page.locator('#project-name').fill('Vue du portail');
  await tap(page, '#save-scene');
  await expect(page.locator('#file-status')).toContainText('Création enregistrée');
  const saved = await view(page);
  expect(saved).not.toEqual(initial);
  await page.goto('/');
  await tap(page, '.creation-row .open-card');
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect.poll(() => view(page)).toEqual(saved);
  await page.locator('#settings-btn').click();
  await page.locator('#quick-reset').click();
  await expect.poll(() => view(page)).toEqual(initial);
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('tablet profile works before first input, all six tools stay accessible and preferences stay local', async ({ page }, info) => {
  await tablet(page);
  const original = await exportProject(page);
  await page.touchscreen.tap(622, 429);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  for (const [width, height] of [[1194, 834], [834, 1194], [1050, 770], [1024, 768], [911, 748], [880, 758], [800, 1024], [768, 1024], [690, 768], [390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const collisions = await page.evaluate(() => {
      const nodes = document.querySelectorAll('#project-btn, #history, #touch-mode, #settings-btn, #possess-play-btn, #palette, #editor-mode-nav');
      const boxes = Array.from(nodes, el => ({ id: el.id, b: el.getBoundingClientRect() })).filter(({ b }) => b.width);
      const issues = [];
      for (const [i, { id, b }] of boxes.entries()) {
        if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) issues.push(id);
        for (const other of boxes.slice(i + 1)) {
          const c = other.b;
          if (b.top < c.bottom && b.bottom > c.top && b.left < c.right && b.right > c.left) issues.push(id + '/' + other.id);
        }
      }
      return issues;
    });
    expect.soft(collisions, width + ' × ' + height).toEqual([]);
    if (width === 834 || width === 1194 || width === 390) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await snapshot(page, info, 'tablette-' + width);
    }
  }
  await page.setViewportSize({ width: 834, height: 1194 });
  for (const mode of ['paint', 'coat', 'effects', 'assembly', 'logic', 'sculpt']) {
    const id = '#mode-' + mode + '-btn';
    await tap(page, id);
    await expect(page.locator(id)).toHaveAttribute('aria-pressed', 'true');
    await tap(page, id);
    await expect(page.locator('#studio-sidebar')).toBeVisible();
    for (const select of await page.locator('#sheet-body select:visible').all()) {
      expect((await select.boundingBox()).height, mode).toBeGreaterThanOrEqual(44);
    }
    await closeSheet(page);
  }
  await tap(page, '#fold-palette');
  await expect(page.locator('#rail-actions')).toBeHidden();
  await page.locator('#settings-btn').click();
  await page.locator('#quick-reset').click();
  await penPanel(page);
  expect((await page.locator('#touch-profile').boundingBox()).height).toBeGreaterThanOrEqual(44);
  await tap(page, '[data-pen=fixed]');
  await expect(page.locator('#slider-sensitivity')).toBeHidden();
  await tap(page, '[data-side=right]');
  await closeSheet(page);
  await openGallery(page);
  expect(JSON.parse(await download(page, 'json'))).toEqual(original);
  await tap(page, '#close-files');
  await page.reload();
  await expect(page.locator('#fold-palette')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#app')).toHaveClass(/right-handed/);
  await tap(page, '#fold-palette');
  await expect(page.locator('#rail-actions')).toBeVisible();
  await penPanel(page);
  await expect(page.locator('[data-pen=fixed]')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '[data-workspace=classic]');
  await closeSheet(page);
  await expect(page.locator('#tablet-files')).toHaveCount(0);
  await expect(page.locator('#quick-pencil')).toHaveCount(0);
});

test('without a keyboard, create a stamp, carve it in mirror, paint, tint, animate, place and wire', exerciseTools);
test('the same six tools work without a keyboard in portrait', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1194 });
  await exerciseTools({ page });
});

async function exerciseTools({ page }) {
  const { width, height } = page.viewportSize();
  const sceneTap = (dx, dy) => page.touchscreen.tap(width / 2 + dx, height / 2 + dy);
  await tablet(page);
  await tap(page, '#project-btn');
  await page.locator('#project-new').click();
  const before = await exportProject(page);
  await tap(page, '[data-finger=draw]');
  await tap(page, '#application-btn');
  await sceneTap(10, 11);
  await tap(page, '#action-confirm');
  const sphere = await exportProject(page);
  expect(sphere.sculptEdits).toHaveLength(before.sculptEdits.length + 1);
  await openSettings(page);
  await tap(page, '#guide-menu summary');
  await tap(page, '#guide-mirror-btn');
  await closeSheet(page);
  await tap(page, '#op-sub-btn');
  await sceneTap(26, 17);
  await tap(page, '#action-confirm');
  const carved = await exportProject(page);
  expect(carved.sculptEdits.slice(-2).map(p => p.op)).toEqual(['sub', 'sub']);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(sphere);
  await openSettings(page);
  await tap(page, '#guide-mirror-btn');
  await closeSheet(page);
  await tap(page, '#mode-paint-btn');
  await sceneTap(7, -18);
  const painted = await exportProject(page);
  expect(painted.paintStrokes).toHaveLength(1);
  await tap(page, '#palette [data-snap=air]');
  await sceneTap(133, -201);
  expect((await exportProject(page)).paintStrokes).toHaveLength(2);
  await tap(page, '#palette [data-snap=surface]');
  await tap(page, '#mode-coat-btn');
  await tap(page, '#coat-ch-finish');
  await tap(page, '#color-btn');
  await tap(page, '#swatch-btn-5');
  await closeSheet(page);
  await sceneTap(7, -18);
  const tinted = (await exportProject(page)).paintStrokes[0];
  expect(tinted.samples[0].color).not.toEqual(painted.paintStrokes[0].samples[0].color);
  expect(tinted.roughness).toBe(painted.paintStrokes[0].roughness);
  await tap(page, '#mode-effects-btn');
  await tap(page, '#movement-btn');
  await tap(page, '#effect-flow-btn');
  await sceneTap(7, -18);
  const animated = await exportProject(page);
  expect(animated.paintStrokes[0].effect).not.toBe(tinted.effect);
  await tap(page, '#effects-pause');
  await expect(page.locator('#effects-pause')).toHaveAccessibleName('Reprendre');
  await tap(page, '#effects-pause');
  await tap(page, '#mode-assembly-btn');
  await tap(page, '#catalog-btn');
  await tap(page, '#bp-floating-pad-btn');
  await tap(page, '#asm-settings');
  await tap(page, '[data-series=points]');
  await closeSheet(page);
  await sceneTap(-217, 43);
  await sceneTap(161, 53);
  await tap(page, '#action-confirm');
  expect((await exportProject(page)).clones.length).toBeGreaterThan(1);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(animated);
  await tap(page, '#mode-logic-btn');
  for (const [kind, x] of [['trigger', -74], ['keyframe', 121]]) {
    await tap(page, '#gadget-btn');
    await tap(page, '[data-gadget=' + kind + ']');
    await sceneTap(x, -1);
  }
  const gadgets = (await exportProject(page)).logic.gadgets;
  expect(gadgets.map(g => g.kind)).toEqual(['trigger', 'keyframe']);
  await tap(page, '#mode-logic-btn');
  await page.locator('#logic-selection').selectOption(gadgets[0].id);
  await page.getByRole('button', { name: 'Relier la sortie' }).tap();
  await page.getByLabel('Relier à').selectOption(gadgets[1].id);
  await closeSheet(page);
  const wired = await exportProject(page);
  expect(wired.logic.wires).toHaveLength(1);
  await tap(page, '#logic-test-btn');
  await sceneTap(-74, -1);
  await tap(page, '#action-cancel');
  expect(await exportProject(page)).toEqual(wired);
  await tap(page, '#undo-btn');
  expect((await exportProject(page)).logic.wires).toEqual([]);
}

test('a failed local overwrite and a truncated document keep the working scene and the last valid save', async ({ page }) => {
  await tablet(page);
  await openGallery(page);
  await tap(page, '#gallery-save');
  await page.locator('#project-name').fill('Version sûre');
  await tap(page, '#save-scene');
  await expect(page.locator('#file-status')).toContainText('Création enregistrée');
  const saved = JSON.parse(await download(page, 'json'));
  await tap(page, '#close-files');
  await page.mouse.click(596, 425);
  await expect(page.locator('#project-btn')).toHaveClass(/dirty/);
  const modified = await exportProject(page);
  expect(modified).not.toEqual(saved);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'scenes') throw new DOMException('quota', 'QuotaExceededError');
      return put.apply(this, args);
    };
  });
  await tap(page, '#project-btn');
  await tap(page, '#project-new');
  await tap(page, '#decision-dialog [value=accept]');
  await expect(page.locator('#file-status')).toContainText('Stockage local plein');
  await expect(page.locator('#file-state')).toContainText('non enregistrées');
  await page.locator('#project-name').fill('Écriture refusée');
  await tap(page, '#save-scene');
  await expect(page.locator('#file-status')).toContainText('Stockage local plein');
  const pending = page.waitForEvent('filechooser');
  await tap(page, '#choose-unfiltered');
  const picker = await pending;
  expect(await picker.element().getAttribute('accept')).toBeNull();
  await picker.setFiles({ name: 'incomplet.json', mimeType: 'application/json', buffer: Buffer.from('{"version":4,') });
  await expect(page.locator('#file-status')).not.toContainText('Stockage local plein');
  await expect(page.locator('#file-status')).toHaveClass(/file-error/);
  await tap(page, '#close-files');
  expect(await exportProject(page)).toEqual(modified);
  await openGallery(page);
  await expect(page.locator('.creation-row strong')).toHaveText('Version sûre');
  await tap(page, '.creation-row .more-card');
  await tap(page, '#creation-reload');
  await tap(page, '#decision-dialog [value=accept]');
  await expect(page.locator('#close-files')).toBeHidden();
  expect(await exportProject(page)).toEqual(saved);
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
});

test('a store that refuses Blob values still reopens the gallery and its thumbnail after a reload', async ({ page }) => {
  await tablet(page);
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (record, ...args) {
      if (record instanceof Blob || record.thumbnail instanceof Blob) throw new DOMException('Blob', 'DataCloneError');
      return add.call(this, record, ...args);
    };
  });
  await openGallery(page);
  await tap(page, '#gallery-save');
  await page.locator('#project-name').fill('Sauvegarde en octets');
  await tap(page, '#save-scene');
  await expect(page.locator('#file-status')).toContainText('Création enregistrée');
  const saved = JSON.parse(await download(page, 'json'));
  await page.reload();
  await openGallery(page);
  await expect(page.locator('.creation-row img')).toBeVisible();
  await expect.poll(() => page.locator('.creation-row img').evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await tap(page, '.creation-row .open-card');
  await expect(page.locator('#close-files')).toBeHidden();
  expect(await exportProject(page)).toEqual(saved);
});

test('gesture diagnostics are opt-in, bounded to the scene, downloadable and cleared on reload', async ({ page }) => {
  await tablet(page);
  await openSettings(page);
  await tap(page, '#diagnostic-panel summary');
  await expect(page.locator('#diagnostic-save')).toBeDisabled();
  await tap(page, '#diagnostic-toggle');
  await closeSheet(page);
  // Replay three readings at the viewport boundary. A lift or a later
  // finger gesture must not force the stylus minimum down to zero.
  for (const pressure of [.25, .75, 0]) {
    await page.locator('#viewport-container').dispatchEvent('pointermove', {
      pointerType: 'pen', pointerId: 31, pressure, buttons: pressure ? 1 : 0,
    });
  }
  await page.touchscreen.tap(502, 418);
  await page.mouse.move(485, 391);
  await page.mouse.click(540, 428);
  await openSettings(page);
  await tap(page, '#diagnostic-toggle');
  await expect(page.locator('#diagnostic-report')).toContainText('médiane');
  await expect(page.locator('#diagnostic-report')).toContainText('Pression du stylet · 0,25 à 0,75');
  const pending = page.waitForEvent('download');
  await tap(page, '#diagnostic-save');
  const report = JSON.parse(await readFile(await (await pending).path()));
  expect(report).toMatchObject({ profile: 'tablet', viewport: [1194, 834] });
  expect(report.medianMs).toBeGreaterThan(0);
  expect(report.p95Ms).toBeGreaterThanOrEqual(report.medianMs);
  expect(report.events.filter(e => e.event === 'pointerdown').map(e => e.pointerType)).toEqual(['touch', 'mouse']);
  expect(report.contactToNextRenderMs.length).toBeGreaterThan(0);
  for (const event of report.events) {
    expect(Object.keys(event).sort()).toEqual(['event', 'hover', 'ms', 'pointerId', 'pointerType', 'pressure', 'samples']);
  }
  await page.reload();
  await openSettings(page);
  await tap(page, '#diagnostic-panel summary');
  await expect(page.locator('#diagnostic-save')).toBeDisabled();
});

test('overlapping passes upload bounded texture views and the final scene can be undone', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const upload = proto.texSubImage2D;
    window.uploads = [];
    proto.texSubImage2D = function (...args) {
      const result = upload.apply(this, args);
      const [, , x, y, width, height, , type, data] = args;
      if (type === this.FLOAT && data instanceof Float32Array) {
        window.uploads.push({ x, y, width, height, length: data.length, error: this.getError() });
      }
      return result;
    };
  });
  await tablet(page);
  const original = await exportProject(page);
  await page.evaluate(() => { window.uploads.length = 0; });
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(542, 419 + i);
    await page.mouse.down();
    await page.mouse.move(652, 419 + i, { steps: 8 });
    await page.mouse.up();
  }
  const edited = await exportProject(page);
  const dabs = edited.sculptEdits.slice(original.sculptEdits.length);
  expect(new Set(dabs.map(dab => dab.strokeId)).size).toBe(3);
  const patches = await page.evaluate(() => window.uploads);
  expect(patches.some(p => p.height > 1 && p.y > 0)).toBe(true);
  for (const p of patches) {
    expect(p.error).toBe(0);
    expect(p.length).toBe(p.width * p.height * 4);
  }
  for (let i = 0; i < 3; i++) await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
});

test('the pressure rail sets depth for finger, parked stamp and mouse at the same radius', async ({ page }) => {
  await tablet(page);
  await tap(page, '#project-btn');
  await page.locator('#project-new').click();
  const before = await exportProject(page);
  const rail = page.locator('#rail-pressure');
  const radius = page.locator('#rail-radius');
  const bounds = await rail.boundingBox();
  await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const depth = Number(await rail.inputValue());
  expect(depth).toBeGreaterThan(.45);
  expect(depth).toBeLessThan(.65);
  await expect(radius).toHaveAttribute('aria-valuetext', '0,46');
  await tap(page, '[data-finger=draw]');
  await page.touchscreen.tap(595, 414);
  const after = await exportProject(page);
  expect(after.sculptEdits).toHaveLength(before.sculptEdits.length + 1);
  expect(after.sculptEdits.at(-1).scale).toEqual([.46, .46 * depth, .46]);
  await tap(page, '#application-btn');
  await tap(page, '#op-sub-btn');
  await page.touchscreen.tap(595, 438);
  await expect(page.locator('#action-confirm')).toBeVisible();
  await tap(page, '#pressure-btn');
  await page.locator('#slider-pressure').evaluate(slider => {
    slider.value = '.35';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(rail).toHaveAttribute('aria-valuetext', '35 %');
  await closeSheet(page);
  await tap(page, '#action-confirm');
  const carved = await exportProject(page);
  expect(carved.sculptEdits.at(-1)).toMatchObject({ op: 'sub', scale: [.46, .46 * .35, .46] });
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(after);
  await tap(page, '#op-add-btn');
  await tap(page, '#application-btn');
  await page.mouse.click(710, 422);
  expect((await exportProject(page)).sculptEdits.at(-1).scale).toEqual([.46, .46 * .35, .46]);
  await tap(page, '#mode-paint-btn');
  await expect(rail).toBeHidden();
  await tap(page, '#mode-sculpt-btn');
  await tap(page, '#pressure-btn');
  await tap(page, '#pressure-reset');
  await expect(rail).toHaveAttribute('aria-valuetext', '100 %');
  await expect(radius).toHaveAttribute('aria-valuetext', '0,46');
});

test('light Pencil strokes in empty space keep a round cross-section and vary their size', async ({ page }) => {
  await page.goto('/?scene=scene-vierge');
  // Remove the solid disc to draw in truly unsupported space.
  await tap(page, '#mode-assembly-btn');
  await page.mouse.click(540, 492);
  await tap(page, '#remove-floor-btn');
  await tap(page, '#mode-sculpt-btn');
  await useTablet(page);
  const original = await exportProject(page);
  const draw = samples => page.locator('#viewport-container canvas').evaluate((canvas, samples) => {
    // Synthetic Pencil events do not own an OS pointer in mobile WebKit.
    canvas.setPointerCapture = () => {};
    for (const [index, [x, value]] of samples.entries()) {
      const up = index === samples.length - 1;
      canvas.dispatchEvent(new PointerEvent(up ? 'pointerup' : index ? 'pointermove' : 'pointerdown', {
        pointerType: 'pen', pointerId: 64, button: 0, buttons: up ? 0 : 1, pressure: value, isPrimary: true,
        bubbles: true, composed: true, cancelable: true, clientX: x, clientY: 470,
      }));
    }
    delete canvas.setPointerCapture;
  }, samples);
  await draw([[244, .15], [327, .48], [394, .9], [412, 0]]);
  const stroke = (await exportProject(page)).sculptEdits.slice(original.sculptEdits.length);
  expect(stroke.length).toBeGreaterThan(5);
  expect(stroke.every(({ scale: [x,y,z] }) => x === y && y === z)).toBe(true);
  expect(stroke[0].scale[0]).toBeCloseTo(.46 * .49);
  expect(stroke.at(-1).scale[0]).toBeCloseTo(.46 * .94);
  expect(new Set(stroke.map(p => p.strokeId)).size).toBe(1);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
  await draw([[300, 0], [300, .7], [300, .2], [300, 0]]);
  const peak = (await exportProject(page)).sculptEdits.slice(original.sculptEdits.length);
  expect(peak).toHaveLength(1);
  peak[0].scale.forEach(axis => expect(axis).toBeCloseTo(.46 * .82));
  await tap(page, '#undo-btn');
  await tap(page, '#application-btn');
  await tap(page, '[data-finger=draw]');
  await page.touchscreen.tap(300, 470);
  await expect(page.locator('#action-confirm')).toBeVisible();
  await page.locator('#rail-pressure').fill('0.5');
  await tap(page, '#action-confirm');
  (await exportProject(page)).sculptEdits.at(-1).scale.forEach(axis => expect(axis).toBeCloseTo(.46 * .7));
});

test('a Pencil modulates pressure in a single stroke and a stationary press does not stack forms', { tag: '@cdp' }, async ({ page }) => {
  await tablet(page);
  await tap(page, '#project-btn');
  await page.locator('#project-new').click();
  const original = await exportProject(page);
  const cdp = await page.context().newCDPSession(page);
  const pen = (type, x, force = 0) => cdp.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, x, y: 425, button: 'left', pointerType: 'pen',
    buttons: type === 'Released' ? 0 : 1, force,
  });
  const rail = page.locator('#rail-pressure');
  await rail.evaluate(slider => {
    slider.value = '.8';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const grip = page.locator('#pressure-control .rail-grip');
  const initialGrip = await grip.boundingBox();
  await pen('Pressed', 590, 0);
  await pen('Moved', 590, .5);
  await expect(page.locator('#pressure-level')).toHaveText('40 %');
  await expect(rail).toHaveAttribute('aria-valuetext', '80 %');
  expect(await grip.boundingBox()).toEqual(initialGrip);
  await pen('Moved', 590, .25);
  await expect(page.locator('#pressure-level')).toHaveText('20 %');
  await pen('Moved', 590, .75);
  await expect(page.locator('#pressure-level')).toHaveText('60 %');
  await pen('Moved', 590, .25);
  await pen('Released', 590);
  await expect(page.locator('#pressure-level')).toHaveText('80 %');
  const after = await exportProject(page);
  expect(after.sculptEdits).toHaveLength(original.sculptEdits.length + 1);
  expect(after.sculptEdits.at(-1).scale).toEqual([.46, .46 * .8 * .75, .46]);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
  await pen('Pressed', 510, .25);
  await pen('Moved', 585, .5);
  await pen('Moved', 645, 1);
  await pen('Released', 670);
  const stroke = (await exportProject(page)).sculptEdits.slice(original.sculptEdits.length);
  expect(stroke.length).toBeGreaterThan(3);
  expect(stroke[0].scale[1]).toBeCloseTo(.46 * .8 * .25);
  expect(stroke.at(-1).scale[1]).toBeCloseTo(.46 * .8);
  expect(stroke.every(p => p.scale[0] === .46 && p.scale[2] === .46)).toBe(true);
  expect(new Set(stroke.map(p => p.strokeId)).size).toBe(1);
  await tap(page, '#undo-btn');
  // A second hand can change the ceiling without letting go of the Pencil.
  const box = await rail.boundingBox();
  await pen('Pressed', 510, .5);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  const changed = Number(await rail.inputValue());
  expect(changed).toBeLessThan(.65);
  await pen('Moved', 664, .5);
  await pen('Released', 664);
  const mixed = (await exportProject(page)).sculptEdits.slice(original.sculptEdits.length);
  expect(mixed[0].scale[1]).toBeCloseTo(.46 * .8 * .5);
  expect(mixed.at(-1).scale[1]).toBeCloseTo(.46 * changed * .5);
  expect(mixed.every(p => p.scale[0] === .46 && p.scale[2] === .46)).toBe(true);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
});

test('pencil takes priority over existing contacts and keeps a consistent pressure until lift', { tag: '@cdp' }, async ({ page }) => {
  await observeView(page);
  await tablet(page);
  await tap(page, '#application-btn');
  await penPanel(page);
  await page.locator('#slider-sensitivity').evaluate(el => {
    el.value = '2';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await closeSheet(page);
  const original = await exportProject(page);
  const start = await viewReady(page);
  const cdp = await page.context().newCDPSession(page);
  const pen = (type, x, y, force = .25) => cdp.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, x, y, button: 'left', pointerType: 'pen',
    buttons: type === 'Released' ? 0 : 1, force: type === 'Released' ? 0 : force,
  });
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 3, radiusY: 3, force: .5 })),
  });
  await touch('Start', [550, 418], [720, 414]);
  await touch('Move', [493, 480], [780, 473]);
  await expect.poll(() => view(page)).not.toEqual(start);
  await pen('Pressed', 595, 419);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const stopped = await view(page);
  await touch('Move', [416, 330], [820, 398]);
  await pen('Moved', 601, 421);
  await pen('Released', 611, 426);
  await touch('Move', [400, 310], [860, 380]);
  await touch('End');
  const after = await exportProject(page);
  expect(await view(page)).toEqual(stopped);
  expect(after.sculptEdits).toHaveLength(original.sculptEdits.length + 1);
  expect(after.sculptEdits.at(-1).scale).toEqual([.46, .23, .46]);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
  await penPanel(page);
  await tap(page, '[data-pen=fixed]');
  await closeSheet(page);
  await pen('Pressed', 602, 417, .1);
  await pen('Released', 602, 417);
  expect((await exportProject(page)).sculptEdits.at(-1).scale).toEqual([.46, .46, .46]);
});

test('a gadget can move in the camera plane by touch and pagehide preserves the undone drag', { tag: '@cdp' }, async ({ page }) => {
  await tablet(page);
  const doc = await exportProject(page);
  const timer = doc.logic.gadgets.find(g => g.kind === 'timer');
  timer.position = [0, 0, .46]; // Centre of the initial view.
  doc.logic = { gadgets: [timer], wires: [] };
  await openGallery(page);
  await page.locator('#scene-file').setInputFiles({
    name: 'Horloge.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await tap(page, '[data-finger=draw]');
  await tap(page, '#mode-logic-btn');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
    type: 'touch' + type, touchPoints: x ? [{ x, y, id: 7 }] : [],
  });
  async function drag(interrupt = false) {
    await touch('Start', 597, 417);
    await touch('Move', 607, 391);
    await touch('Move', 635, 354);
    if (interrupt) await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
    await touch('End');
    return exportProject(page);
  }
  const flat = await drag();
  const horizontal = flat.logic.gadgets[0].position;
  expect(horizontal[1]).toBeCloseTo(0);
  expect(horizontal).not.toEqual(timer.position);
  await tap(page, '#undo-btn');
  await tap(page, '#mode-logic-btn');
  await expect(page.locator('[data-logic-plane=floor]')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, '[data-logic-plane=view]');
  await expect(page.locator('[data-logic-plane=view]')).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  expect(await exportProject(page)).toEqual(doc);
  const raised = await drag();
  expect(raised.logic.gadgets[0].position[1]).toBeGreaterThan(.1);
  await tap(page, '#undo-btn');
  expect(await drag(true)).toEqual(doc);
  await tap(page, '#redo-btn');
  expect(await exportProject(page)).toEqual(raised);
});

test('a Pencil probe stays on its trigger after lift, pen hover and touch navigation', { tag: '@cdp' }, async ({ page }) => {
  await tablet(page);
  await tap(page, '#mode-logic-btn');
  await tap(page, '#gadget-btn');
  await tap(page, '[data-gadget=trigger]');
  const session = await page.context().newCDPSession(page);
  const contact = (type, x, y) => session.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, x, y, pointerType: 'pen',
    button: type === 'Moved' ? 'none' : 'left', buttons: type === 'Pressed' ? 1 : 0, force: type === 'Pressed' ? .6 : 0,
  });
  async function place(x, y) {
    await contact('Pressed', x, y);
    await contact('Released', x, y);
  }
  await place(695, 420);
  const before = await exportProject(page);
  expect(before.logic.gadgets.at(-1).kind).toBe('trigger');
  await tap(page, '#logic-test-btn');
  await place(695, 420);
  const check = async expected => {
    await tap(page, '#mode-logic-btn');
    const meter = page.locator('#panel-logic meter').last();
    await expect(meter).toHaveJSProperty('value', expected);
    await closeSheet(page);
  };
  await check(1);
  await contact('Moved', 288, 216);
  for (const [type, x] of [['touchStart', 470], ['touchMove', 565], ['touchEnd', null]]) {
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 392, id: 1 }] : [] });
  }
  await check(1);
  await place(288, 216);
  await check(0);
  await tap(page, '#action-cancel');
  expect(await exportProject(page)).toEqual(before);
});

// Read the centre of the actual player shadow rendered by the scene.
async function observePlayer(page) {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const { getUniformLocation, uniform4f } = gl;
    const player = new WeakSet();
    gl.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'uPlayer') player.add(location);
      return location;
    };
    gl.uniform4f = function (loc, x, y, z, w) {
      if (w && player.has(loc)) {
        window.player = { x, y, z };
        window.topY = Math.max(window.topY ?? -Infinity, y);
      }
      return uniform4f.call(this, loc, x, y, z, w);
    };
  });
}

test('the desert floor stays still and the real jump button works repeatedly on a tablet', async ({ page }) => {
  test.setTimeout(75_000);
  await observePlayer(page);
  await page.goto('/?scene=pyramide-du-soleil');
  await useTablet(page);
  await tap(page, '#possess-play-btn');
  const height = () => page.evaluate(() => window.player?.y);
  await expect.poll(height).toBeCloseTo(0, 2);
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => { window.topY = 0; });
    await tap(page, '#play-jump');
    await expect.poll(() => page.evaluate(() => window.topY)).toBeGreaterThan(1);
    await expect.poll(height).toBeCloseTo(0, 2);
    const { x, z } = await page.evaluate(() => window.player);
    expect(x).toBeCloseTo(0, 5);
    expect(z).toBeCloseTo(36.25, 5);
  }
});

test('the on-screen stick takes the puppet into the chamber and back without jumping', async ({ page }, info) => {
  test.setTimeout(75_000);
  await observePlayer(page);
  await page.goto('/?scene=pyramide-du-soleil');
  await useTablet(page);
  await tap(page, '#possess-play-btn');
  await expect.poll(() => page.evaluate(() => window.player?.z)).toBeCloseTo(36.25, 2);
  const stick = await page.locator('#play-stick').boundingBox();
  // Press opposite edges of the same DOM control in Chromium and WebKit.
  for (const forward of [true, false]) {
    await page.mouse.move(stick.x + stick.width / 2, stick.y + (forward ? 14 : stick.height - 14));
    await page.mouse.down();
    try {
      await page.waitForFunction(inbound => inbound ? window.player.z < -.52 : window.player.z > 21,
        forward, { timeout: 30_000 });
    } finally {
      await page.mouse.up();
    }
    if (forward) await snapshot(page, info, 'salle-du-pharaon');
  }
  await tap(page, '#unpossess-btn');
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(/La pyramide du Soleil/);
});

test('a second finger can jump while the first stays on the stick', { tag: '@cdp' }, async ({ page }) => {
  await observePlayer(page);
  await tablet(page);
  await tap(page, '#possess-play-btn');
  await expect.poll(() => page.evaluate(() => window.player?.y)).toBeCloseTo(.482, 2);
  const session = await page.context().newCDPSession(page);
  const stick = await page.locator('#play-stick').boundingBox();
  const jump = await page.locator('#play-jump').boundingBox();
  const left = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 - 12 };
  const right = { id: 2, x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 };
  const touch = points => session.send('Input.dispatchTouchEvent', {
    type: points.length ? 'touchStart' : 'touchEnd', touchPoints: points,
  });
  await touch([left]);
  await expect.poll(() => page.evaluate(() => window.player.z)).toBeLessThan(1.56);
  await touch([left, right]);
  await expect.poll(() => page.evaluate(() => window.topY)).toBeGreaterThan(1.5);
  await touch([]);
  await expect(page.locator('#play-stick div')).toHaveCSS('transform', 'none');
});

test('the tablet game lets the player reach both orbs, return to the relay, pause and restore the camera', { tag: '@cdp' }, async ({ page }, info) => {
  await observeView(page);
  await tablet(page);
  const original = await exportProject(page);
  const editor = await viewReady(page);
  await tap(page, '#possess-play-btn');
  await tap(page, '#play-mute-btn');
  const session = await page.context().newCDPSession(page);
  const stick = await page.locator('#play-stick').boundingBox();
  const forward = { x: stick.x + stick.width / 2, y: stick.y + 14, id: 1 };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [forward] });
  try {
    await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
    await expect(page.locator('#play-checkpoint')).toBeVisible();
  } finally {
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await tap(page, '#play-reset');
  await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
  await tap(page, '#play-closer');
  await tap(page, '#play-jump');
  await snapshot(page, info, 'jeu-tablette');
  await tap(page, '#play-away');
  await tap(page, '#play-run');
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [forward] });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#pause-menu')).toBeVisible();
  await expect(page.locator('#play-stick div')).toHaveCSS('transform', 'none');
  await tap(page, '#play-return');
  await expect(page.locator('#play-run')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#play-mute-btn')).toHaveText('Activer le son');
  await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
  await tap(page, '#unpossess-btn');
  await expect(page.locator('#play-distance')).toBeHidden();
  await expect.poll(() => view(page)).toEqual(editor);
  expect(await exportProject(page)).toEqual(original);
});

test('an attached controller can complete the course and exit the tablet game without changing the project', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = window.pad = { axes: [0, 0, 0, 0], buttons: [{ pressed: false }, { pressed: false }] };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  await tablet(page);
  const original = await exportProject(page);
  await tap(page, '#possess-play-btn');
  await page.evaluate(() => { window.pad.axes[1] = -1; });
  await expect(page.locator('#play-score')).toHaveText('Orbes 2 / 2');
  await page.evaluate(() => { window.pad.axes[1] = 0; });
  await expect(page.locator('#play-checkpoint')).toBeVisible();
  await page.evaluate(() => { window.pad.buttons[1].pressed = true; });
  await expect(page.locator('#editor-mode-nav')).toBeVisible();
  expect(await exportProject(page)).toEqual(original);
});

test('a second contact on Tordre turns only the active ribbon and never moves the camera', { tag: '@cdp' }, async ({ page }) => {
  await observeView(page);
  await tablet(page);
  await tap(page, '#project-btn');
  await page.locator('#project-new').click();
  await tap(page, '#shape-btn');
  await tap(page, '#shape-form-btn');
  await tap(page, '[data-form-preset=ribbon]');
  await closeSheet(page);
  const original = await exportProject(page);
  const camera = await viewReady(page);
  const box = await page.locator('#twist-grip').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const pen = (type, x) => cdp.send('Input.dispatchMouseEvent', {
    type: 'mouse' + type, x, y: 462, button: 'left', pointerType: 'pen',
    buttons: type === 'Released' ? 0 : 1, force: type === 'Released' ? 0 : 1,
  });
  const turn = (type, dy) => cdp.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: type === 'End' ? [] : [{ x: box.x + box.width / 2, y: box.y + 20 + dy, id: 1 }],
  });
  await pen('Pressed', 454);
  await pen('Moved', 590);
  await turn('Start', 0);
  await turn('Move', -60);
  await expect(page.locator('#twist-grip')).toHaveText('90°');
  await pen('Moved', 740);
  await turn('End');
  await pen('Released', 740);
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  const band = (await exportProject(page)).sculptEdits.slice(original.sculptEdits.length);
  expect(band.length).toBeGreaterThan(20);
  expect(new Set(band.map(p => p.strokeId)).size).toBe(1);
  expect(await view(page)).toEqual(camera);
  await tap(page, '#undo-btn');
  expect(await exportProject(page)).toEqual(original);
});

test.describe('desktop accessories', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 688, height: 738 } });
  test('right, Alt, middle, Shift and wheel change the camera without editing a narrow desktop project', async ({ page }) => {
    await observeView(page);
    await openFixture(page);
    await expect(page.locator('#touch-mode')).toBeHidden();
    const original = await exportProject(page);
    const start = await viewReady(page);
    for (const [button, modifier] of [['right'], ['left', 'Alt'], ['middle'], ['right', 'Shift'], ['wheel']]) {
      const before = await view(page);
      await page.mouse.move(311, 325);
      if (modifier) await page.keyboard.down(modifier);
      if (button === 'wheel') await page.mouse.wheel(0, -170);
      else {
        await page.mouse.down({ button });
        await page.mouse.move(363, 350, { steps: 6 });
        await page.mouse.up({ button });
      }
      if (modifier) await page.keyboard.up(modifier);
      await expect.poll(() => view(page)).not.toEqual(before);
    }
    await openSettings(page);
    await page.locator('#camera-settings summary').click();
    await page.locator('#reset-view-btn').click();
    await expect(page.locator('#studio-sidebar')).toBeHidden();
    await expect.poll(() => view(page)).toEqual(start);
    expect(await exportProject(page)).toEqual(original);
  });
});
