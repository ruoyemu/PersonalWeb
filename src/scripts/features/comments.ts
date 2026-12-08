import { showToast } from '../core/toast';
import { escapeHtml } from '../core/utils';

const MAX_COMMENT_LENGTH = 1000;

interface CommentReply {
  id: string;
  author: string;
  replyTo?: string;
  body: string;
  time: string;
}

interface CommentEntry {
  id: string;
  author: string;
  body: string;
  time: string;
  replies: CommentReply[];
}

function formatNow(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function updateCounter(el: HTMLElement | null, len: number): void {
  if (!el) return;
  el.textContent = `${len} / ${MAX_COMMENT_LENGTH}`;
  el.classList.toggle('is-near-limit', len >= MAX_COMMENT_LENGTH * 0.9 && len < MAX_COMMENT_LENGTH);
  el.classList.toggle('is-at-limit', len >= MAX_COMMENT_LENGTH);
}

export function initComments(): void {
  const form = document.getElementById('comment-form') as HTMLFormElement | null;
  const listEl = document.getElementById('comment-list');
  const input = document.getElementById('comment-input') as HTMLTextAreaElement | null;
  const authorInput = document.getElementById('comment-author') as HTMLInputElement | null;
  const countEl = document.getElementById('comment-count');
  const charCountEl = document.getElementById('comment-char-count');
  if (!form || !listEl || !input || form.dataset.bound === '1') return;
  const listContainer = listEl;
  const mainInput = input;
  form.dataset.bound = '1';

  const slug = form.dataset.articleSlug || 'default';
  const key = `blog-comments-${slug}`;
  const nickKey = 'blog-comment-nickname';

  let activeReplyParentId: string | null = null;
  let activeReplyToAuthor = '';
  let cachedItems: CommentEntry[] = [];
  let useRemoteApi = false;

  function getSavedNickname(): string {
    try {
      return localStorage.getItem(nickKey) || '';
    } catch {
      return '';
    }
  }

  function saveNickname(nick: string): void {
    if (!nick) return;
    try {
      localStorage.setItem(nickKey, nick);
    } catch (_) {}
    if (authorInput && authorInput.value.trim() !== nick) {
      authorInput.value = nick;
    }
  }

  function loadLocalComments(): CommentEntry[] {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(raw)) return [];
      let migrated = false;
      const normalized: CommentEntry[] = raw.map((item, idx) => {
        const id = typeof item.id === 'string' && item.id ? item.id : `legacy-${idx}-${makeId()}`;
        if (id !== item.id) migrated = true;
        const replies: CommentReply[] = Array.isArray(item.replies)
          ? item.replies.map((r: Partial<CommentReply>, rIdx: number) => ({
              id: typeof r.id === 'string' && r.id ? r.id : `reply-${rIdx}-${makeId()}`,
              author: String(r.author || '匿名小伙伴'),
              replyTo: r.replyTo ? String(r.replyTo) : undefined,
              body: String(r.body || ''),
              time: String(r.time || '')
            }))
          : [];
        return {
          id,
          author: String(item.author || '匿名小伙伴'),
          body: String(item.body || ''),
          time: String(item.time || ''),
          replies
        };
      });
      if (migrated) saveLocalComments(normalized);
      return normalized;
    } catch {
      return [];
    }
  }

  function saveLocalComments(items: CommentEntry[]): void {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch (_) {}
  }

  async function syncFromServer(): Promise<void> {
    try {
      const res = await fetch(`/api/comments?slug=${encodeURIComponent(slug)}`, {
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { comments?: CommentEntry[] };
      if (!Array.isArray(data.comments)) throw new Error('Invalid response');
      useRemoteApi = true;
      cachedItems = data.comments;
    } catch {
      // Fallback gracefully to localStorage when running local astro dev without D1
      useRemoteApi = false;
      cachedItems = loadLocalComments();
    }
    render();
  }

  if (authorInput) {
    const saved = getSavedNickname();
    if (saved) authorInput.value = saved;
  }

  updateCounter(charCountEl, mainInput.value.length);
  mainInput.addEventListener('input', () => {
    if (mainInput.value.length > MAX_COMMENT_LENGTH) {
      mainInput.value = mainInput.value.slice(0, MAX_COMMENT_LENGTH);
    }
    updateCounter(charCountEl, mainInput.value.length);
  });

  function render(): void {
    const items = cachedItems;
    const totalCount = items.reduce((sum, c) => sum + 1 + c.replies.length, 0);
    if (countEl) countEl.textContent = `${totalCount} 条`;

    if (!items.length) {
      listContainer.innerHTML = `<li class="comment-item comment-item-empty"><p class="comment-item-body">还没有评论，来抢第一个沙发吧 ~</p></li>`;
      return;
    }

    const savedNick = authorInput?.value.trim() || getSavedNickname();

    listContainer.innerHTML = items
      .map((c) => {
        const initial = escapeHtml((c.author || '匿').trim().charAt(0).toUpperCase());
        const repliesHtml =
          c.replies.length > 0
            ? `<ul class="comment-replies">${c.replies
                .map((r) => {
                  const rInit = escapeHtml((r.author || '匿').trim().charAt(0).toUpperCase());
                  const replyToHtml = r.replyTo
                    ? `<span class="comment-reply-target">回复 @${escapeHtml(r.replyTo)}</span>`
                    : '';
                  return `<li class="comment-reply-item">
                    <div class="comment-item-head">
                      <span class="comment-item-author-wrap">
                        <span class="comment-item-avatar is-reply" aria-hidden="true">${rInit}</span>
                        <span class="comment-item-author">${escapeHtml(r.author)}</span>
                        ${replyToHtml}
                      </span>
                      <span class="comment-item-time">${escapeHtml(r.time)}</span>
                    </div>
                    <p class="comment-item-body">${escapeHtml(r.body)}</p>
                    <div class="comment-item-foot">
                      <button
                        type="button"
                        class="comment-reply-btn"
                        data-reply-parent="${escapeHtml(c.id)}"
                        data-reply-to="${escapeHtml(r.author)}"
                      >回复</button>
                    </div>
                  </li>`;
                })
                .join('')}</ul>`
            : '';

        const isReplyingHere = activeReplyParentId === c.id;
        const replyFormHtml = isReplyingHere
          ? `<form class="comment-reply-form" data-reply-form="${escapeHtml(c.id)}">
              <textarea
                class="comment-reply-textarea"
                rows="2"
                maxlength="${MAX_COMMENT_LENGTH}"
                placeholder="回复 @${escapeHtml(activeReplyToAuthor || c.author)}..."
                required
              ></textarea>
              <div class="comment-reply-footer">
                <input
                  type="text"
                  class="comment-author-input comment-reply-author"
                  maxlength="24"
                  value="${escapeHtml(savedNick)}"
                  placeholder="你的昵称（选填）"
                  aria-label="回复昵称"
                />
                <div class="comment-form-actions">
                  <span class="comment-char-count" data-reply-char-count>0 / ${MAX_COMMENT_LENGTH}</span>
                  <button type="button" class="comment-cancel-btn" data-reply-cancel>取消</button>
                  <button type="submit" class="btn btn-primary btn-sm">发送回复</button>
                </div>
              </div>
            </form>`
          : '';

        return `<li class="comment-item">
          <div class="comment-item-head">
            <span class="comment-item-author-wrap">
              <span class="comment-item-avatar" aria-hidden="true">${initial}</span>
              <span class="comment-item-author">${escapeHtml(c.author)}</span>
            </span>
            <span class="comment-item-time">${escapeHtml(c.time)}</span>
          </div>
          <p class="comment-item-body">${escapeHtml(c.body)}</p>
          <div class="comment-item-foot">
            <button
              type="button"
              class="comment-reply-btn ${isReplyingHere ? 'is-open' : ''}"
              data-reply-parent="${escapeHtml(c.id)}"
              data-reply-to="${escapeHtml(c.author)}"
            >${isReplyingHere ? '收起回复' : '回复'}</button>
          </div>
          ${replyFormHtml}
          ${repliesHtml}
        </li>`;
      })
      .join('');

    if (activeReplyParentId) {
      const replyBox = listContainer.querySelector<HTMLTextAreaElement>('.comment-reply-textarea');
      replyBox?.focus();
    }
  }

  listContainer.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const cancelBtn = target.closest<HTMLButtonElement>('[data-reply-cancel]');
    if (cancelBtn) {
      activeReplyParentId = null;
      activeReplyToAuthor = '';
      render();
      return;
    }

    const replyBtn = target.closest<HTMLButtonElement>('[data-reply-parent]');
    if (replyBtn) {
      const parentId = replyBtn.dataset.replyParent || '';
      const replyTo = replyBtn.dataset.replyTo || '';
      if (activeReplyParentId === parentId && activeReplyToAuthor === replyTo) {
        activeReplyParentId = null;
        activeReplyToAuthor = '';
      } else {
        activeReplyParentId = parentId;
        activeReplyToAuthor = replyTo;
      }
      render();
    }
  });

  listContainer.addEventListener('input', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || !target.classList.contains('comment-reply-textarea')) return;
    const textarea = target as HTMLTextAreaElement;
    if (textarea.value.length > MAX_COMMENT_LENGTH) {
      textarea.value = textarea.value.slice(0, MAX_COMMENT_LENGTH);
    }
    const replyForm = textarea.closest<HTMLFormElement>('[data-reply-form]');
    const counter = replyForm?.querySelector<HTMLElement>('[data-reply-char-count]') || null;
    updateCounter(counter, textarea.value.length);
  });

  listContainer.addEventListener('submit', async (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || !target.matches('[data-reply-form]')) return;
    e.preventDefault();

    const replyForm = target as HTMLFormElement;
    const parentId = replyForm.dataset.replyForm || '';
    const textarea = replyForm.querySelector<HTMLTextAreaElement>('.comment-reply-textarea');
    const nickEl = replyForm.querySelector<HTMLInputElement>('.comment-reply-author');
    const submitBtn = replyForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    const body = (textarea?.value || '').trim().slice(0, MAX_COMMENT_LENGTH);
    if (!body || !parentId) return;

    const nickname = nickEl?.value.trim() || authorInput?.value.trim() || '';
    if (nickname) saveNickname(nickname);
    const parent = cachedItems.find((item) => item.id === parentId);
    const replyTo = activeReplyToAuthor || parent?.author || '匿名小伙伴';

    if (useRemoteApi) {
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug,
            parentId,
            replyTo,
            author: nickname || '匿名小伙伴',
            body
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        activeReplyParentId = null;
        activeReplyToAuthor = '';
        await syncFromServer();
        showToast('回复已发表 ~');
      } catch {
        showToast('回复发送失败，请稍后重试');
        if (submitBtn) submitBtn.disabled = false;
      }
      return;
    }

    if (!parent) return;
    parent.replies.push({
      id: makeId(),
      author: nickname || '匿名小伙伴',
      replyTo,
      body,
      time: formatNow()
    });
    saveLocalComments(cachedItems);
    activeReplyParentId = null;
    activeReplyToAuthor = '';
    render();
    showToast('回复已发表 ~');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = mainInput.value.trim().slice(0, MAX_COMMENT_LENGTH);
    if (!body) return;
    const nickname = authorInput?.value.trim() || '';
    if (nickname) saveNickname(nickname);

    if (useRemoteApi) {
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug,
            author: nickname || '匿名小伙伴',
            body
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        mainInput.value = '';
        updateCounter(charCountEl, 0);
        await syncFromServer();
        showToast('评论已发表 ~');
      } catch {
        showToast('评论发送失败，请稍后重试');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
      return;
    }

    cachedItems.unshift({
      id: makeId(),
      author: nickname || '匿名小伙伴',
      body,
      time: formatNow(),
      replies: []
    });
    saveLocalComments(cachedItems);
    mainInput.value = '';
    updateCounter(charCountEl, 0);
    render();
    showToast('评论已发表 ~');
  });

  void syncFromServer();
}
