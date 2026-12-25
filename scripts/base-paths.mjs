/**
 * GitHub Pages puts a project at github.io/<repo>/, not at the root. Astro prefixes its own files
 * with the base path, but a plain address in the code (`/images/...`, `/thinking/`) stays as
 * written. After a build, this prefixes those too, in the HTML, CSS and JS. With no base path it
 * does nothing.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// What sits at the root of the built site. A new page or public folder goes here
const ROOTS = ['images', 'fonts', 'textures', 'thinking', 'colophon', 'favicon', 'apple-touch-icon', 'og-image', 'llms\\.txt', 'sitemap-index', '#notebook'];

async function files(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await files(path)));
    else if (/\.(html|css|js)$/.test(entry.name)) found.push(path);
  }
  return found;
}

export function basePaths() {
  let base = '';
  return {
    name: 'base-paths',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.replace(/\/$/, '');
      },
      'astro:build:done': async ({ dir, logger }) => {
        if (!base) return;
        // After a quote, a bracket, a comma or a space: the start of an address, never its middle
        const address = new RegExp(`(["'\`(\\s,;])/(?=(?:${ROOTS.join('|')}))`, 'g');
        for (const file of await files(fileURLToPath(dir))) {
          const text = await readFile(file, 'utf8');
          const done = text.replace(address, `$1${base}/`).replace(/href="\/"/g, `href="${base}/"`);
          if (done !== text) await writeFile(file, done);
        }
        logger.info(`addresses moved under ${base}/`);
      },
    },
  };
}
