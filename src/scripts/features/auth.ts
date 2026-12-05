import { showToast } from '../core/toast';

export function initAuth(): void {
  const navLabel = document.getElementById('nav-login-label');
  const mobileLabel = document.getElementById('mobile-login-label');
  let user = '';
  try { user = localStorage.getItem('blog-user') || ''; } catch (_) {}
  if (navLabel) navLabel.textContent = user || '登录';
  if (mobileLabel) mobileLabel.textContent = user || '登录';

  const form = document.getElementById('auth-form') as HTMLFormElement | null;
  if (!form || form.dataset.bound === '1') return;
  form.dataset.bound = '1';

  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-auth-tab]'));
  const submitBtn = document.getElementById('auth-submit-btn');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      if (submitBtn) {
        submitBtn.textContent = tab.dataset.authTab === 'register' ? '注册并登录' : '登录';
      }
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const usernameInput = document.getElementById('auth-username') as HTMLInputElement | null;
    const name = usernameInput?.value.trim() || '';
    if (!name) return;
    try { localStorage.setItem('blog-user', name); } catch (_) {}
    showToast(`欢迎回来，${name} ~`);
    window.setTimeout(() => {
      window.location.href = '/';
    }, 550);
  });
}
