# For agents

A static Astro site with React islands. See `README.md` for where things are.

## Commands

- `pnpm install`, `pnpm dev`, `pnpm check` (types), `pnpm build`
- `node scripts/check-site.mjs` after a build: visits every page and presses everything. Needs Playwright (`NODE_PATH=$(npm root -g)` if it is installed globally)
- After changing a picture in the notebook: `node scripts/render-scrapbook.mjs`

## Rules

- **It speaks as a real person.** Every fact, number and quote has to come from something Shreyas said or published. Sources are on the colophon. Never invent one, and don't state his current employer: it is not confirmed.
- He has said yes to the site as it stands. New words in his voice need his yes too. `DRAFT` in `src/data/site.ts` hides the site from search engines if it is ever needed again.
- The words are short, spoken and a bit dry. No em dashes, no consultant words, no "not X, it's Y".
- Plain root addresses (`/thinking/`, `/images/...`) are fine in the code. `scripts/base-paths.mjs` prefixes them after the build. A new page or public folder has to be added to its `ROOTS`.
- No trackers and no cookies.
- Keep the credit to Diogo Palhais and his `LICENSE`.

## Tricky parts

- A notebook page is 100 units wide and 143 tall, and a line of handwriting is about 7. Text placed by hand doesn't push other things down, so look at the page after every change, at 1440 and 390 wide.
- Toys load when they scroll into view (`client:visible`). A visitor can touch an input before that, so read its value on mount.
- `Notey.astro` is also the source of the Notey sticker, the favicon and the share picture (`scripts/render-icons.mjs`).

## Done means

`pnpm check`, `pnpm build` and `check-site.mjs` pass, and you have looked at what you changed on a laptop and a phone size.
