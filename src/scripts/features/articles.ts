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
