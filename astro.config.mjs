// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { siteUrl } from './src/config/site.ts';

const rawBase = (process.env.PUBLIC_BASE_PATH || '/').trim();
const basePath = rawBase === '/' ? '/' : '/' + rawBase.replace(/^\/+|\/+$/g, '');
const astroSite = basePath !== '/' ? new URL(siteUrl).origin : siteUrl;

// https://astro.build/config
export default defineConfig({
  site: astroSite,
  base: basePath,
  output: 'static',
  trailingSlash: 'always',
  devToolbar: {
    enabled: false,
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404/') && !page.endsWith('/404.html'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: true,
    },
  },
});
