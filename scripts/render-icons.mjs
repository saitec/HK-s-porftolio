/**
 * Makes the site's icons and share picture from the site itself: public/favicon.png,
 * public/apple-touch-icon.png and public/og-image.png. Run it with the built site served:
 *
 *   pnpm build && pnpm preview --port 4400
 *   node scripts/render-icons.mjs http://localhost:4400/
 *
 * Needs Playwright, like render-stickers.mjs.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const sticker = `${root}src/assets/scrapbook/stickers/notey.png`;
await sharp(sticker).trim().resize(192, 192, { fit: 'contain', background: '#0000' }).png().toFile(`${root}public/favicon.png`);
const inner = await sharp(sticker).trim().resize(140, 140, { fit: 'inside' }).toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#14443c' } }).composite([{ input: inner }]).png().toFile(`${root}public/apple-touch-icon.png`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.argv[2] ?? 'http://localhost:4400/');
await page.waitForTimeout(3500);
const notey = `data:image/png;base64,${(await sharp(sticker).trim().toBuffer()).toString('base64')}`;
await page.evaluate((src) => {
  document.querySelector('.home').insertAdjacentHTML(
    'beforeend',
    `<div style="position:absolute;inset:0;z-index:20;display:flex;align-items:center;gap:40px;justify-content:center;padding:0 0 100px">
      <img src="${src}" style="width:230px;rotate:-5deg" alt="">
      <div><p style="font:400 66px/1 var(--font-marker);color:#fff8ee;rotate:-1.5deg">Shreyas H Karanth</p>
      <p style="font:400 44px/1.05 var(--font-hand);color:var(--sky-glint);margin-top:22px;rotate:-1deg">product manager, ex-engineer.<br>writes everything down</p></div></div>`
  );
  document.querySelectorAll('.home > *:not(:last-child)').forEach((el) => {
    if (!el.querySelector('.grain-sky__bank')) el.style.visibility = 'hidden';
  });
  document.querySelectorAll('.intro__head,.intro__text,.hero__top,.hero__sections').forEach((el) => (el.style.visibility = 'hidden'));
}, notey);
await page.screenshot({ path: `${root}public/og-image.png` });
await browser.close();
