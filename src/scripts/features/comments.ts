import { getAuthUser, isAdminUser, logoutAccount, onAuthChange, type AuthUser } from '../core/auth-store';
import { showToast } from '../core/toast';
import { escapeHtml } from '../core/utils';

const MAX_COMMENT_LENGTH = 1000;

interface CommentReply {
  id: string;
  author: string;
  replyTo?: string;
  body: string;
  isAdmin?: boolean;
  time: string;
}

interface CommentEntry {
  id: string;
  author: string;
  body: string;
  isAdmin?: boolean;
  isPinned?: boolean;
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

let unsubCommentAuth: (() => void) | null = null;

export function initComments(): void {
  if (unsubCommentAuth) {
    unsubCommentAuth();
    unsubCommentAuth = null;
  }

  const form = document.getElementById('comment-form') as HTMLFormElement | null;
  const loginGate = document.getElementById('comment-login-gate');
  const loginLink = document.getElementById('comment-login-link') as HTMLAnchorElement | null;
  const userAvatarEl = document.getElementById('comment-user-avatar');
  const userNameEl = document.getElementById('comment-user-name');
  const logoutBtn = document.getElementById('comment-logout-btn');
  const listEl = document.getElementById('comment-list');
  const input = document.getElementById('comment-input') as HTMLTextAreaElement | null;
  const countEl = document.getElementById('comment-count');
  const charCountEl = document.getElementById('comment-char-count');
  if (!form || !listEl || !input || form.dataset.bound === '1') return;

  const listContainer = listEl;
  const mainInput = input;
  form.dataset.bound = '1';

  const slug = form.dataset.articleSlug || 'default';
  const key = `blog-comments-${slug}`;

  if (loginLink) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    loginLink.href = `/login?redirect=${redirect}`;
  }

