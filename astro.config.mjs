import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://iroha.blog',
  output: 'static',
  devToolbar: {
    enabled: false
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport'
  }
});
