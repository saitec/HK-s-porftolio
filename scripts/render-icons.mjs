/**
 * Makes the site's icons, its share picture and the README's screenshots from the built site:
 *
 *   pnpm build
 *   pnpm preview --port 4400     (in another terminal)
 *   node scripts/render-icons.mjs http://localhost:4400/
 *
 * Needs Playwright (NODE_PATH=$(npm root -g) if it is installed globally).
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const site = process.argv[2] ?? 'http://localhost:4400/';
const browser = await chromium.launch();

/** The orange knob */
async function icon(path, size, round) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}</style><svg viewBox="0 0 100 100" width="${size}" height="${size}" style="display:block"><rect width="100" height="100" rx="${round}" fill="#d9d9d5"/><g transform="rotate(35 50 50)"><circle cx="50" cy="50" r="37" fill="#ff4d12"/><path d="M50 16v24" stroke="#fff" stroke-width="7"/></g></svg>`);
  await page.screenshot({ path: at(path), omitBackground: true });
  await page.close();
}

async function shoot(path, { url = '', width = 1440, height = 900, scale = 2, work = async () => {} }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: { current: { temperature_2m: 24 } } }));
  await page.goto(site + url);
  await page.waitForTimeout(800);
  await work(page);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: at(path) });
  await page.close();
}

/** Turn the hour knob to the afternoon, so the pictures don't depend on when they're taken */
const afternoon = async (page) => {
  await page.focus('[data-knob="hour"]');
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowDown');
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowUp');
  await page.evaluate(() => document.activeElement.blur());
  await page.hover('[data-key="1"]');
};
const to = (selector, up = 60) => (page) => page.evaluate(([s, y]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - y, behavior: 'instant' }), [selector, up]);

await Promise.all([
  icon('public/favicon.png', 96, 20),
  icon('public/apple-touch-icon.png', 180, 0),
  shoot('public/og-image.png', {
    width: 1200,
    height: 630,
    scale: 1,
    work: async (page) => {
      await page.addStyleTag({ content: '.bar,.intro__text{display:none!important}.intro{padding-top:34px!important}.stage{margin-top:-24px!important}' });
      await afternoon(page);
    },
  }),
  shoot('docs/home.png', { work: afternoon }),
  shoot('docs/phone.png', { width: 390, height: 844, work: async (page) => { await afternoon(page); await to('.stage', 0)(page); } }),
  shoot('docs/manual.png', { work: to('#switch', 0) }),
  shoot('docs/toys.png', { url: 'thinking/', work: to('.two', 170) }),
]);
await browser.close();
