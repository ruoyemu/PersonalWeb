import { validateNickname, validatePassword, validateUsername } from '../../../src/shared/auth';
import { buildSessionCookie, createSession, getAdminUsername, hashPassword, isSameOrigin, randomToken } from '../../_auth';
import { formatUtc8Now, jsonResponse, type PagesContext } from '../../_types';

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
  const nickname = String(payload.nickname || '').trim() || username;
  const password = String(payload.password || '');

  const usernameError = validateUsername(username);
  if (usernameError) return jsonResponse({ error: usernameError }, 400);

  const nicknameError = validateNickname(nickname);
  if (nicknameError) return jsonResponse({ error: nicknameError }, 400);

  const passwordError = validatePassword(password);
  if (passwordError) return jsonResponse({ error: passwordError }, 400);

  const adminName = getAdminUsername(context.env);
  if (adminName && username.toLowerCase() === adminName.toLowerCase()) {
    return jsonResponse({ error: '用户名已存在' }, 409);
  }

  try {
    const existing = await db
      .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(username)
      .first<{ id: string }>();

    if (existing) {
      return jsonResponse({ error: '用户名已存在' }, 409);
    }

    const id = randomToken(12);
    const passwordHash = await hashPassword(password);
    const { text: createdAt } = formatUtc8Now();

    await db
      .prepare('INSERT INTO users (id, username, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, username, nickname, passwordHash, createdAt)
      .run();

    const token = await createSession(db, id);
    const res = jsonResponse({ user: { id, username, nickname, role: 'user' } }, 201);
    res.headers.append('Set-Cookie', buildSessionCookie(token, context.request));
    return res;
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    return jsonResponse({ error: '注册失败，请稍后重试' }, 500);
  }
}
