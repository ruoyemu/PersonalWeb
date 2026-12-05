export function initThemeSwitch(): void {
  const btn = document.getElementById('theme-switch');
  if (!btn || btn.dataset.bound === '1') return;
  btn.dataset.bound = '1';

  const metaTheme = document.getElementById('meta-theme-color');

  function applyTheme(theme: 'gemini' | 'iroha') {
    document.documentElement.setAttribute('data-theme', theme);
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'iroha' ? '#edf5f4' : '#f0f4f9');
    }
    try {
      localStorage.setItem('blog-theme', theme);
    } catch (_) {}
  }

  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'iroha' ? 'iroha' : 'gemini';
    const next: 'gemini' | 'iroha' = current === 'gemini' ? 'iroha' : 'gemini';

    const docAny = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (typeof docAny.startViewTransition === 'function') {
      docAny.startViewTransition(() => applyTheme(next));
    } else {
      applyTheme(next);
    }
  });
}
