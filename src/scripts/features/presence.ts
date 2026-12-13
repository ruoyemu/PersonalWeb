import { getAuthUser, isAdminUser, onAuthChange, type AuthUser } from '../core/auth-store';

const LOCAL_PRESENCE_KEY = 'blog-admin-presence-ts';
const ONLINE_TTL_MS = 120_000;
const HEARTBEAT_MS = 30_000;

const ONLINE_TEXT = 'Online · 踏风旅行中 ✦';
const OFFLINE_TEXT = 'Offline · 旅舍小憩中 zZ';

let presenceBound = false;
let pollTimer: number | null = null;
let heartbeatTimer: number | null = null;
let lastKnownOnline = false;
let prevWasAdmin = false;
let remoteSupported = true;

function renderPresenceUI(online: boolean): void {
  lastKnownOnline = online;
  const pill = document.getElementById('hero-status-pill');
  const textEl = document.getElementById('hero-status-text');
  if (!pill) return;

  pill.classList.toggle('is-offline', !online);
  pill.classList.toggle('is-online', online);
  if (textEl) {
    textEl.textContent = online ? ONLINE_TEXT : OFFLINE_TEXT;
  }
}

function writeLocalPresence(online: boolean): void {
  try {
    if (online) {
      localStorage.setItem(LOCAL_PRESENCE_KEY, String(Date.now()));
    } else {
      localStorage.removeItem(LOCAL_PRESENCE_KEY);
    }
  } catch (_) {}
}

function readLocalPresence(): boolean {
  try {
    const ts = Number(localStorage.getItem(LOCAL_PRESENCE_KEY) || '0');
    return ts > 0 && Date.now() - ts < ONLINE_TTL_MS;
  } catch {
    return false;
  }
}

async function sendPresence(status: 'online' | 'offline'): Promise<void> {
  writeLocalPresence(status === 'online');
  if (!remoteSupported) return;
  try {
    const res = await fetch('/api/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
      keepalive: status === 'offline'
    });
    if (res.status === 404 || res.status === 503) {
      remoteSupported = false;
    }
  } catch (_) {}
}

async function fetchPresence(): Promise<void> {
  // If current viewer is the site owner, always immediately reflect Online
  if (isAdminUser()) {
    renderPresenceUI(true);
    void sendPresence('online');
    return;
  }

  if (remoteSupported) {
    try {
      const res = await fetch('/api/presence', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = (await res.json()) as { online?: boolean };
        renderPresenceUI(Boolean(data.online));
        return;
      }
      if (res.status === 404 || res.status === 503) {
        remoteSupported = false;
      }
    } catch {
      remoteSupported = false;
    }
  }

  renderPresenceUI(readLocalPresence());
}

function syncTimers(user: AuthUser | null): void {
  const adminNow = isAdminUser(user);

  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }

  if (adminNow) {
    prevWasAdmin = true;
    renderPresenceUI(true);
    void sendPresence('online');
    heartbeatTimer = window.setInterval(() => {
      if (!document.hidden && isAdminUser()) {
        void sendPresence('online');
      }
    }, HEARTBEAT_MS);
  } else {
    if (prevWasAdmin) {
      prevWasAdmin = false;
      writeLocalPresence(false);
      renderPresenceUI(false);
    } else {
      void fetchPresence();
    }
    pollTimer = window.setInterval(() => {
      if (!document.hidden) {
        void fetchPresence();
      }
    }, HEARTBEAT_MS);
  }
}

export function initPresence(): void {
  // Immediately paint last known or admin state so there is zero flash on navigation
  renderPresenceUI(isAdminUser() ? true : lastKnownOnline);

  if (!presenceBound) {
    presenceBound = true;

    onAuthChange((user) => {
      syncTimers(user);
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        if (isAdminUser()) {
          renderPresenceUI(true);
          void sendPresence('online');
        } else {
          void fetchPresence();
        }
      }
    });

    window.addEventListener('pagehide', () => {
      if (!isAdminUser()) return;
      writeLocalPresence(false);
      if (remoteSupported && typeof navigator.sendBeacon === 'function') {
        try {
          const blob = new Blob([JSON.stringify({ status: 'offline' })], { type: 'application/json' });
          navigator.sendBeacon('/api/presence', blob);
        } catch (_) {}
      }
    });

    syncTimers(getAuthUser());
  } else if (isAdminUser()) {
    renderPresenceUI(true);
    void sendPresence('online');
  } else {
    void fetchPresence();
  }
}
