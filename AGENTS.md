# For agents

A static Astro site with React islands. See `README.md` for where things are.

## Commands

- `pnpm install`, `pnpm dev`, `pnpm check` (types), `pnpm build`
- `node scripts/check-site.mjs` after a build: visits every page and presses everything. Needs Playwright (`NODE_PATH=$(npm root -g)` if it is installed globally)
- After a visible change: `node scripts/render-icons.mjs <address of the preview>` retakes the share picture and the README's screenshots

## Rules

- **It speaks as a real person.** Every fact, number and quote has to come from something Shreyas said or published. Sources are on the colophon. Never invent one, and don't state his current employer: it is not confirmed.
- He has said yes to the site as it stands. New words in his voice need his yes too. `DRAFT` in `src/data/site.ts` hides the site from search engines if it is ever needed again.
- The words are short, spoken and a bit dry. No em dashes, no consultant words, no "not X, it's Y".
- Plain root addresses (`/thinking/`, `/fonts/...`) are fine in the code. `scripts/base-paths.mjs` prefixes them after the build. A new page or public folder has to be added to its `ROOTS`.
- No trackers and no cookies.
- Keep the credit to Diogo Palhais and his `LICENSE`.

## The look

- Solid black pages, white hairlines, one typeface (thin and lowercase for headings). The page itself never gets a gradient.
- The hardware looks real: grainy metal, plastic keys, light from above. `--metal`, `--key-top` and `--key-edge` in `src/styles/global.css` do it for small things, `src/lib/solid.ts` for the device.
- Only lights glow: the sun, the moon, the green screens, the little lamps. Keep the glow small. `--accent` is orange and is for the one thing that matters.
- Things you press go down when pressed (`.key`).
- No photos. The device and drawings are code. The clouds and moon are too: `scripts/render-clouds.mjs` makes `public/sky/`, each picture holding light from the left, above and the right, and `src/lib/sky.ts` mixes them for the hour.

## Tricky parts

- The speaker is 50 by 23, which is 1,150. That is the whole joke, so don't resize the grid.
- A chapter needs an entry in `src/data/chapters.ts` (its key on the device) and its words in `Manual.astro`. There are eight keys.
- The device is drawn twice. The real buttons are in `Device.astro` and work alone. `src/lib/solid.ts` measures them, draws a solid one underneath, and they turn see-through. Move a button and the solid one follows.
- It rests: nothing is drawn when nothing moves. `check-site.mjs` fails if it never stops.
- `three` is pinned. `src/lib/studio.ts` changes its shaders by matching their text, so a new version means looking hard at the device again.
- Changed a cloud's shape? Run `scripts/render-clouds.mjs` again.
- Without a graphics card, or here, you get the flat one. `scripts/graphics.mjs` shows how the scripts force the solid one.
- Sound stays off until the visitor switches it on.
- Toys load when they scroll into view (`client:visible`). A visitor can touch an input before that, so read its value on mount.

## Done means

`pnpm check`, `pnpm build` and `check-site.mjs` pass, and you have looked at what you changed on a laptop and a phone size.
