import { THEME_COLORS, THEME_STORAGE_KEY, type ThemeId } from '../../lib/themes';

export function getCurrentTheme(): ThemeId {
  return document.documentElement.getAttribute('data-theme') === 'anime' ? 'anime' : 'gemini';
}

export function initThemeSwitch(): void {
  const btn = document.getElementById('theme-switch');
  if (!btn || btn.dataset.bound === '1') return;
  btn.dataset.bound = '1';

  const metaTheme = document.getElementById('meta-theme-color');

  // Pre-decode all WebP theme images during idle time so switching is instantaneous
  function decodeDomImage(img: HTMLImageElement): void {
    if (img.loading === 'lazy') img.loading = 'eager';
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  }

  function warmAllThemeAssets() {
    document.querySelectorAll<HTMLImageElement>('img[data-theme-only]').forEach(decodeDomImage);
  }

  const winAny = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof winAny.requestIdleCallback === 'function') {
    winAny.requestIdleCallback(warmAllThemeAssets, { timeout: 800 });
  } else {
    window.setTimeout(warmAllThemeAssets, 200);
  }

  function applyTheme(theme: ThemeId) {
    document.documentElement.setAttribute('data-theme', theme);
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_COLORS[theme]);
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {}
  }

  function spawnThemeWaves(x: number, y: number, theme: ThemeId) {
    const color = theme === 'anime' ? '#ec5b93' : '#635bff';
    const vw = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const endRadius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.12);
    const waveSize = 240;
    const targetScale = (endRadius * 2) / waveSize;

    // 1. Crisp button pulse ring right at the rocker thumb
    const ring = document.createElement('span');
    ring.className = 'theme-transition-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.setProperty('--ring-color', color);
    document.body.appendChild(ring);

    const ringAnim = ring.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.9 },
        { transform: 'translate(-50%, -50%) scale(4.8)', opacity: 0 }
      ],
      {
        duration: 850,
        easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
        fill: 'forwards'
      }
    );
    ringAnim.finished.finally(() => ring.remove());

    // 2. Full-screen GPU-composited luminous wash wave (supports rapid overlapping clicks!)
    const wave = document.createElement('span');
    wave.className = 'theme-wave-wash';
    wave.setAttribute('aria-hidden', 'true');
    wave.style.left = `${x}px`;
    wave.style.top = `${y}px`;
    wave.style.setProperty('--wave-color', color);
    document.body.appendChild(wave);

    const waveAnim = wave.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.08)', opacity: 0.42 },
        { transform: `translate(-50%, -50%) scale(${targetScale * 0.65})`, opacity: 0.2, offset: 0.6 },
        { transform: `translate(-50%, -50%) scale(${targetScale})`, opacity: 0 }
      ],
      {
        duration: 850,
        easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
        fill: 'forwards'
      }
    );
    waveAnim.finished.finally(() => wave.remove());
  }

  const thumb = btn.querySelector<HTMLElement>('.theme-switch-thumb');

  btn.addEventListener('click', () => {
    const current = getCurrentTheme();
    const next: ThemeId = current === 'gemini' ? 'anime' : 'gemini';

    // Anchor the wave to the exact current center of the slider thumb (even mid-slide)
    const originRect = (thumb || btn).getBoundingClientRect();
    const x = Math.round(originRect.left + originRect.width / 2);
    const y = Math.round(originRect.top + originRect.height / 2);

    applyTheme(next);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      spawnThemeWaves(x, y, next);
    }
  });
}
