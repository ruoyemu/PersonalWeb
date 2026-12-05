import { initThemeSwitch } from './core/theme';
import { initHeaderAndScroll } from './features/header';
import { initReveal } from './features/reveal';
import { initTimeline } from './features/timeline';
import { initMusicPlayer } from './features/music';
import { initContact } from './features/contact';
import { initArticleFilters } from './features/articles';
import { initComments } from './features/comments';
import { initAuth } from './features/auth';

function boot(): void {
  initThemeSwitch();
  initHeaderAndScroll();
  initReveal();
  initTimeline();
  initMusicPlayer();
  initContact();
  initArticleFilters();
  initComments();
  initAuth();
}

document.addEventListener('astro:page-load', boot);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
