import { getAuthUser, isAdminUser, onAuthChange } from '../core/auth-store';
import { showToast } from '../core/toast';

export function initArticleFilters(): void {
  const filterWrap = document.getElementById('archive-filters');
  if (!filterWrap || filterWrap.dataset.bound === '1') return;
  filterWrap.dataset.bound = '1';

  const chips = Array.from(filterWrap.querySelectorAll<HTMLButtonElement>('[data-category-chip]'));
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-article-category]'));

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.categoryChip || '全部';
      chips.forEach((c) => c.classList.toggle('is-active', c === chip));
      cards.forEach((card) => {
        const hiddenByAdmin = card.dataset.adminHidden === '1';
        const hiddenByCategory = cat !== '全部' && card.dataset.articleCategory !== cat;
        card.hidden = hiddenByAdmin || hiddenByCategory;
      });
    });
  });
}

let tocObserver: IntersectionObserver | null = null;

export function initArticleToc(): void {
  if (tocObserver) {
    tocObserver.disconnect();
    tocObserver = null;
  }

  const inlineToc = document.querySelector<HTMLElement>('[data-toc-inline]');
  const toggleBtn = inlineToc?.querySelector<HTMLButtonElement>('[data-toc-toggle]');

  if (inlineToc && toggleBtn && toggleBtn.dataset.bound !== '1') {
    toggleBtn.dataset.bound = '1';
    toggleBtn.addEventListener('click', () => {
      const isOpen = inlineToc.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-toc-slug]'));
  if (tocLinks.length === 0) return;

  const setActive = (slug: string): void => {
    tocLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.tocSlug === slug);
    });
  };

  let lockUntil = 0;

  tocLinks.forEach((link) => {
    if (link.dataset.bound === '1') return;
    link.dataset.bound = '1';
    link.addEventListener('click', () => {
      const slug = link.dataset.tocSlug;
      if (!slug) return;
      setActive(slug);
      lockUntil = Date.now() + 700;
    });
  });

  const headings = Array.from(
    document.querySelectorAll<HTMLElement>('.article-prose h2[id], .article-prose h3[id]')
  );
  if (headings.length === 0) return;

  tocObserver = new IntersectionObserver(
    (entries) => {
      if (Date.now() < lockUntil) return;
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0 && visible[0].target.id) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-80px 0px -65% 0px', threshold: 0 }
  );

  headings.forEach((h) => tocObserver?.observe(h));
}

export function initArticleViews(): void {
  // 1. Hydrate article list cards on homepage & /articles from D1 in a single request
  const listEls = Array.from(document.querySelectorAll<HTMLElement>('[data-views-list-slug]')).filter(
    (el) => el.dataset.viewsSynced !== '1'
  );
  if (listEls.length > 0) {
    listEls.forEach((el) => {
      el.dataset.viewsSynced = '1';
    });
    fetch('/api/views')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { views?: Record<string, number> } | null) => {
        if (!data?.views) return;
        listEls.forEach((el) => {
          const s = el.dataset.viewsListSlug || '';
          const base = Number(el.dataset.baseViews || '0') || 0;
          const extra = data.views?.[s];
          if (typeof extra === 'number') {
            el.textContent = String(base + extra);
          }
        });
      })
      .catch(() => {});
  }

  // 2. Increment & sync view count on article detail page (30-minute per-article cooldown)
  const el = document.querySelector<HTMLElement>('[data-view-slug]');
  if (!el || el.dataset.viewsSynced === '1') return;
  el.dataset.viewsSynced = '1';

  const slug = el.dataset.viewSlug || '';
  const baseViews = Number(el.dataset.baseViews || '0') || 0;
  if (!slug) return;

  const COOLDOWN_MS = 30 * 60 * 1000;
  const viewKey = `blog-viewed-ts-${slug}`;
  const now = Date.now();
  let inCooldown = false;

  try {
    const lastTs = Number(localStorage.getItem(viewKey) || '0');
    inCooldown = Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < COOLDOWN_MS;
    if (!inCooldown) {
      // Mark synchronously before fetch to prevent duplicate rapid-click or multi-tab POSTs
      localStorage.setItem(viewKey, String(now));
    }
  } catch {}

  const request = inCooldown
    ? fetch(`/api/views?slug=${encodeURIComponent(slug)}`)
    : fetch('/api/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug })
      });

  request
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { views?: number } | null) => {
      if (!data || typeof data.views !== 'number') return;
      el.textContent = String(baseViews + data.views);
    })
    .catch(() => {
      // Silently keep static count when running local astro dev without D1
    });
}

