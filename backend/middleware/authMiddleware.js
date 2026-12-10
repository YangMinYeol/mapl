const jwt = require("jsonwebtoken");
const { isCurrentSession } = require("../model/sessionModel");

async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : null;

  if (!token) {
    return res.status(401).json({ message: "인증이 필요합니다." });
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    if (!(await isCurrentSession(decoded))) {
      return res.status(401).json({ message: "다시 로그인해 주세요." });
    }
    req.user = {
      id: decoded.id,
      userId: decoded.userId,
      sessionVersion: decoded.version ?? 0,
    };
    next();
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) {
      return next(error);
    }
    const isTokenExpired = error.name === "TokenExpiredError";
    const errorMessage = isTokenExpired
      ? "토큰이 만료되었습니다."
      : "토큰이 유효하지 않습니다.";

    return res.status(401).json({ message: errorMessage });
  }
}

module.exports = verifyToken;
module.exports.optional = (req, res, next) => {
  if (req.headers.authorization) return verifyToken(req, res, next);
  return next();
};
