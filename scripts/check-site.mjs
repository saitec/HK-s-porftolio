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
import { GRAPHICS, pretend, settled } from './graphics.mjs';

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
const browser = await chromium.launch({ args: GRAPHICS });
async function visit(path, { solid, ...options }, work) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  // The weather is somebody else's server: leave it out
  await context.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: {} }));
  if (solid) await context.addInitScript(pretend);
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (error) => problems.push(`${path || 'home'}: the page threw "${error.message}"`));
  page.on('response', (r) => r.url().startsWith('http://localhost') && r.status() >= 400 && problems.push(`${path || 'home'}: ${r.url()} is missing`));
  try {
    await page.goto(root + path);
    await work(page);
  } catch (error) {
    const lines = error.message.split('\n').map((l) => l.trim());
    problems.push(`${path || 'home'}: ${lines[0]} ${lines.filter((l) => /waiting for|intercepts|not /.test(l)).slice(0, 3).join('; ')}`);
  }
  await context.close();
}

const jobs = [
  // The solid device, on a phone: it's drawn, its screen is cut out of the plate, and it rests
  () =>
    visit('', { solid: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 0.5 }, async (page) => {
      // At noon: after dark the metal is as dim as the screen
      await page.focus('[data-knob="hour"]');
      for (const [key, times] of [['ArrowDown', 25], ['ArrowUp', 12]]) for (let i = 0; i < times; i++) await page.keyboard.press(key);
      need(await settled(page), 'The solid device never stops drawing');
      const glass = await page.locator('.device__screen').boundingBox();
      const shot = await page.screenshot({ clip: { x: glass.x + glass.width / 2, y: glass.y + 5, width: 20, height: 4 } });
      const light = await page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(data)).blob());
        const ink = new OffscreenCanvas(20, 4).getContext('2d');
        ink.drawImage(image, 0, 0, 20, 4);
        const all = ink.getImageData(0, 0, 20, 4).data;
        return all.reduce((sum, v, i) => sum + (i % 4 === 3 ? 0 : v), 0) / 240;
      }, `data:image/png;base64,${shot.toString('base64')}`);
      need(light < 90, `The solid device has metal where its screen should be (${Math.round(light)} bright)`);
      const before = await page.evaluate(() => window.drawn);
      await page.focus('[data-knob="wind"]');
      await page.keyboard.press('End');
      await page.waitForTimeout(1500);
      need((await page.evaluate(() => window.drawn)) > before, 'Turning a knob does not move the solid one');
    }),
  // The clouds are modelled, and the little row of keys follows the reading
  () =>
    visit('', {}, async (page) => {
      await page.waitForFunction(() => [...document.querySelectorAll('[data-sky-shape]')].every((el) => el.hasAttribute('data-ready')));
      need(!(await page.isVisible('[data-dock]')), 'The little keys are up while the device is on screen');
      await page.evaluate(() => document.querySelector('#switch').scrollIntoView({ behavior: 'instant' }));
      await page.waitForSelector('[data-dock] a[href$="#switch"][aria-current]');
      await page.click('[data-dock] a[href$="#writing"]');
      await page.waitForFunction(() => location.hash === '#writing');
      await page.waitForSelector('[data-dock] a[href$="#writing"][aria-current]');
    }),
  // Nothing scrolls sideways, from a small phone to a laptop, and every link here leads somewhere
  ...['', 'thinking/', 'colophon/'].flatMap((path) =>
    [360, 768, 1440].map((width) => () =>
      visit(path, { viewport: { width, height: 800 } }, async (page) => {
        await page.waitForTimeout(1200);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        need(wide <= 0, `${path || 'home'} scrolls sideways by ${wide}px at ${width}px wide`);
        const spill = await page.evaluate(() =>
          [...document.querySelectorAll('.toy, .device')].filter((toy) => [...toy.querySelectorAll('*:not(svg *)')].some((el) => el.getBoundingClientRect().right > toy.getBoundingClientRect().right + 1)).map((toy) => toy.className)
        );
        need(!spill.length, `${spill.join(', ')} spills out of its card at ${width}px wide`);
        if (width !== 1440) return;
        const links = await page.$$eval('a[href]', (all) => [...new Set(all.map((a) => a.href.split('#')[0]))]);
        for (const link of links.filter((l) => l.startsWith('http://localhost'))) need((await page.request.get(link)).ok(), `${path || 'home'}: the link ${link} is dead`);
      })
    )
  ),
  // The device: a hole for every note, and the parts do what they say
  () =>
    visit('', {}, async (page) => {
      await page.waitForTimeout(500);
      const holes = await page.$eval('[data-speaker] path', (path) => path.getAttribute('d').split('M').length - 1);
      need(holes === 1150, `The speaker has ${holes} holes, not 1,150`);
      const lit = () => page.$eval('[data-screen]', (c) => [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].some((v) => v > 200));
      need(await lit(), 'The screen is blank');
      await page.focus('[data-speaker]');
      await page.keyboard.press('End');
      need((await page.getAttribute('[data-speaker]', 'aria-valuenow')) === '1150', 'The last note is not note 1,150');
      const sky = () => page.getAttribute('[data-stage]', 'data-sky');
      const turn = async (key, times) => { for (let i = 0; i < times; i++) await page.keyboard.press(key); };
      await page.focus('[data-knob="hour"]');
      await turn('ArrowDown', 25);
      need((await sky()) === 'night', 'The hour knob at midnight brings no moon');
      await turn('ArrowUp', 12);
      need((await sky()) === 'day', 'The hour knob at noon brings no sun');
      const knob = await page.locator('[data-knob="wind"]').boundingBox();
      await page.mouse.move(knob.x + 35, knob.y + 35);
      await page.mouse.down();
      await page.mouse.move(knob.x + 35, knob.y - 300, { steps: 4 });
      await page.mouse.up();
      need((await page.getAttribute('[data-knob="wind"]', 'aria-valuenow')) === '10', 'The wind knob does not turn');
      need((await page.$eval('[data-cloud]', (c) => c.getAnimations()[0].playbackRate)) > 3, 'Full wind moves no cloud');
      await page.click('[data-sound]');
      need((await page.getAttribute('[data-sound]', 'aria-checked')) === 'true', 'The sound switch does not switch');
    }),
  // Every key opens its chapter, by mouse and by number
  () =>
    visit('', {}, async (page) => {
      const ids = await page.$$eval('[data-key][href^="#"]', (keys) => keys.map((key) => key.hash.slice(1)));
      need(ids.length === 7, `The device has ${ids.length} chapter keys, not 7`);
      for (const id of ids) need(await page.locator(`section[id="${id}"]`).count(), `The key for ${id} opens nothing`);
      await page.click('[data-key="1"]');
      await page.waitForFunction(() => location.hash === '#notes');
      await page.keyboard.press('5');
      await page.waitForFunction(() => location.hash === '#eight-years');
      await page.waitForFunction(() => Math.abs(document.querySelector('#eight-years').getBoundingClientRect().top) < 60);
      await page.keyboard.press('8');
      await page.waitForURL('**/thinking/');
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