interface ArticleOverrides {
  pinned: string[];
  deleted: string[];
}

const LOCAL_OVERRIDES_KEY = 'blog-article-overrides';
let unsubArticleAdmin: (() => void) | null = null;

function loadLocalOverrides(): ArticleOverrides {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_OVERRIDES_KEY) || '{}');
    return {
      pinned: Array.isArray(raw.pinned) ? raw.pinned.map(String) : [],
      deleted: Array.isArray(raw.deleted) ? raw.deleted.map(String) : []
    };
  } catch {
    return { pinned: [], deleted: [] };
  }
}

function saveLocalOverrides(data: ArticleOverrides): void {
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(data));
  } catch (_) {}
}

export function initArticleManagement(): void {
  if (unsubArticleAdmin) {
    unsubArticleAdmin();
    unsubArticleAdmin = null;
  }

  const adminBar = document.getElementById('article-admin-bar');
  const slugCards = Array.from(document.querySelectorAll<HTMLElement>('[data-article-slug]'));
  if (!adminBar && slugCards.length === 0) return;

  let overrides: ArticleOverrides = { pinned: [], deleted: [] };
  let useRemote = false;

  async function fetchOverrides(): Promise<void> {
    try {
      const res = await fetch('/api/articles/manage', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as Partial<ArticleOverrides>;
      useRemote = true;
      overrides = {
        pinned: Array.isArray(data.pinned) ? data.pinned : [],
        deleted: Array.isArray(data.deleted) ? data.deleted : []
      };
    } catch {
      useRemote = false;
      overrides = loadLocalOverrides();
    }
    applyOverrides();
  }

  async function runAction(slug: string, action: 'pin' | 'unpin' | 'delete' | 'restore'): Promise<void> {
    if (!isAdminUser(getAuthUser())) return;

    if (useRemote) {
      try {
        const res = await fetch('/api/articles/manage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, action })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Partial<ArticleOverrides>;
        overrides = {
          pinned: Array.isArray(data.pinned) ? data.pinned : [],
          deleted: Array.isArray(data.deleted) ? data.deleted : []
        };
      } catch {
        showToast('操作失败，请稍后重试');
        return;
      }
    } else {
      const pinned = new Set(overrides.pinned);
      const deleted = new Set(overrides.deleted);
      if (action === 'pin') {
        pinned.add(slug);
        deleted.delete(slug);
      } else if (action === 'unpin') {
        pinned.delete(slug);
      } else if (action === 'delete') {
        deleted.add(slug);
        pinned.delete(slug);
      } else if (action === 'restore') {
        deleted.delete(slug);
      }
      overrides = { pinned: Array.from(pinned), deleted: Array.from(deleted) };
      saveLocalOverrides(overrides);
    }

    const labels: Record<typeof action, string> = {
      pin: '已置顶该文章',
      unpin: '已取消置顶',
      delete: '已隐藏删除该文章',
      restore: '已恢复该文章'
    };
    showToast(labels[action]);
    applyOverrides();
  }

  function applyOverrides(): void {
    const admin = isAdminUser(getAuthUser());
    const pinnedSet = new Set(overrides.pinned);
    const deletedSet = new Set(overrides.deleted);

    // 1. Update article detail page admin bar
    if (adminBar) {
      const slug = adminBar.dataset.adminArticleSlug || '';
      adminBar.hidden = !admin;
      const pinBtn = document.getElementById('admin-pin-btn') as HTMLButtonElement | null;
      const delBtn = document.getElementById('admin-delete-btn') as HTMLButtonElement | null;
      const isPinned = pinnedSet.has(slug);
      const isDeleted = deletedSet.has(slug);

      if (pinBtn) {
        pinBtn.dataset.adminAction = isPinned ? 'unpin' : 'pin';
        pinBtn.textContent = isPinned ? '取消置顶' : '置顶文章';
        pinBtn.classList.toggle('is-active', isPinned);
      }
      if (delBtn) {
        delBtn.dataset.adminAction = isDeleted ? 'restore' : 'delete';
        delBtn.textContent = isDeleted ? '恢复文章' : '删除文章';
      }
    }

    // 2. Update & reorder article grids (homepage + /articles archive)
    const grids = Array.from(document.querySelectorAll<HTMLElement>('.articles-home-grid, .archive-page .card-grid'));

    grids.forEach((grid) => {
      const maxVisible = Number(grid.dataset.maxVisible || '0');
      const cards = Array.from(grid.querySelectorAll<HTMLElement>(':scope > [data-article-slug]'));

      // Sort pinned articles strictly to the front, preserving original chronological order within each group
      cards.sort((a, b) => {
        const slugA = a.dataset.articleSlug || '';
        const slugB = b.dataset.articleSlug || '';
        const pinDiff = Number(pinnedSet.has(slugB)) - Number(pinnedSet.has(slugA));
        if (pinDiff !== 0) return pinDiff;
        const ordA = Number(a.dataset.articleOrder || '0');
        const ordB = Number(b.dataset.articleOrder || '0');
        return ordA - ordB;
      });

      let shownCount = 0;
      cards.forEach((card) => {
        const slug = card.dataset.articleSlug || '';
        const isPinned = pinnedSet.has(slug);
        const isDeleted = deletedSet.has(slug);

        card.classList.toggle('is-admin-deleted', isDeleted);
        grid.appendChild(card);

        const meta = card.querySelector('.article-meta');
        if (meta) {
          let pinBadge = meta.querySelector('.js-pin-badge');
          if (isPinned && !pinBadge) {
            pinBadge = document.createElement('span');
            pinBadge.className = 'badge badge-highlight js-pin-badge';
            pinBadge.textContent = '置顶';
            meta.prepend(pinBadge);
          } else if (!isPinned && pinBadge) {
            pinBadge.remove();
          }

          let delBadge = meta.querySelector('.js-del-badge');
          if (isDeleted && admin && !delBadge) {
            delBadge = document.createElement('span');
            delBadge.className = 'badge badge-danger js-del-badge';
            delBadge.textContent = '已删除（仅站长可见）';
            meta.prepend(delBadge);
          } else if ((!isDeleted || !admin) && delBadge) {
            delBadge.remove();
          }
        }

        const hiddenByDelete = isDeleted && !admin;
        card.dataset.adminHidden = hiddenByDelete ? '1' : '0';
        if (maxVisible > 0) {
          if (hiddenByDelete || shownCount >= maxVisible) {
            card.hidden = true;
          } else {
            card.hidden = false;
            shownCount += 1;
          }
        } else {
          const activeChip = document.querySelector<HTMLButtonElement>('#archive-filters .filter-chip.is-active');
          const activeCat = activeChip?.dataset.categoryChip || '全部';
          const hiddenByCategory = activeCat !== '全部' && card.dataset.articleCategory !== activeCat;
          card.hidden = hiddenByDelete || hiddenByCategory;
        }
      });
    });
  }

  if (adminBar && adminBar.dataset.bound !== '1') {
    adminBar.dataset.bound = '1';
    adminBar.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-admin-action]');
      if (!btn) return;
      const slug = adminBar.dataset.adminArticleSlug || '';
      const action = btn.dataset.adminAction as 'pin' | 'unpin' | 'delete' | 'restore';
      if (!slug || !action) return;
      if (action === 'delete' && !window.confirm('确定要删除（隐藏）这篇文章吗？站长可随时恢复。')) {
        return;
      }
      void runAction(slug, action);
    });
  }

  unsubArticleAdmin = onAuthChange(() => applyOverrides());
  void fetchOverrides();
}
