export function initTimeline(): void {
  const root = document.getElementById('timeline');
  if (!root || root.dataset.bound === '1') return;
  root.dataset.bound = '1';

  const yearTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year-tab]'));
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-milestone-year]'));

  yearTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const year = tab.dataset.yearTab;
      yearTabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      cards.forEach((card) => {
        card.hidden = card.dataset.milestoneYear !== year;
      });
    });
  });
}
