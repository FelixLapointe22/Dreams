import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export async function download(page, format) {
  const pending = page.waitForEvent('download');
  await page.locator('#export-' + format + '-btn').click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(new RegExp('\\.' + format + '$'));
  return readFile(await file.path());
}

export async function openFiles(page) {
  await page.locator('#project-btn').click();
  await page.locator('#files-btn').click();
}

export async function exportProject(page) {
  await openFiles(page);
  const scene = JSON.parse(await download(page, 'json'));
  await page.locator('#close-files').click();
  return scene;
}
