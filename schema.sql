-- Cloudflare D1 Schema for Iroha的世界 (PersonalWeb)
-- Run locally:  npx wrangler d1 execute iroha-blog-db --local --file=./schema.sql
-- Run remotely: npx wrangler d1 execute iroha-blog-db --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  parent_id TEXT,
  author TEXT NOT NULL,
  reply_to TEXT,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_ts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_slug_ts
  ON comments (slug, created_ts);

CREATE TABLE IF NOT EXISTS article_views (
  slug TEXT PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0
);
