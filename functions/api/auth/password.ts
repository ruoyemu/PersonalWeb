import { getSessionUser, hashPassword, isSameOrigin, readSessionToken, verifyPassword } from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }

  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const user = await getSessionUser(context.request, context.env);
  if (!user) {
    return jsonResponse({ error: '请先登录后再修改密码' }, 401);
  }
  if (user.role === 'admin') {
    return jsonResponse({ error: '站长密码由 Cloudflare 环境变量安全托管，请在 Cloudflare 后台修改' }, 400);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '请求格式不正确' }, 400);
  }

  const oldPassword = String(payload.oldPassword || '');
  const newPassword = String(payload.newPassword || '');

  if (!oldPassword || !newPassword) {
    return jsonResponse({ error: '请填写原密码和新密码' }, 400);
  }
  if (newPassword.length < 6 || newPassword.length > 64) {
    return jsonResponse({ error: '新密码长度需为 6-64 位' }, 400);
  }
  if (oldPassword === newPassword) {
    return jsonResponse({ error: '新密码不能与原密码相同' }, 400);
  }

  try {
    const row = await db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .bind(user.id)
      .first<{ password_hash: string }>();

    if (!row) {
      return jsonResponse({ error: '账号不存在' }, 404);
    }

    const ok = await verifyPassword(oldPassword, row.password_hash);
    if (!ok) {
      return jsonResponse({ error: '原密码不正确' }, 401);
    }

    const nextHash = await hashPassword(newPassword);
    await db
      .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(nextHash, user.id)
      .run();

    // Invalidate other sessions of this user while keeping the current session active
    const currentToken = readSessionToken(context.request);
    if (currentToken) {
      await db
        .prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?')
        .bind(user.id, currentToken)
        .run();
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('[POST /api/auth/password]', err);
    return jsonResponse({ error: '修改密码失败，请稍后重试' }, 500);
  }
}
