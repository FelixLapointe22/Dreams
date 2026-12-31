import { test, expect } from '@playwright/test';
import { Vector3 } from 'three';
import { download, exportProject, openFiles, openFixture, selectObject } from './project.mjs';
import { rotationQuaternion } from '../../src/editor/instanceRotation.ts';

test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await openFixture(page);
  await expect(page.locator('#viewport-container canvas')).toBeVisible();
  await page.locator('#mode-assembly-btn').tap();
});
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function pair(page) {
  await page.locator('#asm-tool-multi').tap();
  await page.locator('#multi-list-btn').tap();
  for (const id of ['lookout', 'light']) await page.locator('#clone-list input[value=' + id + ']').check();
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#object-title')).toHaveText('2 objets');
  await expect(page.locator('#rotate-handle')).toBeVisible();
}

// Read the composited scene. A DOM badge alone would not make the active
// model stand out, and reading the scene JSON cannot catch leaked shader state.
async function chroma(page) {
  const png = await page.screenshot({ scale: 'css' });
  return page.evaluate(async source => {
    const img = new Image();
    img.src = source;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    function region(x, y, w, h) {
      const { data } = ctx.getImageData(x, y, w, h);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i], b = data[i + 1], c = data[i + 2];
        sum += Math.max(a, b, c) - Math.min(a, b, c);
      }
      return sum / (w * h);
    }
    return { sky: region(126, 153, 104, 140), tree: region(382, 180, 124, 75), island: region(884, 178, 108, 73) };
  }, 'data:image/png;base64,' + png.toString('base64'));
}

test('nested workshop and group isolation leave the active island colourful and restore the full scene on exit', async ({ page }) => {
  await pair(page);
  await page.locator('#group-selection-btn').tap();
  const original = await exportProject(page);
  const full = await chroma(page);
  await page.locator('#enter-group-btn').tap();
  const focus = await chroma(page);
  expect(focus.sky).toBeLessThan(full.sky * .5);
  expect(focus.tree).toBeLessThan(full.tree * .3);
  expect(focus.island).toBeGreaterThan(focus.tree * 2);
  await page.keyboard.press('h');
  await expect(page.locator('#restore-interface')).toBeVisible();
  expect((await chroma(page)).tree).toBeLessThan(full.tree * .3);
  await page.keyboard.press('h');
  await page.locator('#catalog-btn').tap();
  await page.locator('#new-object-btn').tap();
  await expect(page.locator('#object-name')).toBeVisible();
  expect((await chroma(page)).sky).toBeLessThan(full.sky * .5);
  const field = page.locator('#object-name');
  const initialName = await field.inputValue();
  await field.press('h');
  await expect(page.locator('#restore-interface')).toBeHidden();
  await field.fill(initialName);
  await field.press('Enter');
  await page.locator('#settings-btn').tap();
  await expect(page.locator('#fly-btn')).toBeHidden();
  await expect(page.locator('#spawn-btn')).toBeHidden();
  await page.locator('#quick-hide').tap();
  await expect(page.locator('#restore-interface')).toBeVisible();
  expect((await chroma(page)).sky).toBeLessThan(full.sky * .5);
  await page.keyboard.press('h');
  await page.locator('#cancel-object-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toBeVisible();
  expect((await chroma(page)).tree).toBeLessThan(full.tree * .3);
  await page.locator('#scope-exit-btn').tap();
  const restored = await chroma(page);
  expect(restored.sky).toBeGreaterThan(full.sky * .9);
  expect(restored.tree).toBeGreaterThan(full.tree * .9);
  expect(await exportProject(page)).toEqual(original);
});

async function center(locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

async function touches(page) {
  const cdp = await page.context().newCDPSession(page);
  return (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 3, radiusY: 3, force: .6 })),
  });
}

async function checkGroup(page, name = 'Groupe 1') {
  await expect(page.locator('#object-title')).toContainText(name);
  await expect(page.locator('#enter-group-btn')).toBeVisible();
  await expect(page.locator('#group-selection-btn')).toBeHidden();
  await expect(page.locator('#duplicate-object-btn')).toBeHidden();
}

const pos = c => new Vector3(...c.position);

