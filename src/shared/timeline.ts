export const TIMELINE_TILE_MAX_PILLS = 2;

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
  busyText: string;
  summary: string;
  months: Record<number | string, TimelineItem[]>;
  futureItem: TimelineItem | null;
}

export function pickFirstPopulatedMonth(
  months: Record<number | string, TimelineItem[]>,
  fallback?: number
): number | undefined {
  const populated = Object.keys(months)
    .map(Number)
    .filter((m) => m >= 1 && m <= 12 && (months[m]?.length || 0) > 0)
    .sort((a, b) => a - b);
  return populated.length > 0 ? populated[0] : fallback;
}
