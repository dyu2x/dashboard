CREATE TABLE IF NOT EXISTS users (
 id BIGSERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL,
 password_hash TEXT, role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
 oidc_sub TEXT UNIQUE, avatar_url TEXT, active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS applications (
 id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, description TEXT DEFAULT '',
 category TEXT DEFAULT 'General', icon TEXT DEFAULT '🖥️', icon_style TEXT DEFAULT 'clay',
 color TEXT DEFAULT '#6c8cff', open_mode TEXT DEFAULT 'tab', health_url TEXT DEFAULT '',
 sort_order INT DEFAULT 0, is_visible BOOLEAN DEFAULT TRUE, created_by BIGINT REFERENCES users(id), user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS user_layouts (
 user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 layout JSONB NOT NULL DEFAULT '{"positions":{},"wallpaper":"aurora","theme":"dark","iconSize":"medium","widgets":["clock","system","quicklinks","weather"]}'::jsonb,
 updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS widgets (
 id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, widget_type TEXT NOT NULL,
 config JSONB NOT NULL DEFAULT '{}'::jsonb, enabled BOOLEAN DEFAULT TRUE,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id BIGSERIAL PRIMARY KEY, user_id BIGINT REFERENCES users(id), action TEXT NOT NULL,
 details JSONB DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ DEFAULT NOW()
);
