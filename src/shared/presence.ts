export const PRESENCE_ONLINE_TTL_MS = 120_000;

export const PRESENCE_TEXT = {
  online: 'Online · 踏风旅行中',
  offline: 'Offline · 旅舍小憩中 zZ'
} as const;

export function isPresenceOnline(lastSeenTs: number, now = Date.now()): boolean {
  return Number.isFinite(lastSeenTs) && lastSeenTs > 0 && now - lastSeenTs < PRESENCE_ONLINE_TTL_MS;
}
