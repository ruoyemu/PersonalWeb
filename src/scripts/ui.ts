import { initThemeSwitch } from './core/theme';
import { initHeaderAndScroll } from './features/header';
import { initReveal } from './features/reveal';
import { initTimeline } from './features/timeline';
import { initMusicPlayer } from './features/music';
import { initContact } from './features/contact';
import { initArticleFilters, initArticleToc } from './features/articles';
import { initCodeBlocks } from './features/codeblock';
import { initComments } from './features/comments';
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
  initCodeBlocks();
  initComments();
  initSakuraCanvas();
}

document.addEventListener('astro:page-load', boot);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
