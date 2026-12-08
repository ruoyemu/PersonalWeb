import { isValidSlug, jsonResponse, type PagesContext } from '../_types';

interface ViewRow {
  slug: string;
  views: number;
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
    const row = await db
      .prepare(
        'INSERT INTO article_views (slug, views) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET views = views + 1 RETURNING views'
      )
      .bind(slug)
      .first<{ views: number }>();

    return jsonResponse({ slug, views: row?.views ?? 1 });
  } catch (err) {
    console.error('[POST /api/views]', err);
    return jsonResponse({ error: 'Failed to increment views.' }, 500);
  }
}
