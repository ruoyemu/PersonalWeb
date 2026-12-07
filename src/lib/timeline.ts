import { getCollection } from 'astro:content';

export interface TimelineItem {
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

export interface TimelineYearGroup {
  year: string;
  isFuture: boolean;
  totalCount: number;
  highlightCount: number;
  busiestMonth: number | null;
  busyText: string;
  summary: string;
  months: Record<number, TimelineItem[]>;
  futureItem?: TimelineItem;
}

export async function getTimelineYears(): Promise<TimelineYearGroup[]> {
  const [raw, rawArticles] = await Promise.all([
    getCollection('timeline'),
    getCollection('articles')
  ]);
  const sorted = [...raw].sort((a, b) => a.data.order - b.data.order);

  const yearMap = new Map<string, TimelineItem[]>();
  const linkedArticles = new Set<string>();
  let futureItem: TimelineItem | undefined;

  for (const entry of sorted) {
    const desc = (entry.body || '').trim();
    if (entry.data.article) linkedArticles.add(entry.data.article);
    if (entry.data.isFuture || entry.data.date === 'Future') {
      futureItem = {
        id: entry.id,
        date: 'Future',
        displayDate: '未来可期',
        title: entry.data.title,
        tag: entry.data.tag,
        desc,
        isHighlight: entry.data.isHighlight,
        isFuture: true,
        article: entry.data.article,
        year: 'Future',
        month: 0
      };
      continue;
    }

    const parts = entry.data.date.split('.');
    const year = parts[0] || '2026';
    const hasMonth = Boolean(parts[1]);
    const month = hasMonth ? Number(parts[1]) : 1;
    const day = parts[2] ? `${Number(parts[2])}日` : '';
    const displayDate = hasMonth ? `${month}月${day}` : '起点';

    const item: TimelineItem = {
      id: entry.id,
      date: entry.data.date,
      displayDate,
      title: entry.data.title,
      tag: entry.data.tag,
      desc,
      isHighlight: entry.data.isHighlight,
      isFuture: false,
      article: entry.data.article,
      year,
      month
    };

    const list = yearMap.get(year) || [];
    list.push(item);
    yearMap.set(year, list);
  }

  // Auto-include published articles in the timeline by their publication date
  const sortedArticles = [...rawArticles].sort(
    (a, b) => a.data.date.getTime() - b.data.date.getTime()
  );
  for (const article of sortedArticles) {
    if (linkedArticles.has(article.id)) continue;
    const d = article.data.date;
    const year = String(d.getFullYear());
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const dateStr = `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;

    const item: TimelineItem = {
      id: `article-${article.id}`,
      date: dateStr,
      displayDate: `${month}月${day}日`,
      title: article.data.title,
      tag: `文章 · ${article.data.category}`,
      desc: article.data.description,
      isHighlight: false,
      isFuture: false,
      article: article.id,
      year,
      month
    };

    const list = yearMap.get(year) || [];
    list.push(item);
    yearMap.set(year, list);
  }

  const years = Array.from(yearMap.keys()).sort();
  const result: TimelineYearGroup[] = years.map((year) => {
    const items = yearMap.get(year) || [];
    const months: Record<number, TimelineItem[]> = {};
    let highlightCount = 0;

    for (const item of items) {
      if (item.isHighlight) highlightCount += 1;
      const mList = months[item.month] || [];
      mList.push(item);
      months[item.month] = mList;
    }

    const monthEntries = Object.entries(months);
    let maxLen = 0;
    for (const [, mArr] of monthEntries) {
      if (mArr.length > maxLen) maxLen = mArr.length;
    }
    const topMonths = monthEntries
      .filter(([, mArr]) => mArr.length === maxLen)
      .map(([mKey]) => Number(mKey));

    // Only highlight busiest month when one month strictly has more records than others
    const busiestMonth =
      topMonths.length === 1 && (monthEntries.length > 1 || maxLen > 1)
        ? topMonths[0]
        : null;

    const busyText = busiestMonth ? `最忙的是 ${busiestMonth}月` : '';
    const summary =
      highlightCount > 0
        ? `${items.length}段经历 · ${highlightCount}个里程碑`
        : `${items.length}段经历`;

    return {
      year,
      isFuture: false,
      totalCount: items.length,
      highlightCount,
      busiestMonth,
      busyText,
      summary,
      months
    };
  });

  if (futureItem) {
    result.push({
      year: 'Future',
      isFuture: true,
      totalCount: 1,
      highlightCount: 1,
      busiestMonth: null,
      busyText: '未完待续……',
      summary: '',
      months: {},
      futureItem
    });
  }

  return result;
}
