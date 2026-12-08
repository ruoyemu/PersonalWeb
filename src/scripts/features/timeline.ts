import { escapeHtml } from '../core/utils';

interface TimelineItemData {
  id: string;
  date: string;
  displayDate: string;
  title: string;
  tag: string;
  desc: string;
  isHighlight: boolean;
  isFuture: boolean;
  article?: string;
  year: string;
  month: number;
}

interface TimelineYearData {
  year: string;
  isFuture: boolean;
  totalCount: number;
  highlightCount: number;
  busyText: string;
  summary: string;
  months: Record<string, TimelineItemData[]>;
  futureItem: TimelineItemData | null;
}

interface TimelinePayload {
  years: TimelineYearData[];
  defaultYear: string;
  defaultMonth: number;
}

const SAKURA_PATHS =
  '<g transform="translate(12 12)">' +
  '<path d="M0 -1.5 C-2.4 -3.4, -4.3 -7, -2.9 -9.8 C-2.1 -11.3, -0.7 -11, 0 -9.3 C0.7 -11, 2.1 -11.3, 2.9 -9.8 C4.3 -7, 2.4 -3.4, 0 -1.5 Z" transform="rotate(0)"/>' +
  '<path d="M0 -1.5 C-2.4 -3.4, -4.3 -7, -2.9 -9.8 C-2.1 -11.3, -0.7 -11, 0 -9.3 C0.7 -11, 2.1 -11.3, 2.9 -9.8 C4.3 -7, 2.4 -3.4, 0 -1.5 Z" transform="rotate(72)"/>' +
  '<path d="M0 -1.5 C-2.4 -3.4, -4.3 -7, -2.9 -9.8 C-2.1 -11.3, -0.7 -11, 0 -9.3 C0.7 -11, 2.1 -11.3, 2.9 -9.8 C4.3 -7, 2.4 -3.4, 0 -1.5 Z" transform="rotate(144)"/>' +
  '<path d="M0 -1.5 C-2.4 -3.4, -4.3 -7, -2.9 -9.8 C-2.1 -11.3, -0.7 -11, 0 -9.3 C0.7 -11, 2.1 -11.3, 2.9 -9.8 C4.3 -7, 2.4 -3.4, 0 -1.5 Z" transform="rotate(216)"/>' +
  '<path d="M0 -1.5 C-2.4 -3.4, -4.3 -7, -2.9 -9.8 C-2.1 -11.3, -0.7 -11, 0 -9.3 C0.7 -11, 2.1 -11.3, 2.9 -9.8 C4.3 -7, 2.4 -3.4, 0 -1.5 Z" transform="rotate(288)"/>' +
  '</g>';

const PETAL_SVG_11 = `<svg class="ms-icon-anime" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SAKURA_PATHS}</svg>`;
const PETAL_SVG_10 = `<svg class="ms-icon-anime" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SAKURA_PATHS}</svg>`;

