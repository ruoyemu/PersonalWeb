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
  const hint = document.getElementById('comment-user-hint');
  if (!form || !listEl || !input || form.dataset.bound === '1') return;
  const listContainer = listEl;
  form.dataset.bound = '1';

  const slug = form.dataset.articleSlug || 'default';
  const key = `blog-comments-${slug}`;

  function getUser(): string {
    try { return localStorage.getItem('blog-user') || ''; } catch (_) { return ''; }
  }

  function render() {
    const user = getUser();
    if (hint) hint.textContent = user ? `当前已登录：${user}` : '以访客身份留言（可在登录页设置昵称）';
    let items: Array<{ author: string; body: string; time: string }> = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}

    if (!items.length) {
      listContainer.innerHTML = `<li class="comment-item"><p class="comment-item-body" style="color:var(--muted)">还没有留言，来抢第一个沙发吧 ~</p></li>`;
      return;
    }

    listContainer.innerHTML = items
      .map(
        (c) => `<li class="comment-item">
          <div class="comment-item-head">
            <span class="comment-item-author">${escapeHtml(c.author)}</span>
            <span class="comment-item-time">${escapeHtml(c.time)}</span>
          </div>
          <p class="comment-item-body">${escapeHtml(c.body)}</p>
        </li>`
      )
      .join('');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    const now = new Date();
    const time = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let items: Array<{ author: string; body: string; time: string }> = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}
    items.unshift({ author: getUser() || '路过的访客', body, time });
    try { localStorage.setItem(key, JSON.stringify(items)); } catch (_) {}
    input.value = '';
    render();
    showToast('留言已发表 ~');
  });

  render();
}
