const db = require("../db");

function mapUserRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    nickname: row.nickname,
    password: row.password,
    sessionVersion: row.session_version ?? 0,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getUserInfo(userId) {
  const result = await db.query(`SELECT * FROM users WHERE user_id = $1`, [
    userId,
  ]);
  return result.rows.map(mapUserRow);
}

function checkUserIdOrEmailExist(field, value) {
  if (field === "email") {
    return db.query(
      "SELECT COUNT(*) AS count FROM users WHERE lower(btrim(email)) = lower(btrim($1))",
      [value],
    );
  }
  return db.query("SELECT COUNT(*) AS count FROM users WHERE user_id = $1", [
    value,
  ]);
}

async function hasNicknameColumn() {
  const { rows } = await db.query(
    "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'nickname' AND NOT attisdropped) AS enabled",
  );
  return rows[0].enabled;
}

// 같은 이메일의 가입·변경 요청은 잠금을 얻은 순서대로 중복을 검사한다.
async function requireAvailableEmail(client, email, userId = null) {
  const normalizedEmail = email.trim().toLowerCase();
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
    normalizedEmail,
  ]);
  const { rows } = await client.query(
    "SELECT 1 FROM users WHERE lower(btrim(email)) = $1 AND id IS DISTINCT FROM $2 LIMIT 1",
    [normalizedEmail, userId],
  );
  if (rows.length)
    throw Object.assign(new Error("Email already registered"), {
      code: "EMAIL_ALREADY_REGISTERED",
    });
}

// 일반·소셜 가입 모두 호출자의 트랜잭션 안에서 계정, 잔액, 기본 카테고리를 함께 만든다.
async function insertUser(client, userData) {
  const { userId, nickname, password, email = null } = userData;
  if (email) await requireAvailableEmail(client, email);
  const values = [userId, password, email];
  if (nickname !== undefined) values.push(nickname);
  const userResult = await client.query(
    `INSERT INTO users (user_id, password, email${nickname === undefined ? "" : ", nickname"})
     VALUES ($1, $2, $3${nickname === undefined ? "" : ", $4"})
     ON CONFLICT (user_id) DO NOTHING
     RETURNING id`,
    values,
  );

  if (!userResult.rows.length)
    throw Object.assign(new Error("이미 사용 중인 아이디"), {
      code: "USER_ID_TAKEN",
    });
  const createdUserId = userResult.rows[0].id;

  await client.query(`INSERT INTO asset (user_id, balance) VALUES ($1, $2)`, [
    createdUserId,
    0,
  ]);

  await client.query(
    `INSERT INTO account_book_category(user_id, type, name, color_id, is_default, sort_order)
    VALUES
      ($1, 'income', '기타', 10, true, 0),
      ($1, 'expense', '기타', 10, true, 0)`,
    [createdUserId],
  );

  return createdUserId;
}

// 일반 가입에서는 기본 가계부를 만드는 데 실패해도 계정만 남지 않게 한다.
async function createUser(userData) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const id = await insertUser(client, userData);
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 비밀번호 재확인 대상은 서버에 등록된 로그인 방식으로 구분한다.
async function getProfileIdentity(id) {
  const { rows } = await db.query(
    `SELECT u.password, EXISTS (SELECT 1 FROM social_identity s WHERE s.user_id = u.id) AS social
     FROM users u WHERE u.id = $1`,
    [id],
  );
  return rows[0];
}

async function deleteAccount(id) {
  const query = `DELETE FROM users WHERE id = $1 AND role IS DISTINCT FROM 'admin'`;
  return db.query(query, [id]);
}

async function updateNickname(id, nickname) {
  const result = await db.query(
    "UPDATE users SET nickname = $2, updated_at = now() WHERE id = $1 RETURNING nickname",
    [id, nickname],
  );
  return result.rows[0];
}

async function getNickname(id) {
  const result = await db.query(
    "SELECT to_jsonb(u)->>'nickname' AS nickname FROM users u WHERE u.id = $1",
    [id],
  );
  return result.rows[0];
}

// 비밀번호 변경과 기존 세션·복구 링크 만료를 같은 트랜잭션에서 처리한다.
async function updateProfile({ id, password, email, sessionVersion }) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await requireAvailableEmail(client, email, id);
    const result = await client.query(
      `UPDATE users SET password = $1, email = $2, session_version = session_version + 1, updated_at = now()
       WHERE id = $3 AND session_version = $4
         AND NOT EXISTS (SELECT 1 FROM social_identity WHERE user_id = $3)`,
      [password, email, id, sessionVersion],
    );
    if (result.rowCount) {
      await client.query(
        "DELETE FROM account_recovery_token WHERE user_id = $1",
        [id],
      );
    }
    await client.query("COMMIT");
    return result.rowCount > 0;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getUserInfo,
  getProfileIdentity,
  checkUserIdOrEmailExist,
  createUser,
  insertUser,
  mapUserRow,
  deleteAccount,
  updateProfile,
  updateNickname,
  getNickname,
  hasNicknameColumn,
};
