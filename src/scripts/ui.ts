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

let canvasBooted = false;

function scheduleCanvasInit(): void {
  if (canvasBooted) {
    initSakuraCanvas();
    return;
  }
  canvasBooted = true;
  const start = () => initSakuraCanvas();
  const ric = window.requestIdleCallback as
    | ((cb: () => void, opts?: { timeout: number }) => number)
    | undefined;
  if (typeof ric === 'function') {
    ric(start, { timeout: 220 });
  } else {
    globalThis.setTimeout(start, 120);
  }
}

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
  scheduleCanvasInit();
}

// Astro ClientRouter dispatches astro:page-load on initial load and after every navigation
document.addEventListener('astro:page-load', boot);