test('a shared trackball and uniform scale work by touch, including a takeover, undo and redo', { tag: '@cdp' }, async ({ page }, info) => {
  const original = await exportProject(page);
  await pair(page);
  const touch = await touches(page);
  const dots = page.locator('.selection-dots');
  const marks = await dots.getAttribute('d');
  const [x, y] = await center(page.locator('#rotate-handle'));
  await touch('Start', [x, y]);
  await touch('Move', [x - 90, y + 15]);
  await expect(dots).not.toHaveAttribute('d', marks);
  await expect(page.locator('#handle-value')).toContainText('Y');
  await page.screenshot({ path: info.outputPath('rotation.png'), animations: 'disabled' });
  const preview = await dots.getAttribute('d');
  await touch('End');
  await expect(dots).toHaveAttribute('d', preview);
  const rotated = await exportProject(page);
  const [a, b] = original.clones.slice(4, 6);
  const [p, q] = rotated.clones.slice(4, 6);
  const turn = rotationQuaternion(p).multiply(rotationQuaternion(a).invert());
  expect(Math.abs(turn.w)).toBeLessThan(.99);
  expect(pos(a).add(pos(b)).distanceTo(pos(p).add(pos(q)))).toBeLessThan(1e-6);
  expect(pos(b).sub(pos(a)).applyQuaternion(turn).distanceTo(pos(q).sub(pos(p)))).toBeLessThan(1e-6);
  expect(rotationQuaternion(b).premultiply(turn).angleTo(rotationQuaternion(q))).toBeLessThan(1e-6);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  const [sx, sy] = await center(page.locator('#scale-handle'));
  await touch('Start', [sx, sy]);
  await touch('Move', [sx + 30, sy - 22]);
  await expect(dots).not.toHaveAttribute('d', marks);
  await touch('Start', [sx + 30, sy - 22], [450, 460]);
  await touch('End');
  await expect(dots).toHaveAttribute('d', marks);
  await expect(page.locator('#redo-btn')).toBeEnabled();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#redo-btn').tap();
  expect(await exportProject(page)).toEqual(rotated);
  const [u, v] = await center(page.locator('#scale-handle'));
  await touch('Start', [u, v]);
  await touch('Move', [u + 27, v - 16]);
  await touch('End');
  const scaled = await exportProject(page);
  const [f, g] = scaled.clones.slice(4, 6);
  const factor = f.scale / p.scale;
  expect(factor).toBeGreaterThan(1.05);
  expect(g.scale / q.scale).toBeCloseTo(factor, 6);
  expect(pos(f).distanceTo(pos(g))).toBeCloseTo(pos(a).distanceTo(pos(b)) * factor, 6);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(rotated);
});

test('a numerical preview is relative, cancellable, validated and committed all at once', async ({ page }, info) => {
  const before = await exportProject(page);
  await pair(page);
  const angle = page.locator('#selection-rot-y');
  const size = page.locator('#selection-scale');
  const apply = page.locator('#apply-collective');
  const marks = page.locator('.selection-dots');
  const initial = await marks.getAttribute('d');
  await page.locator('#rotate-handle').tap();
  await expect(angle).toBeFocused();
  await size.fill('1,4');
  await expect(marks).not.toHaveAttribute('d', initial);
  await page.keyboard.press('Escape');
  await expect(marks).toHaveAttribute('d', initial);
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await page.locator('#scale-handle').tap();
  await expect(size).toBeFocused();
  await size.fill('3,5');
  await expect(apply).toBeDisabled();
  await expect(size).toHaveAttribute('aria-invalid', 'true');
  await size.fill('1.5');
  await angle.fill('90');
  await page.locator('#selection-rot-z').fill('30,5');
  await page.locator('#reset-collective').tap();
  await expect(apply).toBeDisabled();
  await expect(marks).toHaveAttribute('d', initial);
  await size.fill('1,25');
  await angle.fill('67,5');
  await page.locator('#selection-rot-x').fill('25');
  await page.locator('#selection-rot-z').fill('-15');
  await page.locator('[data-center="1"]').fill('2,2');
  await page.screenshot({ path: info.outputPath('transformer.png'), animations: 'disabled' });
  await apply.tap();
  await expect(page.locator('#studio-sidebar')).toBeHidden();
  const after = await exportProject(page);
  const [f, g] = after.clones.slice(4, 6);
  expect((f.position[1] + g.position[1]) / 2).toBeCloseTo(2.2, 6);
  expect(f.scale).toBeCloseTo(before.clones[4].scale * 1.25, 6);
  expect(g.rotationZ).toBeCloseTo(-Math.PI / 12, 6);
  expect(after.clones.filter((_, i) => i !== 4 && i !== 5)).toEqual(before.clones.filter((_, i) => i !== 4 && i !== 5));
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(before);
});

