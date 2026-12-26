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
import { GRAPHICS } from './graphics.mjs';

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
/**
 * Springs play in slow motion on a slow computer (drive.ts), so never sleep and then measure one.
 * Ask again until it's there, and only give up after a long while.
 */
async function comes(test, patience = 20000) {
  for (const end = Date.now() + patience; Date.now() < end; await new Promise((ok) => setTimeout(ok, 100))) if (await test()) return true;
  return false;
}
/** look: 'dark' for somebody who switched to dark on an earlier visit */
async function visit(path, { look, ...options }, work) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  if (look === 'dark') await context.addInitScript(() => localStorage.setItem('theme', 'dark'));
  // The weather is somebody else's server: leave it out
  await context.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: {} }));
  const page = await context.newPage();
  // Long, because the cursors are slow to draw on a computer with no graphics card
  page.setDefaultTimeout(30000);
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
  // The see-through cursors are drawn, in both looks. With less motion they wait to be pressed
  ...['light', 'dark'].map((look) => () =>
    visit('', { look, reducedMotion: 'reduce' }, async (page) => {
      await page.waitForSelector('[data-cursors][data-state="live"]');
      need((await page.locator('[data-toy]').count()) === 6, 'There are not six cursors');
      const snap = () => page.locator('[data-toy]').nth(4).screenshot();
      const about = (shot) =>
        page.evaluate(async (data) => {
          const image = await createImageBitmap(await (await fetch(data)).blob());
          const ink = new OffscreenCanvas(60, 60).getContext('2d');
          ink.drawImage(image, 0, 0, 60, 60);
          const all = ink.getImageData(0, 0, 60, 60).data;
          let green = 0;
          for (let i = 0; i < all.length; i += 4) if (all[i + 1] > 120 && all[i + 2] < all[i + 1] - 70) green++;
          return { green: green / 3600, corner: all[0] };
        }, `data:image/png;base64,${shot.toString('base64')}`);
      // They fade in, and a slow computer gets fewer pixels: wait for it to settle
      let first = await snap();
      let rests = false;
      for (let i = 0; i < 20 && !rests; i++) {
        await page.waitForTimeout(300);
        const next = await snap();
        rests = next.equals(first);
        first = next;
      }
      const { green, corner } = await about(first);
      need(green > 0.08, `The move cursor is not there in the ${look} look (${Math.round(green * 100)}% green)`);
      need(look === 'dark' ? corner < 30 : corner > 230, `The page behind the cursors is the wrong colour in the ${look} look`);
      need(rests, 'The cursors move by themselves for people who asked for less motion');
      await page.locator('[data-toy]').nth(4).hover();
      await page.mouse.down();
      await page.mouse.up();
      let moved = false;
      for (let i = 0; i < 20 && !moved; i++) moved = !first.equals(await snap());
      need(moved, 'Pressing a cursor does nothing');
    })
  ),
  // It starts light, even on a computer set to dark. The lamp in the bar swaps the two, and remembers
  () =>
    visit('colophon/', { colorScheme: 'dark' }, async (page) => {
      const paper = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
      need((await paper()) === 'rgb(250, 249, 251)', `The page does not start light: it is ${await paper()}`);
      await page.click('[data-theme-switch]');
      need((await paper()) === 'rgb(0, 0, 0)', `The dark page is ${await paper()}`);
      await page.reload();
      need((await paper()) === 'rgb(0, 0, 0)', 'The page forgets which look was picked');
    }),
  // Further down, a chapter's cursor still plays, and the little row of keys follows the reading
  () =>
    visit('', {}, async (page) => {
      await page.waitForSelector('[data-cursors][data-state="live"]');
      need(!(await page.isVisible('[data-dock]')), 'The little keys are up while the device is on screen');
      await page.evaluate(() => document.querySelector('#switch').scrollIntoView({ behavior: 'instant' }));
      await page.waitForSelector('[data-dock] a[href$="#switch"][aria-current]');
      await page.waitForFunction(() => {
        const slot = document.querySelector('#switch [data-slot]');
        return slot.width > 0 && [...slot.getContext('2d').getImageData(0, 0, slot.width, slot.height).data].some((v) => v > 0);
      });
      await page.click('[data-dock] a[href$="#writing"]');
      await page.waitForFunction(() => location.hash === '#writing');
      await page.waitForSelector('[data-dock] a[href$="#writing"][aria-current]');
    }),
  // Every picture there is gets drawn: none is missing or empty
  ...['', 'thinking/', '404.html'].map((path) => () =>
    visit(path, {}, async (page) => {
      await page.waitForLoadState('networkidle');
      const empty = await page.$$eval('img:not([loading=lazy])', (all) => all.filter((img) => !img.naturalWidth).map((img) => img.src));
      need(!empty.length, `${path || 'home'}: these pictures are empty: ${empty.join(', ')}`);
    })
  ),
  // Nothing scrolls sideways, from a small phone to a laptop, and every link here leads somewhere
  ...['', 'thinking/', 'colophon/'].flatMap((path) =>
    [360, 768, 1440].map((width) => () =>
      visit(path, { viewport: { width, height: 800 } }, async (page) => {
        await page.waitForTimeout(1200);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        need(wide <= 0, `${path || 'home'} scrolls sideways by ${wide}px at ${width}px wide`);
        const spill = await page.evaluate(() =>
          [...document.querySelectorAll('.toy, .device')].filter((toy) => [...toy.querySelectorAll('*:not(svg *, img)')].some((el) => el.getBoundingClientRect().right > toy.getBoundingClientRect().right + 1)).map((toy) => toy.className)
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
      need((await page.getAttribute('[data-stage]', 'data-sky')) === 'day', 'The sun is not out when the page opens');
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
      need((await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)) === 'rgb(250, 249, 251)', 'Noon is dark');
      const turned = await page.$eval('[data-wheel="hour"]', (el) => el.style.getPropertyValue('--turn'));
      await turn('ArrowUp', 1);
      need(await comes(async () => turned !== (await page.$eval('[data-wheel="hour"]', (el) => el.style.getPropertyValue('--turn')))), 'The knob does not drive its wheel');
      // The page may still be gliding to the device. Hovering waits until the knob is still
      await page.hover('[data-knob="wind"]');
      const knob = await page.locator('[data-knob="wind"]').boundingBox();
      await page.mouse.down();
      await page.mouse.move(knob.x + 35, knob.y - 300, { steps: 4 });
      await page.mouse.up();
      need(await comes(async () => (await page.getAttribute('[data-knob="wind"]', 'aria-valuenow')) === '10'), 'The wind knob does not turn');
      need((await page.$eval('[data-cloud]', (c) => c.getAnimations()[0].playbackRate)) > 3, 'Full wind moves no cloud');
      await page.click('[data-sound]');
      need((await page.getAttribute('[data-sound]', 'aria-checked')) === 'true', 'The sound switch does not switch');
    }),
  // The sky can be picked up: a cloud gives and springs back, the sun spins, and dragging it is the hour
  () =>
    visit('', {}, async (page) => {
      const value = (selector, name) => page.$eval(selector, (el, name) => parseFloat(el.style.getPropertyValue(name)) || 0, name);
      // A cloud that is well inside the window and not behind the device
      await page.evaluate(() => document.querySelector('.stage').scrollIntoView({ behavior: 'instant', block: 'end' }));
      await page.waitForTimeout(400);
      const at = await page.evaluate(() => {
        const clouds = [...document.querySelectorAll('[data-cloud] [data-body]')];
        for (const [i, cloud] of clouds.entries()) {
          const { x, y, width, height } = cloud.getBoundingClientRect();
          const spot = { i, x: x + width / 2, y: y + height / 2 };
          if (spot.x > 40 && spot.x < innerWidth - 160 && cloud.contains(document.elementFromPoint(spot.x, spot.y))) return spot;
        }
      });
      need(at, 'No cloud can be picked up');
      if (at) {
        const cloud = `[data-cloud] >> nth=${at.i} >> [data-body]`;
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.move(at.x + 90, at.y - 10, { steps: 6 });
        need(await comes(async () => (await value(cloud, '--dx')) > 25), 'Pulling a cloud does not move it');
        await page.mouse.up();
        // Twice in a row, because it also passes home on the way to the other side
        const home = async () => Math.abs(await value(cloud, '--dx')) < 2;
        need(await comes(async () => (await home()) && (await page.waitForTimeout(300), await home())), 'A cloud that was pulled does not come back');
      }
      await page.evaluate(() => document.querySelector('.stage').scrollIntoView({ behavior: 'instant' }));
      await page.focus('[data-knob="hour"]');
      for (let i = 0; i < 24; i++) await page.keyboard.press('ArrowDown');
      for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowUp');
      // It glides to its new hour. Aim when it's there
      const disc = () => page.$eval('[data-disc]', (el) => { const { x, y } = el.getBoundingClientRect(); return `${x.toFixed(1)} ${y.toFixed(1)}`; });
      // Not by the clock: a slow computer can go a second without drawing anything
      await page.evaluate(async () => {
        const frame = () => new Promise((ok) => requestAnimationFrame(ok));
        for (let calm = 0; calm < 3; ) {
          await frame();
          const gliding = document.querySelector('[data-disc]').getAnimations();
          await Promise.allSettled(gliding.map((glide) => glide.finished));
          calm = gliding.length ? 0 : calm + 1;
        }
      });
      const sun = await page.evaluate(() => {
        const { x, y, width } = document.querySelector('[data-disc]').getBoundingClientRect();
        for (const dx of [0.5, 0.4, 0.6, 0.3, 0.7]) if (document.elementFromPoint(x + width * dx, y + 30)?.closest('[data-disc]')) return { x: x + width * dx, y: y + 30 };
      });
      need(sun, 'The sun cannot be reached at noon');
      if (!sun) return;
      const was = await value('[data-rays]', '--turn');
      await page.mouse.move(sun.x, sun.y);
      await page.mouse.down();
      await page.mouse.up();
      // More, and sooner, than it ever turns by itself
      need(await comes(async () => (await value('[data-rays]', '--turn')) > was + 125, 7500), 'A tap does not spin the sun');
      need(Math.abs(await value('[data-moon-gear="1"]', '--turn')) > 60, 'The gears in the moon do not turn with it');
      const hour = async () => Number(await page.getAttribute('[data-knob="hour"]', 'aria-valuenow'));
      const before = await hour();
      await page.mouse.down();
      await page.mouse.move(sun.x + 260, sun.y, { steps: 6 });
      const moved = await comes(async () => (await hour()) > before + 1.5);
      need(moved, `Dragging the sun does not move the hour: it was ${before} and is ${await hour()}. Aimed at ${JSON.stringify(sun)}, sun at ${await disc()}.`);
      await page.mouse.up();
    }),
  // The manual's figures: the auto rickshaw drives, the two users push apart, the dial counts to eight
  ...[1440, 390].map((width) => () =>
    visit('', { viewport: { width, height: 860 }, reducedMotion: width < 1000 ? 'reduce' : 'no-preference' }, async (page) => {
      const see = async (selector) => {
        await page.evaluate((s) => document.querySelector(s).scrollIntoView({ behavior: 'instant', block: 'center' }), selector);
        await page.waitForTimeout(width < 1000 ? 300 : 3200);
      };
      const read = (selector, name) => page.$eval(selector, (el, name) => parseFloat(el.style.getPropertyValue(name)) || 0, name);
      await see('[data-road]');
      // It drives in by itself first. Wait for that to end, then for the drive back; a slow computer takes its time
      const drives = (far) => page.waitForFunction((far) => { const at = parseFloat(document.querySelector('[data-auto]').style.getPropertyValue('--at')); return far ? at > 20 : at < 1; }, far, { timeout: 15000 }).then(() => true, () => false);
      await drives(false);
      const rolled = await read('[data-auto]', '--roll');
      await page.click('[data-auto]');
      need(await drives(true), `The auto rickshaw does not drive at ${width}px wide`);
      need((await read('[data-auto]', '--roll')) !== rolled, 'The auto rickshaw drives without turning its wheels');
      await see('[data-versus]');
      const [user, buyer] = [page.locator('[data-puck]').nth(0), page.locator('[data-puck]').nth(1)];
      const [a, b] = [await user.boundingBox(), await buyer.boundingBox()];
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      const coil = () => page.$eval('[data-spring]', (el) => el.clientWidth);
      const loose = await coil();
      await page.mouse.down();
      await page.mouse.move(b.x, a.y + a.height / 2, { steps: 8 });
      need(await comes(async () => (await coil()) < loose * 0.7), 'The spring next to the user does not squash');
      need(await comes(async () => (await buyer.boundingBox()).x > b.x + 5), 'The buyer does not back away from the user');
      await page.mouse.up();
      await see('[data-dial]');
      await page.focus('[data-dial]');
      await page.keyboard.press('End');
      need((await page.getAttribute('[data-dial]', 'aria-valuenow')) === '8', 'The dial does not reach eight years');
      need(await page.$eval('[data-years] li:last-child', (row) => row.classList.contains('on')), 'The dial does not say what year eight is for');
      const face = await page.locator('[data-dial]').boundingBox();
      await page.mouse.click(face.x + face.width * 0.85, face.y + face.height / 2);
      need(await comes(async () => (await page.getAttribute('[data-dial]', 'aria-valuenow')) === '2'), 'Pressing the dial at two does not set it to two');
      await page.focus('[data-ruler]');
      await page.keyboard.press('End');
      need((await page.inputValue('[data-ruler]')) === '100', 'The fader on the ruler does not slide');
      need(await comes(async () => (await read('[data-ruler-fader]', '--at')) > 0.98), 'The plastic fader does not follow the real one');
      need(await page.$eval('[data-ruler-spring]', (el) => el.clientWidth > document.querySelector('[data-ruler]').clientWidth * 0.75), 'The spring on the ruler does not stretch');
    })
  ),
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
  // Every key has its cursor's little machine in it. Held, it winds up; let go, it comes back
  () =>
    visit('', {}, async (page) => {
      await page.evaluate(() => document.querySelector('.stage').scrollIntoView({ behavior: 'instant', block: 'end' }));
      need((await page.locator('[data-key] [data-mech]').count()) === 8, 'A key on the device is empty');
      // The third one's hub also turns
      const read = (name) => page.$eval('[data-mech="2"]', (el, name) => parseFloat(el.style.getPropertyValue(name)) || 0, name);
      await page.evaluate(() => addEventListener('click', (event) => event.preventDefault(), true));
      const turned = await read('--spin');
      await page.hover('[data-key="2"]');
      await page.mouse.down();
      need(await comes(async () => (await read('--go')) > 0.95), 'Holding a key does not wind up what is in it');
      await page.mouse.up();
      need(await comes(async () => Math.abs(await read('--go')) < 0.05), 'What is in a key does not spring back');
      need(await comes(async () => (await read('--spin')) > turned + 150), 'The hub in the third key does not turn');
      // And it does it by itself, to be found
      const fifth = () => page.$eval('[data-mech="4"]', (el) => Math.abs(parseFloat(el.style.getPropertyValue('--go'))));
      need(await comes(async () => (await fifth()) > 0.4), 'The keys never play by themselves');
      // Taking hold of one while it plays: it's yours, and it stays down. The mouse is on it already
      await page.waitForFunction(() => parseFloat(document.querySelector('[data-mech="2"]').style.getPropertyValue('--go')) > 0.2, null, { polling: 'raf' });
      await page.mouse.down();
      await comes(async () => (await read('--go')) > 0.9);
      await page.waitForTimeout(600);
      need((await read('--go')) > 0.6, 'A key that was playing by itself lets go while it is held');
      await page.mouse.up();
    }),
  // The toys do what they say
  () =>
    visit('thinking/', {}, async (page) => {
      let kicked = false;
      for (const desk of ['Engineering', 'Sales', 'Marketing', 'You, the PM']) {
        await page.locator('.whose__desk', { hasText: desk }).scrollIntoViewIfNeeded();
        await page.waitForTimeout(450);
        await page.click(`.whose__desk:has-text("${desk}")`);
        if (desk === 'Engineering') kicked = await comes(() => page.$eval('.whose__desk [data-mech]', (el) => parseFloat(el.style.getPropertyValue('--spin')) > 100));
        await page.waitForTimeout(1900);
      }
      need(kicked, 'Whose problem: the machine on a desk does not move when it is given a problem');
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
      const ball = () => page.$eval('.eight__track', (el) => parseFloat(el.querySelector('b').style.getPropertyValue('--x')) / el.clientWidth);
      need(await comes(async () => (await ball()) > 0.9), 'Eight years: the ball does not roll to the end on a yes');
      await page.click('text=Oh. No');
      need(await comes(async () => (await ball()) < 0.25), 'Eight years: the ball does not come home on a no');
      await page.click('text=Run another ten days');
      // The old answer goes when a run starts, so this is the new one
      await page.waitForTimeout(400);
      need(await comes(async () => (await page.textContent('.ten .toy__say')).includes('Same deadline')), 'Ten days: the run never ends');
      need((await page.$$eval('.ten__gears', (all) => all.map((el) => el.style.getPropertyValue('--turn')).join())) === '720,720', 'Ten days: the gears do not end where the lines do');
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
  () =>
    visit('404.html', {}, async (page) => {
      need(await page.isVisible('text=1,150 notes'), 'The 404 page lost its joke');
      const beads = await page.locator('[data-beads]').boundingBox();
      await page.mouse.move(beads.x + beads.width / 2, beads.y + beads.height / 2, { steps: 3 });
      need(await comes(() => page.$$eval('.bead', (all) => all.some((bead) => Math.abs(parseFloat(bead.style.getPropertyValue('--dx'))) > 5))), 'The beads of the 404 do not move out of the way');
    }),
  // A link straight to a chapter, on a phone: the row of keys is there though the device was never seen
  () =>
    visit('#questions', { viewport: { width: 390, height: 844 }, hasTouch: true }, async (page) => {
      need(await comes(async () => (await page.locator('[data-dock][data-out]').count()) === 1), 'The row of keys does not come out when a link jumps past the device');
      // The job switch: the key slides and its springs trade places
      await page.locator('[data-flip]').scrollIntoViewIfNeeded();
      await page.locator('[data-flip] label').first().click();
      need(await comes(() => page.$eval('[data-flip]', (el) => parseFloat(el.style.getPropertyValue('--flip')) < 0.02)), 'The job switch does not slide');
      const wide = () => page.$$eval('[data-flip-spring]', (all) => all.map((el) => el.clientWidth));
      const [short, long] = await wide();
      need(long > short * 4, 'The springs of the job switch do not follow the key');
    }),
  // Dragged with a mouse, on a screen with one and a half dots to a pixel (Windows at 150%)
  () =>
    visit('', { deviceScaleFactor: 1.5 }, async (page) => {
      const flip = page.locator('[data-flip]');
      await flip.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await page.waitForTimeout(600);
      const box = await flip.boundingBox();
      const on = await page.$eval('[data-flip]', (el) => [...el.querySelectorAll('input')].findIndex((input) => input.checked));
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * (on ? 0.75 : 0.25), y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * (on ? 0.3 : 0.7), y, { steps: 6 });
      await page.mouse.up();
      need(await comes(() => page.$eval('[data-flip]', (el, on) => el.querySelectorAll('input')[1 - on].checked && Math.abs(parseFloat(el.style.getPropertyValue('--flip')) - (1 - on)) < 0.02, on)), 'The job switch cannot be dragged');
      need(await comes(() => page.$eval('[data-flip-key]', (el) => /(blob|data):/.test(el.style.borderImage))), 'On a 1.5x screen the keys are still in nine pieces, with hairlines between them');
    }),
  // On a sharp screen the ones that move are joined too
  () =>
    visit('', { deviceScaleFactor: 2 }, async (page) => {
      need(await comes(() => page.$$eval('.dock a', (all) => all.length === 8 && all.every((el) => /(blob|data):/.test(el.style.borderImage)))), 'The keys at the foot of the page show thin lines when they move');
      // Zoomed to 200%: twice the dots, half the width
      const dots = () => page.$eval('.dock a', async (el) => { const image = new Image(); image.src = el.style.borderImage.match(/url\("(.+?)"/)[1]; await image.decode(); return image.naturalWidth / (el.offsetWidth + 34); });
      const zoom = await page.context().newCDPSession(page);
      await zoom.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 450, deviceScaleFactor: 4, mobile: false });
      need(await comes(async () => (await dots()) > 3.9), 'The keys go soft when the page is zoomed in');
    }),
];
await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.close();
if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log('✓ Everything a visitor can press still works');
