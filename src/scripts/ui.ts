import { initThemeSwitch } from './core/theme';
import { initHeaderAndScroll } from './features/header';
import { initReveal } from './features/reveal';
import { initTimeline } from './features/timeline';
import { initMusicPlayer } from './features/music';
import { initContact } from './features/contact';
import { initArticleFilters, initArticleManagement, initArticleToc, initArticleViews } from './features/articles';
import { initCodeBlocks } from './features/codeblock';
import { initComments } from './features/comments';
import { initAuth } from './features/auth';
import { initSakuraCanvas } from './features/sakura';

function boot(): void {
  initThemeSwitch();
  initHeaderAndScroll();
  initReveal();
  initTimeline();
  initMusicPlayer();
  initContact();
  initArticleFilters();
  initArticleToc();
  initArticleViews();
  initArticleManagement();
  initCodeBlocks();
  initAuth();
  initComments();
  initSakuraCanvas();
}

// Astro ClientRouter dispatches astro:page-load on initial load and after every navigation
document.addEventListener('astro:page-load', boot);
