# Shreyas H Karanth

![The homepage: his name in thin letters next to six see-through mouse cursors with springs, sand and screws inside them](docs/home.png)

![The same page in the dark look: the plastic glows](docs/dark.png)

A personal site for [Shreyas H Karanth](https://www.linkedin.com/in/shreyas-h-karanth/), a product manager in Bengaluru who used to be the engineer.

He once counted his work notes and got to 1,150. So the device on the homepage has a speaker with 1,150 holes. Point at one and the screen tells you which note it is.

It talks as Shreyas, using things he has published. New words in his voice need his yes.

## What's in it

- **The cursors.** Six see-through ones with little machines in them. Press one and it goes. The name under it takes you to its chapter
- **The device.** You can see into this one too. The orange knob is the wind. The grey one is the hour, and moves the sun. Turn it past six and the page goes dark. Double-click it to come back to now. Keys 1 to 8 work from your keyboard, and a small copy of them stays at the bottom while you read. Sound is off until you switch it on
- **Light and dark.** It follows your computer until you press the sun at the top
- **The manual.** Seven chapters under the device, a key for each
- **[/thinking/](src/pages/thinking.astro).** Four of his ideas as toys you can press, then links to all seven essays
- **[/colophon/](src/content/pages/colophon.mdx).** Who made what, and where every fact is from

![The device: a clear plastic box with coloured keys on springs, knobs that turn little wheels, and a green screen](docs/device.png)

![The manual, at the chapter about moving from engineering to product](docs/manual.png)

![One of the toys: two faces made of dots, and a fader between them](docs/toys.png)

<img src="docs/phone.png" width="300" alt="The device on a phone, stacked upright">

## Run it

You need Node 22.18 or later, and pnpm.

```bash
pnpm install
```

```bash
pnpm dev
```

It opens at http://localhost:4321.

## I want to change...

| This | Go here |
|---|---|
| His name, role, city or links | `src/data/site.ts` |
| The words on the homepage | `src/pages/index.astro`, near the top |
| A chapter of the manual | `src/components/Manual.astro`, and its name in `src/data/chapters.ts` |
| The list of essays | `src/data/writing.ts` |
| A toy | `src/components/thinking/` |
| The colours | the top of `src/styles/global.css` |
| Where the clouds float | `src/pages/index.astro` |
| How the clouds, the device, the buttons or the sun look | `scripts/oven/bake.py`, then run it (it says how at the top) |
| Where things sit on the device | `src/data/toys.json`, then bake the device again |
| What the device does | `src/lib/device.ts` |
| Which cursor opens which chapter | `src/data/cursors.ts` |

## Putting it live

In the repository: **Settings, Pages, Source: GitHub Actions**. After that, every push to the main branch is checked and published. It works out its own address, so a project page (`name.github.io/repo/`) and a custom domain both work.

To undo a change, revert the commit and push.

## Whose work is this

This started from [Diogo Palhais's site](https://github.com/diogopalhais/diogopalhais.github.io). He shared the code under MIT, and [his licence](LICENSE) is kept as it was. His words and pictures are not here.

The look is built round [transparent cursors](https://www.ozzyx.xyz/craft/try/cursors) from ozzyx.xyz. The code in `src/lib/cursors/` (except `page.ts` and `drive.ts`) and the pictures in `public/craft/cursors/` are theirs, and came without a licence. Diogo's MIT licence does not cover them, so ask ozzyx before you reuse them somewhere else. Everything in `public/toys/` was made for this site.

The facts come from [an interview with Nirant Kasliwal](https://nirantk.com/writing/shreyas/) and [Shreyas's essays](https://medium.com/@shreyaskaranth). The essays are his. The fonts have their own licences, next to them in `public/fonts/`.
