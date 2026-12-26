/**
 * Takes the moving pictures and the tour (docs/gifs, docs/tour, docs/tour.md) from the built site:
 *
 *   pnpm build
 *   pnpm preview --port 4400     (in another terminal)
 *   node scripts/render-tour.mjs http://localhost:4400/
 *
 * Name some to make only those: ... render-tour.mjs <address> cursors thinking
 * Needs Playwright (NODE_PATH=$(npm root -g) if it is installed globally) and ffmpeg.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GRAPHICS } from './graphics.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = (path) => fileURLToPath(new URL(`../docs/${path}`, import.meta.url));
const site = process.argv[2] ?? 'http://localhost:4400/';
const only = process.argv.slice(3);
const wanted = (name) => !only.length || only.some((word) => name.includes(word));
await mkdir(at('gifs'), { recursive: true });
await mkdir(at('tour'), { recursive: true });
const browser = await chromium.launch({ args: GRAPHICS });

async function open({ url = '', width, height, scale = 1, look = 'light', film = false }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  if (look === 'dark') await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: { current: { temperature_2m: 24 } } }));
  // Half past nine in the morning in Bengaluru. For a film the clock only moves when we say so
  const time = new Date('2026-01-10T04:00:00Z');
  if (film) await page.clock.install({ time });
  else await page.clock.setFixedTime(time);
  await page.goto(site + url);
  return page;
}
const top = (page, selector, up = 0) =>
  page.evaluate(([s, y]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - y, behavior: 'instant' }), [selector, up]);
const middle = async (page, selector, i = 0) => {
  const box = await page.locator(selector).nth(i).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};

const STEP = 50;
/** One picture for every 50ms of the page's own time, so a slow computer still makes a smooth film */
async function film(name, options, act) {
  if (!wanted(name)) return;
  const page = await open({ ...options, film: true });
  const { clip, wide = 800 } = options;
  const folder = await mkdtemp(join(tmpdir(), 'film-'));
  let n = 0;
  // What drifts and spins by itself goes by the film's clock too
  const drift = () => page.evaluate((step) => document.getAnimations().forEach((a) => {
    if (!('animationName' in a) || a.effect.getTiming().iterations !== Infinity) return;
    if (a.playState === 'running') a.pause();
    a.currentTime += step * a.playbackRate;
  }), STEP);
  const settle = async (times) => {
    for (let i = 0; i < times; i++) {
      await page.clock.runFor(STEP);
      await page.waitForTimeout(60);
    }
  };
  const roll = async (frames, each = async () => {}) => {
    for (let i = 0; i < frames; i++) {
      await each((i + 1) / frames, i);
      await page.clock.runFor(STEP);
      await drift();
      await page.screenshot({ path: join(folder, `${String(n++).padStart(4, '0')}.png`), clip });
    }
  };
  await settle(30);
  await act(page, roll, settle);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(1000 / STEP), '-i', join(folder, '%04d.png'), '-vf',
    `scale=${wide}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, at(`gifs/${name}.gif`)]);
  await rm(folder, { recursive: true });
  await page.close();
  console.log(`${name}.gif, ${n} frames`);
}

const FILMS = [
  () => film('cursors', { width: 1440, height: 900, look: 'dark', clip: { x: 650, y: 66, width: 790, height: 556 } }, async (page, roll) => {
    for (const i of [0, 1, 2, 5, 4, 3]) {
      const [x, y] = await middle(page, '[data-toy]', i);
      await page.mouse.move(x, y);
      await roll(3);
      await page.mouse.down();
      await roll(4);
      await page.mouse.up();
      await roll(i === 5 ? 26 : 13);
    }
  }),
  () => film('device', { width: 1280, height: 700 }, async (page, roll, settle) => {
    await top(page, '.stage');
    await settle(20);
    /** Pull up on it, like the real thing. It turns by how far you go */
    const turn = async (id, far, frames) => {
      const [x, y] = await middle(page, `[data-knob="${id}"]`);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await roll(frames, (t) => page.mouse.move(x, y - far * t));
      await page.mouse.up();
    };
    await roll(6);
    await turn('wind', 90, 16);
    await roll(14);
    await turn('hour', 105, 34);
    await roll(12);
    for (const i of [1, 2, 4, 6]) {
      await page.mouse.move(...(await middle(page, '[data-key]', i)));
      await roll(7);
    }
    await page.mouse.move(640, 690);
    await roll(12);
  }),
  () => film('keys', { width: 1280, height: 700, scale: 1.5, clip: { x: 96, y: 526, width: 1090, height: 130 }, wide: 960 }, async (page, roll, settle) => {
    await top(page, '.stage');
    await page.evaluate(() => addEventListener('click', (event) => event.preventDefault(), true));
    const row = await page.locator('[data-key="0"]').boundingBox();
    await page.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), row.y - 548);
    await settle(10);
    for (let i = 0; i < 8; i++) {
      await page.mouse.move(...(await middle(page, '[data-key]', i)));
      await roll(2);
      await page.mouse.down();
      await roll(6);
      await page.mouse.up();
      await roll(9);
    }
    await roll(16);
  }),
  () => film('sky', { width: 1280, height: 780 }, async (page, roll, settle) => {
    await top(page, '.stage');
    await page.focus('[data-knob="hour"]');
    for (let i = 0; i < 24; i++) await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp');
    await page.evaluate(() => document.activeElement.blur());
    await settle(30);
    /** Take hold of something, along a path of [across, down] steps, and let it go */
    const pull = async ([x, y], path, frames) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      let [ax, ay] = [0, 0];
      for (const [bx, by] of path) {
        await roll(frames, (t) => page.mouse.move(x + ax + (bx - ax) * t, y + ay + (by - ay) * t));
        [ax, ay] = [bx, by];
      }
      await page.mouse.up();
    };
    await roll(4);
    // The two clouds over the stage's foot
    for (const i of [4, 3]) {
      await pull(await middle(page, '[data-cloud]', i), [[100, -20], [-70, 10]], 8);
      await roll(22);
    }
    const [x, y] = await middle(page, '[data-disc]');
    await page.mouse.move(x, y - 40);
    await page.mouse.down();
    await page.mouse.up();
    await roll(20);
    await pull([x, y - 40], [[420, 0]], 26);
    await roll(16);
  }),
  () => film('auto', { width: 1440, height: 700, clip: { x: 950, y: 24, width: 490, height: 240 }, wide: 640 }, async (page, roll) => {
    await top(page, '#hello', 20);
    await roll(56);
    for (const wait of [58, 50]) {
      await page.focus('[data-auto]');
      await page.keyboard.press('Enter');
      await page.evaluate(() => document.activeElement.blur());
      await roll(wait);
    }
  }),
  () => film('eight-years', { width: 1440, height: 700, clip: { x: 940, y: 0, width: 500, height: 520 }, wide: 460 }, async (page, roll, settle) => {
    await top(page, '#eight-years', 20);
    await settle(10);
    const [x, y] = await middle(page, '[data-dial]');
    const go = (year) => page.mouse.move(x + Math.sin((year * Math.PI) / 4) * 90, y - Math.cos((year * Math.PI) / 4) * 90);
    await go(0.1);
    await page.mouse.down();
    await roll(64, (t) => go(0.1 + t * 7.8));
    await roll(8);
    await roll(20, (t) => go(7.9 - t * 4.9));
    await page.mouse.up();
    await roll(10);
  }),
  () => film('not-equal', { width: 1440, height: 700, clip: { x: 490, y: 215, width: 460, height: 200 }, wide: 640 }, async (page, roll, settle) => {
    await top(page, '#enterprise', 20);
    await settle(10);
    const [x, y] = await middle(page, '[data-puck]');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await roll(16, (t) => page.mouse.move(x + 230 * t, y));
    await roll(8);
    await page.mouse.up();
    await roll(26);
  }),
  () => film('switch', { width: 1440, height: 700, scale: 1.5, clip: { x: 940, y: 200, width: 500, height: 210 }, wide: 640 }, async (page, roll, settle) => {
    await page.$eval('[data-flip]', (el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 230, behavior: 'instant' }));
    await settle(10);
    const box = await page.locator('[data-flip]').boundingBox();
    const go = (t) => page.mouse.move(box.x + box.width * t, box.y + 40);
    await go(0.75);
    await roll(8);
    await page.mouse.down();
    await roll(26, (t) => go(0.75 - 0.5 * t));
    await page.mouse.up();
    await roll(16);
    await page.mouse.down();
    await roll(10, (t) => go(0.25 + 0.4 * t));
    await page.mouse.up();
    await roll(24);
  }),
  () => film('ball', { url: 'thinking/', width: 1440, height: 900, clip: { x: 590, y: 90, width: 850, height: 520 }, wide: 640 }, async (page, roll, settle) => {
    await top(page, '.eight', 110);
    await settle(25);
    await roll(8);
    for (const [answer, wait] of [['Yes, all eight', 46], ['Oh. No', 44]]) {
      await page.click(`text=${answer}`);
      await roll(wait);
    }
  }),
  () => film('lost', { url: '404.html', width: 900, height: 480, clip: { x: 0, y: 50, width: 900, height: 340 }, wide: 640 }, async (page, roll) => {
    await roll(50, (t) => page.mouse.move(40 + 780 * t, 210 + Math.sin(t * 9) * 110));
    await page.mouse.move(420, 200);
    await page.mouse.down();
    await roll(8);
    await page.mouse.up();
    await page.mouse.move(890, 470);
    await roll(26);
  }),
  () => film('two-users', { url: 'thinking/', width: 1440, height: 900, clip: { x: 590, y: 90, width: 850, height: 760 }, wide: 640 }, async (page, roll, settle) => {
    await top(page, '.two', 100);
    await settle(25);
    const [x, y] = await middle(page, '.two input[type=range]');
    const box = await page.locator('.two input[type=range]').boundingBox();
    const go = (t) => page.mouse.move(x + t * (box.width / 2 - 18), y);
    await go(0);
    await page.mouse.down();
    await roll(5);
    await roll(16, (t) => go(-t));
    await roll(10);
    await roll(26, (t) => go(-1 + 2 * t));
    await roll(10);
    await roll(12, (t) => go(1 - t));
    await page.mouse.up();
    await roll(6);
  }),
  () => film('phone', { width: 390, height: 844, look: 'dark', wide: 320 }, async (page, roll) => {
    const smooth = (t) => t * t * (3 - 2 * t);
    const stops = [0, ...(await page.evaluate(() => ['.stage', '#notes', '#switch', '#enterprise'].map((s) => document.querySelector(s).getBoundingClientRect().top + scrollY - 20)))];
    await roll(12);
    for (let i = 1; i < stops.length; i++) {
      await roll(18, (t) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), stops[i - 1] + (stops[i] - stops[i - 1]) * smooth(t)));
      await roll(14);
    }
  }),
];

const PAGES = [
  ['home', '', 'The homepage', [['top', 'body'], ['device', '.stage'], ['notes', '#notes'], ['switch', '#switch'], ['two-users', '#enterprise'], ['eight-years', '#eight-years'], ['questions', '#questions'], ['essays', '#writing']]],
  ['thinking', 'thinking/', 'Things I think', [['top', 'body'], ['whose-problem', '.whose'], ['two-users', '.two'], ['ten-days', '.ten'], ['eight-years', '.eight']]],
  ['colophon', 'colophon/', 'The colophon', [['top', 'body']]],
  ['lost', '404.html', 'The page for lost people', [['top', 'body']]],
];
const LOOKS = [['laptop', { width: 1440, height: 900, scale: 1 }], ['phone', { width: 390, height: 844, scale: 2 }]];
const SHOTS = PAGES.flatMap(([name, url, , stops]) =>
  LOOKS.flatMap(([device, size]) => ['light', 'dark'].map((look) => async () => {
    if (!wanted(name)) return;
    const page = await open({ url, look, ...size });
    if (!url) await page.waitForSelector('[data-state="live"]');
    for (const [stop, selector] of stops) {
      await top(page, selector, selector === 'body' ? 0 : 30);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: at(`tour/${name}-${stop}-${device}-${look}.jpg`), type: 'jpeg', quality: 86 });
    }
    await page.close();
  })),
);

// Two at a time: more than that and a small computer starts dropping things
const jobs = [...FILMS, ...SHOTS];
await Promise.all([0, 1].map(async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();

if (!only.length) {
  const words = (stop) => stop.replaceAll('-', ' ');
  await writeFile(at('tour.md'), `# The tour

Every page, laptop and phone, light and dark. \`scripts/render-tour.mjs\` takes these and writes this file, so change it there.

${PAGES.map(([name, , title, stops]) => `## ${title}\n\n${stops.map(([stop]) => `### ${words(stop)}\n\n| | light | dark |\n|---|---|---|\n${LOOKS.map(([device]) => `| ${device} | ${['light', 'dark'].map((look) => `<img src="tour/${name}-${stop}-${device}-${look}.jpg" width="${device === 'phone' ? 220 : 420}" alt="${title}, ${words(stop)}, ${look}, on a ${device}">`).join(' | ')} |`).join('\n')}`).join('\n\n')}`).join('\n\n')}
`);
}
