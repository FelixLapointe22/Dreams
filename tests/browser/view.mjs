import { expect } from '@playwright/test';

// Observe the actual scene view submitted to WebGL, without publishing
// the editor or its internal camera to the application window.
export async function observeView(page, precision = 10000) {
  await page.addInitScript(scale => {
    const proto = WebGL2RenderingContext.prototype;
    const { getUniformLocation, uniformMatrix4fv } = proto;
    const view = new WeakSet();
    proto.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'viewMatrix') view.add(location);
      return location;
    };
    proto.uniformMatrix4fv = function (location, transpose, data, ...rest) {
      // Signed zero can flip after serializing the camera, with no change to
      // the view. Keep every other value at the requested precision.
      if (view.has(location)) window.lastView = Array.from(data, n => Math.round(n * scale) + 0);
      return uniformMatrix4fv.call(this, location, transpose, data, ...rest);
    };
  }, precision);
}

export const view = page => page.evaluate(() => window.lastView);
export async function viewReady(page) {
  await expect.poll(() => view(page)).toHaveLength(16);
  return view(page);
}
