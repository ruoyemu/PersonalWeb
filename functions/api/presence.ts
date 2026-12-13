import { getSessionUser, isSameOrigin } from '../_auth';
import { jsonResponse, type D1Database, type PagesContext } from '../_types';

const PRESENCE_KEY = 'admin';
// Treat admin as online if seen within the last 2 minutes
const ONLINE_TTL_MS = 120_000;

async function ensurePresenceTable(db: D1Database): Promise<void> {
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS site_presence (key TEXT PRIMARY KEY, last_seen_ts INTEGER NOT NULL)'
    )
    .run();
}

export async function setAdminPresence(db: D1Database, online: boolean): Promise<number> {
  await ensurePresenceTable(db);
  const ts = online ? Date.now() : 0;
  await db
    .prepare(
      'INSERT INTO site_presence (key, last_seen_ts) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET last_seen_ts = excluded.last_seen_ts'
    )
    .bind(PRESENCE_KEY, ts)
    .run();
  return ts;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  try {
    await ensurePresenceTable(db);

    // If the requester is already logged in as admin, refresh presence immediately
    const user = await getSessionUser(context.request, context.env);
    if (user?.role === 'admin') {
      const ts = await setAdminPresence(db, true);
      return jsonResponse({ online: true, lastSeen: ts });
    }

    const row = await db
      .prepare('SELECT last_seen_ts FROM site_presence WHERE key = ?')
      .bind(PRESENCE_KEY)
      .first<{ last_seen_ts: number }>();

    const lastSeen = row?.last_seen_ts ?? 0;
    const online = lastSeen > 0 && Date.now() - lastSeen < ONLINE_TTL_MS;
    return jsonResponse({ online, lastSeen });
  } catch (err) {
    console.error('[GET /api/presence]', err);
    return jsonResponse({ online: false, lastSeen: 0 });
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  if (!isSameOrigin(context.request)) {
    return jsonResponse({ error: '非法跨站请求' }, 403);
  }

  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const user = await getSessionUser(context.request, context.env);
  if (!user || user.role !== 'admin') {
    return jsonResponse({ error: '无权更新在线状态' }, 403);
  }

  let status: 'online' | 'offline' = 'online';
  try {
    const raw = await context.request.text();
    if (raw) {
      const parsed = JSON.parse(raw) as { status?: string };
      if (parsed.status === 'offline') status = 'offline';
    }
  } catch (_) {}

  try {
    const ts = await setAdminPresence(db, status === 'online');
    return jsonResponse({ online: status === 'online', lastSeen: ts });
  } catch (err) {
    console.error('[POST /api/presence]', err);
    return jsonResponse({ error: '更新在线状态失败' }, 500);
  }
}
