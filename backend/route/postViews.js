const db = require("../db");

function countView(table) {
  return async (req, res, next) => {
    if (
      !/^\d{1,10}$/.test(req.params.id) ||
      Number(req.params.id) > 2147483647
    ) {
      return res.sendStatus(400);
    }
    try {
      const result = await db.query(
        `UPDATE ${table} SET view_count = view_count + 1 WHERE id = $1 RETURNING view_count`,
        [req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      return res.json({ viewCount: result.rows[0].view_count });
    } catch (error) {
      if (error.code === "42703") return res.sendStatus(503);
      next(error);
    }
  };
}

module.exports = { free: countView("free"), notice: countView("notice") };
