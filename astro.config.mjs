import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import rehypeBrands from './src/lib/rehype-brands.ts';
// The scrapbook editor's save, in dev only (scripts/scrapbook-editor/save.mjs)
import { scrapbookEditor } from './scripts/scrapbook-editor/save.mjs';
// A Markdown copy of each page, for AI agents (served by serverless/markdown)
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
  vite: {
    plugins: [scrapbookEditor, tailwindcss()],
    // Only the dev server uses its cache (node_modules/.vite): any other command (build,
    // check, preview) sharing it empties it under a running dev server, whose pages then fail
    // to load packages ("504 Outdated Optimize Dep"), such as the scrapbook editor's react-dom
    ...(!process.argv.includes('dev') && { cacheDir: 'node_modules/.vite-build' }),
    // Bundle the islands' packages when the dev server starts, rather than on first use:
    // finding one mid-session makes Vite re-bundle and break the islands already loaded
    optimizeDeps: {
      include: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client', 'simple-icons'],
    },
    // One React for every island and package: two copies break hooks ("reading 'useRef'")
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  },
  markdown: {
    // Logos in front of brand and tool names in the content (see src/data/brands.ts)
    rehypePlugins: [rehypeBrands],
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
});
