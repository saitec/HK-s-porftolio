/** The scripts here run without a graphics card. This has the browser draw the solid device anyway, slowly */
export const GRAPHICS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** For addInitScript: hides from the page that the graphics are software, and counts what it draws */
export function pretend() {
  const gl = WebGL2RenderingContext.prototype;
  const ask = gl.getParameter;
  // 37446 is UNMASKED_RENDERER_WEBGL, which src/lib/device.ts reads
  gl.getParameter = function (what) {
    return what === 37446 ? 'Pretend' : ask.call(this, what);
  };
  window.drawn = 0;
  for (const name of ['drawArrays', 'drawElements']) {
    const draw = gl[name];
    gl[name] = function (...all) {
      window.drawn++;
      return draw.apply(this, all);
    };
  }
}

/** Waits for the solid device, and then for it to hold still */
export async function settled(page) {
  await page.waitForSelector('[data-solid]', { state: 'attached', timeout: 60_000 });
  let before = -1;
  for (let i = 0; i < 60; i++) {
    const now = await page.evaluate(() => window.drawn);
    if (now === before) return true;
    before = now;
    await page.waitForTimeout(1000);
  }
  return false;
}
