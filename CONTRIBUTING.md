# Changing something

One house rule: it's a real person's site. If Shreyas didn't say it, it doesn't go in.

## Just a few words

You don't need to install anything.

1. Find the file in the table in the [README](README.md#i-want-to-change)
2. Open it on GitHub and press the pencil
3. Change the words, then choose **Create a new branch and start a pull request**
4. Wait for the check to go green, then merge

The site updates a few minutes later.

## Something bigger

1. Make a branch
2. `pnpm install`, then `pnpm dev`
3. Look at it on a laptop size and a phone size, in light and in dark
4. `pnpm check` and `pnpm build`, then the checks from the README
5. Open a pull request with a picture of before and after

## Common jobs

**Add an essay.** Add it to `src/data/writing.ts`, with its real link and date.

**Change a chapter.** The words are in `src/components/Manual.astro`. Its name and its key are in `src/data/chapters.ts`.

**Change a link or his role.** `src/data/site.ts`.

**Change the plastic.** `scripts/oven/bake.py`. The top of the file says how to run it. Try it with `--draft` first.

## Looking at somebody's change

- Is every fact something Shreyas has said? Where?
- Does it still look right in light and in dark, and on a phone?
- Is it as short as it could be?

## When something goes wrong

| You see this | Do this |
|---|---|
| "scrolls sideways at 360px" | Something is too wide on a small phone. Give it `max-width: 100%` |
| "the link is dead" | An address changed. Search the code for the old one |
| "The speaker has ... holes" | Put it back to 50 by 23. It has to be 1,150 |
| "The key for ... opens nothing" | Its name in `src/data/chapters.ts` and in `src/components/Manual.astro` must match |
| "Pressing a cursor does nothing" | Something in `src/lib/cursors/` changed. Put it back the way it was |
| "The page does not start light" | Something reads the computer's own setting. Only `src/lib/theme.ts` decides |
| Pictures missing on the live site only | A new folder in `public/` has to be added to `ROOTS` in `scripts/base-paths.mjs` |
| The run is red but your change is tiny | Open it in **Actions** and read the last line. Run it again once if it says it timed out |
