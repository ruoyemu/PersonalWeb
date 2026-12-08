export interface AuthUser {
  id: string;
  username: string;
  nickname: string;
  role: 'admin' | 'user';
}

export interface ManagedUser {
  id: string;
  username: string;
  nickname: string;
  createdAt: string;
}

const LOCAL_USERS_KEY = 'blog-local-users';
const LOCAL_SESSION_KEY = 'blog-local-session';

let currentUser: AuthUser | null = null;
let authLoaded = false;
let useRemoteAuth = true;
const listeners = new Set<(user: AuthUser | null) => void>();

function notify(): void {
  listeners.forEach((cb) => cb(currentUser));
}

function getDevAdminCreds(): { username: string; password: string } | null {
  // Only active in local `astro dev`; tree-shaken completely out of production `dist/` builds
  if (import.meta.env.DEV) {
    const username = String(import.meta.env.PUBLIC_DEV_ADMIN_USER || '').trim();
    const password = String(import.meta.env.PUBLIC_DEV_ADMIN_PASS || '');
    if (username && password) {
      return { username, password };
    }
  }
  return null;
}

interface LocalStoredUser {
  id: string;
  username: string;
  nickname: string;
  password: string;
  createdAt?: string;
}

function loadLocalUsers(): LocalStoredUser[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function loadLocalSession(): AuthUser | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || 'null');
    if (raw && typeof raw.username === 'string') {
      return {
        id: String(raw.id || ''),
        username: String(raw.username),
        nickname: String(raw.nickname || raw.username),
        role: raw.role === 'admin' ? 'admin' : 'user'
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveLocalSession(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch (_) {}
}

export function getAuthUser(): AuthUser | null {
  return currentUser;
}

export function isAdminUser(user: AuthUser | null = currentUser): boolean {
  return user?.role === 'admin';
}

export function isAuthLoaded(): boolean {
  return authLoaded;
}

export function onAuthChange(cb: (user: AuthUser | null) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function refreshAuthUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { user?: AuthUser | null };
    useRemoteAuth = true;
    currentUser = data.user
      ? {
          id: data.user.id,
          username: data.user.username,
          nickname: data.user.nickname,
          role: data.user.role === 'admin' ? 'admin' : 'user'
        }
      : null;
  } catch {
    useRemoteAuth = false;
    currentUser = loadLocalSession();
  }
  authLoaded = true;
  notify();
  return currentUser;
}

export async function loginAccount(
  username: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: AuthUser }> {
  const cleanUser = username.trim();
  if (!cleanUser || !password) {
    return { ok: false, error: '请输入用户名和密码' };
  }

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password })
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || '用户名或密码错误' };
        }
        currentUser = {
          ...data.user,
          role: data.user.role === 'admin' ? 'admin' : 'user'
        };
        authLoaded = true;
        notify();
        return { ok: true, user: currentUser };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  // Local dev fallback: check dev admin from gitignored .env first
  const devAdmin = getDevAdminCreds();
  if (devAdmin && cleanUser.toLowerCase() === devAdmin.username.toLowerCase()) {
    if (password !== devAdmin.password) {
      return { ok: false, error: '用户名或密码错误' };
    }
    const adminUser: AuthUser = {
      id: '__admin__',
      username: devAdmin.username,
      nickname: devAdmin.username,
      role: 'admin'
    };
    saveLocalSession(adminUser);
    currentUser = adminUser;
    authLoaded = true;
    notify();
    return { ok: true, user: adminUser };
  }

  const users = loadLocalUsers();
  const found = users.find(
    (u) => u.username.toLowerCase() === cleanUser.toLowerCase() && u.password === password
  );
  if (!found) {
    return { ok: false, error: '用户名或密码错误（如未注册请先切换到注册）' };
  }
  const user: AuthUser = { id: found.id, username: found.username, nickname: found.nickname, role: 'user' };
  saveLocalSession(user);
  currentUser = user;
  authLoaded = true;
  notify();
  return { ok: true, user };
}

