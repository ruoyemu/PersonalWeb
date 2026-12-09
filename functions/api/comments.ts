import { getSessionUser, isSameOrigin } from '../_auth';
import { formatUtc8Now, isValidSlug, jsonResponse, type PagesContext } from '../_types';

const MAX_COMMENT_LENGTH = 1000;
const MAX_AUTHOR_LENGTH = 24;

interface CommentRow {
  id: string;
  slug: string;
  parent_id: string | null;
  author: string;
  reply_to: string | null;
  body: string;
  is_admin?: number;
  is_pinned?: number;
  created_at: string;
  created_ts: number;
}

interface CommentReplyDTO {
  id: string;
  author: string;
  replyTo?: string;
  body: string;
  isAdmin?: boolean;
  time: string;
}

interface CommentDTO {
  id: string;
  author: string;
  body: string;
  isAdmin?: boolean;
  isPinned?: boolean;
  time: string;
  replies: CommentReplyDTO[];
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env.DB;
  if (!db) {
    return jsonResponse({ error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const url = new URL(context.request.url);
  const slug = (url.searchParams.get('slug') || '').trim();
  if (!isValidSlug(slug)) {
    return jsonResponse({ error: 'Invalid article slug.' }, 400);
  }

  try {
    let results: CommentRow[] = [];
    try {
      const res = await db
        .prepare(
          'SELECT id, slug, parent_id, author, reply_to, body, is_admin, is_pinned, created_at, created_ts FROM comments WHERE slug = ? ORDER BY created_ts ASC'
        )
        .bind(slug)
        .all<CommentRow>();
      results = res.results;
    } catch {
      const res = await db
        .prepare(
          'SELECT id, slug, parent_id, author, reply_to, body, created_at, created_ts FROM comments WHERE slug = ? ORDER BY created_ts ASC'
        )
        .bind(slug)
        .all<CommentRow>();
      results = res.results;
    }

    const topMap = new Map<string, CommentDTO>();
    const topOrdered: CommentDTO[] = [];

    for (const row of results) {
      if (!row.parent_id) {
        const entry: CommentDTO = {
          id: row.id,
          author: row.author,
          body: row.body,
          isAdmin: Boolean(row.is_admin),
          isPinned: Boolean(row.is_pinned),
          time: row.created_at,
          replies: []
        };
        topMap.set(row.id, entry);
        topOrdered.push(entry);
      }
    }

    for (const row of results) {
      if (row.parent_id) {
        const parent = topMap.get(row.parent_id);
        if (parent) {
          parent.replies.push({
            id: row.id,
            author: row.author,
            replyTo: row.reply_to || undefined,
            body: row.body,
            isAdmin: Boolean(row.is_admin),
            time: row.created_at
          });
        }
      }
    }

    // Newest first, with pinned comments always floated to the top
    topOrdered.reverse();
    topOrdered.sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
    return jsonResponse({ comments: topOrdered });
  } catch (err) {
    console.error('[GET /api/comments]', err);
    return jsonResponse({ error: 'Failed to load comments.' }, 500);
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
  if (!user) {
    return jsonResponse({ error: '请先登录后再发表评论' }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const slug = String(payload.slug || '').trim();
  const body = String(payload.body || '').trim();
  const parentIdRaw = payload.parentId ? String(payload.parentId).trim() : null;
  const replyToRaw = payload.replyTo ? String(payload.replyTo).trim() : null;

  if (!isValidSlug(slug)) {
    return jsonResponse({ error: 'Invalid article slug.' }, 400);
  }
  if (!body || body.length > MAX_COMMENT_LENGTH) {
    return jsonResponse({ error: `Comment length must be between 1 and ${MAX_COMMENT_LENGTH}.` }, 400);
  }

  const author = (user.nickname || user.username).slice(0, MAX_AUTHOR_LENGTH);
  const replyTo = replyToRaw ? replyToRaw.slice(0, MAX_AUTHOR_LENGTH) : null;
  const isAdmin = user.role === 'admin' ? 1 : 0;

  try {
    if (parentIdRaw) {
      const parent = await db
        .prepare('SELECT id FROM comments WHERE id = ? AND slug = ? AND parent_id IS NULL')
        .bind(parentIdRaw, slug)
        .first<{ id: string }>();
      if (!parent) {
        return jsonResponse({ error: 'Parent comment not found.' }, 404);
      }
    }

    const id = makeId();
    const { text: createdAt, ts: createdTs } = formatUtc8Now();

    try {
      await db
        .prepare(
          'INSERT INTO comments (id, slug, parent_id, author, reply_to, body, is_admin, is_pinned, created_at, created_ts) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
        )
        .bind(id, slug, parentIdRaw, author, replyTo, body, isAdmin, createdAt, createdTs)
        .run();
    } catch {
      await db
        .prepare(
          'INSERT INTO comments (id, slug, parent_id, author, reply_to, body, created_at, created_ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(id, slug, parentIdRaw, author, replyTo, body, createdAt, createdTs)
        .run();
    }

    return jsonResponse(
      {
        comment: {
          id,
          parentId: parentIdRaw,
          author,
          replyTo: replyTo || undefined,
          body,
          isAdmin: Boolean(isAdmin),
          isPinned: false,
          time: createdAt
        }
      },
      201
    );
  } catch (err) {
    console.error('[POST /api/comments]', err);
    return jsonResponse({ error: 'Failed to save comment.' }, 500);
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

  const user = await getSessionUser(context.request, context.env);
  if (!user || user.role !== 'admin') {
    return jsonResponse({ error: '仅站长可置顶评论' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const id = String(payload.id || '').trim();
  const pinned = Boolean(payload.pinned);
  if (!id) {
    return jsonResponse({ error: 'Missing comment id.' }, 400);
  }

  try {
    await db
      .prepare('UPDATE comments SET is_pinned = ? WHERE id = ? AND parent_id IS NULL')
      .bind(pinned ? 1 : 0, id)
      .run();
    return jsonResponse({ ok: true, id, pinned });
  } catch (err) {
    console.error('[PATCH /api/comments]', err);
    return jsonResponse({ error: 'Failed to update pin status.' }, 500);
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

  const user = await getSessionUser(context.request, context.env);
  if (!user || user.role !== 'admin') {
    return jsonResponse({ error: '仅站长可执行删除操作' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const id = String(payload.id || '').trim();
  if (!id) {
    return jsonResponse({ error: 'Missing comment id.' }, 400);
  }

  try {
    await db.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').bind(id, id).run();
    return jsonResponse({ ok: true, id });
  } catch (err) {
    console.error('[DELETE /api/comments]', err);
    return jsonResponse({ error: 'Failed to delete comment.' }, 500);
  }
}
