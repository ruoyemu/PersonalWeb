import {
  changePassword,
  getAuthUser,
  loginAccount,
  logoutAccount,
  onAuthChange,
  refreshAuthUser,
  registerAccount,
  type AuthUser
} from '../core/auth-store';
import { showToast } from '../core/toast';

function syncHeaderAuthUI(user: AuthUser | null): void {
  const navBtn = document.getElementById('nav-login-btn');
  const navLabel = document.getElementById('nav-login-label');
  const mobileLabel = document.getElementById('mobile-login-label');

  if (navBtn) navBtn.classList.toggle('is-logged-in', Boolean(user));
  if (navLabel) {
    navLabel.textContent = user
      ? user.role === 'admin'
        ? `站长 · ${user.nickname}`
        : user.nickname
      : '登录';
  }
  if (mobileLabel) {
    mobileLabel.textContent = user
      ? user.role === 'admin'
        ? `站长：${user.nickname}`
        : `账号：${user.nickname}`
      : '登录 / 注册';
  }
}

function getSafeRedirect(): string {
  const raw = new URLSearchParams(window.location.search).get('redirect') || '/';
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

let unsubAuthHeader: (() => void) | null = null;

export function initAuth(): void {
  if (unsubAuthHeader) {
    unsubAuthHeader();
    unsubAuthHeader = null;
  }

  unsubAuthHeader = onAuthChange((user) => {
    syncHeaderAuthUI(user);
    syncAuthPageUI(user);
  });

  syncHeaderAuthUI(getAuthUser());
  syncAuthPageUI(getAuthUser());
  void refreshAuthUser();

  const authCard = document.getElementById('auth-card');
  if (!authCard || authCard.dataset.bound === '1') return;
  authCard.dataset.bound = '1';

  const tabs = Array.from(authCard.querySelectorAll<HTMLButtonElement>('[data-auth-tab]'));
  const loginForm = document.getElementById('login-form') as HTMLFormElement | null;
  const registerForm = document.getElementById('register-form') as HTMLFormElement | null;
  const loginErrorEl = document.getElementById('login-error');
  const regErrorEl = document.getElementById('reg-error');
  const logoutBtn = document.getElementById('auth-logout-btn');

  function setLoginError(msg: string): void {
    if (!loginErrorEl) return;
    loginErrorEl.textContent = msg;
    loginErrorEl.hidden = !msg;
  }

  function setRegError(msg: string): void {
    if (!regErrorEl) return;
    regErrorEl.textContent = msg;
    regErrorEl.hidden = !msg;
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.authTab;
      tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      if (loginForm) loginForm.hidden = mode !== 'login';
      if (registerForm) registerForm.hidden = mode !== 'register';
      setLoginError('');
      setRegError('');
    });
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setLoginError('');
    const usernameEl = document.getElementById('login-username') as HTMLInputElement | null;
    const passwordEl = document.getElementById('login-password') as HTMLInputElement | null;
    const submitBtn = loginForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const res = await loginAccount(usernameEl?.value || '', passwordEl?.value || '');
    if (submitBtn) submitBtn.disabled = false;

    if (!res.ok) {
      setLoginError(res.error || '登录失败');
      return;
    }

    showToast(`欢迎回来，${res.user?.nickname || ''} ~`);
    window.setTimeout(() => {
      window.location.href = getSafeRedirect();
    }, 350);
  });

  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setRegError('');
    const usernameEl = document.getElementById('reg-username') as HTMLInputElement | null;
    const passwordEl = document.getElementById('reg-password') as HTMLInputElement | null;
    const confirmEl = document.getElementById('reg-password-confirm') as HTMLInputElement | null;
    const submitBtn = registerForm.querySelector<HTMLButtonElement>('button[type="submit"]');

    const password = passwordEl?.value || '';
    const confirmPassword = confirmEl?.value || '';
    if (password !== confirmPassword) {
      setRegError('两次输入的密码不一致，请重新确认');
      confirmEl?.focus();
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    const res = await registerAccount(usernameEl?.value || '', '', password);
    if (submitBtn) submitBtn.disabled = false;

    if (!res.ok) {
      setRegError(res.error || '注册失败');
      return;
    }

    showToast(`注册成功，欢迎 ${res.user?.nickname || ''} ~`);
    window.setTimeout(() => {
      window.location.href = getSafeRedirect();
    }, 350);
  });

  logoutBtn?.addEventListener('click', async () => {
    await logoutAccount();
    showToast('已退出登录');
  });

  const pwdToggle = document.getElementById('auth-pwd-toggle');
  const pwdForm = document.getElementById('change-password-form') as HTMLFormElement | null;
  const pwdError = document.getElementById('pwd-error');

  function setPwdError(msg: string): void {
    if (!pwdError) return;
    pwdError.textContent = msg;
    pwdError.hidden = !msg;
  }

  pwdToggle?.addEventListener('click', () => {
    if (!pwdForm) return;
    const willOpen = pwdForm.hidden;
    pwdForm.hidden = !willOpen;
    pwdToggle.setAttribute('aria-expanded', String(willOpen));
    pwdToggle.classList.toggle('is-open', willOpen);
    setPwdError('');
  });

  pwdForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setPwdError('');
    const oldEl = document.getElementById('old-password') as HTMLInputElement | null;
    const newEl = document.getElementById('new-password') as HTMLInputElement | null;
    const confirmEl = document.getElementById('confirm-new-password') as HTMLInputElement | null;
    const submitBtn = pwdForm.querySelector<HTMLButtonElement>('button[type="submit"]');

    const newPwd = newEl?.value || '';
    if (newPwd !== (confirmEl?.value || '')) {
      setPwdError('两次输入的新密码不一致，请重新确认');
      confirmEl?.focus();
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    const res = await changePassword(oldEl?.value || '', newPwd);
    if (submitBtn) submitBtn.disabled = false;

    if (!res.ok) {
      setPwdError(res.error || '修改密码失败');
      return;
    }

    pwdForm.reset();
    pwdForm.hidden = true;
    pwdToggle?.setAttribute('aria-expanded', 'false');
    pwdToggle?.classList.remove('is-open');
    showToast('密码已更新 ~');
  });
}

function syncAuthPageUI(user: AuthUser | null): void {
  const guestBox = document.getElementById('auth-guest-view');
  const loggedBox = document.getElementById('auth-logged-view');
  const nameEl = document.getElementById('auth-logged-name');
  const subEl = document.getElementById('auth-logged-username');
  const avatarEl = document.getElementById('auth-logged-avatar');
  const pwdSection = document.getElementById('auth-pwd-section');
  const adminNote = document.getElementById('auth-admin-pwd-note');

  if (!guestBox || !loggedBox) return;
  guestBox.hidden = Boolean(user);
  loggedBox.hidden = !user;

  if (user) {
    if (nameEl) {
      nameEl.innerHTML =
        user.role === 'admin'
          ? `${user.nickname} <span class="admin-badge">站长</span>`
          : user.nickname;
    }
    if (subEl) subEl.textContent = `@${user.username}`;
    if (avatarEl) avatarEl.textContent = (user.nickname || user.username).trim().charAt(0).toUpperCase();
    if (pwdSection) pwdSection.hidden = user.role === 'admin';
    if (adminNote) adminNote.hidden = user.role !== 'admin';
  }
}