export async function registerAccount(
  username: string,
  nickname: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: AuthUser }> {
  const cleanUser = username.trim();
  const cleanNick = nickname.trim() || cleanUser;

  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/.test(cleanUser)) {
    return { ok: false, error: '用户名需为 2-20 位中英文、数字或下划线' };
  }
  if (password.length < 6 || password.length > 64) {
    return { ok: false, error: '密码长度需为 6-64 位' };
  }

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, nickname: cleanNick, password })
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { user?: AuthUser; error?: string };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || '注册失败' };
        }
        currentUser = {
          ...data.user,
          role: data.user.role === 'admin' ? 'admin' : 'user'
        };
        authLoaded = true;
        notify();
        return { ok: true, user: currentUser };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  // Local dev fallback
  const devAdmin = getDevAdminCreds();
  if (devAdmin && cleanUser.toLowerCase() === devAdmin.username.toLowerCase()) {
    return { ok: false, error: '用户名已存在' };
  }

  const users = loadLocalUsers();
  if (users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
    return { ok: false, error: '用户名已存在' };
  }
  const now = new Date();
  const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const created: LocalStoredUser = {
    id: `local-${Date.now().toString(36)}`,
    username: cleanUser,
    nickname: cleanNick.slice(0, 24),
    password,
    createdAt
  };
  users.push(created);
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch (_) {}
  const user: AuthUser = { id: created.id, username: created.username, nickname: created.nickname, role: 'user' };
  saveLocalSession(user);
  currentUser = user;
  authLoaded = true;
  notify();
  return { ok: true, user };
}

export async function logoutAccount(): Promise<void> {
  if (useRemoteAuth) {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (_) {}
  }
  saveLocalSession(null);
  currentUser = null;
  authLoaded = true;
  notify();
}

export async function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  if (!currentUser) return { ok: false, error: '请先登录' };
  if (currentUser.role === 'admin') {
    return { ok: false, error: '站长密码由环境变量托管，请在部署后台或 .env 修改' };
  }
  if (!oldPassword || !newPassword) {
    return { ok: false, error: '请填写原密码和新密码' };
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return { ok: false, error: '新密码长度需为 6-64 位' };
  }
  if (oldPassword === newPassword) {
    return { ok: false, error: '新密码不能与原密码相同' };
  }

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword })
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) return { ok: false, error: data.error || '修改密码失败' };
        return { ok: true };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  // Local dev fallback
  const users = loadLocalUsers();
  const target = users.find((u) => u.id === currentUser?.id);
  if (!target) return { ok: false, error: '未找到本地账号' };
  if (target.password !== oldPassword) return { ok: false, error: '原密码不正确' };
  target.password = newPassword;
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch (_) {}
  return { ok: true };
}

export async function listManagedUsers(): Promise<{ ok: boolean; users: ManagedUser[]; error?: string }> {
  if (!isAdminUser()) return { ok: false, users: [], error: '仅站长可查看用户列表' };

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Accept: 'application/json' }
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { users?: ManagedUser[]; error?: string };
        if (!res.ok) return { ok: false, users: [], error: data.error || '获取用户列表失败' };
        return { ok: true, users: Array.isArray(data.users) ? data.users : [] };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  const localUsers = loadLocalUsers()
    .slice()
    .reverse()
    .map((u) => ({
      id: u.id,
      username: u.username,
      nickname: u.nickname,
      createdAt: u.createdAt || '本地测试账号'
    }));
  return { ok: true, users: localUsers };
}

export async function adminResetUserPassword(
  id: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser()) return { ok: false, error: '仅站长可修改用户密码' };
  if (newPassword.length < 6 || newPassword.length > 64) {
    return { ok: false, error: '新密码长度需为 6-64 位' };
  }

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, password: newPassword })
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) return { ok: false, error: data.error || '修改密码失败' };
        return { ok: true };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  const users = loadLocalUsers();
  const target = users.find((u) => u.id === id);
  if (!target) return { ok: false, error: '用户不存在' };
  target.password = newPassword;
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch (_) {}
  return { ok: true };
}

export async function adminDeleteUser(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser()) return { ok: false, error: '仅站长可删除用户' };

  if (useRemoteAuth) {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (res.status !== 404 && res.status !== 503) {
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) return { ok: false, error: data.error || '删除用户失败' };
        return { ok: true };
      }
      useRemoteAuth = false;
    } catch {
      useRemoteAuth = false;
    }
  }

  const users = loadLocalUsers().filter((u) => u.id !== id);
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch (_) {}
  return { ok: true };
}
