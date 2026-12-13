import { ADMIN_USER_ID, buildClearSessionCookie, isSameOrigin, readSessionToken } from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';
import { setAdminPresence } from '../presence';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }

  const db = context.env.DB;
  if (db) {
    const token = readSessionToken(context.request);
    if (token) {
      try {
        const session = await db
          .prepare('SELECT user_id FROM sessions WHERE token = ?')
          .bind(token)
          .first<{ user_id: string }>();
        await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
        if (session?.user_id === ADMIN_USER_ID) {
          await setAdminPresence(db, false);
        }
      } catch (err) {
        console.error('[POST /api/auth/logout]', err);
      }
    }
  }

  const res = jsonResponse({ ok: true });
  res.headers.append('Set-Cookie', buildClearSessionCookie(context.request));
  return res;
}
