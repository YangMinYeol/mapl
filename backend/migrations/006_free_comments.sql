BEGIN;

CREATE TABLE IF NOT EXISTS free_comment (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  free_id integer NOT NULL REFERENCES free(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz
);

CREATE INDEX IF NOT EXISTS free_comment_post_order_idx ON free_comment (free_id, created_at, id);
CREATE INDEX IF NOT EXISTS free_comment_author_idx ON free_comment (user_id);

COMMIT;
