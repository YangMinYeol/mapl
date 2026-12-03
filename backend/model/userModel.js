const db = require("../db");

function mapUserRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    nickname: row.nickname,
    password: row.password,
    email: row.email,
    zipcode: row.zipcode,
    address: row.address,
    detailAddress: row.detail_address,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// 유저 정보 가져오기
async function getUserInfo(userId) {
  const result = await db.query(`SELECT * FROM users WHERE user_id = $1`, [
    userId,
  ]);
  return result.rows.map(mapUserRow);
}

// 아이디, 이메일 중복확인
function checkUserIdOrEmailExist(field, value) {
  return db.query(`SELECT COUNT(*) AS count FROM users WHERE ${field} = $1`, [
    value,
  ]);
}

async function hasNicknameColumn() {
  const { rows } = await db.query(
    "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'nickname' AND NOT attisdropped) AS enabled"
  );
  return rows[0].enabled;
}

// 회원가입
async function createUser(userData) {
  const { userId, name, nickname, password, email, zipcode, address, detailAddress } =
    userData;

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // 1. 유저 생성 및 id 반환
    const values = [userId, name, password, email, zipcode, address, detailAddress];
    if (nickname !== undefined) values.push(nickname);
    const userResult = await client.query(
      `INSERT INTO users (user_id, name, password, email, zipcode, address, detail_address${nickname === undefined ? "" : ", nickname"})
       VALUES ($1, $2, $3, $4, $5, $6, $7${nickname === undefined ? "" : ", $8"})
       RETURNING id`,
      values
    );

    const createdUserId = userResult.rows[0].id;

    // 2. asset 테이블에 초기값 0 삽입
    await client.query(`INSERT INTO asset (user_id, balance) VALUES ($1, $2)`, [
      createdUserId,
      0,
    ]);

    // 3. account_book_category 테이블에 income, expense 초기값 추가
    await client.query(
      `INSERT INTO account_book_category(user_id, type, name, color_id, is_default, sort_order)
      VALUES 
        ($1, 'income', '기타', 10, true, 0),
        ($1, 'expense', '기타', 10, true, 0)`,
      [createdUserId]
    );
    await client.query("COMMIT");
    return createdUserId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 회원삭제
async function deleteAccount(id) {
  const query = `DELETE FROM users WHERE id = $1 AND role IS DISTINCT FROM 'admin'`;
  return db.query(query, [id]);
}

async function updateNickname(id, nickname) {
  const result = await db.query(
    "UPDATE users SET nickname = $2, updated_at = now() WHERE id = $1 RETURNING nickname",
    [id, nickname]
  );
  return result.rows[0];
}

async function getNickname(id) {
  const result = await db.query("SELECT to_jsonb(u)->>'nickname' AS nickname FROM users u WHERE u.id = $1", [id]);
  return result.rows[0];
}

// 회원 정보 수정
async function updateProfile({
  id,
  password,
  email,
  zipcode,
  address,
  detailAddress,
}) {
  const query = `
    UPDATE users
    SET password = $1, email = $2, zipcode = $3, address = $4, detail_address = $5
    WHERE id = $6
  `;
  return db.query(query, [
    password,
    email,
    zipcode,
    address,
    detailAddress,
    id,
  ]);
}

module.exports = {
  getUserInfo,
  checkUserIdOrEmailExist,
  createUser,
  deleteAccount,
  updateProfile,
  updateNickname,
  getNickname,
  hasNicknameColumn,
};
