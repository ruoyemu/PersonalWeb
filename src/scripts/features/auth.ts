import {
  adminDeleteUser,
  adminResetUserPassword,
  changePassword,
  getAuthUser,
  isAuthLoaded,
  listManagedUsers,
  loginAccount,
  logoutAccount,
  onAuthChange,
  refreshAuthUser,
  registerAccount,
  type AuthUser,
  type ManagedUser
} from '../core/auth-store';
import { showToast } from '../core/toast';
import { escapeHtml } from '../core/utils';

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
let cachedManagedUsers: ManagedUser[] = [];
let activeResetUserId: string | null = null;
let isRedirectingAfterAuth = false;

function setAdminUsersError(msg: string): void {
  const el = document.getElementById('admin-users-error');
  if (!el) return;
  el.textContent = msg;
  el.hidden = !msg;
}

function renderManagedUsers(): void {
  const listEl = document.getElementById('admin-users-list');
  const countEl = document.getElementById('admin-users-count');
  if (!listEl) return;

  if (countEl) countEl.textContent = String(cachedManagedUsers.length);

  if (cachedManagedUsers.length === 0) {
    listEl.innerHTML = '<p class="admin-users-empty">暂无注册用户</p>';
    return;
  }

  listEl.innerHTML = cachedManagedUsers
    .map((u) => {
      const initial = escapeHtml((u.nickname || u.username).trim().charAt(0).toUpperCase() || 'U');
      const username = escapeHtml(u.username);
      const time = escapeHtml(u.createdAt || '');
      const id = escapeHtml(u.id);
      const isEditing = activeResetUserId === u.id;
      const inputId = `admin-reset-input-${id}`;

      const resetFormHtml = isEditing
        ? `
          <form class="admin-reset-form" data-admin-reset-form="${id}">
            <div class="password-input-wrap">
              <input
                type="password"
                id="${inputId}"
                minlength="6"
                maxlength="64"
                autocomplete="new-password"
                placeholder="输入新密码（6-64位）"
                required
              />
              <button type="button" class="password-toggle-btn" data-toggle-password="${inputId}" aria-label="显示密码" aria-pressed="false" title="显示 / 隐藏密码">
                <svg class="icon-eye" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <svg class="icon-eye-off" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" hidden>
                  <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                  <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                  <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                  <line x1="2" y1="2" x2="22" y2="22" />
                </svg>
              </button>
            </div>
            <button type="submit" class="admin-reset-save">保存</button>
            <button type="button" class="admin-reset-cancel" data-admin-reset-cancel>取消</button>
          </form>
        `
        : '';

      return `
        <div class="admin-user-item" data-user-id="${id}">
          <div class="admin-user-row">
            <div class="admin-user-info">
              <span class="admin-user-mini-avatar" aria-hidden="true">${initial}</span>
              <div class="admin-user-meta">
                <p class="admin-user-handle">${username}</p>
                <p class="admin-user-time">${time}</p>
              </div>
            </div>
            <div class="admin-user-ops">
              <button type="button" class="admin-op-btn" data-admin-user-pwd="${id}">改密</button>
              <button type="button" class="admin-op-btn is-danger" data-admin-user-del="${id}" data-admin-user-name="${username}">删除</button>
            </div>
          </div>
          ${resetFormHtml}
        </div>
      `;
    })
    .join('');

  if (activeResetUserId) {
    const input = document.getElementById(`admin-reset-input-${activeResetUserId}`) as HTMLInputElement | null;
    input?.focus();
  }
}

async function loadAdminUsers(): Promise<void> {
  const panel = document.getElementById('auth-admin-users');
  const listEl = document.getElementById('admin-users-list');
  if (!panel || panel.hidden || !listEl) return;

  setAdminUsersError('');
  listEl.innerHTML = '<p class="admin-users-empty">加载中…</p>';

  const res = await listManagedUsers();
  if (!res.ok) {
    setAdminUsersError(res.error || '获取用户列表失败');
    listEl.innerHTML = '';
    return;
  }
  cachedManagedUsers = res.users;
  renderManagedUsers();
}

