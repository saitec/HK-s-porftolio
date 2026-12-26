# For agents

A static Astro site with React islands. See `README.md` for where things are.

## Commands

- `pnpm install`, `pnpm dev`, `pnpm check` (types), `pnpm build`
- `node scripts/check-site.mjs` after a build: visits every page and presses everything. Needs Playwright (`NODE_PATH=$(npm root -g)` if it is installed globally)
- After a visible change: `node scripts/render-icons.mjs <address of the preview>` retakes the share picture and the README's stills, and `node scripts/render-tour.mjs <address>` the GIFs and `docs/tour.md`. Look at them before you push

## Rules

- **It speaks as a real person.** Every fact, number and quote has to come from something Shreyas said or published. Sources are on the colophon. Never invent one, and don't state his current employer: it is not confirmed.
- He has said yes to the site as it stands. New words in his voice need his yes too. `DRAFT` in `src/data/site.ts` hides the site from search engines if it is ever needed again.
- The words are short, spoken and a bit dry. No em dashes, no consultant words, no "not X, it's Y".
- Plain root addresses (`/thinking/`, `/fonts/...`) are fine in the code. `scripts/base-paths.mjs` prefixes them after the build. A new page or public folder has to be added to its `ROOTS`.
- No trackers and no cookies.
- Keep the credit to Diogo Palhais and his `LICENSE`.

## The look

- Everything you touch is see-through plastic with something in it, like the cursors at the top. Those set the look: clear or one strong colour, thick rounded rims, screws, springs, coloured shadows.
- Two looks. Light is the paper in the cursors' photo, `#faf9fb`. Dark is solid black. The page itself never gets a gradient. Every colour is a `light-dark()` in `src/styles/global.css`.
- One typeface, thin and lowercase for headings, and hairlines. `--accent` is orange and is for the one thing that matters.
- Things you press move on springs. On the device that's `Drive` in `src/lib/cursors/drive.ts`, the same springs the cursors use.
- `public/toys/` is baked, not drawn by hand: change `scripts/oven/bake.py` and run it. `--draft` takes seconds.

## Tricky parts

- The speaker is 50 by 23, which is 1,150. That is the whole joke, so don't resize the grid.
- A chapter needs an entry in `src/data/chapters.ts` (its key on the device) and its words in `Manual.astro`. There are eight keys.
- `src/lib/cursors/` is somebody else's code (ozzyx.xyz). Keep its motion, timing, sizes and colours as they are. Only `page.ts` and `drive.ts` are ours, and the `uDark` part of `shaders.ts`.
- One machine draws all the cursors. At the top of the page it draws six. Further down it draws the chapter's one and copies it over.
- `src/data/toys.json` places the device's buttons on the page and in the 3D model. Change it and bake the device again, or they won't match.
- A baked picture has 44px of room round it for its shadow (the device has 60, the buttons 34, the fader 20). `.sprite` and `border-image` take that off again.
- Each baked picture has real transparency, worked out from one render on white and one on black. So the same file is right in both looks.
- Buttons and cases stretch with `border-image`. Give them whole-pixel sizes or thin joins show.
- The hour knob changes the look when it crosses six. That is not remembered. The sun at the top is.
- Sound stays off until the visitor switches it on.
- Toys load when they scroll into view (`client:visible`). A visitor can touch an input before that, so read its value on mount.

## Done means

`pnpm check`, `pnpm build` and `check-site.mjs` pass, and you have looked at what you changed on a laptop and a phone size.
