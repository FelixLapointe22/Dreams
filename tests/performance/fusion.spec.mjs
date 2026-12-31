import { expect, test } from '@playwright/test';

// Leave the original direct-entry benchmark comparable with earlier builds.
// The optional route exercises the same draws after saving, reopening and resuming.
async function openGarden(page) {
  if (process.env.IPAD_GALLERY !== '1') {
    await page.goto('/?scene=jardin-des-orbes');
    await page.locator('#quick-pencil').tap();
    return;
  }
  await page.goto('/');
  const gallery = page.locator('#files-dialog');
  await page.locator('[data-scene=jardin-des-orbes] .open-card').tap();
  await expect(gallery).toBeHidden();
  await page.locator('#quick-pencil').tap();
  await page.locator('#tablet-files').tap();
  await page.locator('#gallery-save').tap();
  await page.locator('#project-name').fill('Reprise avant fusion');
  await page.locator('#save-scene').tap();
  await expect(page.locator('#file-status')).toContainText('Création enregistrée');
  await page.locator('#hide-tools').tap();
  await page.locator('#gallery-new').tap();
  await expect(gallery).toBeHidden();
  for (const action of ['Ouvrir', 'Reprendre']) {
    await page.locator('#tablet-files').tap();
    await page.getByRole('button', { name: action + ' Reprise avant fusion', exact: true }).tap();
    await expect(gallery).toBeHidden();
    await expect(page.locator('#project-btn')).toHaveAccessibleName(/Reprise avant fusion/);
  }
  await page.evaluate(() => { window.stats.draws.length = 0; });
}

// Only run on request. The absolute timings belong to this WebKit host.
// Use the same trajectory and frame count to compare the cost of pressure.
if (process.env.IPAD_BLEND === '1') {
  test.use({ browserName: 'webkit', viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  for (const force of ['firm', 'light']) {
    test('twelve overlapping Modeler strokes · ' + force + ' @fusion', async ({ page }) => {
      await page.addInitScript(() => {
        const stats = window.stats = { draws: [], uploads: [], pending: 0, samples: 0, points: 0 };
        const proto = WebGL2RenderingContext.prototype;
        const draw = proto.drawElementsInstanced, upload = proto.texSubImage2D;
        let calls = 0;
        proto.texSubImage2D = function (...args) {
          if (args[7] === this.FLOAT) calls++;
          return upload.apply(this, args);
        };
        proto.drawElementsInstanced = function (...args) {
          draw.apply(this, args);
          if (args[1] !== 6 || args[4] < 10000) return;
          stats.points = args[4];
          stats.draws.push(performance.now());
          if (calls) stats.uploads.push(calls);
          calls = 0;
        };
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.projection = String(args[0]).includes('projectionWorker');
            if (this.projection) this.addEventListener('message', () => { stats.pending--; });
          }
          postMessage(message, ...options) {
            if (this.projection && !message.prepare) {
              stats.pending++;
              stats.samples++;
            }
            return super.postMessage(message, ...options);
          }
        };
      });
      await openGarden(page);
      await page.waitForFunction(() => window.stats.draws.length >= 40);
      const rows = await page.evaluate(async force => {
        const canvas = document.querySelector('#viewport-container canvas');
        const stats = window.stats;
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        const rows = [];
        // A generated pointer is dispatched directly to the canvas. No OS
        // pointer exists to capture and the touch path is tested separately.
        canvas.setPointerCapture = () => {};
        for (let group = 0; group < 3; group++) {
          stats.draws.length = stats.uploads.length = stats.samples = 0;
          for (let pass = 0; pass < 4; pass++) {
            const dispatch = (type, t) => {
              const up = type === 'pointerup';
              canvas.dispatchEvent(new PointerEvent(type, {
                pointerType: 'pen', pointerId: 54, button: 0, buttons: up ? 0 : 1, isPrimary: true,
                bubbles: true, cancelable: true, composed: true,
                clientX: innerWidth * .5 + (t - .5) * 152 * (pass % 2 ? -1 : 1),
                clientY: innerHeight * .51 + Math.sin(pass) * 3 + Math.sin(t * 5 + pass) * 10,
                pressure: up ? 0 : force === 'firm' ? 1 : .18 + .1 * Math.sin(t * 5 + pass),
              }));
            };
            dispatch('pointerdown', 0);
            for (let i = 0; i < 30; i++) {
              await frame();
              for (let j = 1; j <= 3; j++) dispatch('pointermove', (i + j / 3) / 30);
            }
            dispatch('pointerup', 1);
            await frame();
          }
          const up = performance.now();
          while (stats.pending && performance.now() - up < 25000) await frame();
          for (let i = 0; i < 3; i++) await frame();
          const gaps = stats.draws.slice(1).map((t, i) => t - stats.draws[i]).sort((a, b) => a - b);
          rows.push({
            strokes: 4 * (group + 1), points: stats.points, frames: gaps.length,
            p95: gaps[Math.floor(.95 * (gaps.length - 1))], max: gaps.at(-1),
            late: gaps.filter(ms => ms > 23.5).length,
            maxTransfers: Math.max(...stats.uploads), jobs: stats.samples,
            settle: Math.round(performance.now() - up), pending: stats.pending,
          });
        }
        return rows;
      }, force);
      console.table(rows);
      for (const row of rows) {
        expect(row.frames).toBeGreaterThan(100);
        expect(row.jobs).toBeGreaterThan(0);
        expect(row.pending).toBe(0);
        expect(row.maxTransfers).toBeGreaterThan(0);
        expect(row.maxTransfers).toBeLessThan(32);
        expect(row.p95).toBeLessThan(24);
      }
      expect(rows.at(-1).points).toBeGreaterThan(rows[0].points);
      expect(await page.pageErrors()).toEqual([]);
    });
  }
}
