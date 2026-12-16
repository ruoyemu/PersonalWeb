import {
  ADMIN_USER_ID,
  buildSessionCookie,
  constantTimeEqual,
  createSession,
  getAdminUsername,
  isSameOrigin,
  verifyPassword
} from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';
import { setAdminPresence } from '../presence';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }

  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '请求格式不正确' }, 400);
  }

  const username = String(payload.username || '').trim();
  const password = String(payload.password || '');

  if (!username || !password) {
    return jsonResponse({ error: '请输入用户名和密码' }, 400);
  }

  try {
    // 1. Check Cloudflare environment secret for Site Owner (Admin)
    const adminUser = getAdminUsername(context.env);
    const adminPass = (context.env.ADMIN_PASSWORD || '').trim();
    if (adminUser && adminPass && username.toLowerCase() === adminUser.toLowerCase()) {
      if (!constantTimeEqual(password, adminPass)) {
        return jsonResponse({ error: '用户名或密码错误' }, 401);
      }
      const token = await createSession(db, ADMIN_USER_ID);
      try {
        await setAdminPresence(db, true);
      } catch (_) {}
      const res = jsonResponse({
        user: { id: ADMIN_USER_ID, username: adminUser, nickname: adminUser, role: 'admin' }
      });
      res.headers.append('Set-Cookie', buildSessionCookie(token, context.request));
      return res;
    }

    // 2. Check regular D1 registered users
    const user = await db
      .prepare('SELECT id, username, nickname, password_hash FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(username)
      .first<{ id: string; username: string; nickname: string; password_hash: string }>();

    if (!user) {
      return jsonResponse({ error: '用户名或密码错误' }, 401);
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return jsonResponse({ error: '用户名或密码错误' }, 401);
    }

    const token = await createSession(db, user.id);
    const res = jsonResponse({
      user: { id: user.id, username: user.username, nickname: user.nickname, role: 'user' }
    });
    res.headers.append('Set-Cookie', buildSessionCookie(token, context.request));
    return res;
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    return jsonResponse({ error: '登录失败，请稍后重试' }, 500);
  }
}
