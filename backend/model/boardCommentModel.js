const db = require("../db");

const columns = `c.id, c.user_id AS "userId", c.content, c.is_private AS "isPrivate",
  c.created_at AS "createdAt", c.updated_at AS "updatedAt"`;
const admin = "EXISTS (SELECT 1 FROM users WHERE id = $2 AND role = 'admin')";

function boardComments(board) {
  const table = board + "_comment";
  const postKey = board + "_id";
  // 비밀 댓글은 글 작성자와 관리자가 읽을 수 있고, 자유게시판에서는 댓글 작성자도 읽을 수 있다.
  const privateAuthor = board === "free" ? "c.user_id = $2 OR " : "";
  const visible = `(NOT c.is_private OR ${privateAuthor}p.user_id = $2 OR ${admin})`;

  async function list(postId, userId) {
    const { rows } = await db.query(
      `SELECT CASE
         WHEN c.id IS NULL THEN NULL
         WHEN ${visible} THEN (
           SELECT to_jsonb(comment) FROM (SELECT ${columns}, u.nickname AS name, u.role = 'admin' AS "isAdmin") comment
         )
         ELSE '{"hidden":true}'::jsonb
       END AS comment
       FROM ${board} p
       LEFT JOIN ${table} c ON c.${postKey} = p.id
       LEFT JOIN users u ON u.id = c.user_id
       WHERE p.id = $1 ORDER BY c.created_at, c.id`,
      [postId, userId ?? null],
    );
    return rows.length
      ? rows.map(({ comment }) => comment).filter(Boolean)
      : null;
  }

  async function add(postId, userId, content, isPrivate) {
    const canWrite =
      board === "report" ? "AND (p.user_id = u.id OR u.role = 'admin')" : "";
    const { rows } = await db.query(
      `INSERT INTO ${table} AS c (${postKey}, user_id, content, is_private)
       SELECT p.id, u.id, $3, $4 FROM ${board} p CROSS JOIN users u
       WHERE p.id = $1 AND u.id = $2 ${canWrite}
       RETURNING ${columns}, (SELECT u.nickname FROM users u WHERE u.id = c.user_id) AS name,
         EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id AND u.role = 'admin') AS "isAdmin"`,
      [postId, userId, content, isPrivate ?? false],
    );
    return rows[0];
  }

  async function update(postId, commentId, userId, content, isPrivate) {
    const canWrite =
      board === "report"
        ? "AND EXISTS (SELECT 1 FROM report p JOIN users u ON u.id = $3 WHERE p.id = $1 AND (p.user_id = u.id OR u.role = 'admin'))"
        : "";
    const { rows } = await db.query(
      `UPDATE ${table} AS c SET content = $4, is_private = COALESCE($5, c.is_private), updated_at = now()
       WHERE c.${postKey} = $1 AND c.id = $2 AND c.user_id = $3 ${canWrite}
       RETURNING ${columns}, (SELECT u.nickname FROM users u WHERE u.id = c.user_id) AS name,
         EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id AND u.role = 'admin') AS "isAdmin"`,
      [postId, commentId, userId, content, isPrivate ?? null],
    );
    return rows[0];
  }

  async function remove(postId, commentId, userId) {
    const { rows } = await db.query(
      `DELETE FROM ${table} AS c WHERE c.${postKey} = $1 AND c.id = $3
       AND (c.user_id = $2 OR ${admin}) RETURNING c.id`,
      [postId, userId, commentId],
    );
    return rows.length > 0;
  }

  async function exists(postId, commentId, userId) {
    const { rows } = await db.query(
      `SELECT 1 FROM ${table} c JOIN ${board} p ON p.id = c.${postKey}
       WHERE p.id = $1 AND c.id = $3 AND ${visible}`,
      [postId, userId, commentId],
    );
    return rows.length > 0;
  }

  async function postExists(postId) {
    const { rows } = await db.query(`SELECT 1 FROM ${board} WHERE id = $1`, [
      postId,
    ]);
    return rows.length > 0;
  }

  return { list, add, update, remove, exists, postExists };
}

module.exports = {
  free: boardComments("free"),
  report: boardComments("report"),
};
