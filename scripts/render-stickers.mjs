/**
 * Draws the notebook's stickers: each is an SVG here, given a white die-cut edge and saved as
 * src/assets/scrapbook/stickers/<id>.png. After changing one:
 *
 *   node scripts/render-stickers.mjs && node scripts/render-scrapbook.mjs
 *
 * Draws in Chromium, for the fonts, so it needs Playwright (`npx playwright install chromium`).
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}src/assets/scrapbook/stickers`;
const font = (path) => `data:font/woff2;base64,${readFileSync(`${root}public/fonts/${path}`).toString('base64')}`;

const K = '#2b2320';
const S = `stroke="${K}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
const T = (x, y, size, fill, text, more = '') => `<text x="${x}" y="${y}" font-family="M" font-size="${size}" fill="${fill}" text-anchor="middle" ${more}>${text}</text>`;

const burst = (cx, cy, r1, r2, n) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? r2 : r1;
    const a = (i / (n * 2)) * Math.PI * 2;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

// Notey, as on the homepage (src/components/Notey.astro)
const notey = readFileSync(`${root}src/components/Notey.astro`, 'utf8');
const noteyBody = notey
  .slice(notey.indexOf('<g class="notey__body">'), notey.indexOf('</svg>'))
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\{\[38[\s\S]*?\)\}/, [38, 56, 74, 92, 110].map((y) => `<path d="M36 ${y}c-9-7-19-5-19 1s10 7 17 2" fill="none" stroke="${K}" stroke-width="3.6" stroke-linecap="round"/>`).join(''));

const flower = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
  ${[0, 72, 144, 216, 288].map((a) => `<path d="M0 -8C-46 -40 -44 -98 -14 -104c8 10 18 10 27 1C44 -94 46 -40 0 -8Z" transform="rotate(${a})" fill="#ff86b8" ${S}/>`).join('')}
  ${[0, 72, 144, 216, 288].map((a) => `<path d="M0 -30V-62" transform="rotate(${a})" stroke="#d63f86" stroke-width="7" stroke-linecap="round"/>`).join('')}
  <circle r="22" fill="#ffd23e" ${S}/></g>`;

const stickers = {
  noted: `<polygon points="${burst(300, 300, 262, 214, 16)}" fill="#e8402f" ${S}/>${T(300, 342, 148, '#fff8e6', 'noted.', 'transform="rotate(-9 300 300)"')}`,
  coffee: `<path d="M208 118c-34-34 24-52-6-92M298 112c-34-34 24-58-6-98M388 118c-34-34 24-52-6-92" fill="none" stroke="#b7aea2" stroke-width="15" stroke-linecap="round"/>
    <path d="M58 398c0 120 82 164 242 164s242-44 242-164Z" fill="#c9d0d4" ${S}/><path d="M36 376h528v34H36Z" fill="#e8edef" ${S}/>
    <path d="M176 176h248l-34 262H210Z" fill="#dfe5e8" ${S}/><path d="M160 150h280v38H160Z" fill="#f6f9fa" ${S}/>
    <path d="M178 150c10-34 44-30 60-18 20-26 58-26 74-2 22-20 54-14 58 4 24-12 46-2 52 16Z" fill="#d9a066" ${S}/>
    <path d="M206 214l22 200M250 214l8 200" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M108 452c20 44 66 62 128 68" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>`,
  notey: `<g transform="translate(20 20) scale(3.9)">${noteyBody}</g>`,
  'user-buyer': `<rect x="20" y="130" width="560" height="340" rx="60" fill="#2453d6" ${S}/>${T(300, 250, 112, '#fff', 'USER')}${T(300, 440, 112, '#ffd23e', 'BUYER')}
    <g transform="translate(300 302)"><circle r="54" fill="#fff" ${S}/><path d="M-24 -11H24M-24 13H24M15 -32L-15 34" stroke="#e8402f" stroke-width="11" stroke-linecap="round"/></g>`,
  'eight-years': `<path d="M170 30h110l60 200-90 40Z" fill="#e8402f" ${S}/><path d="M430 30H320l-60 200 90 40Z" fill="#2453d6" ${S}/>
    <polygon points="${burst(300, 390, 188, 168, 24)}" fill="#f5c42c" ${S}/><circle cx="300" cy="390" r="132" fill="#ffe07a" stroke="${K}" stroke-width="6"/>${T(300, 428, 170, K, '8')}${T(300, 480, 50, K, 'years')}`,
  'your-problem': `<g fill="none" stroke="#c92f24"><rect x="24" y="150" width="552" height="300" rx="26" stroke-width="16"/><rect x="50" y="176" width="500" height="248" rx="14" stroke-width="6"/></g>${T(300, 285, 74, '#c92f24', 'STILL YOUR')}${T(300, 390, 90, '#c92f24', 'PROBLEM')}`,
  dna: (() => {
    let a = '', b = '', rungs = '';
    const col = ['#e8402f', '#f5c42c', '#2aa56a', '#2453d6'];
    for (let i = 0; i <= 60; i++) {
      const y = 40 + i * 8.7, w = Math.cos((i / 60) * Math.PI * 3) * 120;
      a += `${i ? 'L' : 'M'}${(300 + w).toFixed(1)} ${y.toFixed(1)}`;
      b += `${i ? 'L' : 'M'}${(300 - w).toFixed(1)} ${y.toFixed(1)}`;
      if (i % 5 === 2 && Math.abs(w) > 30) rungs += `<path d="M${300 - w} ${y}H300" stroke="${col[i % 4]}" stroke-width="19"/><path d="M300 ${y}H${300 + w}" stroke="${col[(i + 2) % 4]}" stroke-width="19"/>`;
    }
    const strand = (d, c) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="42" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="25" stroke-linecap="round"/>`;
    return `<g transform="rotate(18 300 300)">${rungs}${strand(b, '#86d63e')}${strand(a, '#ff86b8')}</g>`;
  })(),
  champagne: `<g transform="rotate(24 300 330)"><path d="M252 196c0 60-52 84-52 156v176c0 26 14 38 40 38h120c26 0 40-12 40-38V352c0-72-52-96-52-156Z" fill="#1f7a4d" ${S}/>
    <path d="M250 120h100v96H250Z" fill="#f5c42c" ${S}/><path d="M203 380h194v110H203Z" fill="#fff3cf" ${S}/>${T(300, 456, 58, K, 'highs')}<path d="M232 340c4-32 22-52 34-72" fill="none" stroke="#7fd0a4" stroke-width="13" stroke-linecap="round"/>
    <path d="M262 96c-50-20-60-66-24-76 10 24 30 10 42-14 16 30 44 26 58 2 26 22 28 62-2 88Z" fill="#fffdf4" ${S}/></g>
    <rect x="470" y="22" width="62" height="70" rx="12" fill="#d9a066" ${S} transform="rotate(40 500 56)"/>`,
  tabebuia: `<path d="M60 560C170 470 220 380 300 300" fill="none" stroke="${K}" stroke-width="26" stroke-linecap="round"/><path d="M60 560C170 470 220 380 300 300" fill="none" stroke="#8a5a36" stroke-width="11" stroke-linecap="round"/><path d="M168 470c-66-8-100-52-98-104 58 0 94 38 98 104Z" fill="#3fae5a" ${S}/>${flower(400, 190, 1.45, 8)}${flower(200, 220, 1.12, -20)}${flower(380, 420, 1.05, 40)}`,
  auto: `<path d="M94 250C104 130 150 96 250 92h170c56 0 76 40 90 158Z" fill="#f5c42c" ${S}/><path d="M78 250h446l22 168c2 20-6 30-26 30H76c-26 0-38-16-34-42Z" fill="#23935a" ${S}/>
    <path d="M132 250c6-70 34-106 92-110v110Z" fill="#cfeefa" ${S}/><path d="M258 140h140c30 0 46 40 54 110v128H258Z" fill="#17301f" ${S}/><path d="M300 330h126v48H300Z" fill="#e8402f" ${S}/><path d="M300 262h126v72H300Z" fill="#f26a1b" ${S}/>
    <circle cx="74" cy="336" r="25" fill="#fff6c9" ${S}/><path d="M44 392h196" stroke="#f5c42c" stroke-width="14"/>
    ${[[134, 460], [446, 460]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="60" fill="${K}"/><circle cx="${x}" cy="${y}" r="27" fill="#c9d0d4"/><circle cx="${x}" cy="${y}" r="8" fill="${K}"/>`).join('')}`,
  notebooks: [['#e8402f', 40, 440], ['#2453d6', -14, 366], ['#f5c42c', 24, 292], ['#2aa56a', -8, 218], ['#ff86b8', 30, 144]]
    .map(([c, x, y]) => `<g transform="translate(${x} 0)"><rect x="90" y="${y + 8}" width="406" height="56" rx="8" fill="#fbf3df" ${S}/><path d="M110 ${y + 27}h380M110 ${y + 45}h380" stroke="#cdbf9e" stroke-width="5"/><path d="M512 ${y}H96c-30 0-30 72 0 72h416v-16H112c-10 0-10-40 0-40h400Z" fill="${c}" ${S}/></g>`).join('')
    + `<g transform="rotate(-6 300 90)"><rect x="150" y="34" width="300" height="100" rx="14" fill="#fff" ${S}/>${T(300, 112, 84, K, '1,150')}</g>`,
  saucer: `<path d="M190 330L90 570h420L410 330Z" fill="#fff0a0" opacity=".85"/><path d="M180 260c0-90 54-150 120-150s120 60 120 150Z" fill="#a9e3f7" ${S}/><path d="M226 232c4-40 22-66 46-78" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>
    <ellipse cx="300" cy="290" rx="256" ry="74" fill="#c9d0d4" ${S}/><ellipse cx="300" cy="268" rx="180" ry="36" fill="#eef2f3" ${S}/>${[110, 205, 300, 395, 490].map((x, i) => `<circle cx="${x}" cy="${i % 4 ? 330 : 308}" r="13" fill="${i % 2 ? '#e8402f' : '#f5c42c'}" stroke="${K}" stroke-width="6"/>`).join('')}
    <g transform="translate(300 480) rotate(8)"><rect x="-54" y="-40" width="108" height="78" rx="12" fill="#8a5a36" ${S}/><path d="M-22 -42v-20h44v20" fill="none" ${S}/><path d="M-54 -4H54" stroke="${K}" stroke-width="7"/></g>`,
  quiet: `<path d="M110 70h380c50 0 80 30 80 80v150c0 50-30 80-80 80H290L160 530l22-150h-72c-50 0-80-30-80-80V150c0-50 30-80 80-80Z" fill="#fffdf4" ${S}/>${[180, 300, 420].map((x) => `<circle cx="${x}" cy="226" r="34" fill="${K}"/>`).join('')}`,
  'ex-engineer': `<path d="M300 24l226 84v190c0 140-96 224-226 278C170 522 74 438 74 298V108Z" fill="#14443c" ${S}/><path d="M300 60l192 72v166c0 118-80 190-192 238-112-48-192-120-192-238V132Z" fill="none" stroke="#f5c42c" stroke-width="7" stroke-dasharray="20 13"/>
    ${T(300, 190, 74, '#ffd23e', 'EX')}${T(300, 280, 66, '#fff8e6', 'ENGINEER')}<path d="M238 344l-52 46 52 46M362 344l52 46-52 46M322 330l-44 122" fill="none" stroke="#86d63e" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>`,
  intern: `<path d="M196 20l78 130M404 20l-78 130" stroke="${K}" stroke-width="42"/><path d="M196 20l78 130M404 20l-78 130" stroke="#e8402f" stroke-width="25"/><rect x="250" y="128" width="100" height="50" rx="12" fill="#c9d0d4" ${S}/>
    <rect x="110" y="168" width="380" height="400" rx="30" fill="#fffdf4" ${S}/><path d="M110 270v-72c0-20 10-30 30-30h320c20 0 30 10 30 30v72Z" fill="#2453d6" ${S}/>${T(300, 246, 66, '#fff', 'INTERN')}
    <circle cx="300" cy="352" r="42" fill="#c98d62" ${S}/><path d="M210 478c6-56 44-76 90-76s84 20 90 76Z" fill="#f5c42c" ${S}/><path d="M258 344c2-46 80-50 84 0-24-16-56-18-84 0Z" fill="${K}"/>${T(300, 545, 62, K, '2016')}`,
  pencil: `<g transform="rotate(38 300 300)"><path d="M250 90h100v360l-50 104-50-104Z" fill="#f5c42c" ${S}/><path d="M250 450h100l-50 104Z" fill="#f7dfb8" ${S}/><path d="M282 516h36l-18 38Z" fill="${K}"/><path d="M284 150v296M318 150v296" stroke="#d99a12" stroke-width="10"/><path d="M250 90h100v50H250Z" fill="#c9d0d4" ${S}/><path d="M250 90c0-70 100-70 100 0Z" fill="#ff86b8" ${S}/></g>`,
  'watch-this-space': `<path d="M40 190L300 90l260 100v220L300 510 40 410Z" fill="#ffd23e" ${S}/><path d="M76 212L300 126l224 86v176l-224 86-224-86Z" fill="none" stroke="${K}" stroke-width="7"/>${T(300, 262, 70, K, 'WATCH')}${T(300, 336, 70, K, 'THIS')}${T(300, 412, 70, K, 'SPACE')}`,
};

const PLAIN = new Set(['your-problem']); // a rubber stamp's print: no white edge
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 700, height: 700 } });
await page.setContent(`<style>@font-face{font-family:M;src:url(${font('permanent-marker/permanent-marker-latin-400-normal.woff2')})}body{margin:0;background:none}svg{display:block}</style><div id="at"></div><p style="font-family:M">.</p>`);
await page.evaluate(() => document.fonts.load('40px M'));
for (const [id, svg] of Object.entries(stickers)) {
  await page.evaluate(
    ([inner, plain]) => {
      document.getElementById('at').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="700" viewBox="-50 -50 700 700">
        <defs><filter id="cut" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="17" result="fat"/><feGaussianBlur in="fat" stdDeviation="5" result="soft"/>
        <feComponentTransfer in="soft" result="edge"><feFuncA type="linear" slope="14" intercept="-6"/></feComponentTransfer><feFlood flood-color="#fffdf8"/><feComposite in2="edge" operator="in" result="paper"/><feMerge><feMergeNode in="paper"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <g ${plain ? '' : 'filter="url(#cut)"'}>${inner}</g></svg>`;
    },
    [svg, PLAIN.has(id)]
  );
  await page.locator('#at svg').screenshot({ path: `${out}/${id}.png`, omitBackground: true });
}
await browser.close();
console.log(`${Object.keys(stickers).length} stickers`);
