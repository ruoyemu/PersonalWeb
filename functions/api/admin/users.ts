import { validatePassword } from '../../../src/shared/auth';
import { getSessionUser, hashPassword, isSameOrigin } from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';

interface UserRow {
  id: string;
  username: string;
  nickname: string;
  created_at: string;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const admin = await getSessionUser(context.request, context.env);
  if (!admin || admin.role !== 'admin') {
    return jsonResponse({ error: '仅站长可查看用户列表' }, 403);
  }

  try {
    const res = await db
      .prepare('SELECT id, username, nickname, created_at FROM users ORDER BY created_at DESC')
      .all<UserRow>();

    const users = res.results.map((u) => ({
      id: u.id,
      username: u.username,
      nickname: u.nickname,
      createdAt: u.created_at
    }));
    return jsonResponse({ users });
  } catch (err) {
    console.error('[GET /api/admin/users]', err);
    return jsonResponse({ error: '获取用户列表失败' }, 500);
  }
}

export async function onRequestPatch(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const admin = await getSessionUser(context.request, context.env);
  if (!admin || admin.role !== 'admin') {
    return jsonResponse({ error: '仅站长可修改用户密码' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '请求格式不正确' }, 400);
  }

  const id = String(payload.id || '').trim();
  const newPassword = String(payload.password || '');
  if (!id) {
    return jsonResponse({ error: '缺少用户 ID' }, 400);
  }
  const pwdError = validatePassword(newPassword, '新密码');
  if (pwdError) {
    return jsonResponse({ error: pwdError }, 400);
  }

  try {
    const target = await db
      .prepare('SELECT id FROM users WHERE id = ?')
      .bind(id)
      .first<{ id: string }>();

    if (!target) {
      return jsonResponse({ error: '用户不存在' }, 404);
    }

    const nextHash = await hashPassword(newPassword);
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(nextHash, id).run();
    // Force re-login on existing sessions for that user
    await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();

    return jsonResponse({ ok: true, id });
  } catch (err) {
    console.error('[PATCH /api/admin/users]', err);
    return jsonResponse({ error: '修改密码失败，请稍后重试' }, 500);
  }
}

export async function onRequestDelete(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const admin = await getSessionUser(context.request, context.env);
  if (!admin || admin.role !== 'admin') {
    return jsonResponse({ error: '仅站长可删除用户' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: '请求格式不正确' }, 400);
  }

  const id = String(payload.id || '').trim();
  if (!id) {
    return jsonResponse({ error: '缺少用户 ID' }, 400);
  }

  try {
    await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
    await db.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true, id });
  } catch (err) {
    console.error('[DELETE /api/admin/users]', err);
    return jsonResponse({ error: '删除用户失败，请稍后重试' }, 500);
  }
}
