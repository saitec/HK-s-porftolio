# Shreyas H Karanth

![The homepage: a notebook with a face, a short intro, and a sky with 1,150 stars over pink clouds](docs/home.png)

A personal site for [Shreyas H Karanth](https://www.linkedin.com/in/shreyas-h-karanth/), a product manager in Bengaluru who used to be the engineer.

He once counted his work notes and got to 1,150. So the sky has 1,150 stars, and each one is a note. Point at one and it tells you which. Click an empty bit and you get a star too.

> **This is a draft.** It talks as Shreyas, using things he has published. He hasn't read it yet. Until he says yes, `DRAFT` in `src/data/site.ts` stays `true` and search engines are told to stay away.

## What's in it

- **The homepage.** Three short paragraphs, the time in Bengaluru, and Notey, who stands in for a photo
- **The notebook.** Seven chapters, turning pages, a lot of stickers
- **[/thinking/](src/pages/thinking.astro).** Four of his ideas as toys you can press, then links to all seven essays
- **[/colophon/](src/content/pages/colophon.mdx).** Who made what, and where every fact is from

![The notebook, open at the chapter about moving from engineering to product](docs/notebook.png)

![Two of the toys: whose problem is it, and which user](docs/thinking.png)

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
| A page in the notebook | `src/data/scrapbook.ts` |
| The list of essays | `src/data/writing.ts` |
| A toy | `src/components/thinking/` |
| A sticker | `scripts/render-stickers.mjs`, then the two commands at the top of it |
| The skies | `src/data/sky-themes.ts` and `scripts/render-sky.mjs` |
| Notey into a photo | `src/pages/index.astro`, look for `<Notey live` |

## Putting it live

In the repository: **Settings, Pages, Source: GitHub Actions**. After that, every push to the main branch is checked and published. It works out its own address, so a project page (`name.github.io/repo/`) and a custom domain both work.

To undo a change, revert the commit and push.

## Whose work is this

The design and most of the code are [Diogo Palhais's](https://github.com/diogopalhais/diogopalhais.github.io). This site is built on his. He shared the code under MIT, and [his licence](LICENSE) is kept as it was. His words and pictures are not here.

New in this one: the words, Notey, the stickers, the star map, the toys and the five Bengaluru skies.

The facts come from [an interview with Nirant Kasliwal](https://nirantk.com/writing/shreyas/) and [Shreyas's essays](https://medium.com/@shreyaskaranth). The essays are his. The fonts have their own licences, next to them in `public/fonts/`.
