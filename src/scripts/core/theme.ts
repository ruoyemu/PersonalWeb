export function initThemeSwitch(): void {
  const btn = document.getElementById('theme-switch');
  if (!btn || btn.dataset.bound === '1') return;
  btn.dataset.bound = '1';

  const metaTheme = document.getElementById('meta-theme-color');

  function applyTheme(theme: 'gemini' | 'liuli') {
    document.documentElement.setAttribute('data-theme', theme);
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'liuli' ? '#dfeefb' : '#f0f4f9');
    }
    try {
      localStorage.setItem('blog-theme', theme);
    } catch (_) {}
  }

  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'liuli' ? 'liuli' : 'gemini';
    const next: 'gemini' | 'liuli' = current === 'gemini' ? 'liuli' : 'gemini';

    const docAny = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (typeof docAny.startViewTransition === 'function') {
      docAny.startViewTransition(() => applyTheme(next));
    } else {
      applyTheme(next);
    }
  });
}