test('group, name, enter, edit an individual, reselect, duplicate and dissolve without changing sources', async ({ page }, info) => {
  const before = await exportProject(page);
  await pair(page);
  await page.locator('#group-selection-btn').tap();
  await checkGroup(page);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#group-name').fill('Île au cristal');
  await page.locator('#group-name').press('Enter');
  await page.screenshot({ path: info.outputPath('fiche-groupe.png'), animations: 'disabled' });
  await page.locator('#close-sheet').tap();
  await checkGroup(page, 'Île au cristal');
  const group = await exportProject(page);
  expect(group.groups).toEqual([{ id: expect.any(String), name: 'Île au cristal', members: ['lookout', 'light'] }]);
  expect(group.clones).toEqual(before.clones);
  await page.screenshot({ path: info.outputPath('groupe.png'), animations: 'disabled' });
  await page.locator('#enter-group-btn').tap();
  const exit = page.locator('#scope-exit-btn');
  await expect(exit).toContainText('Île au cristal');
  await selectObject(page, 'light');
  await page.locator('[data-axis=Y]').fill('2.5');
  await page.locator('[data-axis=Y]').blur();
  await page.locator('#close-sheet').tap();
  await page.screenshot({ path: info.outputPath('interieur.png'), animations: 'disabled' });
  const edited = await exportProject(page);
  expect(edited.groups).toEqual(group.groups);
  expect(edited.clones).toEqual(group.clones.map(c => c.id === 'light' ? { ...c, position: [2.2, 2.5, -3.15] } : c));
  await exit.tap();
  await checkGroup(page, 'Île au cristal');
  await page.locator('#duplicate-selection-btn').tap();
  const copied = await exportProject(page);
  expect(copied.groups).toHaveLength(2);
  expect(copied.clones.slice(0, -2)).toEqual(edited.clones);
  expect(copied.groups[1].members).toEqual(copied.clones.slice(-2).map(c => c.id));
  expect(copied.groups[1].id).not.toBe(group.groups[0].id);
  expect(copied.logic).toEqual(before.logic);
  const shift = pos(copied.clones.at(-2)).sub(pos(edited.clones[4]));
  expect(shift.length()).toBeGreaterThan(.1);
  expect(pos(copied.clones.at(-1)).sub(pos(edited.clones[5])).distanceTo(shift)).toBeLessThan(1e-6);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#ungroup-selection-btn').tap();
  const ungrouped = await exportProject(page);
  expect(ungrouped.groups).toEqual(edited.groups);
  expect(ungrouped.clones).toEqual(copied.clones);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(copied);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(edited);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(group);
  await expect(exit).toBeVisible();
  await page.keyboard.press('Escape');
  await checkGroup(page, 'Île au cristal');
});

