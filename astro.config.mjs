import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
// A Markdown copy of each page, for AI agents
import { markdownCopies } from './scripts/markdown-copies.mjs';
// Root-relative addresses made to work under a sub-path, such as github.io/<repo>/
import { basePaths } from './scripts/base-paths.mjs';

/**
 * Where the site lives. The deploy workflow fills these in from GitHub Pages' own settings, so a
 * renamed repository or a custom domain needs no change here.
 */
const site = process.env.SITE_URL || 'http://localhost:4321';
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/|\/$/g, '')}`;

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [mdx(), sitemap(), react(), basePaths(), markdownCopies()],
});
