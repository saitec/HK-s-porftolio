# Shreyas H Karanth

![The six see-through cursors, pressed one by one: springs squash, a hand presses its red button, an hourglass flips](docs/gifs/cursors.gif)

**See it live: [saitec.github.io/HK-s-porftolio](https://saitec.github.io/HK-s-porftolio/)**

A personal site for [Shreyas H Karanth](https://www.linkedin.com/in/shreyas-h-karanth/), a product manager in Bengaluru who used to be the engineer.

He once counted his work notes and got to 1,150. So the device on the homepage has a speaker with 1,150 holes. Point at one and the screen tells you which note it is.

It talks as Shreyas, using things he has published. New words in his voice need his yes.

## A look round

![The device: the orange knob turns the wind up, the grey one turns the day into night, and the whole page goes dark with it](docs/gifs/device.gif)

- **The cursors.** Six see-through ones with little machines in them. Press one and it goes. The name under it takes you to its chapter
- **The device.** You can see into this one too. The orange knob is the wind. The grey one is the hour, and moves the sun. Turn it past six and the page goes dark. Double-click it to come back to now. Keys 1 to 8 work from your keyboard, and a small copy of them stays at the bottom while you read. Sound is off until you switch it on
- **Light and dark.** It follows your computer until you press the sun at the top
- **The manual.** Seven chapters under the device, a key for each
- **[/thinking/](src/pages/thinking.astro).** Four of his ideas as toys you can press, then links to all seven essays
- **[/colophon/](src/content/pages/colophon.mdx).** Who made what, and where every fact is from

| Light | Dark |
|---|---|
| ![The homepage on white paper: his name in thin letters next to the six cursors](docs/home.jpg) | ![The homepage on black: the plastic glows](docs/dark.jpg) |
| ![The device: a clear plastic box with coloured keys on springs, and a green screen](docs/device.jpg) | ![The manual, at the chapter about moving from engineering to product](docs/manual.jpg) |

| A toy you can argue with | On a phone |
|---|---|
| <img src="docs/gifs/two-users.gif" width="520" alt="A fader between two faces made of dots. Slide it and one smiles while the other frowns"> | <img src="docs/gifs/phone.gif" width="260" alt="Scrolling the site on a phone, in the dark look"> |

There are many more in [the tour](docs/tour.md): every page, laptop and phone, light and dark.

## Run it

You need Node 22.18 or later, and pnpm.

```bash
pnpm install
```

```bash
pnpm dev
```

It opens at http://localhost:4321.

## Where things are

```
src/pages/         the pages
src/components/    the pieces: the device, the cursors, the manual, the toys
src/data/          facts, links, chapter names, where things sit
src/lib/           how things move, sound, light and dark
src/styles/        colours and type
public/            pictures and fonts, ready to use
scripts/           the checks, the picture takers and the 3D oven
docs/              the pictures in this file, and the tour
.github/workflows/ check, then publish
```

## I want to change...

| This | Go here |
|---|---|
| His name, role, city or links | `src/data/site.ts` |
| The words on the homepage | `src/pages/index.astro`, near the top |
| A chapter of the manual | `src/components/Manual.astro`, and its name in `src/data/chapters.ts` |
| The list of essays | `src/data/writing.ts` |
| A toy | `src/components/thinking/` |
| The colours of the page | the top of `src/styles/global.css` |
| Where the clouds float | `src/pages/index.astro` |
| How the clouds, the device, the buttons or the sun look | `scripts/oven/bake.py`, then run it (it says how at the top) |
| Where things sit on the device | `src/data/toys.json`, then bake the device again |
| What the device does | `src/lib/device.ts` |
| Which cursor opens which chapter | `src/data/cursors.ts` |

## Putting it live

In the repository: **Settings, Pages, Source: GitHub Actions**. After that, every push to the main branch is checked and published. It works out its own address, so a project page (`name.github.io/repo/`) and a custom domain both work.

The order is: check the types, build, open every page in a real browser and press everything, then publish. If anything fails, nothing is published and the old site stays up. At the end it opens the live address and makes sure it answers. It takes a few minutes, and you can watch it in the **Actions** tab.

**To undo a change,** open the commit on GitHub, press **Revert**, and merge it. Or from your computer:

```bash
git revert HEAD
```

```bash
git push
```

## What the checks look for

Run them yourself after a build. They need [Playwright](https://playwright.dev).

```bash
pnpm build
```

```bash
NODE_PATH=$(npm root -g) node scripts/check-site.mjs
```

They act like a visitor. They fail, in one plain sentence, if:

- a page has an error, a missing file or a dead link
- anything scrolls sideways, on a small phone, a tablet or a laptop
- a cursor doesn't draw, or doesn't move when you press it
- a key on the device opens nothing, a knob doesn't turn, or light and dark don't switch
- the speaker has any number of holes except 1,150
- things move by themselves for people who asked for less motion

## New pictures

After a change people can see, take the pictures again. Build, then leave this running:

```bash
pnpm preview --port 4400
```

In another terminal, the icons, the share picture and the stills:

```bash
NODE_PATH=$(npm root -g) node scripts/render-icons.mjs http://localhost:4400/
```

Then the GIFs and the tour, which also need ffmpeg:

```bash
NODE_PATH=$(npm root -g) node scripts/render-tour.mjs http://localhost:4400/
```

Look at every one before you push it.

## For people, and for agents

**People** start with [CONTRIBUTING.md](CONTRIBUTING.md). You can fix a word in the browser without installing anything.

**Agents** start with [AGENTS.md](AGENTS.md). It's under a page and has the commands, the rules, and the parts that bite. `CLAUDE.md` points at the same file, so there's one set of rules.

The rule both share: this is a real person's site. If Shreyas didn't say it, it doesn't go in.

## Keep in mind

- **The site is public, and so is this repository.** Don't put anything private in it, not even in a draft
- **The cursors belong to somebody else.** See below before you reuse them
- **The plastic is baked.** The device, clouds, keys and cases are pictures from a 3D model. Changing their shape means running the oven, which takes about an hour on a small computer. Changing words, links or colours of the page doesn't
- **The temperature is real.** The device asks [Open-Meteo](https://open-meteo.com) for the weather in Bengaluru. If it doesn't answer, the site is fine without it
- **No trackers and no cookies.** The only thing it remembers is light or dark, in the visitor's own browser

## Once a month

1. Open the site on your phone and press things
2. Look at the **Actions** tab. The last run should be green
3. Has Shreyas written something new, or changed jobs? Ask him, then change `src/data/`

## Not perfect yet

- It has been looked at in a phone-sized browser. A real iPhone and a real Android are still to do
- On a computer with no graphics card, the cursors get a little softer so they can keep up
- The six cursors have no stated licence. Somebody should ask


## Whose work is this

This started from [Diogo Palhais's site](https://github.com/diogopalhais/diogopalhais.github.io). He shared the code under MIT, and [his licence](LICENSE) is kept as it was. His words and pictures are not here.

The look is built round [transparent cursors](https://www.ozzyx.xyz/craft/try/cursors) from ozzyx.xyz. The code in `src/lib/cursors/` (except `page.ts` and `drive.ts`) and the pictures in `public/craft/cursors/` are theirs, and came without a licence. Diogo's MIT licence does not cover them, so ask ozzyx before you reuse them somewhere else. Everything in `public/toys/` was made for this site. The full list is in [THIRD-PARTY.md](THIRD-PARTY.md).

The facts come from [an interview with Nirant Kasliwal](https://nirantk.com/writing/shreyas/) and [Shreyas's essays](https://medium.com/@shreyaskaranth). The essays are his. The fonts have their own licences, next to them in `public/fonts/`.