test('a group survives local save and import, stays selectable as a unit and hides its editing aids in play', async ({ page }) => {
  await pair(page);
  await page.keyboard.press('Control+g');
  await checkGroup(page);
  await page.locator('#enter-group-btn').tap();
  await openFiles(page);
  const scoped = await download(page, 'splat');
  await page.locator('#project-name').fill('Île aux cristaux');
  await page.locator('#save-scene').click();
  await expect(page.locator('.creation-row')).toHaveCount(1);
  const file = await download(page, 'json');
  const obj = JSON.parse(file);
  expect(obj.groups).toHaveLength(1);
  expect(obj.selection).toBeUndefined();
  await page.reload();
  await openFiles(page);
  await page.locator('.creation-row').locator('.open-card').click();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await page.locator('#mode-assembly-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toBeHidden();
  await expect(page.locator('#selection-marks')).toBeHidden();
  await page.touchscreen.tap(947, 257);
  await checkGroup(page);
  await page.locator('#enter-group-btn').tap();
  await page.touchscreen.tap(522, 478);
  await expect(page.locator('#object-handles')).toBeHidden();
  await page.locator('#possess-play-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toBeHidden();
  await page.locator('#unpossess-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toBeVisible();
  await page.locator('#scope-exit-btn').tap();
  await openFiles(page);
  expect((await download(page, 'splat')).equals(scoped)).toBe(true);
  await page.locator('#scene-file').setInputFiles({ name: 'île.json', mimeType: 'application/json', buffer: file });
  await expect(page.locator('#files-dialog')).toBeHidden();
  const reopened = await exportProject(page);
  expect(reopened.groups).toEqual(obj.groups);
  expect(reopened.clones).toEqual(obj.clones);
  const mode = page.locator('#mode-assembly-btn');
  if (await mode.getAttribute('aria-pressed') === 'false') await mode.tap();
  await page.touchscreen.tap(947, 257);
  await checkGroup(page);
});

test('one selection can absorb a neighbour, release an item and form a named subgroup', async ({ page }) => {
  await pair(page);
  await page.locator('#group-selection-btn').tap();
  const original = await exportProject(page);
  await page.locator('#asm-tool-multi').tap();
  await page.locator('#multi-list-btn').tap();
  const checks = page.locator('#clone-list input');
  await expect(checks).toHaveCount(original.clones.length - 1);
  await expect(page.locator('#clone-list input:checked')).toHaveCount(1);
  await checks.first().check();
  await page.locator('#close-sheet').tap();
  await page.locator('#join-selection-btn').tap();
  const joined = await exportProject(page);
  expect(joined.groups).toEqual([{ ...original.groups[0], members: [...original.groups[0].members, 'gate'] }]);
  await page.locator('#enter-group-btn').tap();
  await selectObject(page, 'gate');
  await page.locator('#release-members-btn').tap();
  expect(await exportProject(page)).toEqual(original);
  await page.locator('#undo-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+g');
  const nested = await exportProject(page);
  expect(nested.groups).toHaveLength(2);
  expect(nested.groups[1].members).toContain(original.groups[0].id);
  await page.locator('#enter-group-btn').tap();
  await page.touchscreen.tap(947, 257);
  await page.locator('#enter-group-btn').tap();
  await expect(page.locator('#scope-exit-btn')).toContainText('Groupe 1');
  await page.keyboard.press('Escape');
  await expect(page.locator('#scope-exit-btn')).toContainText('Groupe 2');
  await page.keyboard.press('Escape');
  await checkGroup(page, 'Groupe 2');
  await page.keyboard.press('Control+Shift+g');
  expect(await exportProject(page)).toEqual(joined);
});

test('copying a temporary selection leaves the original logic alone. Removal confirms all links before one undo', async ({ page }) => {
  const before = await exportProject(page);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+d');
  const copy = await exportProject(page);
  expect(copy.clones).toHaveLength(2 * before.clones.length);
  expect(copy.groups).toBeUndefined();
  expect(copy.logic).toEqual(before.logic);
  const offset = pos(copy.clones[before.clones.length]).sub(pos(before.clones[0]));
  expect(offset.length()).toBeGreaterThan(.1);
  copy.clones.slice(before.clones.length).forEach((c, i) => {
    expect(pos(c).sub(pos(before.clones[i])).distanceTo(offset)).toBeLessThan(1e-6);
  });
  await page.locator('#undo-btn').tap();
  await page.locator('#group-selection-btn').tap();
  const grouped = await exportProject(page);
  await page.keyboard.press('Delete');
  const dialog = page.locator('#decision-dialog');
  await expect(dialog).toContainText('2 gadgets');
  await dialog.locator('[value=cancel]').tap();
  expect(await exportProject(page)).toEqual(grouped);
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#delete-selection-btn').tap();
  await dialog.locator('[value=accept]').tap();
  const deleted = await exportProject(page);
  expect(deleted.groups).toBeUndefined();
  expect(deleted.clones).toHaveLength(0);
  expect(deleted.logic.gadgets.some(g => g.cloneId)).toBe(false);
  await page.locator('#undo-btn').tap();
  expect(await exportProject(page)).toEqual(grouped);
  await checkGroup(page);
});

test('selection controls fit tablet, portrait, narrow layouts and long names without moving the checklist on toggle', async ({ page }, info) => {
  await page.locator('#asm-tool-multi').tap();
  await page.locator('#multi-list-btn').tap();
  const checks = page.locator('#clone-list input');
  const y = (await checks.first().boundingBox()).y;
  await checks.first().check();
  await checks.nth(1).check();
  expect((await checks.first().boundingBox()).y).toBeCloseTo(y, 0);
  await page.locator('#close-sheet').tap();
  await page.locator('#group-selection-btn').tap();
  await page.locator('#mode-assembly-btn').tap();
  await page.locator('#group-name').fill('Saisie à abandonner');
  await page.locator('#group-name').press('Escape');
  await expect(page.locator('#group-name')).toHaveValue('Groupe 1');
  await page.locator('#group-name').fill('P'.repeat(60));
  await page.locator('#group-name').blur();
  await page.locator('#close-sheet').tap();
  const bounds = async () => {
    const buttons = page.locator('#object-dock button:visible');
    const { width, height } = page.viewportSize();
    for (const b of await buttons.all()) {
      const rect = await b.boundingBox();
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.width).toBeGreaterThanOrEqual(44);
    }
  };
  for (const [width, height] of [[1194,834], [1024,768], [834,1194], [768,1024], [390,844], [320,568], [320,520], [844,390]]) {
    await page.setViewportSize({ width, height });
    await bounds();
    await page.locator('#mode-assembly-btn').tap();
    const body = page.locator('#sheet-body');
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.locator('#transform-selection-btn').tap();
    await expect(page.locator('#panel-collective')).toBeVisible();
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.locator('#close-sheet').tap();
    if (width === 320 || width === 834) {
      await page.screenshot({ path: info.outputPath('groupe-' + width + '-' + height + '.png'), animations: 'disabled' });
    }
  }
  await page.locator('#multi-list-btn').tap();
  await page.locator('#asm-tool-multi').tap();
  await page.locator('#clone-list input:not(:checked)').first().check();
  await page.locator('#close-sheet').tap();
  await expect(page.locator('#join-selection-btn')).toBeVisible();
  for (const [width, height] of [[1194, 834], [600, 800], [320, 520]]) {
    await page.setViewportSize({ width, height });
    await bounds();
  }
});