  let activeReplyParentId: string | null = null;
  let activeReplyToAuthor = '';
  let cachedItems: CommentEntry[] = [];
  let useRemoteApi = false;
  let currentUser: AuthUser | null = getAuthUser();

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
              isAdmin: Boolean(r.isAdmin),
              time: String(r.time || '')
            }))
          : [];
        return {
          id,
          author: String(item.author || '匿名小伙伴'),
          body: String(item.body || ''),
          isAdmin: Boolean(item.isAdmin),
          isPinned: Boolean(item.isPinned),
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

  function syncAuthView(user: AuthUser | null): void {
    currentUser = user;
    if (loginGate) loginGate.hidden = Boolean(user);
    form!.hidden = !user;

    if (user) {
      const display = user.nickname || user.username;
      if (userNameEl) {
        userNameEl.innerHTML =
          user.role === 'admin'
            ? `${escapeHtml(display)} <span class="admin-badge">站长</span>`
            : escapeHtml(display);
      }
      if (userAvatarEl) userAvatarEl.textContent = display.trim().charAt(0).toUpperCase();
    } else {
      activeReplyParentId = null;
      activeReplyToAuthor = '';
    }
    render();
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
      useRemoteApi = false;
      cachedItems = loadLocalComments();
    }
    render();
  }

  updateCounter(charCountEl, mainInput.value.length);
  mainInput.addEventListener('input', () => {
    if (mainInput.value.length > MAX_COMMENT_LENGTH) {
      mainInput.value = mainInput.value.slice(0, MAX_COMMENT_LENGTH);
    }
    updateCounter(charCountEl, mainInput.value.length);
  });

  logoutBtn?.addEventListener('click', async () => {
    await logoutAccount();
    showToast('已退出登录');
  });

  function render(): void {
    const items = cachedItems;
    const totalCount = items.reduce((sum, c) => sum + 1 + c.replies.length, 0);
    if (countEl) countEl.textContent = `${totalCount} 条`;

    if (!items.length) {
      listContainer.innerHTML = `<li class="comment-item comment-item-empty"><p class="comment-item-body">还没有评论，来抢第一个沙发吧 ~</p></li>`;
      return;
    }

    const canReply = Boolean(currentUser);
    const isAdmin = isAdminUser(currentUser);
    const orderedItems = [...items].sort(
      (a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned))
    );

    listContainer.innerHTML = orderedItems
      .map((c) => {
        const initial = escapeHtml((c.author || '匿').trim().charAt(0).toUpperCase());
        const ownerBadge = c.isAdmin ? `<span class="admin-badge">站长</span>` : '';
        const pinBadge = c.isPinned ? `<span class="comment-pin-badge">置顶</span>` : '';

        const repliesHtml =
          c.replies.length > 0
            ? `<ul class="comment-replies">${c.replies
                .map((r) => {
                  const rInit = escapeHtml((r.author || '匿').trim().charAt(0).toUpperCase());
                  const rOwnerBadge = r.isAdmin ? `<span class="admin-badge">站长</span>` : '';
                  const replyToHtml = r.replyTo
                    ? `<span class="comment-reply-target">回复 @${escapeHtml(r.replyTo)}</span>`
                    : '';
                  const replyBtns: string[] = [];
                  if (isAdmin) {
                    replyBtns.push(
                      `<button type="button" class="comment-delete-btn" data-delete-comment="${escapeHtml(r.id)}" data-delete-parent="${escapeHtml(c.id)}">删除</button>`
                    );
                  }
                  if (canReply) {
                    replyBtns.push(
                      `<button type="button" class="comment-reply-btn" data-reply-parent="${escapeHtml(c.id)}" data-reply-to="${escapeHtml(r.author)}">回复</button>`
                    );
                  }
                  const replyActionHtml = replyBtns.length
                    ? `<div class="comment-item-foot">${replyBtns.join('')}</div>`
                    : '';

                  return `<li class="comment-reply-item">
                    <div class="comment-item-head">
                      <span class="comment-item-author-wrap">
                        <span class="comment-item-avatar is-reply" aria-hidden="true">${rInit}</span>
                        <span class="comment-item-author">${escapeHtml(r.author)}</span>
                        ${rOwnerBadge}
                        ${replyToHtml}
                      </span>
                      <span class="comment-item-time">${escapeHtml(r.time)}</span>
                    </div>
                    <p class="comment-item-body">${escapeHtml(r.body)}</p>
                    ${replyActionHtml}
                  </li>`;
                })
                .join('')}</ul>`
            : '';

        const isReplyingHere = canReply && activeReplyParentId === c.id;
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
                <div class="comment-form-actions">
                  <span class="comment-char-count" data-reply-char-count>0 / ${MAX_COMMENT_LENGTH}</span>
                  <button type="button" class="comment-cancel-btn" data-reply-cancel>取消</button>
                  <button type="submit" class="btn btn-primary btn-sm">发送回复</button>
                </div>
              </div>
            </form>`
          : '';

        const topBtns: string[] = [];
        if (isAdmin) {
          topBtns.push(
            `<button type="button" class="comment-pin-btn ${c.isPinned ? 'is-active' : ''}" data-pin-comment="${escapeHtml(c.id)}" data-pinned="${c.isPinned ? '1' : '0'}">${c.isPinned ? '取消置顶' : '置顶'}</button>`
          );
          topBtns.push(
            `<button type="button" class="comment-delete-btn" data-delete-comment="${escapeHtml(c.id)}">删除</button>`
          );
        }
        if (canReply) {
          topBtns.push(
            `<button type="button" class="comment-reply-btn ${isReplyingHere ? 'is-open' : ''}" data-reply-parent="${escapeHtml(c.id)}" data-reply-to="${escapeHtml(c.author)}">${isReplyingHere ? '收起回复' : '回复'}</button>`
          );
        }
        const footHtml = topBtns.length ? `<div class="comment-item-foot">${topBtns.join('')}</div>` : '';

        return `<li class="comment-item ${c.isPinned ? 'is-pinned' : ''}">
          <div class="comment-item-head">
            <span class="comment-item-author-wrap">
              <span class="comment-item-avatar" aria-hidden="true">${initial}</span>
              <span class="comment-item-author">${escapeHtml(c.author)}</span>
              ${ownerBadge}
              ${pinBadge}
            </span>
            <span class="comment-item-time">${escapeHtml(c.time)}</span>
          </div>
          <p class="comment-item-body">${escapeHtml(c.body)}</p>
          ${footHtml}
          ${replyFormHtml}
          ${repliesHtml}
        </li>`;
      })
      .join('');

    if (canReply && activeReplyParentId) {
      const replyBox = listContainer.querySelector<HTMLTextAreaElement>('.comment-reply-textarea');
      replyBox?.focus();
    }
  }

  listContainer.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const pinBtn = target.closest<HTMLButtonElement>('[data-pin-comment]');
    if (pinBtn) {
      if (!isAdminUser(currentUser)) return;
      const commentId = pinBtn.dataset.pinComment || '';
      const nextPinned = pinBtn.dataset.pinned !== '1';
      if (!commentId) return;

      if (useRemoteApi) {
        pinBtn.disabled = true;
        try {
          const res = await fetch('/api/comments', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: commentId, pinned: nextPinned })
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await syncFromServer();
          showToast(nextPinned ? '已置顶该评论' : '已取消置顶');
        } catch {
          showToast('置顶操作失败，请稍后重试');
          pinBtn.disabled = false;
        }
        return;
      }

      const item = cachedItems.find((c) => c.id === commentId);
      if (item) {
        item.isPinned = nextPinned;
        saveLocalComments(cachedItems);
        render();
        showToast(nextPinned ? '已置顶该评论' : '已取消置顶');
      }
      return;
    }

    const deleteBtn = target.closest<HTMLButtonElement>('[data-delete-comment]');
    if (deleteBtn) {
      if (!isAdminUser(currentUser)) return;
      const commentId = deleteBtn.dataset.deleteComment || '';
      const parentId = deleteBtn.dataset.deleteParent || '';
      if (!commentId) return;

      if (useRemoteApi) {
        deleteBtn.disabled = true;
        try {
          const res = await fetch('/api/comments', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: commentId })
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await syncFromServer();
          showToast('已删除该评论');
        } catch {
          showToast('删除失败，请稍后重试');
          deleteBtn.disabled = false;
        }
        return;
      }

      if (parentId) {
        const parent = cachedItems.find((item) => item.id === parentId);
        if (parent) {
          parent.replies = parent.replies.filter((r) => r.id !== commentId);
        }
      } else {
        cachedItems = cachedItems.filter((item) => item.id !== commentId);
      }
      saveLocalComments(cachedItems);
      render();
      showToast('已删除该评论');
      return;
    }

    const cancelBtn = target.closest<HTMLButtonElement>('[data-reply-cancel]');
    if (cancelBtn) {
      activeReplyParentId = null;
      activeReplyToAuthor = '';
      render();
      return;
    }

    const replyBtn = target.closest<HTMLButtonElement>('[data-reply-parent]');
    if (replyBtn) {
      if (!currentUser) {
        showToast('请先登录后再回复');
        return;
      }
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

    if (!currentUser) {
      showToast('请先登录后再回复');
      return;
    }

    const replyForm = target as HTMLFormElement;
    const parentId = replyForm.dataset.replyForm || '';
    const textarea = replyForm.querySelector<HTMLTextAreaElement>('.comment-reply-textarea');
    const submitBtn = replyForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    const body = (textarea?.value || '').trim().slice(0, MAX_COMMENT_LENGTH);
    if (!body || !parentId) return;

    const parent = cachedItems.find((item) => item.id === parentId);
    const replyTo = activeReplyToAuthor || parent?.author || '匿名小伙伴';
    const authorName = currentUser.nickname || currentUser.username;

    if (useRemoteApi) {
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, parentId, replyTo, body })
        });
        if (res.status === 401) {
          showToast('登录已失效，请重新登录');
          return;
        }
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
      author: authorName,
      replyTo,
      body,
      isAdmin: isAdminUser(currentUser),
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
    if (!currentUser) {
      showToast('请先登录后再发表评论');
      return;
    }

    const body = mainInput.value.trim().slice(0, MAX_COMMENT_LENGTH);
    if (!body) return;
    const authorName = currentUser.nickname || currentUser.username;

    if (useRemoteApi) {
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, body })
        });
        if (res.status === 401) {
          showToast('登录已失效，请重新登录');
          return;
        }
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
      author: authorName,
      body,
      isAdmin: isAdminUser(currentUser),
      time: formatNow(),
      replies: []
    });
    saveLocalComments(cachedItems);
    mainInput.value = '';
    updateCounter(charCountEl, 0);
    render();
    showToast('评论已发表 ~');
  });

  unsubCommentAuth = onAuthChange(syncAuthView);
  syncAuthView(currentUser);
  void syncFromServer();
}
