/**
 * Visits the built site (dist/) like a person would, and fails with a plain sentence when
 * something is off. Build first, then: node scripts/check-site.mjs
 * Reads BASE_PATH, so a build for github.io/<repo>/ can be checked too. Needs Playwright.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/|\/$/g, '')}/`.replace('//', '/');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!path.startsWith(base)) return res.writeHead(404).end();
  path = join(dist, path.slice(base.length - 1));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) return res.writeHead(404, { 'content-type': 'text/html' }).end(readFileSync(join(dist, '404.html')));
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(readFileSync(path));
});
await new Promise((ok) => server.listen(0, ok));
const root = `http://localhost:${server.address().port}${base}`;

const problems = [];
const need = (ok, words) => ok || problems.push(words);
const browser = await chromium.launch();
async function visit(path, options, work) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  // The weather is somebody else's server: leave it out
  await context.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: {} }));
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (error) => problems.push(`${path || 'home'}: the page threw "${error.message}"`));
  page.on('response', (r) => r.url().startsWith('http://localhost') && r.status() >= 400 && problems.push(`${path || 'home'}: ${r.url()} is missing`));
  try {
    await page.goto(root + path);
    await work(page);
  } catch (error) {
    problems.push(`${path || 'home'}: ${error.message.split('\n')[0]}`);
  }
  await context.close();
}

const jobs = [
  // Nothing scrolls sideways, from a small phone to a laptop, and every link here leads somewhere
  ...['', 'thinking/', 'colophon/'].flatMap((path) =>
    [360, 768, 1440].map((width) => () =>
      visit(path, { viewport: { width, height: 800 } }, async (page) => {
        await page.waitForTimeout(1200);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        need(wide <= 0, `${path || 'home'} scrolls sideways by ${wide}px at ${width}px wide`);
        const spill = await page.evaluate(() =>
          [...document.querySelectorAll('.toy')].filter((toy) => [...toy.querySelectorAll('*')].some((el) => el.getBoundingClientRect().right > toy.getBoundingClientRect().right + 1)).map((toy) => toy.className)
        );
        need(!spill.length, `${spill.join(', ')} spills out of its card at ${width}px wide`);
        if (width !== 1440) return;
        const links = await page.$$eval('a[href]', (all) => [...new Set(all.map((a) => a.href.split('#')[0]))]);
        for (const link of links.filter((l) => l.startsWith('http://localhost'))) need((await page.request.get(link)).ok(), `${path || 'home'}: the link ${link} is dead`);
      })
    )
  ),
  // The sky: the right number of stars, a star of your own, Notey talks
  () =>
    visit('', {}, async (page) => {
      await page.waitForFunction(() => !document.querySelector('.home').hasAttribute('data-entrance'));
      await page.waitForTimeout(900);
      need((await page.textContent('[data-note-count]')).startsWith('1,150'), 'The sky lost count of its stars');
      await page.mouse.click(1250, 330);
      need((await page.textContent('[data-note-count]')).includes('1 of yours'), 'A click on the sky adds no star');
      await page.click('[data-notey-button]');
      need((await page.textContent('[data-notey-says]')) === 'noted.', 'Notey has gone quiet');
    }),
  // The notebook opens from the homepage, turns, and comes back
  () =>
    visit('', {}, async (page) => {
      await page.waitForTimeout(3000);
      await page.click('.aside');
      await page.waitForFunction(() => location.hash.startsWith('#notebook'));
      await page.waitForTimeout(1200);
      await page.click('.scrapbook__word:has-text("open")');
      await page.waitForFunction(() => location.hash === '#notebook/contents');
      await page.click('[data-home-show="intro"]');
      await page.waitForFunction(() => !location.hash);
      await page.waitForTimeout(900);
      need(await page.isVisible('#intro-name'), 'Closing the notebook does not bring the homepage back');
    }),
  // The toys do what they say
  () =>
    visit('thinking/', {}, async (page) => {
      for (const desk of ['Engineering', 'Sales', 'Marketing', 'You, the PM']) {
        await page.locator('.whose__desk', { hasText: desk }).scrollIntoViewIfNeeded();
        await page.waitForTimeout(450);
        await page.click(`.whose__desk:has-text("${desk}")`);
        await page.waitForTimeout(1900);
      }
      need(await page.isVisible('text=4 out of 4.'), 'Whose problem: four problems do not end the game');
      await page.locator('.two__slide input').scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await page.focus('.two__slide input');
      await page.keyboard.press('End');
      need((await page.textContent('.two .toy__say')).includes('Nobody ever bought it'), 'Which user: the slider says the wrong thing');
      await page.locator('.eight').scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.fill('.eight__ask input', 'chess');
      await page.click('text=Yes, all eight');
      need((await page.textContent('.eight .toy__say')).includes('basics of chess'), 'Eight years: a yes gets no answer');
      await page.click('text=Run another ten days');
      await page.waitForTimeout(4800);
      need((await page.textContent('.ten .toy__say')).includes('Same deadline'), 'Ten days: the run never ends');
    }),
  // The same toys for people who asked for less motion
  () =>
    visit('thinking/', { reducedMotion: 'reduce' }, async (page) => {
      await page.locator('.whose__desks').scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      for (let i = 0; i < 4; i++) await page.click('.whose__desk >> nth=1');
      need(await page.isVisible('text=4 out of 4.'), 'Whose problem: broken with reduced motion');
    }),
  // An address with nothing at it still shows the site's own page
  () => visit('404.html', {}, async (page) => need(await page.isVisible('text=1,150 notes'), 'The 404 page lost its joke')),
];
await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.close();
if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log('✓ Everything a visitor can press still works');
