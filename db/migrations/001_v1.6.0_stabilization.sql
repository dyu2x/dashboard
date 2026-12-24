-- Mesina Desktop v1.6.0: additive, non-destructive schema stabilization.
-- Existing rows, IDs, layouts, shortcut records and user credentials are retained.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS oidc_sub TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS icon_style TEXT DEFAULT 'clay';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#6c8cff';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS open_mode TEXT DEFAULT 'tab';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS health_url TEXT DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS is_visible BOOLEAN DEFAULT TRUE;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS created_by BIGINT REFERENCES users(id);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT '🖥️';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE user_layouts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
CREATE INDEX IF NOT EXISTS idx_applications_user_sort ON applications(user_id, sort_order);
