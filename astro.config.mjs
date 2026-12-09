import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://majoelaina.top',
  output: 'static',
  markdown: {
    shikiConfig: {
      theme: 'dark-plus',
      wrap: false
    }
  },
  devToolbar: {
    enabled: false
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover'
  }
});
