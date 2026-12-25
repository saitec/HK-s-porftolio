# Changing something

**Just a few words?** Open the file on GitHub, press the pencil, change it, and choose "Create a pull request". The checks run by themselves. If they're green, merge it. The site updates a few minutes later.

**Something bigger?** Make a branch, run `pnpm dev`, look at it on a laptop and a phone, then open a pull request.

| You see this | Do this |
|---|---|
| "scrolls sideways at 360px" | Something is too wide on a small phone. Give it `max-width: 100%` |
| "the link is dead" | An address changed. Search the code for the old one |
| "The speaker has ... holes" | Put it back to 50 by 23. It has to be 1,150 |
| "The key for ... opens nothing" | Its name in `src/data/chapters.ts` and in `src/components/Manual.astro` must match |

One house rule: it's a real person's site. If Shreyas didn't say it, it doesn't go in.
