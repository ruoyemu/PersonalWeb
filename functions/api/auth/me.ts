import { getSessionUser } from '../../_auth';
import { jsonResponse, type PagesContext } from '../../_types';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  try {
    const user = await getSessionUser(context.request, context.env);
    return jsonResponse({ user });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    return jsonResponse({ user: null });
  }
}
