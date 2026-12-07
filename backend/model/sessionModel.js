const db = require("../db");

async function isCurrentSession({ id, version = 0 }) {
  const { rows } = await db.query(
    "SELECT COALESCE((to_jsonb(u)->>'session_version')::int, 0) AS version FROM users u WHERE id = $1",
    [id]
  );
  return rows[0]?.version === version;
}

module.exports = { isCurrentSession };
