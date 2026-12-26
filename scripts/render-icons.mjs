/**
 * Makes the site's icons, its share picture and the README's screenshots from the built site:
 *
 *   pnpm build
 *   pnpm preview --port 4400     (in another terminal)
 *   node scripts/render-icons.mjs http://localhost:4400/
 *
 * Name some to make only those: ... render-icons.mjs <address> home phone
 * Needs Playwright (NODE_PATH=$(npm root -g) if it is installed globally).
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { GRAPHICS } from './graphics.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const site = process.argv[2] ?? 'http://localhost:4400/';
const only = process.argv.slice(3);
const wanted = (path) => !only.length || only.some((name) => path.includes(name));
const browser = await chromium.launch({ args: GRAPHICS });

/** The see-through arrow, out of the cursors' own pictures */
async function icon(path, size, paper) {
  if (!wanted(path)) return;
  const arrow = (await readFile(at('public/craft/cursors/small/arrow.webp'))).toString('base64');
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}body{background:${paper}}img{display:block;width:${paper === 'none' ? 100 : 76}%;margin:${paper === 'none' ? 0 : 12}%}</style><img src="data:image/webp;base64,${arrow}">`);
  await page.waitForFunction(() => document.images[0].naturalWidth);
  await page.screenshot({ path: at(path), omitBackground: true });
  await page.close();
}

async function shoot(path, { url = '', width = 1440, height = 900, scale = 2, look = 'light', work = async () => {} }) {
  if (!wanted(path)) return;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  if (look === 'dark') await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: { current: { temperature_2m: 24 } } }));
  await page.goto(site + url);
  await page.waitForTimeout(800);
  if (!url) await page.waitForSelector('[data-state="live"]');
  await work(page);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: at(path), ...(path.endsWith('.jpg') && { type: 'jpeg', quality: 88 }) });
  await page.close();
}

/** Turn the hour knob, so the pictures don't depend on when they're taken */
const clock = (hour) => async (page) => {
  await page.focus('[data-knob="hour"]');
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowDown');
  for (let i = 0; i < hour; i++) await page.keyboard.press('ArrowUp');
  await page.evaluate(() => document.activeElement.blur());
  await page.hover('[data-key="1"]');
  // The page glides to what is touched. Let it finish
  await page.waitForTimeout(1200);
};
const afternoon = clock(15);
const to = (selector, up = 60) => (page) => page.evaluate(([s, y]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - y, behavior: 'instant' }), [selector, up]);

await Promise.all([
  icon('public/favicon.png', 96, 'none'),
  icon('public/apple-touch-icon.png', 180, '#faf9fb'),
  shoot('public/og-image.png', {
    width: 1200,
    height: 630,
    scale: 1,
    work: async (page) => {
      await page.addStyleTag({ content: '.bar,.intro__text p:not(.intro__role),.cursors a,.intro~*,footer{display:none!important}.intro{padding-top:92px!important}' });
      await page.evaluate(() => dispatchEvent(new Event('resize')));
    },
  }),
  shoot('docs/home.jpg', {}),
  shoot('docs/dark.jpg', { look: 'dark' }),
  shoot('docs/device.jpg', { height: 760, work: async (page) => { await afternoon(page); await to('.stage', 0)(page); } }),
  shoot('docs/phone.jpg', { width: 390, height: 844, work: async (page) => { await afternoon(page); await to('.stage', 0)(page); } }),
  shoot('docs/manual.jpg', { look: 'dark', work: to('#switch', 0) }),
  shoot('docs/toys.jpg', { url: 'thinking/', work: to('.two', 170) }),
  shoot('docs/device-dark.jpg', { height: 760, work: async (page) => { await clock(21)(page); await to('.stage', 0)(page); } }),
  shoot('docs/auto.jpg', { height: 560, work: async (page) => { await to('#hello', 0)(page); await page.waitForTimeout(3000); } }),
  shoot('docs/eight-years.jpg', { height: 560, work: async (page) => { await to('#eight-years', 0)(page); await page.focus('[data-dial]'); await page.keyboard.press('End'); await page.keyboard.press('ArrowLeft'); await page.evaluate(() => document.activeElement.blur()); } }),
  shoot('docs/lost.jpg', { url: '404.html', height: 640, work: (page) => page.mouse.move(420, 200, { steps: 4 }) }),
]);
await browser.close();
