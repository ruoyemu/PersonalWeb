import { isArticleOverrideAction } from '../../../src/shared/articles';
import { getSessionUser, isSameOrigin } from '../../_auth';
import { isValidSlug, jsonResponse, type PagesContext } from '../../_types';

interface OverrideRow {
  slug: string;
  is_pinned: number;
  is_deleted: number;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  try {
    const { results } = await db
      .prepare('SELECT slug, is_pinned, is_deleted FROM article_overrides')
      .all<OverrideRow>();

    const pinned: string[] = [];
    const deleted: string[] = [];
    for (const r of results) {
      if (r.is_pinned) pinned.push(r.slug);
      if (r.is_deleted) deleted.push(r.slug);
    }
    return jsonResponse({ pinned, deleted });
  } catch {
    return jsonResponse({ pinned: [], deleted: [] });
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
    return jsonResponse({ error: '仅站长可管理文章状态' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const slug = String(payload.slug || '').trim();
  const action = String(payload.action || '').trim();

  if (!isValidSlug(slug)) {
    return jsonResponse({ error: 'Invalid article slug.' }, 400);
  }
  if (!isArticleOverrideAction(action)) {
    return jsonResponse({ error: 'Invalid action.' }, 400);
  }

  const now = Date.now();
  try {
    if (action === 'pin') {
      await db
        .prepare(
          'INSERT INTO article_overrides (slug, is_pinned, is_deleted, updated_at) VALUES (?, 1, 0, ?) ON CONFLICT(slug) DO UPDATE SET is_pinned = 1, is_deleted = 0, updated_at = excluded.updated_at'
        )
        .bind(slug, now)
        .run();
    } else if (action === 'unpin') {
      await db
        .prepare(
          'INSERT INTO article_overrides (slug, is_pinned, is_deleted, updated_at) VALUES (?, 0, 0, ?) ON CONFLICT(slug) DO UPDATE SET is_pinned = 0, updated_at = excluded.updated_at'
        )
        .bind(slug, now)
        .run();
    } else if (action === 'delete') {
      await db
        .prepare(
          'INSERT INTO article_overrides (slug, is_pinned, is_deleted, updated_at) VALUES (?, 0, 1, ?) ON CONFLICT(slug) DO UPDATE SET is_deleted = 1, is_pinned = 0, updated_at = excluded.updated_at'
        )
        .bind(slug, now)
        .run();
    } else if (action === 'restore') {
      await db
        .prepare(
          'INSERT INTO article_overrides (slug, is_pinned, is_deleted, updated_at) VALUES (?, 0, 0, ?) ON CONFLICT(slug) DO UPDATE SET is_deleted = 0, updated_at = excluded.updated_at'
        )
        .bind(slug, now)
        .run();
    }

    return onRequestGet(context);
  } catch (err) {
    console.error('[POST /api/articles/manage]', err);
    return jsonResponse({ error: 'Failed to update article state.' }, 500);
  }
}
