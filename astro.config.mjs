import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// `site` se usa para las URLs canónicas y el sitemap.
// Defínelo con SITE_URL al desplegar (ver README) para apuntar a tu GitHub Pages.
const site = process.env.SITE_URL ?? 'https://TU-USUARIO.github.io/bestiario-monster-hunter';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      assetsInlineLimit: 2048,
    },
  },
  devToolbar: {
    enabled: false,
  },
});