export function initTimeline(): void {
  const root = document.getElementById('timeline');
  if (!root || root.dataset.bound === '1') return;
  root.dataset.bound = '1';

  const dataEl = document.getElementById('timeline-data');
  if (!dataEl) return;

  let payload: TimelinePayload;
  try {
    payload = JSON.parse(dataEl.textContent || '{}');
  } catch {
    return;
  }

  const years = payload.years || [];
  if (!years.length) return;

  const yearTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year-tab]'));
  const monthTiles = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-month-tile]'));
  const boardEl = document.getElementById('timeline-board');
  const yearLabelEl = document.getElementById('timeline-board-year');
  const busyEl = document.getElementById('timeline-board-busy');
  const summaryEl = document.getElementById('timeline-board-summary');
  const detailHeadEl = document.getElementById('timeline-detail-head');
  const detailListEl = document.getElementById('timeline-detail-list');

  let activeYear = payload.defaultYear || years[0].year;
  let activeMonth = payload.defaultMonth || 1;

  function getGroup(year: string): TimelineYearData {
    return years.find((y) => y.year === year) || years[0];
  }

  function renderYearGrid() {
    const group = getGroup(activeYear);
    boardEl?.classList.toggle('is-future-mode', group.isFuture);
    if (yearLabelEl) yearLabelEl.textContent = group.year;
    if (busyEl) {
      busyEl.textContent = group.busyText;
      busyEl.hidden = !group.busyText;
    }
    if (summaryEl) {
      summaryEl.textContent = group.summary;
      summaryEl.hidden = !group.summary;
    }

    monthTiles.forEach((tile) => {
      const m = Number(tile.dataset.monthTile || '1');
      const items = !group.isFuture ? group.months[String(m)] || [] : [];
      const hasItems = items.length > 0;
      const hasMilestone = items.some((item) => item.isHighlight);
      const isSelected = !group.isFuture && hasItems && m === activeMonth;
      tile.disabled = !hasItems;
      tile.setAttribute('aria-disabled', hasItems ? 'false' : 'true');
      tile.classList.toggle('has-items', hasItems);
      tile.classList.toggle('has-milestone', hasMilestone);
      tile.classList.toggle('is-active', isSelected);
      tile.setAttribute('aria-selected', isSelected ? 'true' : 'false');

      const topRow = tile.querySelector<HTMLElement>('.month-tile-top');
      if (topRow) {
        const existingStar = topRow.querySelector('.month-tile-star');
        if (hasMilestone && !existingStar) {
          const star = document.createElement('span');
          star.className = 'month-tile-star';
          star.setAttribute('aria-label', '含里程碑');
          star.innerHTML = `<span class="ms-icon-gemini" aria-hidden="true">✦</span>${PETAL_SVG_11}`;
          topRow.appendChild(star);
        } else if (!hasMilestone && existingStar) {
          existingStar.remove();
        }
      }

      const eventsBox = tile.querySelector<HTMLElement>('[data-month-events]');
      if (eventsBox) {
        if (items.length === 0) {
          eventsBox.innerHTML = '';
        } else {
          const pills = items
            .slice(0, 2)
            .map((item) => {
              const cls = item.isHighlight ? 'month-event-pill is-milestone' : 'month-event-pill';
              const iconHtml = item.isHighlight
                ? `<span class="pill-ms-icon" aria-hidden="true"><span class="ms-icon-gemini">✦</span>${PETAL_SVG_10}</span>`
                : '';
              return `<span class="${cls}">${iconHtml}<span class="pill-ms-text">${escapeHtml(item.title)}</span></span>`;
            })
            .join('');
          const more =
            items.length > 2
              ? `<span class="month-event-more">+${items.length - 2} 项</span>`
              : '';
          eventsBox.innerHTML = pills + more;
        }
      }
    });
  }

  function renderDetailPanel() {
    const group = getGroup(activeYear);
    const items = group.isFuture
      ? group.futureItem
        ? [group.futureItem]
        : []
      : group.months[String(activeMonth)] || [];

    if (detailHeadEl) {
      detailHeadEl.hidden = group.isFuture;
      if (!group.isFuture) {
        const dateLabel = `${escapeHtml(group.year)} 年 ${activeMonth} 月`;
        detailHeadEl.innerHTML =
          `<span class="timeline-detail-date">${dateLabel}</span>` +
          `<span class="timeline-detail-sep">·</span>` +
          `<span class="timeline-detail-count">${items.length} 段经历</span>`;
      }
    }

    if (!detailListEl) return;

    if (items.length === 0) {
      const titleText = group.isFuture ? '未来记录筹备中' : `${activeMonth} 月暂无记录`;
      detailListEl.innerHTML =
        `<div class="timeline-detail-empty">` +
        `<p class="timeline-detail-empty-title">${titleText}</p>` +
        `<p class="timeline-detail-empty-sub">在 <code>content/timeline/</code> 新增对应日期的 Markdown 文件即可自动展示 ~</p>` +
        `</div>`;
      return;
    }

    detailListEl.innerHTML = items
      .map((item) => {
        const monthBadge = item.isFuture ? 'FUTURE' : item.displayDate || `${item.month}月`;
        const articleHtml = item.article
          ? `<div class="timeline-detail-foot"><a href="/articles/${encodeURIComponent(item.article)}" class="pill-action">阅读相关文章 ↗</a></div>`
          : '';
        const milestoneBadge = item.isHighlight
          ? `<span class="detail-milestone-badge"><span class="ms-icon-gemini" aria-hidden="true">✦</span>${PETAL_SVG_10}<span>里程碑</span></span>`
          : '';
        const cardCls = item.isHighlight ? 'timeline-detail-card is-milestone' : 'timeline-detail-card';
        return (
          `<article class="${cardCls}">` +
          `<div class="timeline-detail-badges">` +
          `<span class="detail-month-badge">${escapeHtml(monthBadge)}</span>` +
          `<span class="detail-tag-badge">${escapeHtml(item.tag)}</span>` +
          milestoneBadge +
          `</div>` +
          `<h3 class="timeline-detail-title">${escapeHtml(item.title)}</h3>` +
          `<p class="timeline-detail-desc">${escapeHtml(item.desc)}</p>` +
          articleHtml +
          `</article>`
        );
      })
      .join('');
  }

  yearTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextYear = tab.dataset.yearTab || years[0].year;
      activeYear = nextYear;
      const group = getGroup(activeYear);

      // Select first populated month in the chosen year if available
      if (!group.isFuture) {
        const populated = Object.keys(group.months)
          .map(Number)
          .filter((m) => m >= 1 && m <= 12 && (group.months[String(m)]?.length || 0) > 0)
          .sort((a, b) => a - b);
        if (populated.length > 0) activeMonth = populated[0];
      }

      yearTabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      renderYearGrid();
      renderDetailPanel();
    });
  });

  monthTiles.forEach((tile) => {
    tile.addEventListener('click', () => {
      const group = getGroup(activeYear);
      if (group.isFuture || tile.disabled || !tile.classList.contains('has-items')) return;
      activeMonth = Number(tile.dataset.monthTile || '1');
      monthTiles.forEach((t) => {
        const active = t === tile;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderDetailPanel();
    });
  });

  // Mobile year accordion & "show more" (>3 items) toggles
  const mobileGroups = Array.from(root.querySelectorAll<HTMLElement>('[data-mobile-year-group]'));
  mobileGroups.forEach((groupEl) => {
    const toggleBtn = groupEl.querySelector<HTMLButtonElement>('[data-mobile-year-toggle]');
    toggleBtn?.addEventListener('click', () => {
      const isOpen = groupEl.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });

    const moreBtn = groupEl.querySelector<HTMLButtonElement>('[data-mobile-more-btn]');
    moreBtn?.addEventListener('click', () => {
      const expanded = moreBtn.getAttribute('aria-expanded') === 'true';
      const nextExpanded = !expanded;
      moreBtn.setAttribute('aria-expanded', String(nextExpanded));
      const total = moreBtn.dataset.total || '';
      groupEl.querySelectorAll<HTMLElement>('.is-extra-item').forEach((card) => {
        card.hidden = !nextExpanded;
      });
      moreBtn.textContent = nextExpanded ? '收起多余项 ▴' : `展开全部（共 ${total} 项）▾`;
    });
  });
}
