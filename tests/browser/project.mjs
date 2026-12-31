import { workbench } from '../fixtures/workbench.mjs';
import { sculptedStudio } from '../fixtures/sculptedStudio.mjs';
import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export async function openSettings(page) {
  await page.locator('#settings-btn').click();
  await page.locator('#all-settings').click();
}

export async function useTablet(page) {
  await openSettings(page);
  await page.locator('[data-workspace=tablet]').tap();
  await page.locator('#close-sheet').tap();
}

export async function openGallery(page) {
  await page.locator('#project-btn').click();
  await page.locator('#files-btn').click();
}

export async function selectObject(page, id, panel = 'assembly') {
  const multi = page.locator('#asm-tool-multi');
  if (await multi.getAttribute('aria-pressed') === 'true') await multi.tap();
  await page.locator('#multi-list-btn').tap();
  await page.locator('[data-unit="' + id + '"]').tap();
  if (panel !== 'tree') await page.locator(panel === 'move' ? '#move-object-btn' : '#mode-assembly-btn').tap();
}

export async function openFixture(page, document = workbench) {
  await page.goto('/?scene=scene-vierge');
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({ name: 'test.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(document)) });
  await expect(page.locator('#files-dialog')).toBeHidden();
  await expect(page.locator('#project-btn')).toHaveAccessibleName(new RegExp(document.name));
}

export async function download(page, format) {
  if (!await page.locator('#file-tools').isVisible()) await page.locator('#gallery-export').click();
  const pending = page.waitForEvent('download');
  await page.locator('#export-' + format + '-btn').click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(new RegExp('\\.' + format + '$'));
  return readFile(await file.path());
}

export async function openFiles(page) {
  await page.locator('#project-btn').click();
  await page.locator('#project-import').click();
}

// Known clay surface for local density, carving and selection tests.
export async function loadSculptedStudio(page) {
  await openFiles(page);
  await page.locator('#scene-file').setInputFiles({ name: 'plateau.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(sculptedStudio)) });
  await expect(page.locator('#files-dialog')).toBeHidden();
}

export async function exportProject(page) {
  await openFiles(page);
  const scene = JSON.parse(await download(page, 'json'));
  await page.locator('#close-files').click();
  return scene;
}
