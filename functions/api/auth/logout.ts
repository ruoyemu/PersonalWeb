import { buildClearSessionCookie, readSessionToken } from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (db) {
    const token = readSessionToken(context.request);
    if (token) {
      try {
        await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
      } catch (err) {
        console.error('[POST /api/auth/logout]', err);
      }
    }
  }

  const res = jsonResponse({ ok: true });
  res.headers.append('Set-Cookie', buildClearSessionCookie(context.request));
  return res;
}
