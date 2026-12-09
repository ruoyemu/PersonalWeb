import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://elaina.blog',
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
    defaultStrategy: 'viewport'
  }
});
