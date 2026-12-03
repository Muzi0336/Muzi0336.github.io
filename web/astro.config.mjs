import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';

export default defineConfig({
  output: 'static',
  build: { format: 'file' },
  outDir: '../.cache/web-site',
  cacheDir: '../.cache/web-astro',
  integrations: [vue()],
  vite: { cacheDir: '../.cache/web-vite' },
  devToolbar: { enabled: false },
});