export function initAuth(): void {
  isRedirectingAfterAuth = false;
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
  if (!isAuthLoaded()) {
    void refreshAuthUser();
  }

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

  // Password visibility toggles (works for both static & dynamically rendered inputs)
  authCard.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const toggleBtn = target?.closest<HTMLButtonElement>('[data-toggle-password]');
    if (!toggleBtn) return;

    const inputId = toggleBtn.dataset.togglePassword || '';
    const input = document.getElementById(inputId) as HTMLInputElement | null;
    if (!input) return;

    const willShow = input.type === 'password';
    input.type = willShow ? 'text' : 'password';
    toggleBtn.setAttribute('aria-pressed', String(willShow));
    toggleBtn.setAttribute('aria-label', willShow ? '隐藏密码' : '显示密码');

    const eye = toggleBtn.querySelector<SVGElement>('.icon-eye');
    const eyeOff = toggleBtn.querySelector<SVGElement>('.icon-eye-off');
    eye?.toggleAttribute('hidden', willShow);
    eyeOff?.toggleAttribute('hidden', !willShow);
  });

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

    isRedirectingAfterAuth = true;
    const res = await loginAccount(usernameEl?.value || '', passwordEl?.value || '');
    if (!res.ok) {
      isRedirectingAfterAuth = false;
      if (submitBtn) submitBtn.disabled = false;
      setLoginError(res.error || '登录失败');
      return;
    }

    showToast(`欢迎回来，${res.user?.nickname || ''} ~`);
    window.location.replace(getSafeRedirect());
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

    isRedirectingAfterAuth = true;
    const res = await registerAccount(usernameEl?.value || '', '', password);
    if (!res.ok) {
      isRedirectingAfterAuth = false;
      if (submitBtn) submitBtn.disabled = false;
      setRegError(res.error || '注册失败');
      return;
    }

    showToast(`注册成功，欢迎 ${res.user?.nickname || ''} ~`);
    window.location.replace(getSafeRedirect());
  });

  logoutBtn?.addEventListener('click', async () => {
    activeResetUserId = null;
    cachedManagedUsers = [];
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

  // Admin user management interactions
  const refreshUsersBtn = document.getElementById('admin-users-refresh');
  const usersListEl = document.getElementById('admin-users-list');

  refreshUsersBtn?.addEventListener('click', () => {
    activeResetUserId = null;
    void loadAdminUsers();
  });

  usersListEl?.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const pwdBtn = target.closest<HTMLButtonElement>('[data-admin-user-pwd]');
    if (pwdBtn) {
      const uid = pwdBtn.dataset.adminUserPwd || '';
      activeResetUserId = activeResetUserId === uid ? null : uid;
      setAdminUsersError('');
      renderManagedUsers();
      return;
    }

    const cancelBtn = target.closest<HTMLButtonElement>('[data-admin-reset-cancel]');
    if (cancelBtn) {
      activeResetUserId = null;
      setAdminUsersError('');
      renderManagedUsers();
      return;
    }

    const delBtn = target.closest<HTMLButtonElement>('[data-admin-user-del]');
    if (delBtn) {
      const uid = delBtn.dataset.adminUserDel || '';
      const uname = delBtn.dataset.adminUserName || '该用户';
      if (!uid) return;
      if (!window.confirm(`确定要删除用户「${uname}」吗？删除后不可恢复。`)) return;

      delBtn.disabled = true;
      setAdminUsersError('');
      const res = await adminDeleteUser(uid);
      if (!res.ok) {
        delBtn.disabled = false;
        setAdminUsersError(res.error || '删除用户失败');
        return;
      }

      if (activeResetUserId === uid) activeResetUserId = null;
      cachedManagedUsers = cachedManagedUsers.filter((u) => u.id !== uid);
      renderManagedUsers();
      showToast(`已删除用户 ${uname}`);
    }
  });

  usersListEl?.addEventListener('submit', async (e) => {
    const form = (e.target as HTMLElement | null)?.closest<HTMLFormElement>('[data-admin-reset-form]');
    if (!form) return;
    e.preventDefault();
    setAdminUsersError('');

    const uid = form.dataset.adminResetForm || '';
    const input = form.querySelector<HTMLInputElement>('input');
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const nextPwd = input?.value || '';

    if (nextPwd.length < 6 || nextPwd.length > 64) {
      setAdminUsersError('新密码长度需为 6-64 位');
      input?.focus();
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    const res = await adminResetUserPassword(uid, nextPwd);
    if (submitBtn) submitBtn.disabled = false;

    if (!res.ok) {
      setAdminUsersError(res.error || '修改密码失败');
      return;
    }

    const targetUser = cachedManagedUsers.find((u) => u.id === uid);
    activeResetUserId = null;
    renderManagedUsers();
    showToast(`已重置 ${targetUser?.username || '用户'} 的密码 ~`);
  });
}

function syncAuthPageUI(user: AuthUser | null): void {
  if (isRedirectingAfterAuth) return;
  const authCard = document.getElementById('auth-card');
  const guestBox = document.getElementById('auth-guest-view');
  const loggedBox = document.getElementById('auth-logged-view');
  const nameEl = document.getElementById('auth-logged-name');
  const avatarEl = document.getElementById('auth-logged-avatar');
  const pwdSection = document.getElementById('auth-pwd-section');
  const adminNote = document.getElementById('auth-admin-pwd-note');
  const adminUsersPanel = document.getElementById('auth-admin-users');

  if (!guestBox || !loggedBox) return;
  const isAdmin = user?.role === 'admin';
  guestBox.hidden = Boolean(user);
  loggedBox.hidden = !user;
  authCard?.classList.toggle('is-admin-view', Boolean(isAdmin));

  if (user) {
    if (nameEl) {
      nameEl.innerHTML = isAdmin
        ? `${escapeHtml(user.nickname)} <span class="admin-badge">站长</span>`
        : escapeHtml(user.nickname);
    }
    if (avatarEl) avatarEl.textContent = (user.nickname || user.username).trim().charAt(0).toUpperCase();
    if (pwdSection) pwdSection.hidden = isAdmin;
    if (adminNote) adminNote.hidden = !isAdmin;
    if (adminUsersPanel) {
      const wasHidden = adminUsersPanel.hidden;
      adminUsersPanel.hidden = !isAdmin;
      if (isAdmin && (wasHidden || cachedManagedUsers.length === 0)) {
        void loadAdminUsers();
      }
    }
  } else if (adminUsersPanel) {
    adminUsersPanel.hidden = true;
  }
}
