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
  created_at: string;
  created_ts: number;
}

interface CommentReplyDTO {
  id: string;
  author: string;
  replyTo?: string;
  body: string;
  time: string;
}

interface CommentDTO {
  id: string;
  author: string;
  body: string;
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
    const { results } = await db
      .prepare(
        'SELECT id, slug, parent_id, author, reply_to, body, created_at, created_ts FROM comments WHERE slug = ? ORDER BY created_ts ASC'
      )
      .bind(slug)
      .all<CommentRow>();

    const topMap = new Map<string, CommentDTO>();
    const topOrdered: CommentDTO[] = [];

    for (const row of results) {
      if (!row.parent_id) {
        const entry: CommentDTO = {
          id: row.id,
          author: row.author,
          body: row.body,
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
            time: row.created_at
          });
        }
      }
    }

    // Top-level comments newest first, replies oldest first
    topOrdered.reverse();
    return jsonResponse({ comments: topOrdered });
  } catch (err) {
    console.error('[GET /api/comments]', err);
    return jsonResponse({ error: 'Failed to load comments.' }, 500);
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
  const body = String(payload.body || '').trim();
  const authorRaw = String(payload.author || '').trim();
  const parentIdRaw = payload.parentId ? String(payload.parentId).trim() : null;
  const replyToRaw = payload.replyTo ? String(payload.replyTo).trim() : null;

  if (!isValidSlug(slug)) {
    return jsonResponse({ error: 'Invalid article slug.' }, 400);
  }
  if (!body || body.length > MAX_COMMENT_LENGTH) {
    return jsonResponse({ error: `Comment length must be between 1 and ${MAX_COMMENT_LENGTH}.` }, 400);
  }

  const author = (authorRaw || '匿名小伙伴').slice(0, MAX_AUTHOR_LENGTH);
  const replyTo = replyToRaw ? replyToRaw.slice(0, MAX_AUTHOR_LENGTH) : null;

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

    await db
      .prepare(
        'INSERT INTO comments (id, slug, parent_id, author, reply_to, body, created_at, created_ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(id, slug, parentIdRaw, author, replyTo, body, createdAt, createdTs)
      .run();

    return jsonResponse(
      {
        comment: {
          id,
          parentId: parentIdRaw,
          author,
          replyTo: replyTo || undefined,
          body,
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
