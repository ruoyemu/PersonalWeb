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
  summary: string;
  months: Record<number, TimelineItem[]>;
  futureItem?: TimelineItem;
}

export async function getTimelineYears(): Promise<TimelineYearGroup[]> {
  const raw = await getCollection('timeline');
  const sorted = [...raw].sort((a, b) => a.data.order - b.data.order);

  const yearMap = new Map<string, TimelineItem[]>();
  let futureItem: TimelineItem | undefined;

  for (const entry of sorted) {
    const desc = (entry.body || '').trim();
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

    let busiestMonth: number | null = null;
    let maxLen = 0;
    for (const [mKey, mArr] of Object.entries(months)) {
      if (mArr.length > maxLen) {
        maxLen = mArr.length;
        busiestMonth = Number(mKey);
      }
    }

    const busyText = busiestMonth ? `最忙的是 ${busiestMonth}月` : '精彩纷呈';
    const summary = `${items.length}段经历 · ${busyText} · ${highlightCount}个里程碑`;

    return {
      year,
      isFuture: false,
      totalCount: items.length,
      highlightCount,
      busiestMonth,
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
      summary: '1段期许 · 未完待续……',
      months: {},
      futureItem
    });
  }

  return result;
}
