-- Cloudflare D1 Schema for Elaina的世界 (PersonalWeb)
-- Run in Cloudflare D1 Console or via wrangler d1 execute

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user
  ON sessions (user_id);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  parent_id TEXT,
  author TEXT NOT NULL,
  reply_to TEXT,
  body TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  created_ts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_slug_ts
  ON comments (slug, created_ts);

CREATE TABLE IF NOT EXISTS article_views (
  slug TEXT PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS article_view_logs (
  slug TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  last_viewed_ts INTEGER NOT NULL,
  PRIMARY KEY (slug, visitor_hash)
);

CREATE TABLE IF NOT EXISTS article_overrides (
  slug TEXT PRIMARY KEY,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS site_presence (
  key TEXT PRIMARY KEY,
  last_seen_ts INTEGER NOT NULL
);
