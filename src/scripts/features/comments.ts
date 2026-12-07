import { showToast } from '../core/toast';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initComments(): void {
  const form = document.getElementById('comment-form') as HTMLFormElement | null;
  const listEl = document.getElementById('comment-list');
  const input = document.getElementById('comment-input') as HTMLTextAreaElement | null;
  const authorInput = document.getElementById('comment-author') as HTMLInputElement | null;
  const countEl = document.getElementById('comment-count');
  if (!form || !listEl || !input || form.dataset.bound === '1') return;
  const listContainer = listEl;
  form.dataset.bound = '1';

  const slug = form.dataset.articleSlug || 'default';
  const key = `blog-comments-${slug}`;
  const nickKey = 'blog-comment-nickname';

  if (authorInput) {
    try {
      const saved = localStorage.getItem(nickKey);
      if (saved) authorInput.value = saved;
    } catch (_) {}
  }

  function render() {
    let items: Array<{ author: string; body: string; time: string }> = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}

    if (countEl) countEl.textContent = `${items.length} 条`;

    if (!items.length) {
      listContainer.innerHTML = `<li class="comment-item comment-item-empty"><p class="comment-item-body">还没有留言，来抢第一个沙发吧 ~</p></li>`;
      return;
    }

    listContainer.innerHTML = items
      .map((c) => {
        const initial = escapeHtml((c.author || '匿').trim().charAt(0).toUpperCase());
        return `<li class="comment-item">
          <div class="comment-item-head">
            <span class="comment-item-author-wrap">
              <span class="comment-item-avatar" aria-hidden="true">${initial}</span>
              <span class="comment-item-author">${escapeHtml(c.author)}</span>
            </span>
            <span class="comment-item-time">${escapeHtml(c.time)}</span>
          </div>
          <p class="comment-item-body">${escapeHtml(c.body)}</p>
        </li>`;
      })
      .join('');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    const nickname = authorInput?.value.trim() || '';
    if (nickname) {
      try { localStorage.setItem(nickKey, nickname); } catch (_) {}
    }
    const now = new Date();
    const time = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let items: Array<{ author: string; body: string; time: string }> = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}
    items.unshift({ author: nickname || '匿名小伙伴', body, time });
    try { localStorage.setItem(key, JSON.stringify(items)); } catch (_) {}
    input.value = '';
    render();
    showToast('留言已发表 ~');
  });

  render();
}
