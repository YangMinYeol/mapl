BEGIN;

ALTER TABLE users ADD COLUMN nickname varchar(12);

CREATE UNIQUE INDEX users_nickname_unique ON users (lower(nickname));

-- 이름을 먼저 배정해 다른 회원의 실제 이름이 숫자 접미사에 밀리지 않게 한다.
WITH names AS (
  SELECT id, btrim(name) AS display_name,
         row_number() OVER (PARTITION BY lower(btrim(name)) ORDER BY id) AS position
  FROM users
  WHERE btrim(name) ~ '^[가-힣a-zA-Z0-9]{2,12}$'
)
UPDATE users u SET nickname = names.display_name
FROM names WHERE u.id = names.id AND names.position = 1;

DO $$
DECLARE
  account record;
  base_name text;
  candidate text;
  suffix integer;
BEGIN
  FOR account IN SELECT id, name FROM users WHERE nickname IS NULL ORDER BY id LOOP
    base_name := COALESCE(NULLIF(regexp_replace(account.name, '[^가-힣a-zA-Z0-9]', '', 'g'), ''), '마플회원');
    suffix := 2;
    LOOP
      candidate := left(base_name, 12 - char_length(suffix::text)) || suffix;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE lower(nickname) = lower(candidate));
      suffix := suffix + 1;
    END LOOP;
    UPDATE users SET nickname = candidate WHERE id = account.id;
  END LOOP;
END $$;

ALTER TABLE users ALTER COLUMN nickname SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_nickname_format
  CHECK (nickname ~ '^[가-힣a-zA-Z0-9]{2,12}$');

COMMIT;
