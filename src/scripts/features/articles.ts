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
        card.hidden = cat !== '全部' && card.dataset.articleCategory !== cat;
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
