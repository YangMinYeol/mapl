const db = require("../db");

module.exports = async function requireAdmin(req, res, next) {
  try {
    const {
      rows: [actor],
    } = await db.query("SELECT role FROM users WHERE id = $1", [req.user.id]);
    if (actor?.role !== "admin") {
      return res
        .status(403)
        .json({ message: "관리자만 사용할 수 있는 기능이에요." });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
