import { isSameOrigin } from '../_auth';
import { isValidSlug, jsonResponse, type PagesContext } from '../_types';

interface ViewRow {
  slug: string;
  views: number;
}

// Same visitor only increments an article's view count once per 30 minutes
const VIEW_COOLDOWN_MS = 30 * 60 * 1000;

async function getVisitorHash(request: Request): Promise<string> {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const ua = (request.headers.get('User-Agent') || '').slice(0, 120);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${ua}`));
  return Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const url = new URL(context.request.url);
  const slug = (url.searchParams.get('slug') || '').trim();

  try {
    if (slug) {
      if (!isValidSlug(slug)) return jsonResponse({ error: 'Invalid article slug.' }, 400);
      const row = await db
        .prepare('SELECT slug, views FROM article_views WHERE slug = ?')
        .bind(slug)
        .first<ViewRow>();
      return jsonResponse({ slug, views: row?.views ?? 0 });
    }

    const { results } = await db.prepare('SELECT slug, views FROM article_views').all<ViewRow>();
    const map: Record<string, number> = {};
    for (const r of results) {
      map[r.slug] = r.views;
    }
    return jsonResponse({ views: map });
  } catch (err) {
    console.error('[GET /api/views]', err);
    return jsonResponse({ error: 'Failed to load views.' }, 500);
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

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const slug = String(payload.slug || '').trim();
  if (!isValidSlug(slug)) {
    return jsonResponse({ error: 'Invalid article slug.' }, 400);
  }

  try {
    const visitorHash = await getVisitorHash(context.request);
    const now = Date.now();

    // Ensure dedup log table exists even if user has not manually re-run schema.sql yet
    await db
      .prepare(
        'CREATE TABLE IF NOT EXISTS article_view_logs (slug TEXT NOT NULL, visitor_hash TEXT NOT NULL, last_viewed_ts INTEGER NOT NULL, PRIMARY KEY (slug, visitor_hash))'
      )
      .run();

    const prev = await db
      .prepare('SELECT last_viewed_ts FROM article_view_logs WHERE slug = ? AND visitor_hash = ?')
      .bind(slug, visitorHash)
      .first<{ last_viewed_ts: number }>();

    if (prev && now - prev.last_viewed_ts < VIEW_COOLDOWN_MS) {
      const current = await db
        .prepare('SELECT views FROM article_views WHERE slug = ?')
        .bind(slug)
        .first<{ views: number }>();
      return jsonResponse({ slug, views: current?.views ?? 0, counted: false });
    }

    // Opportunistically prune old view dedup logs (> 24h) to keep table small
    try {
      await db
        .prepare('DELETE FROM article_view_logs WHERE last_viewed_ts < ?')
        .bind(now - 24 * 60 * 60 * 1000)
        .run();
    } catch (_) {}

    await db
      .prepare(
        'INSERT INTO article_view_logs (slug, visitor_hash, last_viewed_ts) VALUES (?, ?, ?) ON CONFLICT(slug, visitor_hash) DO UPDATE SET last_viewed_ts = excluded.last_viewed_ts'
      )
      .bind(slug, visitorHash, now)
      .run();

    const row = await db
      .prepare(
        'INSERT INTO article_views (slug, views) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET views = views + 1 RETURNING views'
      )
      .bind(slug)
      .first<{ views: number }>();

    return jsonResponse({ slug, views: row?.views ?? 1, counted: true });
  } catch (err) {
    console.error('[POST /api/views]', err);
    return jsonResponse({ error: 'Failed to increment views.' }, 500);
  }
}
