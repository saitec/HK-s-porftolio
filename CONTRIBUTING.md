# Changing something

**Just a few words?** Open the file on GitHub, press the pencil, change it, and choose "Create a pull request". The checks run by themselves. If they're green, merge it. The site updates a few minutes later.

**Something bigger?** Make a branch, run `pnpm dev`, look at it on a laptop and a phone, then open a pull request.

| You see this | Do this |
|---|---|
| "scrolls sideways at 360px" | Something is too wide on a small phone. Give it `max-width: 100%` |
| "the link is dead" | An address changed. Search the code for the old one |
| A notebook picture is missing | Run `node scripts/render-scrapbook.mjs` and commit what it made |
| Words on top of a sticker | Change `y` for one of them in `src/data/scrapbook.ts` |

One house rule: it's a real person's site. If Shreyas didn't say it, it doesn't go in.
