BEGIN;

ALTER TABLE notice ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'plain' CHECK (content_format IN ('plain', 'markdown'));
ALTER TABLE free ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'plain' CHECK (content_format IN ('plain', 'markdown'));
ALTER TABLE report ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'plain' CHECK (content_format IN ('plain', 'markdown'));

COMMIT;
