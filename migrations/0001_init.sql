CREATE TABLE pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  headline TEXT NOT NULL DEFAULT '',
  copy TEXT NOT NULL DEFAULT '',
  button_label TEXT NOT NULL DEFAULT '',
  reward_type TEXT NOT NULL DEFAULT 'markdown' CHECK (reward_type IN ('markdown', 'redirect', 'file')),
  body_md TEXT NOT NULL DEFAULT '',
  redirect_url TEXT NOT NULL DEFAULT '',
  file_key TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- slug is copied so signups stay readable after a page is deleted.
CREATE TABLE signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id INTEGER NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  UNIQUE (page_id, email)
);

-- One row per person. The form shows no marketing notice, so this does not record consent.
CREATE TABLE contacts (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  first_slug TEXT NOT NULL,
  unsubscribed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE attempts (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX attempts_key_at ON attempts (key, at);
