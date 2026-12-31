import { test, expect } from '@playwright/test';
import { download, exportProject, openFixture, openSettings, useTablet } from './project.mjs';

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e => e.message)).toEqual([]));

const tap = (page, selector) => page.locator(selector).tap();
const url = '/?scene=foret-des-veilleuses';
const title = /La forêt des veilleuses/;
const hats = scene => scene.clones.filter(c => c.id.startsWith('chapeau-'));
const cap = scene => scene.objects.find(source => source.id === hats(scene)[0].blueprintId);

test('accent-free gallery search opens the forest, play collects an orb and replay starts fresh', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.locator('#gallery-query').fill('FORET veilleuses');
  const card = page.locator('#demo-list .open-card:visible');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAccessibleName(title);
  await card.tap();
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(title);
  await expect(page.locator('#stat-splats')).toHaveText(/^5\d\d\s\d{3} splats$/);
  await expect(page.locator('#density-alert')).toBeHidden();
  await useTablet(page);
  await page.screenshot({ path: info.outputPath('foret.png') });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText('Orbes 0 / 3');
  await tap(page, '#play-mute-btn');
  await page.keyboard.down('ArrowUp');
  try {
    await expect(page.locator('#play-score')).toHaveText('Orbes 1 / 3');
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await tap(page, '#play-reset');
  await expect(page.locator('#play-score')).toHaveText('Orbes 1 / 3');
  await tap(page, '#unpossess-btn');
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText('Orbes 0 / 3');
  await expect(page.locator('#play-checkpoint')).toBeHidden();
  await page.screenshot({ path: info.outputPath('foret-jeu.png') });
  await tap(page, '#unpossess-btn');
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
});

test('the twelve camera cards render in portrait and recall the moth without editing the scene', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 834, height: 1194 });
  await page.goto(url);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(title);
  await useTablet(page);
  await openSettings(page);
  const camera = page.locator('#camera-settings');
  if (!(await camera.evaluate(el => el.open))) await camera.locator('summary').first().tap();
  await tap(page, '#camera-plans');
  const cards = page.locator('[data-plan]');
  await expect(cards).toHaveCount(12);
  await expect(page.locator('[data-plan=porche]')).toContainText('À l’ouverture');
  await expect(page.locator('#plan-add')).toHaveCount(0);
  await expect
    .poll(
      () =>
        cards
          .locator('img')
          .evaluateAll(images => images.filter(img => img.naturalWidth === 640 && img.naturalHeight === 400).length),
      { timeout: 45_000 }
    )
    .toBe(12);
  await tap(page, '[data-plan=fileuse]');
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
  await page.screenshot({ path: info.outputPath('foret-portrait.png') });
  await page.setViewportSize({ width: 1194, height: 834 });
  await tap(page, '#possess-play-btn');
  await expect(page.locator('#play-score')).toHaveText('Orbes 0 / 3');
  await tap(page, '#unpossess-btn');
  await expect(page.locator('#project-btn')).not.toHaveClass(/dirty/);
});

test('remix, paint a linked cap, undo and reimport keep the three lamps and the reveal intact', async ({ page }) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);
  await page.goto(url);
  await expect(page.locator('#project-btn')).toHaveAccessibleName(title);
  await tap(page, '#project-btn');
  await tap(page, '#project-remix');
  await tap(page, '#remix-scene');
  await expect(page.locator('#file-status')).toContainText('Remix enregistré');
  const before = JSON.parse(await download(page, 'json'));
  expect(before.version).toBe(5);
  expect(before.genealogy.ancestors).toContain('foret-des-veilleuses');
  expect(hats(before)).toHaveLength(3);
  await tap(page, '#close-files');
  await tap(page, '#mode-assembly-btn');
  await tap(page, '#multi-list-btn');
  for (const id of ['veilleuses', 'veilleuse-a']) await tap(page, '[data-subgroup=' + id + ']');
  await tap(page, '[data-unit=chapeau-a]');
  await expect(page.locator('#object-title')).toContainText('Chapeau');
  await tap(page, '#edit-object-btn');
  await page.locator('#decision-dialog').getByText('Les 3 exemplaires', { exact: true }).tap();
  await tap(page, '#mode-paint-btn');
  await page.touchscreen.tap(590, 410);
  await tap(page, '#finish-object-btn');
  await expect(page.locator('#edit-object-btn')).toBeVisible();
  const after = await exportProject(page);
  expect(cap(after).paintStrokes.length).toBeGreaterThan(cap(before).paintStrokes.length);
  expect(hats(after).map(c => c.blueprintId)).toEqual(Array(3).fill(cap(after).id));
  expect(after.logic).toEqual(before.logic);
  await tap(page, '#undo-btn');
  const undone = await exportProject(page);
  expect(hats(undone)).toEqual(hats(before));
  expect(cap(undone).paintStrokes).toHaveLength(cap(before).paintStrokes.length);
  expect(undone.logic).toEqual(before.logic);
  await tap(page, '#redo-btn');
  const restored = await exportProject(page);
  expect(hats(restored)).toEqual(hats(after));
  await openFixture(page, restored);
  const copy = await exportProject(page);
  expect(copy.logic).toEqual(before.logic);
  expect(copy.visuals).toEqual(before.visuals);
  expect(copy.groups).toEqual(before.groups);
  expect(hats(copy)).toEqual(hats(after));
  expect(cap(copy).paintStrokes.at(-1)).toEqual(cap(after).paintStrokes.at(-1));
  await page.goto(url);
  const original = await exportProject(page);
  expect(cap(original).paintStrokes).toHaveLength(cap(before).paintStrokes.length);
  expect(original.logic).toEqual(before.logic);
});
